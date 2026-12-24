'use strict';
// Проверка штатного меню и полного маршрута серии на синтетических часах.
const assert=require('node:assert/strict');
const {resolveObjectURL}=require('node:buffer');
const {setup,scripts}=require('./mesh-lab.cjs');
const bundle=scripts('Led_Rev_05.06e.html');
function lab(search='?test=honor10',hash='#perf'){
 const saved=new Map([['led.graphics.v1','full'],['led.pace.v1','turbo'],['led.difficulty.v1','rookie'],
   ['led.view.v36','{"active":"end"}'],['led.team.red.v1','press']]);
 const writes=[],listeners={};
 const win={requestAnimationFrame:()=>1,addEventListener:(k,cb)=>(listeners[k]??=[]).push(cb)};
 const x=setup('mobile','base','game',bundle,{
  globalThis:{Math,location:{search,hash}},setTimeout(){},
  localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>writes.push([k,v])},
  window:win
 });
 return {...x,win,writes,listeners}
}
async function test(){
 for(const [search,hash] of [['?test=honor10',''],['?quality=120&transfer=bitmap','#perf'],['?test=other','#perf']]){
  const {g}=lab(search,hash);assert.equal(g.view.screen,'home');assert.equal(g.main.deviceTest,undefined);
  assert.equal(g.quality.choice,search.startsWith('?quality=')?'120':'full')
 }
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
 const paint=g.camera.render;
 let painted=0;
 g.camera.render=()=>{if(painted++<2)paint()};
 g.match.tick=()=>{s.tick++;s.age+=g.dt};
 const play=id=>{
  painted=0;click(id+' · ');
  assert.equal(v.screen,'play');assert.equal(s.rules.rulesetId,'simple');assert.equal(s.rules.length,2);
  assert.equal(s.difficulty,'normal');assert.equal(s.skaterCount,id==='B'?3:5);assert.equal(v.playRate,.75);
  assert.equal(g.quality.active,id==='C'?'60':'120');
  assert.equal(g.profiles.key(),'side');assert.equal(g.profiles.current().zoom,150);
  assert.deepEqual(s.clubs.map(c=>c.id),['aurora','wolves']);
  s.phase='live';s.draw.done=true;
  frame(10);frame(10000);assert.equal(perf.current.status,'running');
 };
 play('A');frame(17);ui.pauseGame();assert.equal(v.screen,'deviceTest');
 let partial=await save();assert.equal(partial.runs.length,0);assert.equal(partial.partial.status,'pause');
 play('A');frame(17);listeners.resize.forEach(f=>f());frame(17);assert.equal(v.screen,'deviceTest');
 assert.equal((await save()).partial.status,'resize');
 for(const [k,id] of ['A','B','C'].entries()){
  play(id);
  for(let n=0;n<3800&&v.screen==='play';n++)frame(id==='B'&&n===300?65:1000/60);
  assert.equal(v.screen,'deviceTest');
  const data=await save();assert.equal(data.complete,k===2);assert.equal(data.partial,null);
  assert.equal(data.runs.length,k+1);assert.deepEqual(data.runs.map(r=>r.caseId),['A','B','C'].slice(0,k+1));
  const run=data.runs[k];assert.equal(run.status,'complete');assert.ok(run.activeMs>=60000);
  assert.equal(run.target60.passesRafWindow,id!=='B');
  assert.equal(run.live.over50ms,id==='B'?1:0);
  assert.equal(run.renderer.frames,run.live.frames);
  assert.equal(run.renderer.paths.webgl2,run.live.frames);
  assert.deepEqual(run.canvas,id==='C'?[585,1266]:[780,1688]);
  assert.ok(run.costs.simulationMs.mean>=0&&run.costs.hudMs.mean>=0);
  assert.ok(run.costs.cpuTotalMs.p95>=run.costs.renderMs.p95);
  assert.equal(run.buffers.liveReallocations,0);
  assert.equal(run.cadence.samples.length,run.costs.samples);
  console.log(id,run.canvas,run.quality.segments,run.target60);
 }
 assert.equal(trace.sheet.width>0,true);assert.match(link.download,/Honor10_ABC_/);
 assert.ok(!writes.some(([k])=>['led.graphics.v1','led.view.v36','led.difficulty.v1','led.pace.v1','led.team.red.v1'].includes(k)));
 // Прерванный повтор не стирает ни один из трёх уже завершённых тестов.
 play('A');frame(20);ui.pauseGame();
 const all=await save();assert.equal(all.runs.length,3);assert.equal(all.runs[0].status,'complete');assert.equal(all.partial.caseId,'A');
 console.log('OK · одна выгрузка, три режима, повторы и прерывания')
}
test().catch(e=>{console.error(e);process.exitCode=1});
