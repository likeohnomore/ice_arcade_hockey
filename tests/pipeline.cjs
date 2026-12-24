'use strict';
// Синтетический таймер и имитация передачи холста. Не измеряем скорость устройства.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const {resolveObjectURL}=require('node:buffer');
const bundle=scripts('Led_Rev_05.06e.3.html');
async function trial(mode){
 let made=0,closed=0,attempts=0,frame=0;
 class OffscreenCanvas{
  constructor(){
   const sheet=doc.createElement('canvas');
   sheet.transferToImageBitmap=OffscreenCanvas.prototype.transferToImageBitmap;
   return sheet
  }
  transferToImageBitmap(){
   attempts++;
   if(mode==='throw')throw Error('unsupported');
   assert.equal(made,closed);made++;
   const image=doc.createElement('canvas');
   image.width=this.width;image.height=this.height;
   image.close=()=>closed++;
   return image
  }
 }
 const handlers={};
 const events={addEventListener:(name,fn)=>{(handlers[name]??=[]).push(fn)},requestAnimationFrame:()=>1};
 const fire=(name,pointerId)=>{for(const fn of handlers[name]||[])fn({pointerId,pointerType:'touch'})};
 const {g,doc}=setup('p60','base','game',bundle,{
  window:events,globalThis:{Math,location:{hash:'#perf',search:'?quality=120'+(mode==='direct'?'&transfer=direct':'')}},
  OffscreenCanvas:mode==='missing'?undefined:OffscreenCanvas,setTimeout(){}
 });
 const trace=require('./gl-trace.cjs')(doc),{gl}=trace,create=doc.createElement,link={click(){}};
 doc.createElement=tag=>tag==='a'?link:create(tag);
 let n=0,active=false,began=-1,polls=0,removed=0;
 const ext={TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2};
 gl.getExtension=id=>mode==='missing'?null:id==='EXT_disjoint_timer_query_webgl2'?ext:null;
 gl.createQuery=()=>({id:++n});
 gl.beginQuery=(type,q)=>{assert.equal(type,1);assert.equal(q.id,n);assert.ok(!active);active=true;began=frame;polls=0};
 gl.endQuery=()=>{assert.ok(active);active=false};
 gl.getQueryParameter=(q,name)=>{
  assert.ok(frame>began&&!active);
  if(name===gl.QUERY_RESULT_AVAILABLE)return ++polls>=2;
  assert.equal(name,gl.QUERY_RESULT);assert.ok(polls>=2);return 1250000
 };
 gl.getParameter=k=>k===2&&n===2&&polls>=2;
 gl.deleteQuery=()=>{removed++;polls=0};
 const {state:s,view:v,main:{perf}}=g;
 v.muted=true;g.controls.device('touch');g.profiles.switchTo(true);Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
 g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['brook','wolves'],periods:3,length:2});
 s.phase='live';s.draw.done=true;
 g.match.tick=()=>{s.tick++;s.age+=g.dt};
 const loop=events.gameFrame;
 async function save(){
  const item=perf.options().find(a=>a[2]==='perfSave');assert.ok(item);item[1]();
  const raw=JSON.parse(await resolveObjectURL(link.href).text());
  URL.revokeObjectURL(link.href);return raw
 }
 let t=0;loop(t);loop(t+=10000);
 const count=mode==='ok'?141:14;
 for(frame=1;frame<=count;frame++){
  if(frame===2)fire('pointerdown',1);
  if(frame===4)fire('pointerdown',2);
  if(frame===6)fire('pointerup',1);
  if(frame===7)fire('pointercancel',2);
  if(frame===82)s.phase='goal';
  if(frame===90)s.phase='live';
  loop(t+=frame<=81?1000/120:1000/60)
 }
 const data=await save(),route=mode==='ok'?'bitmap':'direct';
 assert.equal(data.renderer.requestedTransfer,mode==='direct'?'direct':'bitmap');
 assert.equal(data.touch.liveFrames,5);assert.deepEqual(data.touch.segments.map(a=>[a.fromRow,a.down]),[[0,false],[1,true],[6,false]]);
 assert.equal(data.buffers.warmAllocations,5);
 assert.equal(data.buffers.liveReallocations,0);assert.equal(data.buffers.reallocations,0);
 assert.equal(data.buffers.events.filter(a=>a.kind==='atlas')[0].newSize,640*304);
 assert.ok(data.buffers.events.every(a=>a.row===-1&&a.nextIntervalMs===null));
 assert.equal(data.renderer.viewportPixels,576*304*data.live.frames);
 if(mode==='direct')assert.equal(attempts,0);
 assert.equal(data.renderer.transfers[route],data.live.frames);
 assert.equal(data.renderer.groupedFrames,data.live.frames);assert.equal(data.renderer.drawCalls,2*data.live.frames);
 assert.equal(data.renderer.paths.webgl2,data.live.frames);assert.equal(closed,made);
 assert.ok(link.download.includes('_120_'+route+'_'));
 if(mode==='throw')assert.equal(attempts,1);
 if(mode==='missing'){assert.equal(data.gpu.status,'unsupported');assert.equal(attempts,0)}
 if(mode!=='ok')return;
 assert.equal(made,count+2);assert.equal(removed,2);assert.equal(data.gpu.disjoint,1);
 assert.deepEqual(data.gpu.samples,[[54,1.25]]);
 const tr=data.cadence.transitions[0];assert.equal(tr.from,'live');assert.equal(tr.to,'goal');
 assert.equal(tr.before.near60,0);assert.equal(tr.after.near60,tr.after.frames);
 g.ui.pauseGame();g.quality.set('full');
 assert.deepEqual(perf.options().map(a=>a[2]),['perfStart']);
 g.ui.resumeGame();loop(t+=12);loop(t+=10000);loop(t+=16);loop(t+=16);
 const full=await save();
 assert.equal(full.quality.choice,'full');assert.equal(full.quality.segments[0].scale,3);
 assert.equal(full.live.frames,2);assert.ok(link.download.includes('_full_bitmap_'));
 g.renderer.toggle();assert.deepEqual(perf.options().map(a=>a[2]),['perfStart'])
}
(async()=>{
 for(const mode of ['ok','throw','missing','direct']){await trial(mode);console.log('OK · передача, таймер, профиль',mode)}
})().catch(err=>{console.error(err);process.exitCode=1});
