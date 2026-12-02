// SPDX-License-Identifier: Apache-2.0
import { readFile, open, rename, stat } from "node:fs/promises";
import { validateObservation } from "./reliability.mjs";
export function trimJournal(state, now = Date.now()) {
  const previous = state.queue.length;
  state.queue = state.queue.filter(frame=>{
    const at=Date.parse(frame?.observedAt);
    return !Number.isFinite(at) || (now-at<=60000 && at-now<=5000);
  }).slice(-12);
  state.dropped = Math.min(1e9,state.dropped+previous-state.queue.length);
  return state;
}
export function discardBatch(state, failed = false) {
  state.queue.shift();
  if (failed) state.dropped = Math.min(1e9, state.dropped + 1);
}
export async function loadJournal(file, now = Date.now()) {
  try {
    if ((await stat(file)).size > 1048576) throw new Error("invalid_journal");
    const raw = JSON.parse(await readFile(file,"utf8"));
    if (raw.schema !== 1 || !Array.isArray(raw.queue) || raw.queue.length > 12 ||
        !Number.isInteger(raw.dropped) || raw.dropped < 0 || raw.dropped > 1e9)
      throw new Error("invalid_journal");
    const queue=raw.queue.map(x=>validateObservation(x,Date.parse(x?.observedAt)));
    return trimJournal({schema:1,queue,dropped:raw.dropped},now);
  } catch(error) {
    if(error.code === "ENOENT") return {schema:1,queue:[],dropped:0};
    throw new Error("collector_journal_invalid");
  }
}
export async function saveJournal(file,state,now=Date.now()) {
  if(!Array.isArray(state.queue) || !Number.isInteger(state.dropped) ||
      state.dropped<0 || state.dropped>1e9) throw new Error("collector_journal_invalid");
  state.queue=state.queue.map(x=>validateObservation(x,Date.parse(x?.observedAt)));
  trimJournal(state,now);
  const data = JSON.stringify({schema:1,queue:state.queue,dropped:state.dropped});
  if(Buffer.byteLength(data)>1048576) throw new Error("collector_journal_full");
  const handle=await open(file+".next","w",0o600);
  try { await handle.writeFile(data); await handle.sync(); } finally { await handle.close(); }
  await rename(file+".next",file);
}
