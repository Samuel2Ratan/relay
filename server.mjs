import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4173);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8"
};

const runs = new Map();

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 250_000) throw Object.assign(new Error("Request is too large."), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Request body must be valid JSON."), { status: 400 });
  }
}

function makePlan(type) {
  const plans = {
    payment: [
      "Check payment provider status",
      "Identify failed webhook events",
      "Replay affected transactions safely",
      "Notify finance and confirm recovery"
    ],
    access: [
      "Verify identity and affected account",
      "Review recent permission changes",
      "Remove unauthorized grants",
      "Restore least-privilege access"
    ],
    deploy: [
      "Inspect deployment and error metrics",
      "Compare the current release with baseline",
      "Prepare rollback or feature flag",
      "Verify service health after mitigation"
    ]
  };
  return plans[type] || plans.payment;
}

function makeReport(body) {
  const title = body.title?.trim() || "New operational incident";
  const type = body.type || "payment";
  const plan = makePlan(type);
  const severity = body.severity || "Medium";
  return {
    id: `INC-${Math.floor(1000 + Math.random() * 9000)}`,
    title,
    type,
    severity,
    status: "running",
    createdAt: new Date().toISOString(),
    summary: `Relay is investigating ${title.toLowerCase()} and coordinating a controlled response.`,
    plan,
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

async function handleApi(request, response, pathname) {
  if (request.method === "POST" && pathname === "/api/runs") {
    const body = await readJson(request);
    if (!body.title?.trim()) return sendJson(response, 400, { error: "Incident title is required." });
    const report = makeReport(body);
    runs.set(report.id, report);
    return sendJson(response, 201, report);
  }

  if (request.method === "GET" && pathname === "/api/runs") {
    return sendJson(response, 200, [...runs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  if (request.method === "POST" && pathname.startsWith("/api/runs/")) {
    const id = decodeURIComponent(pathname.split("/").pop());
    const run = runs.get(id);
    if (!run) return sendJson(response, 404, { error: "Run not found." });
    const body = await readJson(request);
    if (body.action === "advance") {
      const next = run.events.findIndex((event) => event.status === "active");
      if (next >= 0) {
        run.events[next].status = "done";
        run.events[next].time = "completed";
        if (run.events[next + 1]) {
          run.events[next + 1].status = "active";
          run.events[next + 1].time = "running";
        }
      } else {
        const queued = run.events.find((event) => event.status === "queued");
        if (queued) {
          queued.status = "active";
          queued.time = "running";
        }
      }
      if (run.events.every((event) => event.status === "done")) run.status = "resolved";
      return sendJson(response, 200, run);
    }
    if (body.action === "complete") {
      run.status = "resolved";
      run.events.forEach((event) => {
        event.status = "done";
        event.time = "completed";
      });
      run.actions.forEach((action) => { action.done = true; });
      run.summary = `Recovery confirmed. Relay completed the response plan and documented the incident for follow-up.`;
      return sendJson(response, 200, run);
    }
  }

  return sendJson(response, pathname.startsWith("/api/") ? 404 : 405, pathname.startsWith("/api/")
    ? { error: "API route not found." }
    : { error: "Method not allowed." });
}

async function serveStatic(request, response, pathname) {
  if (!["GET", "HEAD"].includes(request.method)) return sendJson(response, 405, { error: "Method not allowed." });
  const fileName = pathname === "/" ? "index.html" : path.basename(pathname);
  if (!["index.html", "style.css", "app.js"].includes(fileName)) {
    response.writeHead(404);
    return response.end("Not found");
  }
  try {
    const content = await readFile(path.join(root, fileName));
    response.writeHead(200, { "Content-Type": mimeTypes[path.extname(fileName)] });
    response.end(content);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  try {
    if (url.pathname.startsWith("/api/")) await handleApi(request, response, url.pathname);
    else await serveStatic(request, response, url.pathname);
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.message || "Unexpected server error." });
  }
});

server.listen(port, host, () => {
  console.log(`Relay Agent is running at http://${host}:${port}`);
});
