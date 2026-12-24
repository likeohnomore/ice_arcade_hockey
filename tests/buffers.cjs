'use strict';
// Стенд создаёт группы ограничивающих прямоугольников, без измерения времени GPU.
// Сравниваем прежний цикл роста и сжатия с резервом и повторным использованием.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const {resolveObjectURL}=require('node:buffer');
async function trial(build){
 const {g,doc}=setup('p60','base','game',scripts(build==='e'?'Led_Rev_05.06e.2.html':'Led_Rev_05.06d.'+build+'.html'),{
  globalThis:{Math,location:{hash:'#perf',search:'?quality=120'}},setTimeout(){}
 });
 const trace=require('./gl-trace.cjs')(doc),{calls}=trace,create=doc.createElement,link={click(){}};
 doc.createElement=tag=>tag==='a'?link:create(tag);
 const {state:s,view:v,renderer:r,main:{perf}}=g;
 v.muted=true;g.profiles.switchTo(true);
 Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
 g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['aurora','wolves'],periods:3,length:2});
 s.phase='live';s.draw.done=true;g.camera.updateCam(1);
 const bodies=[...s.men,...s.keepers];assert.equal(bodies.length,12);
 const normal=Array.from({length:12},()=>[88,135]);
 const dense=Array.from({length:12},(_,i)=>[i<6?115:90,150-i]);
 const large=Array.from({length:12},()=>[114,148]);
 let rects,frame=-2;
 g.actors.draw=body=>{
  const [w,h]=rects[bodies.indexOf(body)];
  r.start(body);
  // По две ячейки запаса слева и сверху, три справа и снизу.
  r.triangle([10,10,1,1,-1],[w+5,10,1,1,-1],[10,h+5,1,1,-1],0x14347e);
  r.end()
 };
 const changes=[];
 function draw(group){
  rects=group;calls.length=0;
  if(frame<0)perf.frame(frame===-2?0:10000,1,true);
  else perf.frame(10000+(frame+1)*1000/120,1,true);
  r.prepare(v.optics);
  assert.equal(r.stats.path,'webgl2');assert.equal(r.stats.drawCalls,2);
  if(frame>=0)perf.rendered();
  const tex=calls.filter(([op])=>op==='texImage2D').length;
  if(tex){assert.equal(tex,2);changes.push([frame,r.stats.atlasPixels])}
  const boxes=calls.find(([op])=>op==='uniform4iv');
  assert.equal(boxes[4],12*8);
  const a=boxes[2];
  const [,x0,y0,viewW,viewH]=calls.find(([op])=>op==='viewport');
  assert.ok(viewW<=trace.sheet.width&&viewH<=trace.sheet.height&&x0===0&&y0===0);
  for(let i=0;i<12;i++){
   const [x,y,w,h]=a.subarray(8*i,8*i+4);
   assert.deepEqual([w,h],group[i]);
   assert.ok(x>=0&&y>=0&&x+w<=viewW&&y+h<=viewH);
   for(let j=0;j<i;j++){
    const [u,v,a1,b1]=a.subarray(8*j,8*j+4);
    assert.ok(x+w<=u||u+a1<=x||y+h<=v||v+b1<=y)
   }
  }
  if(frame>=0)assert.ok(!calls.some(([op])=>op==='bufferData'));
  frame++
 }
 draw(normal);draw(normal);
 for(let i=0;i<3;i++){
  draw(dense);
  for(let j=0;j<245;j++)draw(normal)
 }
 const events=changes.slice(1);
 if(build===5)assert.deepEqual(events.map(a=>a[0]),[0,240,246,486,492,732]);
 else{
  assert.deepEqual(events,[]);
  draw(large);
  for(let i=0;i<250;i++)draw(normal);
  draw(large);
  assert.deepEqual(changes.slice(1),[[738,704*352]]);
  perf.options()[0][1]();
  const exported=JSON.parse(await resolveObjectURL(link.href).text());
  URL.revokeObjectURL(link.href);
  const b=exported.buffers;
  assert.equal(b.warmAllocations,5);assert.equal(b.reallocations,1);assert.equal(b.liveReallocations,1);
  const e=b.events.at(-1);
  assert.equal(e.kind,'atlas');assert.equal(e.row,738);assert.equal(e.phase,'live');
  assert.equal(e.oldSize,640*304);assert.equal(e.newSize,704*352);
  assert.ok(Math.abs(e.nextIntervalMs-1000/120)<1e-8)
 }
 console.log(JSON.stringify({build,frames:738,afterWarmup:events,oversize:changes.slice(1+events.length)}))
}
(async()=>{await trial(5);await trial('e')})().catch(err=>{console.error(err);process.exitCode=1});
