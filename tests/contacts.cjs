// Проверяем траектории на настоящих шагах движка, без рендера и случайных чисел.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,physics:F,actions:A,match,contacts:C,skating,goalies,dt,geo,dir,opp,speed}=Rink;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
function start(attrs={}){
 match.begin();s.phase='live';s.men=[];s.keepers=[];
 return Object.assign(s.p,{last:s.user,x:0,y:600,vx:0,vy:-750,shot:true,attempt:7},attrs)
}
const tick=n=>{for(let i=0;i<n&&!s.p.holder&&!s.p.frozen&&s.phase==='live';i++){s.age+=dt;F.puckStep()}};
const contacts=()=>s.events.filter(e=>e.type==='contact');
// Для неподвижной поверхности энергия не растёт. Скольжение и прямой удар различаются.
for(const kind of ['post','board','skate','stick','body','pad','poke']){
 for(const v of [75,275,636,872,924]){
  const front={vx:-v,vy:0},glance={vx:-.28*v,vy:.96*v};
  C.reflect(front,kind,1,0);C.reflect(glance,kind,1,0);
  assert.ok(front.vx>0&&speed(front)<v);
  assert.ok(glance.vx>0&&glance.vy>0&&speed(glance)>speed(front)&&speed(glance)<v);
  const old=front.vx;assert.equal(C.reflect(front,kind,1,0),0);assert.equal(front.vx,old)
 }
}
// Оба направления, прямой борт, закругление, отмена передачи и команды в касание.
for(const side of [-1,1]){
 const p=start({x:side*(Rink.B-1),vx:side*650,vy:220,shot:false,attempt:null});
 p.route={};p.target=s.user;p.flight=.6;k.queue=.45;k.returnPass={receiver:s.user};k.queuedAim=1;
 tick(1);assert.ok(p.vx*side<0&&p.vy>180&&p.vy<220);
 assert.ok(!p.route&&!p.target&&!k.queue&&!k.returnPass&&k.queuedAim===null);
 assert.equal(contacts()[0].part,'board');assert.equal(p.bounce.kind,'board');
 tick(20);assert.equal(p.bounce,null);
 for(const d of [-1,1]){
  const cx=side*(Rink.B-Rink.R),cy=d<0?Rink.R:Rink.H-Rink.R;
  const r=(Rink.R-2)*Math.SQRT1_2;
  const q=start({x:cx+r*side,y:cy+r*d,vx:590*side,vy:590*d});
  tick(1);assert.ok(q.vx*side<0&&q.vy*d<0);close(Math.abs(q.vx),Math.abs(q.vy));
  assert.equal(contacts().length,1)
 }
}
// Прямое попадание в штангу, внутренний рикошет в гол, чистый проход,
// выстрел с внешней стороны и попадание с тыльной стороны сетки.
for(const team of [0,1])for(const side of [-1,1])for(const v of [420,636,872,924]){
 const d=dir(team),line=opp(team);
 for(const off of [0,.45,1.12,1.24,1.3,-1.7]){
  const p=start({x:side*(Rink.N-off),y:line-d*7.7,vy:d*v});p.last={t:team};
  tick(8);
  assert.equal(contacts().filter(e=>e.part==='post').length,Number(Math.abs(off)<geo.postR+geo.puckR));
  assert.equal(s.score[team],Number(off>=1.12));
  if(s.score[team])assert.equal(s.events.at(-1).attempt,7);
  if(off===0)assert.ok(p.vy*d<0)
 }
 start({x:0,y:line+d*33,vy:-v*d});tick(10);
 assert.deepEqual(s.score,[0,0]);assert.ok(s.p.vy*d>0)
}
// Ход шайбы между ботинками свободен. При сдвиге к лезвию есть контакт,
// даже в первые 42 мс после выпуска. Положение ноги в анимации не влияет.
function low(x,phase){
 const p=start({x,y:613,lock:.042});
 const m=match.player(1,1,0,600);m.step=phase;m.drive=.98;
 m.stick={x:22,y:618};s.men.push(m);tick(3);
 return {x:p.x,y:p.y,vx:p.vx,vy:p.vy,contact:contacts().map(e=>e.part),blocks:s.stats.blocks[1]}
}
assert.deepEqual(low(0,0).contact,[]);
for(const side of [-1,1]){
 const hit=low(4.7*side,0);
 assert.deepEqual(hit.contact,['skate']);assert.equal(hit.blocks,1);assert.ok(hit.vy>0);
 assert.deepEqual(low(4.7*side,2.1),hit)
}
// Касание пятки далеко от носка и управляемый перехват готовой клюшкой.
{
 const p=start({x:0,y:610,lock:.042});const m=match.player(1,1,17,600);
 m.face=0;m.stick={x:6.32,y:600};s.men=[m];
 tick(2);assert.equal(contacts()[0].part,'stick');
 assert.ok(p.deflected&&!p.holder&&p.lock>0&&p.vy>0);assert.equal(p.attempt,7);
 assert.equal(s.stats.blocks[1],1);tick(2);assert.equal(contacts().length,1)
}
for(const facing of [true,false]){
 const p=start({x:0,y:617,shot:false,attempt:null,target:match.player(0,2,0,470),flight:.35});
 const m=match.player(1,0,0,586);m.face=facing?Math.PI/2:-Math.PI/2;
 m.stick={x:0,y:600};s.men=[m];tick(4);
 assert.equal(p.holder===m,facing);assert.equal(s.stats.intercept[1],Number(facing));
 if(!facing){assert.equal(contacts()[0].part,'stick');assert.equal(p.target,null)}
}
// Щиток сдвигает шайбу в сторону движения. На той же попытке не возникает
// второй сейв. Новый бросок в упор вратарь может остановить сразу.
for(const team of [0,1]){
 const d=dir(team);
 const stop=(slide,across=0)=>{
  const p=start(),g=match.goalie(1-team);s.keepers=[g];g.vx=slide;g.drop=1;
  Object.assign(p,{x:8*d,y:g.y-10*d,vy:810*d,vx:across,last:{t:team,lock:0}});
  tick(1);assert.equal(contacts()[0].part,'pad');assert.ok(p.rebound>0&&p.vy*d<0);
  assert.equal(s.saves[g.t],1);assert.equal(p.attempt,7);
  return p.vx
 };
 assert.ok(stop(95)>stop(-95));assert.ok(stop(0,65)>stop(0,-65));
 const g=s.keepers[0],p=s.p;
 Object.assign(p,{x:g.x,y:g.y,vy:560*d,shot:false});assert.equal(goalies.touch(g,p),null);
 Object.assign(p,{shot:true,attempt:8,vy:765*d});assert.equal(goalies.touch(g,p),'body');
 goalies.stop(g,'body');assert.equal(s.saves[g.t],2);assert.equal(p.attempt,8);
 assert.equal(p.attackSide,team)
}
// Два фланга, обычный ход и рывок. Без катания шайба не возвращается сама.
for(const fast of [true,false]){
 match.begin('bank');
 for(const side of [1,-1]){
  const age=s.age;assert.equal(s.bank.side,side);k.run=fast;k.x=side;
  for(let n=0;n<10;n++)match.tick();assert.equal(s.age,age);A.passKey();
  for(let n=0;n<110&&!s.p.holder;n++)match.tick();
  assert.equal(s.bank.stage,'finish');assert.equal(s.user,s.p.holder);
  assert.equal(contacts().filter(e=>e.round===s.serial&&e.part==='board').length,1);
  A.actionDown();A.actionUp();for(let n=0;n<95&&s.phase==='live';n++)match.tick();
  assert.equal(s.phase,'goal');match.resetRound()
 }
}
match.begin('bank');A.passKey();assert.equal(s.bank.stage,'start');k.x=1;A.passKey();k.x=0;for(let i=0;i<350;i++)match.tick();
assert.equal(s.serial,2);assert.equal(s.bank.stage,'start');assert.equal(s.score[0],0);
console.log('OK · поверхности, четыре стойки, касания, блоки, перехват, повторный сейв и пробросы');
