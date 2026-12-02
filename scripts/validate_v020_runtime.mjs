// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { httpStatus } from "./runtime-client.mjs";
const exec=promisify(execFile), root=fileURLToPath(new URL("../",import.meta.url));
const instance=process.env.ROBOSTEW_INSTANCE || "robostew-v020";
const port=Number(process.env.ROBOSTEW_PORT || 8080);
assert.match(instance,/^robostew-[a-z0-9-]+$/);
assert.ok(instance.length<=48&&Number.isInteger(port)&&port>=1024&&port<=65535);
const url="http://127.0.0.1:"+port;
const compose=["compose","--project-name",instance,"--file",root+"compose.yaml"];
async function command(args){return(await exec("docker",args,{cwd:root,env:process.env})).stdout;}
await command([...compose,"config","--quiet"]);
const ids=(await command([...compose,"ps","--status","running","--quiet"])).trim().split(/\s+/);
assert.equal(ids.length,5);
const containers=JSON.parse(await command(["inspect",...ids]));
async function ownedResource(kind,name) {
  const value=JSON.parse(await command([kind,"inspect",name]))[0];
  assert.equal(value.Labels["com.docker.compose.project"],instance,"resource ownership must match selected project");
  assert.equal(value.Labels["com.robostew.owned"],"true");
}
const checked=new Set();
for(const c of containers){
  assert.equal(c.Config.Labels["com.docker.compose.project"],instance);
  assert.equal(c.Config.User,"1000:1000"); assert.equal(c.HostConfig.Privileged,false);
  assert.equal(c.HostConfig.ReadonlyRootfs,true); assert.deepEqual(c.HostConfig.CapDrop,["ALL"]);
  assert.equal(c.State.Health.Status,"healthy");
  const service=c.Config.Labels["com.docker.compose.service"];
  const image=JSON.parse(await command(["image","inspect",c.Config.Image]))[0];
  assert.equal(image.Config.Labels["com.robostew.owned"],"true");
  assert.equal(image.Config.Labels["com.robostew.instance"],instance);
  assert.equal(image.Config.Labels["com.robostew.component"],service==="state-store"?"state-store":"control-plane");
  assert.equal(c.Config.Image,instance+(service==="state-store"?"/state-store:0.2.0":"/control-plane:0.2.0"));
  const bindings=c.HostConfig.PortBindings || {};
  if(service==="control-plane") assert.deepEqual(bindings,{"8080/tcp":[{HostIp:"127.0.0.1",HostPort:String(port)}]});
  else assert.equal(Object.keys(bindings).length,0);
  for(const mount of c.Mounts){
    assert.equal(mount.Type,"volume");
    assert.ok(mount.Name.startsWith(instance+"-"),"volume must belong to selected instance");
    if(!checked.has(mount.Name)){await ownedResource("volume",mount.Name);checked.add(mount.Name);}
    assert.ok(["/data","/run/robostew","/var/lib/robostew-collector"].includes(mount.Destination));
    if(mount.Destination==="/run/robostew") assert.equal(mount.RW,false);
  }
  for(const network of Object.keys(c.NetworkSettings.Networks)) {
    assert.ok(network.startsWith(instance+"-"),"network must belong to selected instance");
    if(!checked.has(network)){await ownedResource("network",network);checked.add(network);}
  }
}
console.log("PASS five healthy unprivileged services, scoped volumes, private intake, and loopback publication");
await command([...compose,"exec","-T","control-plane","node","-e",
  "require('node:assert/strict').equal(process.config.variables.openssl_quic,false)"]);
console.log("PASS embedded Node OpenSSL QUIC support is disabled in the validated build");
for(const [path,expected]of[
  ["/healthz",200],["/api/snapshot",200],["/api/robots/robot-01",200],
  ["/api/services/visual-inspection",200],["/api/robots/missing",404],
  ["/observations",404],["/api/demo/run",404],
]){
  const response=await fetch(url+path);
  assert.equal(response.status,expected,path);
  assert.equal(response.headers.get("x-frame-options"),"DENY");
  assert.match(response.headers.get("content-security-policy"),/default-src 'self'/);
  const body=await response.text();
  assert.doesNotMatch(body,/collector-token|\/Users\/|\/home\/|private_key|rawException|ssh /i);
}
for(const [options,expected]of[
  [{method:"POST"},405],[{headers:{Origin:"https://untrusted.invalid"}},403],
  [{headers:{Host:"untrusted.invalid"}},403],
]){
  assert.equal(await httpStatus(url+"/api/snapshot",options),expected);
}
console.log("PASS read-only API, detail responses, security headers, origin/host protections, and privacy checks");
const result=await exec("docker",[...compose,"exec","-T","control-plane","node","--test","local/tests/intake.integration.mjs"],{cwd:root,env:process.env});
console.log(result.stdout);
console.log("PASS local runtime contract. Run validate_v020_scenarios.mjs separately for timed fault/recovery evidence.");
