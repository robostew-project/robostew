// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { serve, json, readBody } from "../http.mjs";
import { settings } from "../settings.mjs";
test("HTTP boundary rejects wrong types, malformed JSON, oversized input and hides errors", async context => {
  const server=serve(async(req,res,path)=>{
    if(path==="/failure") throw new Error("hidden-private-detail");
    const input=await readBody(req,50);
    json(res,200,{accepted:typeof input==="object"});
  },0,"127.0.0.1");
  await once(server,"listening");
  context.after(()=>{server.closeAllConnections();server.close();});
  const url="http://127.0.0.1:"+server.address().port;
  for(const [body,type,status]of[
    ["{}","application/json",200],["{}","text/plain",415],
    ["{","application/json",400],[JSON.stringify({data:"x".repeat(60)}),"application/json",413],
  ]) {
    const result=await fetch(url,{method:"POST",headers:{"Content-Type":type},body});
    assert.equal(result.status,status);
    assert.equal(result.headers.get("x-frame-options"),"DENY");
    assert.doesNotMatch(await result.text(),/hidden-private-detail/);
  }
  const result=await fetch(url+"/failure");
  assert.equal(result.status,503); assert.deepEqual(await result.json(),{error:"service_unavailable"});
});
test("local configuration values are bounded and validated",()=>{
  assert.equal(settings().latencyMs,500);
  assert.equal(settings({ROBOSTEW_LATENCY_MS:"700"}).latencyMs,700);
  for(const value of ["", "NaN","Infinity","0","1501"])
    assert.throws(()=>settings({ROBOSTEW_LATENCY_MS:value}));
  assert.throws(()=>settings({ROBOSTEW_ERROR_RATIO:"0.8"}));
});
