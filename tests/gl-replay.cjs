'use strict';
// Воспроизводим геометрию, а не время экрана. Выдаём итоговые объёмы работы.
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {setup,scripts,source}=require('./mesh-lab.cjs');
const club=process.argv[2]||'brook';
assert.ok(['brook','rampart'].includes(club));
async function trial(build){
 const {g,doc,play}=setup('p60','base','game',scripts('Led_Rev_05.06d.'+build+'.html'));
 const {state:s,view:v,renderer:r}=g;
 const traceGL=require('./gl-trace.cjs')(doc),{calls}=traceGL;
 const tape=structuredClone(source),hash=createHash('sha256');
 Object.assign(tape.settings,{rulesetId:'nhl',clubs:[club,'wolves']});
 g.quality.set('120');
 const hud=g.ui.showHUD;
 let ready=false,frames=0,models=0,area=0,draws=0,triangles=0,bytes=0;
 g.ui.showHUD=()=>{
  hud();if(!s.rules||v.screen!=='play')return;
  if(!ready){ready=true;Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});g.camera.updateCam(1)}
  if(s.phase!=='live')return;
  calls.length=0;
  const f=v.optics;v.optics=g.camera.display();g.scene.frame(v.optics);
  try{r.prepare(v.optics)}finally{v.optics=f;g.scene.frame(f)}
  assert.equal(r.stats.path,'webgl2',r.stats.reason);
  if(s.tick<216)return;
  frames++;area+=traceGL.sheet.width*traceGL.sheet.height;triangles+=r.stats.triangles;
  const windows=calls.filter(([op])=>op==='viewport');
  if(build===5&&r.stats.grouped){
   assert.equal(r.stats.drawCalls,2);
   assert.deepEqual(windows,[['viewport',0,0,traceGL.sheet.width,traceGL.sheet.height]]);
   assert.equal(calls.find(([op])=>op==='drawElements')[2],3*r.stats.triangles)
  }
  for(const [name,kind,offset,a,first,count] of calls){
   if(name.startsWith('draw'))draws++;
   if(name==='drawArraysInstanced')models+=first;
   if(name==='bufferSubData'){
    const buf=Buffer.from(a.buffer,a.byteOffset+first*a.BYTES_PER_ELEMENT,count*a.BYTES_PER_ELEMENT);
    bytes+=buf.length;
    if(build===5&&kind==='ARRAY_BUFFER'){
     // Убираем только номер прямоугольника. Восстанавливаем формат RGB из 05.06d.4.
     const unpacked=Buffer.from(buf);
     for(let i=16;i<buf.length;i+=20){
      const value=buf.readUInt32LE(i);assert.ok((value>>>24)<12);
      unpacked.writeFloatLE(value&0xffffff,i)
     }
     hash.update(unpacked)
    }else hash.update(buf)
   }
  }
 };
 await play({mode:'check',scene:'crease',hz:120,tape,n:5,side:true,mobile:true});
 return {frames,models,area,draws,triangles,bytes,geometry:hash.digest('hex')}
}
(async()=>{
 const a=await trial(4),b=await trial(5);
 for(const key of ['frames','models','triangles','bytes','geometry'])assert.equal(a[key],b[key]);
 assert.ok(a.frames>0&&a.models>0&&a.area>b.area&&a.draws>b.draws);
 console.log(JSON.stringify({a,b}))
})().catch(err=>{console.error(err);process.exitCode=1});
