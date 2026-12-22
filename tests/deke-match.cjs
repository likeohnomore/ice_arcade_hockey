'use strict';
const path=require('node:path');
const {boot}=require(path.resolve(process.argv[2]||path.join(__dirname,'..'),'tests/fixture.cjs'));
const {game:g}=boot(393,724,true),{state:s,keys:k,actions:a,match:m}=g;
g.view.screen='play';g.controls.device('touch');
function play(id,r,when,dx,vy){
 m.begin('match',false,5,null,{rulesetId:'khl'});
 s.phase='live';s.draw.done=true;
 const u=s.user,f=s.men.find(p=>p.t===1&&p.i===3);
 let i=0;
 for(const z of s.men)if(z!==u&&z!==f){
  Object.assign(z,{x:(i%2?-1:1)*189,y:510+50*i,vx:0,vy:0,drawLock:0});i++
 }
 Object.assign(u,{x:0,y:442,vy:-vy,vx:0,face:-Math.PI/2,course:-Math.PI/2,side:-r,drawLock:0});
 Object.assign(f,{x:dx*r,y:298,vx:0,vy:0,face:Math.PI/2,course:Math.PI/2,side:r,drawLock:0});
 a.take(u);g.skating.stickPos(u);Object.assign(s.p,u.stick);g.camera.updateCam(1);
 k.y=-1;
 let launch=false,pass=null,kept=false,min=Infinity;
 for(let j=0;j<175;j++){
  if(j===when){
   if(id==='turn'){k.x=r*.85;launch=true}
   else if(id)launch=g.dekes.start(u,id,r,-Math.PI/2,'stick')
  }
  if(j===when+34&&id==='turn')k.x=0;
  m.tick();
  if(s.p.holder!==u||s.phase!=='live')break;
  min=Math.min(min,g.dist(u,f));
  if(!pass&&Math.max(u.y,s.p.y)<f.y-12)pass=j;
  if(pass&&j>=pass+30&&Math.max(u.y,s.p.y)<f.y-12){kept=true;break}
 }
 return {launch,pass:!!pass,kept,poke:!!s.events.find(e=>e.type==='pokeStart'&&e.team===1),lost:s.p.holder!==u,bump:min<14}
}
// 5×5, КХЛ. Оба фланга, три начальные позиции защитника, две скорости.
// Запускаем сам приём, без проверки распознавания. Поворот задаём тем же
// направлением коньков в течение 34 тактов. Остальные восемь полевых в игре.
const report={};
for(const id of [null,'turn','shoulder','wide','drag','return','cut','spin']){
 const row=report[id||'straight']={n:0,launch:0,pass:0,kept:0,poke:0,lost:0,bump:0,byTick:{}};
 for(const r of [1,-1])for(const dx of [-16,0,16])for(const speed of [165,246])for(const t of [4,16,26,36,49,60]){
  const a=play(id,r,t,dx,speed);row.n++;row.byTick[t]=(row.byTick[t]||0)+Number(a.kept);for(const j in a)row[j]+=+a[j]
 }
}
console.log(JSON.stringify(report,null,2));
