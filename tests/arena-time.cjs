'use strict';
// Затраты на Canvas 2D с синхронным чтением, без моделей. Локальный стенд, не FPS браузера.
const {setup,scripts}=require('./mesh-lab.cjs');
const assert=require('node:assert/strict');
function load(id){
 const app=setup('mobile','base','game',scripts('Led_Rev_'+id+'.html'),{innerWidth:360,innerHeight:674,devicePixelRatio:3});
 const {g}=app;
 g.view.muted=true;g.profiles.testView();g.quality.set('120');g.controls.device('touch');
 g.ui.testMatch(5);g.renderer.prepare=()=>{};g.actors.draw=()=>{};
 return {g,ctx:app.ctx,id,ms:[]}
}
const old=load('05.06e.1'),next=load('05.06e.2');
function render({g,ctx,ms},warm){
 const start=performance.now();
 g.camera.render();ctx.getImageData(0,0,1,1);
 if(!warm)ms.push(performance.now()-start)
}
for(let t=1;t<=3600;t++){
 for(const {g} of [old,next]){
  g.match.tick(g.dt/.75,g.dt/.75,t*1000/90);
  if(t%2===0)g.camera.updateCam(2/90)
 }
 if(t%10||old.g.state.phase!=='live')continue;
 assert.equal(old.g.state.p.x,next.g.state.p.x);assert.equal(old.g.state.p.y,next.g.state.p.y);
 if(t%20){render(old,t<=600);render(next,t<=600)}
 else{render(next,t<=600);render(old,t<=600)}
}
for(const {id,ms} of [old,next]){
 ms.sort((a,b)=>a-b);assert.ok(ms.length>=160);
 console.log(JSON.stringify({id,frames:ms.length,median:ms[Math.floor(ms.length*.5)],p95:ms[Math.ceil(ms.length*.95)-1]}))
}
