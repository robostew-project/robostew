// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadJournal,saveJournal,trimJournal,discardBatch } from "../collector-journal.mjs";
import { iso,sourceWindow } from "../reliability.mjs";
const base=Date.parse("2026-12-01T12:00:00Z");
const frame=(at=base)=>({schema:1,collector:"demo-collector",service:"visual-inspection",
  session:"a".repeat(32),sequence:0,observedAt:iso(at),simulated:true,probe:"running",dropped:0,
  samples:[{robot:"robot-01",seq:1,at:iso(at-1000),ms:20,outcome:"ok"}]});
async function file(context) {
  const directory=await mkdtemp(join(tmpdir(),"robostew-journal-"));
  context.after(()=>rm(directory,{recursive:true,force:true}));
  return join(directory,"journal.json");
}
test("collector overflow, expiry and rejected-frame losses are visible",()=>{
  const state={queue:Array.from({length:15},(_,i)=>frame(base+i)),dropped:3};
  trimJournal(state,base+20);
  assert.equal(state.queue.length,12); assert.equal(state.dropped,6);
  discardBatch(state,true); assert.equal(state.dropped,7);
  discardBatch(state,false); assert.equal(state.dropped,7);
  trimJournal(state,base+70000);
  assert.equal(state.queue.length,0); assert.equal(state.dropped,17);
});
test("collector journal is projected, permission-restricted and survives reload",async context=>{
  const target=await file(context);
  const item=frame(); item.extra="hidden"; item.samples[0].privateField="hidden";
  const state={schema:1,queue:[item],dropped:9,extra:"hidden"};
  await saveJournal(target,state,base);
  assert.doesNotMatch(await readFile(target,"utf8"),/hidden|privateField|extra/);
  assert.equal((await stat(target)).mode&0o777,0o600);
  const restored=await loadJournal(target,base+1000);
  assert.equal(restored.dropped,9); assert.equal(restored.queue.length,1);
  assert.equal(restored.queue[0].session,"a".repeat(32));
  discardBatch(restored,true); await saveJournal(target,restored,base+1000);
  assert.equal((await loadJournal(target,base+2000)).dropped,10);
});
test("clock rollback counts future saved frames without blocking fresh collection",async context=>{
  const target=await file(context);
  await saveJournal(target,{schema:1,queue:[frame()],dropped:1},base);
  const restored=await loadJournal(target,base-10000);
  assert.equal(restored.queue.length,0); assert.equal(restored.dropped,2);
  restored.queue.push(frame(base-10000));
  await saveJournal(target,restored,base-10000);
  assert.equal((await loadJournal(target,base-9000)).queue.length,1);
});
test("expired records count as loss but malformed and corrupt journals fail closed",async context=>{
  const target=await file(context);
  assert.equal((await loadJournal(target,base)).dropped,0);
  await saveJournal(target,{schema:1,queue:[frame()],dropped:1},base);
  assert.equal((await loadJournal(target,base+60001)).dropped,2);
  for(const value of ["{",JSON.stringify({schema:1,queue:[{...frame(),collector:"other"}],dropped:0}),
    JSON.stringify({schema:1,queue:[{...frame(base-70000),collector:"other"}],dropped:0}),
    JSON.stringify({schema:1,queue:[],dropped:-1}),"x".repeat(1048577)]) {
    await writeFile(target,value);
    await assert.rejects(loadJournal(target,base),/collector_journal_invalid/);
  }
});
test("producer drops future and expired samples after clock changes",()=>{
  const samples=[{at:iso(base-60000)},{at:iso(base-1000)},{at:iso(base+1000)}];
  assert.equal(sourceWindow(samples,base).length,2);
  assert.equal(sourceWindow(samples,base-10000).length,0);
  assert.equal(sourceWindow([...samples,{at:iso(base-10001)}],base-10000).length,1);
});
