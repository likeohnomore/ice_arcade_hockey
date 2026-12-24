'use strict';
// Подготовка сетки в Node для типового окна Honor 10. Драйвер WebGL заменён
// регистратором команд. Запускать отдельно от других тестов при замерах времени.
const {setup,scripts}=require('./mesh-lab.cjs');
const assert=require('node:assert/strict');
function load(build,control=false){
 const app=setup('mobile','base','game',scripts('Led_Rev_05.06'+build+'.html'),{
  innerWidth:360,innerHeight:674,devicePixelRatio:3
 });
 const {g,doc,canvas}=app,trace=require('./gl-trace.cjs')(doc);
 g.view.muted=true;g.profiles.testView();g.quality.set('60');g.controls.device('touch');
 g.ui.testMatch(5);
 if(control)g.main.deviceTest={current:{reference:true,models:true,arena:true,transfer:'bitmap'}};
 assert.deepEqual([canvas.width,canvas.height],[540,1011]);
 g.main.perf={measuring:true,models:0,bufferEvent(){}};
 return {g,trace,build,control,times:[],models:0,reduced:0,triangles:0,bytes:0};
}
function sample(a,record){
 const {g,trace}=a;
 trace.calls.length=0;
 const r=g.renderer;
 r.prepare(g.view.optics);
 const s=r.stats;
 assert.equal(s.path,'webgl2',s.reason);
 assert.equal(s.drawCalls,2);
 assert.ok(s.geometryMs>0);
 const count=trace.calls.find(e=>e[0]==='drawArraysInstanced').at(-1);
 assert.ok(count>0);
 assert.equal(s.compactModels||0,a.build==='e.3'&&!a.control?count:0);
 if(!record)return;
 a.models+=count;a.reduced+=s.compactModels||0;a.triangles+=s.triangles;a.bytes+=s.uploadBytes;
 a.times.push(s.geometryMs)
}
const builds=[load('e.2'),load('e.3'),load('e.3',true)];
let frames=0;
for(let t=1;t<=8800;t++){
 for(const {g} of builds){
  g.match.tick(g.dt/.75,g.dt/.75,t*1000/90);
  if(t%2===0)g.camera.updateCam(2/90)
 }
 if(t%6||builds[0].g.state.phase!=='live')continue;
 const old=builds[0].g.state;
 for(let j=0;j<builds.length;j++){
  const a=builds[(frames+j)%builds.length],s=a.g.state;
  assert.equal(s.tick,old.tick);assert.equal(s.phase,old.phase);
  assert.equal(s.p.x,old.p.x);assert.equal(s.p.y,old.p.y);
  assert.equal(s.user.x,old.user.x);assert.equal(s.user.y,old.user.y);
  sample(a,frames>=100)
 }
 frames++;
}
for(const a of builds){
 const x=a.times.sort((a,b)=>a-b),n=x.length;
 assert.ok(n>700);
 console.log(JSON.stringify({build:a.build,control:a.control,frames:n,models:a.models,reduced:a.reduced,
  triangles:a.triangles,bytes:a.bytes,median:x[Math.ceil(n*.5)-1],p95:x[Math.ceil(n*.95)-1]}))
}
for(const key of ['triangles','bytes','models'])assert.equal(builds[0][key],builds[2][key]);
assert.equal(builds[0].models,builds[1].models);
assert.ok(builds[1].triangles<.7*builds[0].triangles);
assert.ok(builds[1].bytes<.8*builds[0].bytes)
