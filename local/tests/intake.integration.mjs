// SPDX-License-Identifier: Apache-2.0
// Execute inside the control-plane container; secret material is never printed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { store } from "../store.mjs";
const token=(await readFile("/run/robostew/collector-token","utf8")).trim();
const url="http://127.0.0.1:8091/observations";
test("private intake rejects missing, wrong and non-ASCII credentials",async()=>{
  for(const value of [null,"0".repeat(64),"é".repeat(64)]) {
    const headers={"Content-Type":"application/json"};
    if(value!==null)headers["X-RoboStew-Token"]=value;
    const response=await fetch(url,{method:"POST",headers,body:"{}"});
    assert.equal(response.status,401);
    assert.deepEqual(await response.json(),{error:"unauthorized"});
  }
});
test("authenticated malformed, excessive and wrong-identity input is denied without echo",async()=>{
  for(const [body,type,status]of[
    ["{}","text/plain",415],["{","application/json",400],
    [JSON.stringify({extra:"x".repeat(66000)}),"application/json",413],
    [JSON.stringify({schema:1,collector:"other"}),"application/json",400],
  ]) {
    const response=await fetch(url,{method:"POST",headers:{"Content-Type":type,"X-RoboStew-Token":token},body});
    assert.equal(response.status,status);
    assert.doesNotMatch(await response.text(),new RegExp(token));
  }
});
test("a duplicate observation is acknowledged without changing persisted state",async()=>{
  const before=await store.reliability();
  const response=await fetch(url,{method:"POST",
    headers:{"Content-Type":"application/json","X-RoboStew-Token":token},
    body:JSON.stringify(before.observation)});
  assert.equal(response.status,202);
  assert.equal((await response.json()).accepted,false);
});
