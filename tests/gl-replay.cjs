'use strict';
// Воспроизводим геометрию, а не время экрана. Выдаём итоговые объёмы работы.
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {setup,scripts,source}=require('./mesh-lab.cjs');
const club=process.argv[2]||'aurora';
assert.ok(['brook','rampart','aurora'].includes(club));
async function trial(build){
 const {g,doc,play}=setup('p60','base','game',scripts(build==='e'?'Led_Rev_05.06e.html':'Led_Rev_05.06d.'+build+'.html'));
 const {state:s,view:v,renderer:r}=g;
 const traceGL=require('./gl-trace.cjs')(doc),{calls}=traceGL;
 const tape=structuredClone(source),hash=createHash('sha256');
 Object.assign(tape.settings,{rulesetId:'nhl',clubs:[club,'wolves']});
 g.quality.set('120');
 const hud=g.ui.showHUD;
 let vram=0,tex=0,ready=false,frames=0,models=0,area=0,draws=0,triangles=0,bytes=0;
 g.ui.showHUD=()=>{
  hud();if(!s.rules||v.screen!=='play')return;
  if(!ready){ready=true;Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});g.camera.updateCam(1)}
  if(s.phase!=='live')return;
  calls.length=0;
  const f=v.optics;v.optics=g.camera.display();g.scene.frame(v.optics);
  try{r.prepare(v.optics)}finally{v.optics=f;g.scene.frame(f)}
  assert.equal(r.stats.path,'webgl2',r.stats.reason);
  vram+=calls.filter(([op])=>op==='bufferData').length;
  tex+=calls.filter(([op])=>op==='texImage2D').length;
  if(s.tick<216)return;
  frames++;area+=traceGL.sheet.width*traceGL.sheet.height;triangles+=r.stats.triangles;
  const windows=calls.filter(([op])=>op==='viewport');
  if(r.stats.grouped){
   assert.equal(r.stats.drawCalls,2);
   assert.equal(windows.length,1);
   const [[,x,y,w,h]]=windows;
   assert.ok(x===0&&y===0&&w<=traceGL.sheet.width&&h<=traceGL.sheet.height);
   assert.equal(w*h,r.stats.viewportPixels??r.stats.atlasPixels);
   assert.equal(calls.find(([op])=>op==='drawElements')[2],3*r.stats.triangles)
  }
  for(const [name,kind,offset,a,first,count] of calls){
   if(name.startsWith('draw'))draws++;
   if(name==='drawArraysInstanced')models+=first;
   if(name==='bufferSubData'){
    const buf=Buffer.from(a.buffer,a.byteOffset+first*a.BYTES_PER_ELEMENT,count*a.BYTES_PER_ELEMENT);
    bytes+=buf.length;
    hash.update(buf)
   }
  }
 };
 await play({mode:'check',scene:'crease',hz:120,tape,n:5,side:true,mobile:true});
 return {frames,models,area,draws,triangles,bytes,vram,tex,geometry:hash.digest('hex')}
}
(async()=>{
 const a=await trial(6),b=await trial('e');
 for(const key of ['frames','models','triangles','bytes','geometry'])assert.equal(a[key],b[key]);
 assert.ok(a.frames>0&&a.models>0&&b.area<=a.area*320*152/(288*152)&&a.draws===b.draws);
 assert.equal(b.vram,4);assert.equal(b.tex,2);
 console.log(JSON.stringify({club,a,b}))
})().catch(err=>{console.error(err);process.exitCode=1});
