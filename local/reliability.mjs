// SPDX-License-Identifier: Apache-2.0
import { createHash } from "node:crypto";

export const VERSION = "0.2.0";
export const SERVICE = "visual-inspection";
export const ROBOTS = Object.freeze([
  { id: "robot-01", label: "Picker 01", role: "Order picking" },
  { id: "robot-02", label: "Picker 02", role: "Order picking" },
  { id: "robot-03", label: "Carrier 03", role: "Material transport" },
  { id: "robot-04", label: "Scout 04", role: "Aisle inspection" },
  { id: "robot-05", label: "Tug 05", role: "Line replenishment" },
]);
const robotIds = new Set(ROBOTS.map(x => x.id));
export const DEFAULTS = Object.freeze({
  intervalMs: 5000, freshMs: 20000, expireMs: 60000, windowMs: 30000,
  latencyMs: 500, timeoutMs: 2000, errorRatio: 0.1, minSamples: 20,
  robotMinSamples: 4, streak: 3, skewMs: 5000, maxSamples: 500,
  maxRecords: 1000, retentionMs: 86400000,
});
export const iso = value => new Date(value).toISOString();
export function sourceWindow(samples,now=Date.now(),config=DEFAULTS) {
  return samples.filter(x=>Date.parse(x.at)>now-config.windowMs &&
    Date.parse(x.at)<=now+config.skewMs).slice(-config.maxSamples);
}
export function initialState() {
  return { schema: 2, observation: null, sequence: -1, session: null,
    retired: [], lastEvaluation: null, failStreak: 0, goodStreak: 0,
    gapGoodStreak: 0, active: {}, closed: [], events: [], nextId: 1 };
}
function invalid() { throw Object.assign(new Error("invalid_observation"), { status: 400 }); }
function timestamp(value) {
  if (typeof value !== "string" || value.length > 30 || !Number.isFinite(Date.parse(value))) invalid();
  return Date.parse(value);
}
function integer(value, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) invalid();
  return value;
}
export function validateObservation(input, now = Date.now(), config = DEFAULTS) {
  if (!input || input.schema !== 1 || input.collector !== "demo-collector" ||
      input.service !== SERVICE || input.simulated !== true ||
      typeof input.session !== "string" || !/^[a-f0-9]{32}$/.test(input.session) ||
      !Array.isArray(input.samples) || input.samples.length > config.maxSamples ||
      !["running", "unreachable"].includes(input.probe)) invalid();
  const observedAt = timestamp(input.observedAt);
  if (observedAt > now + config.skewMs || now - observedAt > config.expireMs) invalid();
  const seen = new Set();
  const samples = input.samples.map(item => {
    if (!item || !robotIds.has(item.robot) ||
        !["ok", "error", "timeout"].includes(item.outcome) ||
        typeof item.ms !== "number" || !Number.isFinite(item.ms) || item.ms < 0 || item.ms > 5000) invalid();
    const at = timestamp(item.at);
    if (at > observedAt + config.skewMs || at <= observedAt - config.windowMs) invalid();
    const seq = integer(item.seq);
    const key = item.robot + ":" + seq;
    if (seen.has(key)) invalid();
    seen.add(key);
    return { robot: item.robot, seq, at: iso(at), ms: Math.round(item.ms * 100) / 100, outcome: item.outcome };
  });
  return { schema: 1, collector: "demo-collector", service: SERVICE,
    session: input.session, sequence: integer(input.sequence),
    observedAt: iso(observedAt), simulated: true, probe: input.probe,
    dropped: integer(input.dropped, 1e9), samples };
}
export function acceptObservation(previous, input, now = Date.now(), config = DEFAULTS) {
  const observation = validateObservation(input, now, config);
  const state = structuredClone(previous);
  const priorTimeInvalid = state.observation &&
    (state.observation.clockInvalid || Date.parse(state.observation.observedAt) > now + config.skewMs || state.observation.receivedAt > now + config.skewMs);
  if (state.session === observation.session && observation.sequence <= state.sequence)
    return { state, accepted: false, reason: "duplicate_or_old" };
  if (state.retired.includes(observation.session) ||
      (state.observation && !priorTimeInvalid && Date.parse(observation.observedAt) <= Date.parse(state.observation.observedAt)))
    return { state, accepted: false, reason: "older_observation" };
  if (state.observation && !priorTimeInvalid && now - state.observation.receivedAt < 1000)
    throw Object.assign(new Error("rate_limited"), { status: 429 });
  if (state.session && state.session !== observation.session)
    state.retired = [...state.retired, state.session].slice(-16);
  state.session = observation.session;
  state.sequence = observation.sequence;
  state.observation = { ...observation, receivedAt: now };
  return { state, accepted: true, reason: "accepted" };
}
export function freshness(observation, now = Date.now(), config = DEFAULTS) {
  if (!observation) return { state: "unknown", ageSeconds: null };
  if (observation.clockInvalid || Date.parse(observation.observedAt) > now + config.skewMs || observation.receivedAt > now + config.skewMs)
    return { state: "unknown", ageSeconds: null };
  const age = Math.max(0, now - Date.parse(observation.observedAt), now - observation.receivedAt);
  if (age <= config.freshMs && config.requireReceivedAfter &&
      (observation.receivedAt < config.requireReceivedAfter || Date.parse(observation.observedAt) < config.requireReceivedAfter))
    return { state: "unknown", ageSeconds: Math.floor(age / 1000) };
  return { state: age > config.expireMs ? "expired" : age > config.freshMs ? "stale" : "fresh",
    ageSeconds: Math.floor(age / 1000) };
}
export function measurements(samples, minimum = DEFAULTS.minSamples, config = DEFAULTS) {
  const count = samples.length;
  const successful = samples.filter(x => x.outcome === "ok").length;
  const errors = samples.filter(x => x.outcome === "error").length;
  const timeouts = samples.filter(x => x.outcome === "timeout").length;
  const completed = samples.filter(x => x.outcome !== "timeout").map(x => x.ms).sort((a,b) => a-b);
  const p95Ms = completed.length ? completed[Math.ceil(completed.length * .95) - 1] : null;
  const errorRatio = count ? (errors + timeouts) / count : null;
  const sufficient = count >= minimum;
  return { count, successful, errors, timeouts, p95Ms, errorRatio,
    status: !sufficient ? "insufficient_data" :
      errorRatio >= config.errorRatio || (p95Ms !== null && p95Ms > config.latencyMs) ? "degraded" : "running" };
}
function evidence(state, now, config) {
  const observation = state.observation;
  const samples = observation?.samples || [];
  return { at: iso(now), observedAt: observation?.observedAt || null,
    freshness: freshness(observation, now, config).state,
    measurements: measurements(samples, config.minSamples, config) };
}
function changeIncident(state, category, failing, recovering, affected, now, config) {
  let incident = state.active[category];
  if (failing && !incident) {
    const id = createHash("sha256").update(category + ":" + now + ":" + state.nextId++).digest("hex").slice(0,16);
    incident = { id, category, service: SERVICE, state: "open", detectedAt: iso(now),
      targets: { latencyMs: config.latencyMs, errorRatio: config.errorRatio,
        minSamples: config.minSamples, recoveryEvaluations: config.streak },
      healthyEvaluations: 0,
      updatedAt: iso(now), recoveredAt: null, affected: [], evidence: [] };
    state.active[category] = incident;
    state.events.push({ at: iso(now), category, state: "open", incidentId: id });
  }
  if (incident) {
    incident.updatedAt = iso(now);
    incident.affected = [...new Set([...incident.affected, ...affected])].filter(x => robotIds.has(x));
    incident.evidence = [...incident.evidence, evidence(state, now, { ...config, ...incident.targets })].slice(-20);
    if (recovering) {
      incident.state = "recovered"; incident.recoveredAt = iso(now);
      state.closed.push(incident); delete state.active[category];
      state.events.push({ at: iso(now), category, state: "recovered", incidentId: incident.id });
    }
  }
}
export function evaluateState(previous, now = Date.now(), config = DEFAULTS) {
  const state = structuredClone(previous);
  // Advance hysteresis once per evaluation interval, never once per HTTP read.
  if (state.lastEvaluation !== null && now < state.lastEvaluation) {
    state.lastEvaluation = null;
    state.failStreak = 0; state.goodStreak = 0; state.gapGoodStreak = 0;
    state.lastEvaluatedSource = null;
    if (state.observation) state.observation.clockInvalid = true;
  }
  if (state.lastEvaluation !== null && now - state.lastEvaluation < config.intervalMs) return state;
  state.lastEvaluation = now;
  const fresh = freshness(state.observation, now, config).state === "fresh";
  const metrics = measurements(state.observation?.samples || [], config.minSamples, config);
  const failing = fresh && metrics.status === "degraded";
  const healthy = fresh && metrics.status === "running";
  const source = state.observation ? state.observation.session + ":" + state.observation.sequence : null;
  const newEvidence = source !== state.lastEvaluatedSource;
  state.failStreak = !failing ? 0 : newEvidence ? state.failStreak + 1 : state.failStreak;
  state.goodStreak = !healthy ? 0 : newEvidence ? state.goodStreak + 1 : state.goodStreak;
  state.gapGoodStreak = !fresh ? 0 : newEvidence ? state.gapGoodStreak + 1 : state.gapGoodStreak;
  state.lastEvaluatedSource = source;
  const performanceIncident = state.active["service-performance"];
  if (performanceIncident) {
    const opening = performanceIncident.targets || {};
    const recoveryConfig = { ...config, ...opening };
    const result = measurements(state.observation?.samples || [], opening.minSamples || config.minSamples, recoveryConfig);
    if (!fresh || result.status !== "running") performanceIncident.healthyEvaluations = 0;
    else if (newEvidence) performanceIncident.healthyEvaluations = (performanceIncident.healthyEvaluations || 0) + 1;
  }
  const affected = ROBOTS.filter(robot => measurements(
    state.observation?.samples.filter(x => x.robot === robot.id) || [],
    config.robotMinSamples, config).status === "degraded").map(x => x.id);
  changeIncident(state, "service-performance", state.failStreak >= config.streak,
    performanceIncident && performanceIncident.healthyEvaluations >=
      (performanceIncident.targets?.recoveryEvaluations || config.streak), fresh ? affected : [], now, config);
  changeIncident(state, "telemetry-gap", !fresh && state.observation !== null,
    state.gapGoodStreak >= config.streak, [], now, config);
  const retained = [
    ...state.closed.filter(x => now - Date.parse(x.recoveredAt) <= config.retentionMs).map(x => ({ kind: "closed", at: x.recoveredAt, value: x })),
    ...state.events.filter(x => now - Date.parse(x.at) <= config.retentionMs).map(x => ({ kind: "event", at: x.at, value: x })),
  ].sort((a,b) => Date.parse(a.at) - Date.parse(b.at)).slice(-config.maxRecords);
  state.closed = retained.filter(x => x.kind === "closed").map(x => x.value);
  state.events = retained.filter(x => x.kind === "event").map(x => x.value);
  return state;
}
function incidentView(item, state, now, config) {
  const telemetry = item.category === "telemetry-gap";
  return { ...item,
    targets: item.targets || { latencyMs: null, errorRatio: null, recoveryEvaluations: config.streak },
    freshness: freshness(state.observation, now, config).state,
    facts: telemetry ? ["At detection, collector evidence was missing, stale, or not yet revalidated after startup."] :
      ["Measured inspection task errors or latency exceeded the configured target."],
    hypotheses: telemetry ? ["Collection or delivery may be interrupted."] :
      ["The shared inspection service may be contributing to affected client outcomes."],
    unknowns: telemetry ? ["Task outcomes during the telemetry gap were not established by that missing or stale evidence."] :
      ["A host or network root cause has not been established."],
    nextChecks: telemetry ? ["Check the collector and resume local telemetry delivery."] :
      ["Inspect service measurements and the local demo scenario."],
    recovery: { requiredEvaluations: item.targets?.recoveryEvaluations || config.streak,
      healthyEvaluations: item.state === "recovered" ? (item.targets?.recoveryEvaluations || config.streak) :
        Math.min(item.targets?.recoveryEvaluations || config.streak, telemetry ? state.gapGoodStreak : (item.healthyEvaluations || 0)),
      rule: telemetry ? "Three consecutive fresh evaluations." : "Three consecutive fresh evaluations meeting the service targets." } };
}
export function snapshot(state, now = Date.now(), config = DEFAULTS, selectedIncidentId = null) {
  const age = freshness(state.observation, now, config);
  const samples = state.observation?.samples || [];
  const serviceMetrics = measurements(samples, config.minSamples, config);
  const observedAt = state.observation?.observedAt || null;
  const receivedAt = state.observation ? iso(state.observation.receivedAt) : null;
  const runtime = metrics => age.state !== "fresh" ? "unreachable" :
    metrics.status === "insufficient_data" ? "configured" : metrics.status;
  const selected=state.closed.find(x=>x.id===selectedIncidentId);
  const recent=state.closed.slice(-20).reverse();
  if(selected && !recent.some(x=>x.id===selected.id)) recent.push(selected);
  const incidents = [...Object.values(state.active), ...recent]
    .map(x => incidentView(x, state, now, config));
  const robots = ROBOTS.map(robot => {
    const metrics = measurements(samples.filter(x => x.robot === robot.id), config.robotMinSamples, config);
    return { ...robot, service: SERVICE, simulated: true, state: runtime(metrics),
      freshness: age.state, ageSeconds: age.ageSeconds, observedAt, receivedAt,
      metrics, incidentIds: incidents.filter(x => x.affected.includes(robot.id)).map(x => x.id) };
  });
  const service = { id: SERVICE, label: "Visual inspection", simulated: true,
    state: runtime(serviceMetrics), freshness: age.state, ageSeconds: age.ageSeconds,
    observedAt, receivedAt, metrics: serviceMetrics,
    functionalProbe: { state: state.observation?.probe || "unknown", observedAt,
      freshness: age.state },
    declaredRobots: ROBOTS.map(x => x.id),
    affectedRobots: age.state === "fresh" ? robots.filter(x => x.metrics.status === "degraded").map(x => x.id) : [],
    incidentIds: incidents.map(x => x.id) };
  return { version: VERSION, simulated: true, capturedAt: iso(now), observedAt, receivedAt,
    freshness: age, state: service.state,
    window: { seconds: config.windowMs / 1000, endingAt: observedAt },
    targets: { latencyMs: config.latencyMs, timeoutMs: config.timeoutMs,
      errorRatio: config.errorRatio, minSamples: config.minSamples, recoveryEvaluations: config.streak },
    robots, service, incidents, events: state.events.slice(-40).reverse(),
    collector: { id: "demo-collector", state: age.state === "fresh" ? "running" : "unreachable",
      freshness: age.state, droppedBatches: state.observation?.dropped || 0 },
    summary: { robots: robots.length, healthyRobots: robots.filter(x => x.state === "running").length,
      affectedRobots: service.affectedRobots.length, openIncidents: Object.keys(state.active).length } };
}
