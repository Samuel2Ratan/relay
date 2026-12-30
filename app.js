const state = {
  run: null,
  runs: [],
  staticMode: false
};

const $ = (selector) => document.querySelector(selector);

async function api(path, options = {}) {
  try {
    const response = await fetch(path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    if (response.ok) return response.json();
  } catch {
    // The app can run entirely in the browser on GitHub Pages.
  }

  state.staticMode = true;
  const body = options.body ? JSON.parse(options.body) : {};
  if (path === "/api/runs" && options.method === "POST") return createStaticRun(body);
  if (path === "/api/runs" && (!options.method || options.method === "GET")) return state.runs;
  if (path.startsWith("/api/runs/") && body.action) return advanceStaticRun(body.action);
  throw new Error("The requested action is unavailable.");
}

function createStaticRun(body) {
  const title = body.title?.trim();
  if (!title) throw new Error("Incident title is required.");
  const plans = {
    payment: ["Check payment provider status", "Identify failed webhook events", "Replay affected transactions safely", "Notify finance and confirm recovery"],
    access: ["Verify identity and affected account", "Review recent permission changes", "Remove unauthorized grants", "Restore least-privilege access"],
    deploy: ["Inspect deployment and error metrics", "Compare the current release with baseline", "Prepare rollback or feature flag", "Verify service health after mitigation"]
  };
  const type = body.type || "payment";
  return {
    id: `INC-${Math.floor(1000 + Math.random() * 9000)}`,
    title,
    type,
    severity: body.severity || "Medium",
    status: "running",
    createdAt: new Date().toISOString(),
    summary: `Relay is investigating ${title.toLowerCase()} and coordinating a controlled response.`,
    plan: plans[type] || plans.payment,
    events: [
      { agent: "Planner", action: "Interpreted incident and created response plan", time: "now", status: "done" },
      { agent: "Monitor", action: "Correlated service metrics and recent changes", time: "next", status: "active" },
      { agent: "Operator", action: "Prepared mitigation steps with rollback guardrails", time: "queued", status: "queued" },
      { agent: "Verifier", action: "Will validate outcomes before closing the run", time: "queued", status: "queued" }
    ],
    metrics: { affected: 184, confidence: 92, savedMinutes: 38 },
    actions: [
      { label: "Acknowledge incident", done: true },
      { label: "Publish first status update", done: true },
      { label: "Apply mitigations", done: false },
      { label: "Verify customer recovery", done: false }
    ]
  };
}

function advanceStaticRun(action) {
  const run = state.run;
  if (!run) throw new Error("No active incident.");
  if (action === "complete") {
    run.status = "resolved";
    run.events.forEach((event) => { event.status = "done"; event.time = "completed"; });
    run.actions.forEach((item) => { item.done = true; });
    run.summary = "Recovery confirmed. Relay completed the response plan and documented the incident for follow-up.";
    return run;
  }
  if (run.status === "resolved") return run;
  const activeIndex = run.events.findIndex((event) => event.status === "active");
  if (activeIndex >= 0) {
    run.events[activeIndex].status = "done";
    run.events[activeIndex].time = "completed";
    if (run.events[activeIndex + 1]) {
      run.events[activeIndex + 1].status = "active";
      run.events[activeIndex + 1].time = "running";
    }
  }
  if (run.events.every((event) => event.status === "done")) run.status = "resolved";
  return run;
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
