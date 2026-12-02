// SPDX-License-Identifier: Apache-2.0
// Controller contract tests with a small DOM double, not a browser-engine test.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { overview, detail } from "../public/view.mjs";
import { initialState, acceptObservation, evaluateState, snapshot, ROBOTS, iso } from "../reliability.mjs";
const now=Date.now();
const observation={schema:1,collector:"demo-collector",service:"visual-inspection",session:"a".repeat(32),
  sequence:1,observedAt:iso(now),simulated:true,probe:"running",dropped:0,
  samples:ROBOTS.flatMap((r,n)=>Array.from({length:4},(_,i)=>({robot:r.id,seq:n*4+i,at:iso(now-1000),ms:20,outcome:"ok"})))};
const healthy=snapshot(evaluateState(acceptObservation(initialState(),observation,now).state,now),now);
async function harness(hash="#/") {
  let html="",writes=0,elements=[],reply={status:200,view:healthy};
  const document={activeElement:null,addEventListener:(name,fn)=>listeners[name]=fn};
  function element(id,href=null,focusKey=null) { return {id,href,hash:href,getAttribute:name=>name==="href"?href:name==="data-focus-key"?focusKey:null,
    focus(){document.activeElement=this;},closest(){return this;},classList:{contains:()=>false}}; }
  const content={id:"content",contains:e=>e===content||elements.includes(e),
    querySelectorAll:()=>elements.filter(x=>x.href),focus(){document.activeElement=content;},
    scrollIntoView(){}};
  Object.defineProperty(content,"innerHTML",{get:()=>html,set(value){
    if(content.contains(document.activeElement))document.activeElement=null;
    html=value;writes++;elements=[];
    if(value.includes('id="detail-title"'))elements.push(element("detail-title"));
    for(const m of value.matchAll(/<a[^>]*href="([^"]+)"[^>]*>/g))elements.push(element("",m[1],m[0].match(/data-focus-key="([^"]+)"/)?.[1]));
  }});
  const classes=new Set(),status={textContent:""},updated={textContent:""};
  const orb={classList:{add:x=>classes.add(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)}};
  document.getElementById=id=>({content,"overall-state":status,"last-updated":updated,"overall-orb":orb}[id]||elements.find(x=>x.id===id));
  const listeners={},location={hash},window={scrollY:0,scrollTo(){},addEventListener:(name,fn)=>listeners[name]=fn};
  const context=vm.createContext({document,window,location,overview,detail,AbortSignal,setInterval(){},
    fetch:async()=>{const r=reply;if(r.pending)await r.pending;if(r.error)throw new Error("offline");return {status:r.status,ok:r.status===200,json:async()=>r.view};}});
  const source=(await readFile(new URL("../public/app.js",import.meta.url),"utf8"))
    .replace('import { overview, detail } from "./view.mjs";',"")
    .replace("refresh();\nsetInterval","setInterval");
  vm.runInContext(source+"\nthis.controller={refresh,route};",context);
  return {content,status,updated,location,classes,listeners,document,
    refresh:nav=>context.controller.refresh(nav),setReply:r=>reply=r,
    writes:()=>writes,links:()=>elements.filter(x=>x.href)};
}
test("API failures clear current-age claims and preserve focused return link across polls",async()=>{
  const h=await harness();await h.refresh();assert.equal(h.status.textContent,"running");
  h.setReply({error:true});await h.refresh();
  assert.equal(h.status.textContent,"unreachable");assert.match(h.updated.textContent,/unavailable/);
  assert.match(h.content.innerHTML,/role="alert"/);
  const link=h.links()[0];link.focus();const writes=h.writes();
  await h.refresh();await h.refresh();
  assert.equal(h.writes(),writes);assert.equal(h.document.activeElement,link);
  h.setReply({status:200,view:healthy});await h.refresh();
  assert.equal(h.status.textContent,"running");assert.doesNotMatch(h.content.innerHTML,/role="alert"/);
});
test("initial offline and 404 views do not flicker loading or detach focus on retries",async()=>{
  for(const reply of [{error:true},{status:404}]) {
    const h=await harness("#/robots/missing");h.setReply(reply);await h.refresh(true);
    assert.equal(h.document.activeElement.id,"detail-title");
    h.links()[0].focus();const focused=h.document.activeElement,writes=h.writes();
    await h.refresh();await h.refresh();assert.equal(h.writes(),writes);
    assert.equal(h.document.activeElement,focused);
  }
});
test("unknown routes clear health and preserve keyboard focus without fetching",async()=>{
  const h=await harness("#/unknown");await h.refresh(true);
  assert.equal(h.status.textContent,"Evidence unavailable");assert.ok(h.classes.has("degraded"));
  h.links()[0].focus();const link=h.document.activeElement,writes=h.writes();
  await h.refresh();assert.equal(h.writes(),writes);assert.equal(h.document.activeElement,link);
});
test("selected detail and dependency focus survive refreshed coherent snapshots",async()=>{
  const h=await harness("#/robots/robot-01");await h.refresh(true);
  assert.equal(h.document.activeElement.id,"detail-title");
  const link=h.links().find(x=>x.href==="#/services/visual-inspection");link.focus();
  await h.refresh();assert.equal(h.location.hash,"#/robots/robot-01");
  assert.equal(h.document.activeElement.getAttribute("href"),link.href);
  assert.match(h.content.innerHTML,/specific to this robot/);
});
test("skip navigation preserves entity selection and focuses the evidence region",async()=>{
  const h=await harness("#/robots/robot-01");await h.refresh();
  let prevented=false;
  h.listeners.click({target:{closest:()=>({classList:{contains:()=>true}})},preventDefault(){prevented=true;}});
  assert.ok(prevented);assert.equal(h.location.hash,"#/robots/robot-01");assert.equal(h.document.activeElement,h.content);
});
test("stale and insufficient evidence are not rendered as current healthy outcomes",async()=>{
  const h=await harness();
  const stale={...healthy,state:"unreachable",freshness:{state:"expired",ageSeconds:61}};
  h.setReply({status:200,view:stale});await h.refresh();
  assert.equal(h.status.textContent,"unreachable");assert.match(h.content.innerHTML,/Last-known/);
  h.setReply({status:200,view:snapshot(initialState(),now)});await h.refresh();
  assert.equal(h.status.textContent,"unreachable");assert.match(h.content.innerHTML,/No observations yet/);
  assert.match(h.content.innerHTML,/No incidents yet/);
});
test("a late response cannot replace a newer navigation and loading stays explicit",async()=>{
  const h=await harness();let release;
  h.setReply({status:200,view:healthy,pending:new Promise(resolve=>release=resolve)});
  const slow=h.refresh();assert.match(h.content.innerHTML,/Loading evidence/);
  h.location.hash="#/robots/robot-02";h.setReply({status:200,view:healthy});
  await h.refresh(true);assert.match(h.content.innerHTML,/Picker 02/);
  release();await slow;assert.match(h.content.innerHTML,/Picker 02/);
  assert.equal(h.location.hash,"#/robots/robot-02");
});
test("non-success API responses never retain a green health claim",async()=>{
  for(const status of [403,429,500,503]){
    const h=await harness();await h.refresh();h.setReply({status});await h.refresh();
    assert.equal(h.status.textContent,"unreachable");assert.ok(h.classes.has("degraded"));
    assert.match(h.updated.textContent,/unavailable/);
  }
});
test("duplicate robot links retain their semantic group across refresh",async()=>{
  const h=await harness("#/services/visual-inspection");
  const affected={...healthy,service:{...healthy.service,affectedRobots:["robot-01"]}};
  h.setReply({status:200,view:affected});await h.refresh();
  const links=h.links().filter(x=>x.href==="#/robots/robot-01");assert.equal(links.length,2);
  links[1].focus();await h.refresh();
  assert.equal(h.document.activeElement.getAttribute("data-focus-key"),"service-declared:robot-01");
  h.setReply({status:200,view:healthy});await h.refresh();
  assert.equal(h.document.activeElement.getAttribute("data-focus-key"),"service-declared:robot-01");
});
