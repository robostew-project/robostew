// SPDX-License-Identifier: Apache-2.0
// Host-only bounded lab test. Does not print journal frames or credentials.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
const exec=promisify(execFile),root=fileURLToPath(new URL("../",import.meta.url));
const instance=process.env.ROBOSTEW_INSTANCE || "robostew-v020";
const port=Number(process.env.ROBOSTEW_PORT || 8080);
assert.match(instance,/^robostew-[a-z0-9-]+$/);
assert.ok(instance.length<=48&&Number.isInteger(port)&&port>=1024&&port<=65535);
const response=await fetch("http://127.0.0.1:"+port+"/api/snapshot");
assert.equal((await response.json()).version,"0.2.0");
async function scenario(mode) {
  await exec(root+"robostew",["scenario",mode,"100"],{cwd:root,env:process.env,timeout:20000});
}
async function counters() {
  const result=await exec("docker",["compose","--project-name",instance,"--file",root+"compose.yaml",
    "exec","-T","collector","node","-e",
    "import('node:fs/promises').then(f=>f.readFile('/var/lib/robostew-collector/journal.json','utf8')).then(JSON.parse).then(x=>console.log(JSON.stringify({queued:x.queue.length,dropped:x.dropped})))"],
    {cwd:root,env:process.env,timeout:10000});
  return JSON.parse(result.stdout);
}
try {
  await scenario("telemetry-loss");
  let before;
  for(let i=0;i<32;i++){
    const value=await counters();
    if(value.queued>=2&&value.dropped>=1){before=value;break;}
    await delay(2500);
  }
  assert.ok(before,"bounded overflow/expiry must be accounted before restart");
  assert.ok(before.queued<=12);
  await exec("docker",["compose","--project-name",instance,"--file",root+"compose.yaml","restart","collector"],
    {cwd:root,env:process.env,timeout:30000});
  let after;
  for(let i=0;i<10;i++){
    try {after=await counters();break;}catch {await delay(1000);}
  }
  assert.ok(after&&after.dropped>=before.dropped,"loss counter must not reset at restart");
  assert.ok(after.queued<=12);
  console.log("PASS durable collector restart "+JSON.stringify({before,after}));
} finally {await scenario("healthy");}
