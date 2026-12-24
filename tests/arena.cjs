'use strict';
// Подсчёт команд Canvas 2D за тот же автоматический эпизод. Это не FPS телефона.
// Модели не рисуем. Вызываем код арены, поверхности, шайбы и индикаторов.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const stages=['drawArenaBackdrop','drawIceAndMarkings','drawNetShadow','drawBoardSegment','netPart','surface','drawPuckAndMarker','overlay'];
function run(id){
 // Зафиксируем экономный режим до старта таймера и при перезапуске каждого этапа.
 const bundle=scripts('Led_Rev_'+id+'.html');
 if(id==='05.06e.1'){
  const i=bundle.findIndex(src=>src.includes("profiles.testView();quality.set('120')"));
  assert.ok(i>=0);
  bundle[i]=bundle[i].replace("profiles.testView();quality.set('120')","profiles.testView();quality.set('60')")
 }
 const app=setup('mobile','base','game',bundle,{
  innerWidth:360,innerHeight:674,devicePixelRatio:3,globalThis:{Math,location:{hash:'#perf',search:'?test=honor10'}}
 });
 const {g,ctx,win,doc}=app,{state:s,main:{deviceTest:test,perf}}=g;
 const buttons=[],panel=doc.getElementById('panel');
 panel.lastChild.append=b=>buttons.push(b);test.menu();
 const start=buttons.find(b=>b.innerHTML.includes('Начать 6 тестов'));
 const frame=t=>win.gameFrame(t);
 const render=g.camera.render;
 let stage='other',count=0,painted=0,maxMarks=0,signature=[];
 const calls={},paths={},hits={};
 for(const op of ['fill','fillRect','stroke','fillText','drawImage','moveTo','lineTo','arc','ellipse','clip','closePath','beginPath','setTransform','rotate','save','restore','translate','setLineDash','quadraticCurveTo','bezierCurveTo']){
  const target=['fill','fillRect','stroke','fillText','drawImage'].includes(op)?calls:paths;
  ctx[op]=()=>{target[stage]=(target[stage]||0)+1}
 }
 for(const key of stages){
  const owner=g.scene[key]?g.scene:g.actors,fn=owner[key];
  owner[key]=(...args)=>{
   stage=key;hits[key]=(hits[key]||0)+1;
   try{return fn(...args)}finally{stage='other'}
  }
 }
 g.renderer.prepare=()=>{};g.actors.draw=()=>{};
 g.camera.render=()=>{
  if(test.current.id!=='F'||perf.current.status==='warming'||s.phase!=='live')return;
  count++;
  if(count%6)return;
  maxMarks=Math.max(maxMarks,s.marks?.length||0);
  signature.push([s.tick,s.p.x,s.p.y,s.user.x,s.user.y]);
  render();painted++
 };
 // До F прогоняем все те же такты. Для замера команд используем каждый шестой кадр F.
 start.onclick();
 for(let i=0;i<45000&&test.current;i++){
  assert.equal(g.quality.active,'60');
  frame(i*1000/60)
 }
 assert.equal(test.current,null);assert.ok(painted>550);
 const avg=table=>Object.fromEntries(Object.entries(table).map(([k,n])=>[k,+(n/painted).toFixed(2)]));
 const total=table=>Object.values(table).reduce((a,b)=>a+b,0)/painted;
 console.log(JSON.stringify({id,painted,maxMarks,draw:avg(calls),path:avg(paths),hits:avg(hits),draws:total(calls),pathOps:total(paths)}));
 return {signature,draws:total(calls),pathOps:total(paths),maxMarks}
}
if(process.argv[2])run(process.argv[2]);
else{
 const a=run('05.06e.1'),b=run('05.06e.3');
 assert.deepEqual(b.signature,a.signature);assert.equal(b.maxMarks,0);
 assert.ok(b.draws<a.draws&&b.pathOps<a.pathOps)
}
