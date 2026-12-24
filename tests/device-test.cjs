'use strict';
// Проверка штатного меню и полного маршрута серии на синтетических часах.
const assert=require('node:assert/strict');
const {resolveObjectURL}=require('node:buffer');
const {setup,scripts}=require('./mesh-lab.cjs');
const bundle=scripts('Led_Rev_05.06f.html');
const fallback=process.argv.includes('--no-bitmap'),paired=process.argv.includes('--pair');
function lab(search='?test=honor10',hash='#perf'){
 const saved=new Map([['led.graphics.v1','full'],['led.pace.v1','turbo'],['led.difficulty.v1','rookie'],
   ['led.view.v36','{"active":"end"}'],['led.team.red.v1','press']]);
 const writes=[],listeners={};
 const win={requestAnimationFrame:()=>1,addEventListener:(k,cb)=>(listeners[k]??=[]).push(cb)};
 class OffscreenCanvas{
  constructor(){
   const canvas=x.doc.createElement('canvas');
   canvas.transferToImageBitmap=OffscreenCanvas.prototype.transferToImageBitmap;return canvas
  }
  transferToImageBitmap(){
   if(fallback)throw Error('unsupported');
   assert.equal(win.made,win.closed);win.made++;
   const image=x.doc.createElement('canvas');image.width=this.width;image.height=this.height;
   image.close=()=>win.closed++;return image
  }
 }
 win.made=win.closed=0;
 const x=setup('mobile','base','game',bundle,{
  globalThis:{Math,location:{search,hash}},setTimeout(){},
  localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>writes.push([k,v])},
  window:win,OffscreenCanvas
 });
 return {...x,win,writes,listeners}
}
async function test(){
 for(const [search,hash] of [['?test=honor10',''],['?quality=120&transfer=bitmap','#perf'],['?test=other','#perf']]){
  const {g}=lab(search,hash);assert.equal(g.view.screen,'home');assert.equal(g.main.deviceTest,undefined);
  assert.equal(g.quality.choice,search.startsWith('?quality=')?'120':'full')
 }
 const high=lab('?quality=120','');
 assert.equal(high.g.quality.choice,'120');assert.equal(high.g.main.perf,undefined);
 assert.ok(!high.writes.some(([key])=>key==='led.graphics.v1'));
 const quick=lab('?quality=60','');
 assert.equal(quick.g.quality.choice,'60');assert.equal(quick.g.view.screen,'home');
 assert.equal(quick.g.main.perf,undefined);
 assert.ok(!quick.writes.some(([key])=>key==='led.graphics.v1'));
 const {g,doc,win,writes,listeners}=lab(),{ui,view:v,state:s,main:{deviceTest:test,perf}}=g;
 assert.equal(v.screen,'deviceTest');
 const buttons=[],panel=doc.getElementById('panel'),link={click(){}};
 panel.lastChild.append=b=>buttons.push(b);
 Object.defineProperty(panel,'innerHTML',{set(html){buttons.length=0;this.html=html},get(){return this.html}});
 const trace=require('./gl-trace.cjs')(doc),create=doc.createElement;
 doc.createElement=tag=>tag==='a'?link:create(tag);
 test.menu();g.controls.device('touch');
 function click(text){
  const button=buttons.find(b=>b.innerHTML.includes(text));assert.ok(button,text);button.onclick()
 }
 async function save(){
  click('Сохранить JSON');const data=JSON.parse(await resolveObjectURL(link.href).text());
  URL.revokeObjectURL(link.href);return data
 }
 let time=0;
 const frame=ms=>win.gameFrame(time+=ms);
 const paint=g.camera.render,frames={},arena={},players={},sheets=new Set();
 const wrap=(owner,name,counts)=>{
  const prior=owner[name];
  owner[name]=(...args)=>{
   const {id}=test.current;
   counts[id]=(counts[id]||0)+1;
   return prior(...args)
  }
 };
 wrap(g.scene,'drawIceAndMarkings',arena);wrap(g.actors,'draw',players);
 // Время виртуальное. Все такты настоящие. Рисуем выборочные кадры каждого режима.
 g.camera.render=()=>{
  const {id}=test.current;
  frames[id]=(frames[id]||0)+1;
  if(frames[id]<3||frames[id]%400===0){
   paint();
   if(trace.sheet)sheets.add(trace.sheet)
  }
 };
 if(paired){
  click('Сравнить модели');frame(10);frame(10000);frame(17);ui.pauseGame();
  assert.equal((await save()).partial.caseId,'F0');
  click('Продолжить с теста F0');
  for(const id of ['F0','F']){
   assert.equal(test.current.id,id);assert.equal(g.quality.active,'60');
   assert.equal(s.tick,0);
   for(let n=0;n<10000&&test.current?.id===id;n++)frame(id==='F0'?25:1000/60)
  }
  assert.equal(test.current,null);assert.equal(v.screen,'deviceTest');
  const data=await save();
  assert.equal(data.complete,true);assert.equal(data.protocol,'geometry-pair');
  assert.deepEqual(data.runs.map(r=>r.caseId),['F0','F']);assert.deepEqual(data.order,['F0','F']);
  assert.ok(data.checks.sameViewport&&data.checks.sameEpisode);
  assert.equal(data.checks.directVsBitmap,null);assert.equal(data.checks.geometryPair,!fallback);
  assert.equal(data.runs[0].renderer.compactModels,0);
  assert.ok(data.runs[1].renderer.compactModels>0);
  for(const run of data.runs){
   assert.equal(run.quality.choice,'60');assert.equal(run.renderer.paths.webgl2,run.live.frames);
   assert.equal(run.renderer.transfers[fallback?'direct':'bitmap'],run.live.frames);
   assert.equal(run.status,'complete');assert.equal(run.routeOK,!fallback);
   assert.ok(run.renderer.compactModels<=run.renderer.models);
  }
  assert.match(link.download,/Honor10_low_F0_F_/);
  assert.ok(!writes.some(([k])=>k==='led.graphics.v1'));
  console.log('OK · парное сравнение',data.checks);
  return
 }
 click('Начать 6 тестов');frame(10);frame(10000);frame(17);
 assert.equal(s.tick,0);assert.equal(v.can.hidden,true);ui.pauseGame();
 assert.equal(v.screen,'deviceTest');
 const partial=await save();assert.equal(partial.complete,false);assert.equal(partial.partial.status,'pause');
 click('Продолжить с теста A');
 const ids='ABCDEF',hz=[60,60,30,40,24,30];
 for(const [i,id] of [...ids].entries()){
  assert.equal(v.screen,'play');assert.equal(test.current.id,id);assert.equal(s.tick,0);
  assert.equal(s.rules.rulesetId,'simple');assert.equal(s.difficulty,'normal');
  assert.equal(s.skaterCount,5);assert.equal(v.playRate,.75);assert.equal(g.quality.active,'60');
  assert.equal(g.profiles.key(),'side');assert.equal(g.profiles.current().zoom,150);
  assert.deepEqual(s.clubs.map(c=>c.id),['aurora','wolves']);
  if(id==='B'){
   frame(17);listeners.resize.forEach(f=>f());frame(17);
   const p=await save();assert.equal(p.runs.length,1);assert.equal(p.partial.status,'resize');
   click('Продолжить с теста B')
  }
  const made=win.made;
  for(let n=0;n<10000&&test.current?.id===id;n++)frame(id==='B'&&n===825?65:1000/hz[i]);
  assert.equal(win.made,win.closed);
  assert.equal(win.made>made,!fallback&&(id==='D'||id==='F'));
  assert.equal(!!frames[id],i>=2);
  assert.equal(!!arena[id],i===2||i>=4);
  assert.equal(!!players[id],i>=3);
  assert.equal(test.current?.id,ids[i+1]);
 }
 assert.equal(v.screen,'deviceTest');assert.equal(sheets.size,1);
 const data=await save();
 assert.equal(data.complete,true);assert.equal(data.partial,null);
 assert.deepEqual(data.runs.map(r=>r.caseId),[...ids]);
 assert.equal(data.checks.sameViewport,true);assert.ok(data.checks.commonCheckpoints>=6);
 for(const [i,run] of data.runs.entries()){
  const id=run.caseId;
  assert.equal(run.status,'complete');assert.ok(run.activeMs>=60000&&run.warmMs>=10000);
  assert.equal(run.target60.passesRafWindow,id==='A');
  assert.equal(run.live.over50ms,id==='B'?1:0);
  assert.equal(run.renderer.frames,i<2?0:run.live.frames);
  if(i>=3)assert.equal(run.renderer.paths.webgl2,run.live.frames);
  assert.equal(run.renderer.compactModels>0,i>=3);
  assert.ok(run.renderer.compactModels<=run.renderer.models);
  if(i>=2)assert.equal(run.renderer.transfers[fallback&&i>=3?'direct':run.workload.transfer],run.live.frames);
  if(i>=3)assert.equal(run.routeOK,!fallback||id==='E');
  if(i<3)assert.equal(run.renderer.models,0);
  assert.deepEqual(run.canvas,[585,1266]);assert.equal(run.quality.choice,'60');
  if(i){
   assert.ok(run.costs.simulationMs.mean>=0&&run.costs.hudMs.mean>=0);
   assert.ok(run.costs.cpuTotalMs.p95>=run.costs.renderMs.p95);
   assert.ok(new Set(run.checkpoints.map(a=>a[4])).size>2);
  }else assert.equal(run.endTick,0);
  if(i===1)assert.equal(run.costs.renderMs.mean,0);
  assert.equal(run.cadence.samples.length,run.costs.samples);
  console.log(id,run.endTick,run.renderer.transfers,run.checkpoints.length,run.live.rafHz,run.live.p95)
 }
 console.log(data.checks);assert.ok(data.checks.sameEpisode);assert.equal(data.checks.directVsBitmap,!fallback);
 assert.match(link.download,/Honor10_low_ABCDEF_/);
 assert.ok(!writes.some(([k])=>['led.graphics.v1','led.view.v36','led.difficulty.v1','led.pace.v1','led.team.red.v1'].includes(k)));
 console.log('OK · одна выгрузка, шесть режимов, пауза, смена размера и повтор')
}
test().catch(e=>{console.error(e);process.exitCode=1});
