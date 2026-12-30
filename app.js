const state = {
  run: null,
  runs: []
};

const $ = (selector) => document.querySelector(selector);

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Request failed.");
  return body;
}

function renderRun(run) {
  state.run = run;
  $("#incidentTitle").textContent = run.title;
  $("#incidentSummary").textContent = run.summary;
  $("#severityBadge").textContent = run.severity;
  $("#severityBadge").className = `severity ${run.severity.toLower?.()}`;
  $("#affectedMetric").textContent = run.metrics.affected;
  $("#confidenceMetric").textContent = `${run.metrics.confidence}%`;
  $("#timeMetric").textContent = `${run.metrics.savedMinutes}m`;

  const activeIndex = run.events.findIndex((event) => event.status === "active");
  const completedCount = run.events.filter((event) => event.status === "done").length;
  $("#planProgress").textContent = `${Math.min(completedCount + 1, run.events.length)} / ${run.events.length}`;

  $("#planList").innerHTML = run.plan.map((step, index) => {
    const status = index < completedCount ? "done" : index === completedCount && run.status === "running" ? "active" : "queued";
    return `<div class="plan-step ${status}">
      <span class="step-index">${index < completedCount ? "✓" : String(index + 1).padStart(2, "0")}</span>
      <span>${step}</span>
      <small>${status}</small>
    </div>`;
  }).join("");

  $("#eventList").innerHTML = run.events.map((event) => `
    <div class="event ${event.status}">
      <span class="agent-avatar">${event.agent.slice(0, 1)}</span>
      <div><strong>${event.agent}</strong><p>${event.action}</p></div>
      <time>${event.time}</time>
    </div>
  `).join("");

  $("#checklist").innerHTML = run.actions.map((action, index) => `
    <label class="check-row ${action.done ? "checked" : ""}">
      <input type="checkbox" ${action.done ? "checked" : ""} data-index="${index}" />
      <span></span>
      <strong>${action.label}</strong>
    </label>
  `).join("");

  $("#advanceBtn").disabled = run.status === "resolved";
  $("#advanceBtn").innerHTML = run.status === "resolved" ? "Run resolved <span>✓</span>" : "Advance agent run <span>→</span>";
  $("#completeBtn").disabled = run.status === "resolved";
  $("#runCount").textContent = state.runs.length;
}

async function createRun() {
  const run = await api("/api/runs", {
    method: "POST",
    body: JSON.stringify({
      title: $("#incidentInput").value,
      type: $("#typeInput").value,
      severity: $("#severityInput").value
    })
  });
  state.runs.unshift(run);
  renderRun(run);
  $("#runDialog").close();
  $("#runForm").reset();
  showView("command");
}

async function advanceRun() {
  if (!state.run) return;
  $("#advanceBtn").disabled = true;
  const run = await api(`/api/runs/${encodeURIComponent(state.run.id)}`, {
    method: "POST",
    body: JSON.stringify({ action: "advance" })
  });
  renderRun(run);
}

async function completeRun() {
  if (!state.run) return;
  const run = await api(`/api/runs/${encodeURIComponent(state.run.id)}`, {
    method: "POST",
    body: JSON.stringify({ action: "complete" })
  });
  renderRun(run);
}

function showView(view) {
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  document.querySelectorAll(".view").forEach((section) => section.classList.remove("active"));
  $(`#${view}View`).classList.add("active");
  $("#pageTitle").textContent = view === "runs" ? "Agent runs" : view === "intelligence" ? "Operational intelligence" : "Incident command";
  if (view === "runs") renderRuns();
}

function renderRuns() {
  $("#runsTable").innerHTML = state.runs.length
    ? state.runs.map((run) => `
      <button class="run-row" data-run-id="${run.id}">
        <span><strong>${run.title}</strong><small>${run.id}</small></span>
        <span>${run.type}</span>
        <span><b class="severity-mini ${run.severity.toLowerCase()}">${run.severity}</b></span>
        <span><b class="status-mini ${run.status}">${run.status}</b></span>
      </button>
    `).join("")
    : `<div class="empty-state"><strong>No agent runs yet</strong><span>Create an incident to launch the response team.</span></div>`;
}

document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => showView(item.dataset.view)));
$("#newRunBtn").addEventListener("click", () => $("#runDialog").showModal());
$("#closeDialogBtn").addEventListener("click", () => $("#runDialog").close());
$("#runForm").addEventListener("submit", (event) => {
  event.preventDefault();
  createRun().catch((error) => alert(error.message));
});
$("#advanceBtn").addEventListener("click", () => advanceRun().catch((error) => alert(error.message)));
$("#completeBtn").addEventListener("click", () => completeRun().catch((error) => alert(error.message)));
$("#clearChecksBtn").addEventListener("click", () => {
  if (!state.run) return;
  state.run.actions.forEach((action) => { action.done = false; });
  renderRun(state.run);
});
$("#checklist").addEventListener("change", (event) => {
  const input = event.target.closest("input");
  if (!input || !state.run) return;
  state.run.actions[Number(input.dataset.index)].done = input.checked;
  renderRun(state.run);
});
$("#runsTable").addEventListener("click", (event) => {
  const row = event.target.closest("[data-run-id]");
  if (!row) return;
  const run = state.runs.find((item) => item.id === row.dataset.runId);
  if (run) {
    renderRun(run);
    showView("command");
  }
});

createRunFromDemo();

async function createRunFromDemo() {
  try {
    const run = await api("/api/runs", {
      method: "POST",
      body: JSON.stringify({ title: "Payment webhook failures", type: "payment", severity: "High" })
    });
    state.runs = [run];
    renderRun(run);
  } catch (error) {
    console.error(error);
  }
}
