// SPDX-License-Identifier: Apache-2.0
import { readFile } from "node:fs/promises";
import { timingSafeEqual } from "node:crypto";
import { serve, json, headers, readBody } from "./http.mjs";
import { store } from "./store.mjs";
import { VERSION, initialState, acceptObservation, evaluateState, snapshot } from "./reliability.mjs";
import { settings } from "./settings.mjs";
const config = { ...settings(process.env), requireReceivedAfter: Date.now() };
function clockNow() {
  const now = Date.now();
  if (now + config.skewMs < config.requireReceivedAfter) config.requireReceivedAfter = now;
  return now;
}
const token = (await readFile("/run/robostew/collector-token", "utf8")).trim();
let tail = Promise.resolve();
function serialize(fn) { const next = tail.then(fn); tail = next.catch(() => {}); return next; }
async function current(selectedIncidentId = null) {
  return serialize(async () => {
    const now = clockNow();
    const state = evaluateState(await store.reliability() || initialState(), now, config);
    await store.saveReliability(state);
    return snapshot(state, now, config, selectedIncidentId);
  });
}
const sameToken = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value) &&
  timingSafeEqual(Buffer.from(value), Buffer.from(token));
const publicHost = value => /^(127\.0\.0\.1|localhost)(:\d{1,5})?$/.test(value || "");
serve(async (req, res, path) => {
  if (!publicHost(req.headers.host) ||
      (req.headers.origin && req.headers.origin !== "http://" + req.headers.host) ||
      req.headers["sec-fetch-site"] === "cross-site") return json(res, 403, { error: "forbidden" });
  if (req.method !== "GET") return json(res, 405, { error: "read_only" });
  if (path === "/healthz") {
    const ready = (await store.ping()) === "PONG";
    return json(res, ready ? 200 : 503, { state: ready ? "running" : "unreachable", version: VERSION });
  }
  if (path === "/readyz") {
    const view = await current();
    return json(res, view.service.state === "running" && view.freshness.state === "fresh" ? 200 : 503,
      { state: view.service.state, version: VERSION });
  }
  if (path.startsWith("/api/") || path === "/metrics") {
    const match = path.match(/^\/api\/(robots|services|incidents)\/([a-z0-9-]{1,50})$/);
    const view = await current(match?.[1] === "incidents" ? match[2] : null);
    if (path === "/api/snapshot") return json(res, 200, view);
    if (path === "/api/runtime/truth") return json(res, 200, {
      version: VERSION, state: view.state, checkedAt: view.capturedAt,
      components: [
        { id: "control-plane", state: "running", evidence: "API request served" },
        { id: "state-store", state: "running", evidence: "State read and write succeeded" },
        { id: "collector", state: view.collector.state, evidence: view.freshness.state },
        { id: "inspection", state: view.service.state, evidence: "Measured task outcomes, not process status" },
      ],
    });
    if (match) {
      const [kind, id] = [match[1], match[2]];
      const entity = kind === "robots" ? view.robots.find(x => x.id === id) :
        kind === "services" ? (view.service.id === id ? view.service : null) :
          view.incidents.find(x => x.id === id);
      if (!entity) return json(res, 404, { error: "evidence_not_available" });
      return json(res, 200, { ...view, selection: { kind, id } });
    }
    if (path === "/metrics") {
      const lines = [
        "# TYPE robostew_evidence_fresh gauge",
        "robostew_evidence_fresh " + Number(view.freshness.state === "fresh"),
        "# TYPE robostew_open_incidents gauge",
        "robostew_open_incidents " + view.summary.openIncidents,
        "# TYPE robostew_collector_dropped_batches gauge",
        "robostew_collector_dropped_batches " + view.collector.droppedBatches,
        "# TYPE robostew_task_window_requests gauge",
      ];
      for (const robot of view.robots)
        for (const outcome of ["successful", "errors", "timeouts"])
          lines.push('robostew_task_window_requests{robot="' + robot.id + '",outcome="' + outcome + '"} ' + robot.metrics[outcome]);
      if (view.service.metrics.p95Ms !== null)
        lines.push("robostew_service_window_p95_milliseconds " + view.service.metrics.p95Ms);
      res.writeHead(200, headers("text/plain; version=0.0.4; charset=utf-8"));
      return res.end(lines.join("\n") + "\n");
    }
    return json(res, 404, { error: "not_found" });
  }
  const assets = { "/": "index.html", "/index.html": "index.html", "/app.js": "app.js",
    "/view.mjs": "view.mjs", "/styles.css": "styles.css" };
  const name = assets[path];
  if (!name) return json(res, 404, { error: "not_found" });
  const mime = name.endsWith(".html") ? "text/html" : name.endsWith(".css") ? "text/css" : "text/javascript";
  const file = await readFile(new URL("./public/" + name, import.meta.url));
  res.writeHead(200, headers(mime + "; charset=utf-8")); res.end(file);
}, Number(process.env.PORT || 8080));
serve(async (req, res, path) => {
  if (req.method !== "POST" || path !== "/observations") return json(res, 404, { error: "not_found" });
  if (!sameToken(req.headers["x-robostew-token"])) return json(res, 401, { error: "unauthorized" });
  const input = await readBody(req);
  const outcome = await serialize(async () => {
    const now = clockNow();
    const result = acceptObservation(await store.reliability() || initialState(), input, now, config);
    if (result.accepted) await store.saveReliability(evaluateState(result.state, now, config));
    return { accepted: result.accepted, reason: result.reason };
  });
  json(res, 202, outcome);
}, 8091);
setInterval(() => current().catch(() => {}), 5000);
console.log("RoboStew " + VERSION + " local API started; private intake enabled.");
