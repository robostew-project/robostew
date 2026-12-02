// SPDX-License-Identifier: Apache-2.0
import { setTimeout as delay } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import { ROBOTS, DEFAULTS, iso, sourceWindow } from "./reliability.mjs";
import { serve, json } from "./http.mjs";
let samples = [], sequence = 0;
function prune() { samples = sourceWindow(samples); }
async function run(robot) {
  while (true) {
    const start = performance.now(), seq = ++sequence;
    let outcome = "error";
    try {
      const response = await fetch("http://inspection:8100/inspect", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ robot: robot.id, task: seq }),
        signal: AbortSignal.timeout(DEFAULTS.timeoutMs),
      });
      await response.arrayBuffer();
      outcome = response.ok ? "ok" : "error";
    } catch (error) { outcome = error.name === "TimeoutError" ? "timeout" : "error"; }
    const ms = Math.min(5000, performance.now() - start);
    samples.push({ robot: robot.id, seq, at: iso(Date.now()), ms: Math.round(ms * 100) / 100, outcome });
    prune();
    await delay(Math.max(0, 1000 - (performance.now() - start)));
  }
}
serve(async (req, res, path) => {
  if (req.method !== "GET") return json(res, 405, { error: "read_only" });
  if (path === "/healthz") return json(res, 200, { state: "running", simulated: true });
  if (path === "/observations") {
    prune();
    return json(res, 200, { observedAt: iso(Date.now()), samples, simulated: true });
  }
  json(res, 404, { error: "not_found" });
}, 8090);
for (const robot of ROBOTS) run(robot).catch(() => { console.error("client_loop_failed"); process.exitCode = 1; });
