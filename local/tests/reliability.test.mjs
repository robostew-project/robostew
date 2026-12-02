// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { initialState, validateObservation, acceptObservation, evaluateState,
  snapshot, measurements, freshness, DEFAULTS, ROBOTS, SERVICE, iso } from "../reliability.mjs";
import { overview, detail, esc } from "../public/view.mjs";
const base = Date.parse("2026-12-01T12:00:00Z");
function input(now = base, options = {}) {
  return { schema: 1, collector: "demo-collector", service: SERVICE,
    session: "a".repeat(32), sequence: Math.floor((now - base) / 5000),
    observedAt: iso(now), simulated: true, probe: "running", dropped: 0,
    samples: ROBOTS.flatMap((robot,r) => Array.from({length:4},(_,i) => ({
      robot:robot.id, seq:r * 4+i, at:iso(now-1000), ms:20, outcome:"ok",
    }))), ...options };
}
function feed(state, now, options = {}, config = DEFAULTS) {
  return evaluateState(acceptObservation(state,input(now,options),now,config).state,now,config);
}
test("strict observation projection removes arbitrary fields at both levels", () => {
  const sample = input();
  sample.extra = { hostName:"hidden" }; sample.samples[0].privateField = "hidden";
  const projected = validateObservation(sample,base);
  assert.equal("extra" in projected,false); assert.equal("privateField" in projected.samples[0],false);
  assert.doesNotMatch(JSON.stringify(snapshot(feed(initialState(),base),base)), /hidden|session|sequence|samples|receivedAt.*hidden/);
});
test("reject identity, schema, times, quantity, outcome and numeric violations", () => {
  for (const changes of [{schema:2},{collector:"other"},{service:"other"},{simulated:false},
    {session:123},{session:"x".repeat(32)},{sequence:-1},{dropped:Infinity},
    {observedAt:iso(base+5001)},{observedAt:iso(base-60001)},{observedAt:"not-a-time"},
    {samples:Array(501).fill(input().samples[0])},{probe:"ready"}])
    assert.throws(() => validateObservation(input(base,changes),base));
  for (const changes of [{robot:"other"},{ms:NaN},{ms:-1},{outcome:"unknown"},
    {at:iso(base-30000)},{at:iso(base+5001)},{seq:1.5}]) {
    const value=input(); value.samples[0]={...value.samples[0],...changes};
    assert.throws(() => validateObservation(value,base));
  }
  const duplicate=input(); duplicate.samples[1]={...duplicate.samples[0]};
  assert.throws(() => validateObservation(duplicate,base));
});
test("freshness boundaries use both source and receipt, not a new receipt alone", () => {
  const observation=acceptObservation(initialState(),input(),base).state.observation;
  assert.equal(freshness(null,base).state,"unknown");
  assert.equal(freshness(observation,base+20000).state,"fresh");
  assert.equal(freshness(observation,base+20001).state,"stale");
  assert.equal(freshness(observation,base+60000).state,"stale");
  assert.equal(freshness(observation,base+60001).state,"expired");
  assert.equal(freshness({...observation,receivedAt:base+40000},base+40000).state,"stale");
});
test("deduplication, ordering, retired sessions and rate limits are bounded", () => {
  let state=acceptObservation(initialState(),input(),base).state;
  assert.equal(acceptObservation(state,input(),base+1000).accepted,false);
  assert.throws(() => acceptObservation(state,input(base+500,{sequence:1}),base+500),e=>e.status===429);
  state=acceptObservation(state,input(base+5000,{session:"b".repeat(32),sequence:0}),base+5000).state;
  assert.equal(acceptObservation(state,input(base+10000),base+10000).accepted,false);
  assert.equal(acceptObservation(state,input(base+4000,{session:"c".repeat(32)}),base+10000).accepted,false);
  assert.equal(state.observation.observedAt,iso(base+5000));
});
test("nearest-rank p95, timeout accounting and insufficient data", () => {
  assert.equal(measurements([]).status,"insufficient_data");
  const samples=Array.from({length:20},(_,i)=>({ms:i+1,outcome:"ok"}));
  assert.equal(measurements(samples).p95Ms,19);
  samples[0]={ms:2000,outcome:"timeout"}; samples[1]={ms:20,outcome:"error"};
  assert.equal(measurements(samples).errorRatio,.1);
  assert.equal(measurements(samples).timeouts,1);
  assert.equal(measurements(samples).status,"degraded");
});
test("real task degradation differs from probe health and robot impact is measured", () => {
  const data=input();
  data.samples=data.samples.map(x=>({...x,ms:x.robot==="robot-01"?950:20}));
  const state=feed(initialState(),base,{samples:data.samples});
  const view=snapshot(state,base);
  assert.equal(view.service.functionalProbe.state,"running");
  assert.equal(view.service.state,"degraded");
  assert.deepEqual(view.service.affectedRobots,["robot-01"]);
  assert.equal(view.robots[1].state,"running");
});
test("incident opens after new failing evidence and sustained fresh evidence closes it", () => {
  let state=initialState();
  for(let i=0;i<3;i++) {
    const t=base+i*5000;
    state=feed(state,t,{samples:input(t).samples.map(x=>({...x,ms:950}))});
    assert.equal(Object.keys(state.active).length,i<2?0:1);
  }
  const id=state.active["service-performance"].id;
  assert.equal(state.active["service-performance"].affected.length,5);
  state=feed(state,base+15000);
  assert.ok(state.active["service-performance"]);
  // Polling a single healthy snapshot does not manufacture sustained recovery.
  state=evaluateState(state,base+20000);
  state=evaluateState(state,base+25000);
  assert.ok(state.active["service-performance"]);
  state=feed(state,base+30000); state=feed(state,base+35000);
  assert.equal(Object.keys(state.active).length,0);
  assert.equal(state.closed[0].id,id);
  assert.equal(state.closed[0].state,"recovered");
});
test("stale telemetry is not a confirmed service stop; recovery requires new data", () => {
  let state=feed(initialState(),base);
  state=evaluateState(state,base+21000);
  let view=snapshot(state,base+21000);
  assert.equal(view.service.state,"unreachable");
  assert.equal(view.summary.healthyRobots,0);
  assert.equal(view.service.affectedRobots.length,0);
  assert.equal(view.incidents[0].category,"telemetry-gap");
  assert.equal(view.incidents[0].affected.length,0);
  state=feed(state,base+30000); state=feed(state,base+35000); state=feed(state,base+40000);
  assert.equal(state.closed[0].state,"recovered");
});
test("restart preserves original observation age and incident identity", () => {
  let state=feed(initialState(),base);
  state=evaluateState(JSON.parse(JSON.stringify(state)),base+61000);
  assert.equal(snapshot(state,base+61000).freshness.state,"expired");
  assert.ok(state.active["telemetry-gap"].id);
  const recent=feed(initialState(),base);
  const restartConfig={...DEFAULTS,requireReceivedAfter:base+1000};
  assert.equal(snapshot(recent,base+2000,restartConfig).service.state,"unreachable");
  assert.equal(snapshot(recent,base+2000,restartConfig).freshness.state,"unknown");
  const oldBuffer=acceptObservation(recent,input(base+500,{sequence:1}),base+2000,restartConfig).state;
  assert.equal(snapshot(oldBuffer,base+2000,restartConfig).freshness.state,"unknown");
  const newSource=acceptObservation(recent,input(base+5000),base+5000,restartConfig).state;
  assert.equal(snapshot(newSource,base+5000,restartConfig).freshness.state,"fresh");
});
test("retention caps closed records and active evidence without closing open incidents", () => {
  const config={...DEFAULTS,maxRecords:8,retentionMs:60000};
  let state=initialState();
  for(let i=0;i<24;i++) {
    const t=base+i*5000;
    state=feed(state,t,{samples:input(t).samples.map(x=>({...x,ms:950}))},config);
    state.events.push({at:iso(t),category:"service-performance",state:"open"});
  }
  state=evaluateState(state,base+120000,config);
  assert.ok(state.events.length+state.closed.length<=8);
  assert.equal(Object.keys(state.active).length,1);
  assert.ok(state.active["service-performance"].evidence.length<=20);
});
test("backwards clock jumps cannot create fresh evidence or lock out corrected observations", () => {
  let state=feed(initialState(),base);
  assert.equal(snapshot(state,base-10000).service.state,"unreachable");
  assert.equal(snapshot(state,base-10000).freshness.state,"unknown");
  state.goodStreak=2; state.gapGoodStreak=2;
  state=evaluateState(state,base-10000);
  assert.equal(state.goodStreak,0);
  assert.equal(state.gapGoodStreak,0);
  const corrected=acceptObservation(state,input(base-5000,{sequence:1}),base-5000);
  assert.equal(corrected.accepted,true);
  assert.equal(snapshot(corrected.state,base-5000).freshness.state,"fresh");
  assert.equal(acceptObservation(corrected.state,input(base-6000,{sequence:0}),base-4000).accepted,false);
});
test("relaxed settings cannot recover an incident that still fails its opening targets", () => {
  for (const kind of ["latency","errors"]) {
    let state=initialState();
    for(let i=0;i<3;i++){
      const t=base+i*5000, samples=input(t).samples.map((x,n)=>({...x,
        ms:kind==="latency"?950:20,outcome:kind==="errors"&&n<4?"error":"ok"}));
      state=feed(state,t,{samples});
    }
    const openingId=state.active["service-performance"].id;
    const relaxed={...DEFAULTS,latencyMs:1500,errorRatio:0.5};
    for(let i=3;i<6;i++){
      const t=base+i*5000,samples=input(t).samples.map((x,n)=>({...x,
        ms:kind==="latency"?950:20,outcome:kind==="errors"&&n<4?"error":"ok"}));
      state=feed(state,t,{samples},relaxed);
    }
    const incident=snapshot(state,base+25000,relaxed).incidents.find(x=>x.id===openingId);
    assert.equal(incident.state,"open");
    assert.equal(incident.recovery.healthyEvaluations,0);
    assert.equal(incident.evidence.at(-1).measurements.status,"degraded");
    for(let i=6;i<9;i++) state=feed(state,base+i*5000,{},relaxed);
    assert.ok(state.closed.some(x=>x.id===openingId&&x.state==="recovered"));
  }
});
test("overview and detail links are read-only, escaped, and explicit about simulation", () => {
  const state=feed(initialState(),base);
  const view=snapshot(state,base);
  const html=overview(view);
  assert.match(html,/#\/robots\/robot-01/); assert.match(html,/#\/services\/visual-inspection/);
  assert.match(html,/No incidents yet/);
  assert.match(html,/SIMULATED ROBOTS/);
  assert.match(detail(view,"robots","robot-01"),/specific to this robot/);
  assert.match(detail(view,"services",SERVICE),/Functional probe versus task outcome/);
  assert.match(detail(view,"incidents","missing"),/no longer available/);
  assert.equal(esc('<script>"x"</script>'),"&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
  assert.doesNotMatch(html,/<form|onclick=|<button[^>]+deploy/i);
  const stale=snapshot(state,base+21000);
  assert.match(detail(stale,"robots","robot-01"),/Last-known window result/);
  assert.match(detail(stale,"services",SERVICE),/Last-known probe/);
});
test("selected retained incident remains readable outside the twenty-item overview",()=>{
  const state=initialState();
  state.closed=Array.from({length:25},(_,i)=>({
    id:String(i).padStart(16,"0"),category:"service-performance",service:SERVICE,state:"recovered",
    detectedAt:iso(base),updatedAt:iso(base),recoveredAt:iso(base),
    targets:{latencyMs:500,errorRatio:.1,recoveryEvaluations:3},affected:[],evidence:[],
  }));
  assert.equal(snapshot(state,base).incidents.length,20);
  assert.equal(snapshot(state,base).incidents.some(x=>x.id==="0000000000000000"),false);
  const selected=snapshot(state,base,DEFAULTS,"0000000000000000");
  assert.equal(selected.incidents.length,21);
  assert.ok(selected.incidents.some(x=>x.id==="0000000000000000"));
});
