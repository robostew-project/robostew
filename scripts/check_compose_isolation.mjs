// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
const exec=promisify(execFile), root=fileURLToPath(new URL("../",import.meta.url));
const names=[];
for(const project of ["robostew-isolation-a","robostew-isolation-b"]) {
  const {stdout}=await exec("docker",["compose","--project-name",project,"--file",root+"compose.yaml","config","--format","json"],
    {env:{...process.env,ROBOSTEW_INSTANCE:"robostew-v020"}});
  const config=JSON.parse(stdout);
  assert.equal(config.name,project);
  for(const [service,value]of Object.entries(config.services))
    assert.equal(value.image,project+(service==="state-store"?"/state-store:0.2.0":"/control-plane:0.2.0"));
  const resources=[...Object.values(config.networks),...Object.values(config.volumes)].map(x=>x.name);
  for(const resource of resources) assert.ok(resource.startsWith(project+"-"),"resource escaped selected project");
  names.push(resources);
}
assert.equal(names[0].filter(x=>names[1].includes(x)).length,0);
console.log("PASS direct Compose project overrides cannot share network/volume names");
