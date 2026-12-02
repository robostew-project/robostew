// SPDX-License-Identifier: Apache-2.0
// Host-only live validation: targets only the selected, explicitly local demo.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { httpStatus } from "./runtime-client.mjs";
const exec = promisify(execFile);
const root = fileURLToPath(new URL("../",import.meta.url));
const port = Number(process.env.ROBOSTEW_PORT || 8080);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("invalid_port");
const url = "http://127.0.0.1:" + port;
const report = [];
async function snapshot() {
  const response = await fetch(url+"/api/snapshot",{signal:AbortSignal.timeout(3000)});
  assert.equal(response.status,200);
  const view = await response.json();
  assert.equal(view.version,"0.2.0","refuse to manipulate a different application");
  return view;
}
async function scenario(mode) {
  await exec(root+"robostew",["scenario",mode,"100"],{cwd:root,env:process.env,timeout:15000});
}
async function until(label,predicate,maxSeconds=90) {
  const started=Date.now();
  while (Date.now()-started<maxSeconds*1000) {
    const view=await snapshot();
    if(predicate(view)) {
      const record={check:label,elapsedSeconds:Math.round((Date.now()-started)/1000),
        state:view.state,freshness:view.freshness.state,p95Ms:view.service.metrics.p95Ms,
        errorRatio:view.service.metrics.errorRatio,affected:view.service.affectedRobots.length,
        openIncidents:view.summary.openIncidents};
      report.push(record); console.log("PASS "+JSON.stringify(record)); return view;
    }
    await delay(2500);
  }
  throw new Error("timed_out: "+label);
}
await snapshot();
try {
  await scenario("healthy");
  await until("healthy task traffic",v=>v.state==="running"&&v.freshness.state==="fresh");
  for(const mode of ["slow","errors"]) {
    await scenario(mode);
    const failing=await until(mode+" produces measured incident",v=>
      v.service.functionalProbe.state==="running"&&v.service.affectedRobots.length===5&&
      v.incidents.some(x=>x.category==="service-performance"&&x.state==="open")&&
      (mode==="slow"?v.service.metrics.p95Ms>500:v.service.metrics.errors>0));
    const incident=failing.incidents.find(x=>x.category==="service-performance"&&x.state==="open");
    for(const path of ["/api/robots/robot-01","/api/services/visual-inspection","/api/incidents/"+incident.id]) {
      const response=await fetch(url+path); assert.equal(response.status,200);
      assert.ok((await response.json()).selection);
    }
    await scenario("healthy");
    await until(mode+" sustained recovery",v=>v.incidents.some(x=>x.id===incident.id&&x.state==="recovered"));
  }
  await scenario("telemetry-loss");
  const stale=await until("telemetry becomes stale, not stopped",v=>
    v.freshness.state==="stale"&&v.state==="unreachable"&&v.summary.healthyRobots===0&&
    v.incidents.some(x=>x.category==="telemetry-gap"&&x.state==="open"));
  assert.equal(stale.service.affectedRobots.length,0);
  const gap=stale.incidents.find(x=>x.category==="telemetry-gap"&&x.state==="open");
  assert.equal(gap.affected.length,0);
  const [a] = await exec("docker",["compose","exec","-T","clients","node","-e",
    "fetch('http://127.0.0.1:8090/observations').then(r=>r.json()).then(x=>console.log(JSON.stringify({at:x.observedAt,count:x.samples.length})))"],
    {cwd:root,env:process.env,timeout:10000}).then(x=>[JSON.parse(x.stdout)]);
  assert.ok(a.count>0);
  assert.ok(Date.parse(a.at)>Date.parse(stale.observedAt),"tasks continue while collection delivery is paused");
  await until("telemetry expires without claiming a service stop",v=>v.freshness.state==="expired"&&v.state==="unreachable");
  await scenario("healthy");
  await until("fresh evidence restores telemetry incident",v=>v.state==="running"&&v.freshness.state==="fresh"&&
    v.incidents.some(x=>x.id===gap.id&&x.state==="recovered"),110);
  for(const [path,options,status]of[
    ["/api/robots/not-present",{},404],
    ["/api/snapshot",{method:"POST"},405],
    ["/api/snapshot",{headers:{Origin:"https://untrusted.invalid"}},403],
    ["/api/snapshot",{headers:{Host:"untrusted.invalid"}},403],
  ]) assert.equal(await httpStatus(url+path,options),status);
  const metrics=await (await fetch(url+"/metrics")).text();
  assert.match(metrics,/robostew_evidence_fresh 1/);
  console.log("PASS public read-only, origin/host boundary, detail APIs, and metrics");
  console.log(JSON.stringify({status:"passed",checks:report},null,2));
} finally { await scenario("healthy"); }
