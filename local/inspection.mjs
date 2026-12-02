// SPDX-License-Identifier: Apache-2.0
import { setTimeout as delay } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import { serve, json, readBody } from "./http.mjs";
import { ROBOTS } from "./reliability.mjs";
let mode = "healthy", expiresAt = 0, active = 0;
const current = () => performance.now() > expiresAt ? "healthy" : mode;
serve(async (req, res, path) => {
  if (req.method === "GET" && path === "/healthz") return json(res, 200, { state: "running", syntheticResults: true });
  if (req.method !== "POST" || path !== "/inspect") return json(res, 404, { error: "not_found" });
  const body = await readBody(req, 2048);
  if (!ROBOTS.some(x => x.id === body.robot) || !Number.isSafeInteger(body.task) || body.task < 0)
    return json(res, 400, { error: "invalid_task" });
  if (active >= 10) return json(res, 429, { error: "capacity_reached" });
  active++;
  try {
    const selected = current();
    await delay(selected === "slow" ? 950 : 20);
    if (selected === "errors") return json(res, 503, { result: "synthetic_error", simulated: true });
    json(res, 200, { result: body.task % 5 ? "synthetic_pass" : "synthetic_review", simulated: true });
  } finally { active--; }
}, 8100);
serve(async (req, res, path) => {
  if (req.method !== "POST" || path !== "/scenario") return json(res, 404, { error: "not_found" });
  const body = await readBody(req, 1024);
  if (!["healthy", "slow", "errors"].includes(body.mode) ||
      !Number.isInteger(body.seconds) || body.seconds < 1 || body.seconds > 120)
    return json(res, 400, { error: "invalid_scenario" });
  mode = body.mode; expiresAt = performance.now() + body.seconds * 1000;
  json(res, 200, { mode, expiresInSeconds: body.seconds });
}, 8111, "127.0.0.1");
