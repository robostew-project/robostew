// SPDX-License-Identifier: Apache-2.0
// Destructive only to a fresh, explicitly disposable acceptance instance.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
const exec=promisify(execFile),root=fileURLToPath(new URL("../",import.meta.url));
const instance=process.env.ROBOSTEW_INSTANCE||"robostew-acceptance-lifecycle";
const port=Number(process.env.ROBOSTEW_PORT||8084),url="http://127.0.0.1:"+port;
assert.match(instance,/^robostew-acceptance-[a-z0-9-]+$/);
assert.ok(instance.length<=48&&Number.isInteger(port)&&port>=1024&&port<=65535);
const env={...process.env,ROBOSTEW_INSTANCE:instance,ROBOSTEW_PORT:String(port)};
const compose=["compose","--project-name",instance,"--file",root+"compose.yaml"];
const run=async(file,args=[],options={})=>(await exec(file,args,{cwd:root,env,maxBuffer:4e6,...options})).stdout;
const docker=(...args)=>run("docker",args);
const launch=(...args)=>run(root+"robostew",args,{timeout:180000});
async function absent() {
  assert.equal((await docker("ps","-aq","--filter","label=com.docker.compose.project="+instance)).trim(),"");
  for(const kind of ["volume","network"])
    assert.equal((await docker(kind,"ls","-q","--filter","label=com.docker.compose.project="+instance)).trim(),"");
}
await absent();
try {await docker("image","inspect",instance+"/control-plane:0.2.0");throw new Error("disposable_image_already_exists");}
catch(e){if(e.message==="disposable_image_already_exists")throw e;}
const fixture=createServer((req,res)=>res.end("unrelated-port-owner"));
await new Promise((resolve,reject)=>fixture.once("error",reject).listen(port,"127.0.0.1",resolve));
const checks=[];
try{
  await assert.rejects(launch("start"),e=>/Port is occupied/.test(e.stderr));
  assert.equal(await(await fetch(url)).text(),"unrelated-port-owner");
  await absent();checks.push("occupied port refused before resource creation; owner preserved");
} finally {await new Promise(resolve=>fixture.close(resolve));}
const sentinel=instance+"-sentinel";
assert.equal((await docker("volume","ls","-q","--filter","name=^"+sentinel+"$")).trim(),"");
await docker("volume","create","--label","com.robostew.acceptance=true",sentinel);
let started=false;
try {
  const begin=performance.now();await launch("start");started=true;
  const initialStartSeconds=Number(((performance.now()-begin)/1000).toFixed(2));
  await run("node",["scripts/validate_v020_runtime.mjs"],{timeout:60000});
  const ids=async()=>(await docker(...compose,"ps","--status","running","-q")).trim().split(/\s+/);
  assert.equal((await ids()).length,5);
  const credential=()=>docker(...compose,"exec","-T","control-plane","node","-e",
    "const f=require('fs'),c=require('crypto');console.log(c.createHash('sha256').update(f.readFileSync('/run/robostew/collector-token')).digest('hex'))");
  const beforeCredential=await credential();
  const beforeVolumes=await docker("volume","ls","-q","--filter","label=com.docker.compose.project="+instance);
  await launch("start");assert.equal((await ids()).length,5);
  assert.equal(await credential(),beforeCredential);
  assert.equal(await docker("volume","ls","-q","--filter","label=com.docker.compose.project="+instance),beforeVolumes);
  checks.push("repeated start retains exactly five services, volume identity and credential");
  await assert.rejects(run(root+"robostew",["status"],{env:{...env,ROBOSTEW_INSTANCE:instance+"-wrong"}}),
    e=>/Selected instance is not running/.test(e.stderr));
  checks.push("status refuses wrong instance on a live port");
  const scenarioOutput=await run("node",["scripts/validate_v020_scenarios.mjs"],{timeout:420000});
  const scenarioReport=JSON.parse(scenarioOutput.slice(scenarioOutput.lastIndexOf('\n{\n')+1));
  const view=await(await fetch(url+"/api/snapshot")).json();
  const history=view.incidents.map(x=>x.id);assert.ok(history.length>=3);
  await run("node",["scripts/validate_collector_restart.mjs"],{timeout:180000});
  checks.push("full functional/negative scenarios and durable collector restart");
  await docker(...compose,"stop","state-store");
  assert.equal((await fetch(url+"/api/snapshot")).status,503);
  await docker(...compose,"start","state-store");
  for(let i=0;i<50;i++){
    if((await fetch(url+"/api/snapshot")).ok)break;
    await delay(1000);
  }
  assert.equal((await fetch(url+"/api/snapshot")).status,200);
  checks.push("state-store outage fails closed and AOF reload succeeds");
  await launch("stop");
  assert.equal((await docker(...compose,"ps","--status","running","-q")).trim(),"");
  await launch("start");assert.equal((await ids()).length,5);
  checks.push("stop/start restores five services");
  await launch("uninstall");
  assert.equal((await docker("ps","-aq","--filter","label=com.docker.compose.project="+instance)).trim(),"");
  assert.equal(await docker("volume","ls","-q","--filter","label=com.docker.compose.project="+instance),beforeVolumes);
  await launch("start");
  assert.equal(await credential(),beforeCredential);
  const restored=await(await fetch(url+"/api/snapshot")).json();
  for(const id of history)assert.ok(restored.incidents.some(x=>x.id===id),"retained incident lost");
  checks.push("uninstall/reinstall preserves credentials, volumes and incident history");
  await launch("uninstall","--purge");started=false;
  await absent();
  await assert.rejects(docker("image","inspect",instance+"/control-plane:0.2.0"));
  await assert.rejects(docker("image","inspect",instance+"/state-store:0.2.0"));
  assert.equal((await docker("volume","inspect",sentinel,"--format",'{{index .Labels "com.robostew.acceptance"}}')).trim(),"true");
  checks.push("purge removed only disposable instance; unrelated sentinel preserved");
  const sourceCommit=(await run("git",["rev-parse","HEAD"])).trim();
  console.log(JSON.stringify({status:"passed",sourceCommit,initialStartSeconds,
    cache:process.env.BUILDX_BUILDER?"isolated empty builder on first start":"base images/build cache available",
    scenarios:scenarioReport.checks,checks},null,2));
} finally {
  if(started)await launch("uninstall","--purge").catch(()=>{});
  const owned=(await docker("volume","inspect",sentinel,"--format",'{{index .Labels "com.robostew.acceptance"}}')).trim();
  if(owned==="true")await docker("volume","rm",sentinel);
}
