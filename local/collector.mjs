// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { serve, json, readBody } from "./http.mjs";
import { SERVICE, DEFAULTS, validateObservation } from "./reliability.mjs";
import { loadJournal, saveJournal, trimJournal, discardBatch } from "./collector-journal.mjs";
const token = (await readFile("/run/robostew/collector-token", "utf8")).trim();
const file = "/var/lib/robostew-collector/journal.json";
const journal = await loadJournal(file);
const session = randomBytes(16).toString("hex");
let sequence = 0, nextCollect = 0, pausedUntil = 0, busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    if (performance.now() >= nextCollect) {
      nextCollect = performance.now() + DEFAULTS.intervalMs;
      try {
        const source = await fetch("http://clients:8090/observations", { signal: AbortSignal.timeout(2500) });
        if (!source.ok) throw new Error("source_unavailable");
        const observation = await source.json();
        let probe = "unreachable";
        try { probe = (await fetch("http://inspection:8100/healthz", { signal: AbortSignal.timeout(1500) })).ok ? "running" : "unreachable"; } catch {}
        journal.queue.push(validateObservation({
          schema: 1, collector: "demo-collector", service: SERVICE, session,
          sequence: ++sequence, observedAt: observation.observedAt,
          simulated: true, samples: observation.samples, probe, dropped: journal.dropped,
        }));
      } catch { /* No fabricated source time or empty healthy window. */ }
    }
    trimJournal(journal);
    // Persist before transmission; restart may replay a frame, safely deduplicated.
    await saveJournal(file,journal);
    if (performance.now() < pausedUntil || !journal.queue.length) return;
    try {
      const result = await fetch("http://control-plane:8091/observations", {
        method: "POST", headers: { "Content-Type": "application/json", "X-RoboStew-Token": token },
        body: JSON.stringify({ ...journal.queue[0], dropped: journal.dropped }),
        signal: AbortSignal.timeout(2500),
      });
      if (result.ok || [400,413].includes(result.status)) {
        discardBatch(journal,!result.ok);
        await saveJournal(file,journal);
      }
    } catch { /* Bounded retry; no raw payloads or credentials in logs. */ }
  } finally { busy = false; }
}
serve(async (req, res, path) => {
  if (req.method === "GET" && path === "/healthz")
    return json(res, 200, { state: "running", queuedBatches: journal.queue.length, droppedBatches: journal.dropped });
  json(res, 404, { error: "not_found" });
}, 8093);
serve(async (req, res, path) => {
  if (req.method !== "POST" || path !== "/scenario") return json(res, 404, { error: "not_found" });
  const body = await readBody(req, 1024);
  if (!["healthy", "telemetry-loss"].includes(body.mode) ||
      !Number.isInteger(body.seconds) || body.seconds < 1 || body.seconds > 120)
    return json(res, 400, { error: "invalid_scenario" });
  pausedUntil = body.mode === "healthy" ? 0 : performance.now() + body.seconds * 1000;
  json(res, 200, { mode: body.mode, expiresInSeconds: body.seconds });
}, 8111, "127.0.0.1");
function run() { tick().catch(()=>{ console.error("collector_journal_unavailable"); process.exit(1); }); }
run(); setInterval(run, 1000);
