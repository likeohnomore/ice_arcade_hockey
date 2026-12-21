// Физика у прямых участков, за воротами и во всех четырёх углах.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,match,actions:A,physics:F,boards:W,skating,geo,dt,B,H,R}=Rink;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
const step=n=>{while(n-->0)match.tick()};
function pair(x,y,t=0,reverse=false,gap=1,force=148){
 match.begin();s.keepers=[];s.phase='live';
 const cx=x?Math.sign(x)*(B-R):0,cy=y?y>0?H-R:R:Rink.M;
 const r=R-geo.bodyR-gap;
 const h=match.player(t,0,cx+r*x,cy+r*y);
 const d=match.player(1-t,0,h.x-13.2*x,h.y-13.2*y);
 h.face=h.course=Math.atan2(x,-y);
 Object.assign(d,{face:Math.atan2(y,x),vx:force*x,vy:force*y});
 s.men=reverse?[d,h]:[h,d];s.user=t?d:h;
 Rink.tactics.reset();A.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
 return {h,d}
}
const normals=[[0,-1],[0,1],[1,0],[-1,0]];
for(const a of [-1,1])for(const b of [-1,1])normals.push([a*.6,b*.8]);
for(const [x,y] of normals)for(const t of [0,1])for(const reverse of [false,true]){
 for(const sign of [-1,1]){
  const {h,d}=pair(x,y,t,reverse);
  near(W.edge(h).gap,1);F.collide();assert.ok(s.pin&&s.pin.h===h&&s.pin.d===d);
  if(!t){k.x=-y*sign;k.y=x*sign}else{k.x=-x;k.y=-y}
  for(let i=0;i<44&&s.pin;i++){
   match.tick();
   for(const u of [h,d])assert.ok(W.edge(u).gap>=-1e-6);
   assert.ok(W.edge(s.p).gap>=geo.puckR-geo.bodyR-1e-6)
  }
  assert.ok(!s.pin&&h.pinWait>0&&d.pinWait>0);
  assert.equal(s.events.find(e=>e.type==='unpin').kind,t?'withdraw':'escape');
  assert.equal(s.p.holder,h);
  assert.equal(s.stats.pins[d.t],1);
  assert.equal(W.engage(h,d,13.2,150,0),false)
 }
}
// Ни центр, ни движение рядом, ни проход по касательной не создают захват.
for(const [gap,force] of [[85,140],[1,12],[1,-138]]){
 pair(1,0,0,false,gap,force);F.collide();assert.equal(s.pin,null)
}
{
 const {d}=pair(1,0);d.vy=272;F.collide();assert.ok(!s.pin);
 const {h}=pair(-1,0);A.release(h,0,250);F.collide();assert.ok(!s.pin);
}
for(const t of [0,1])for(const sign of [-1,1]){
 const {h,d}=pair(sign,0,t);
 h.x=0;h.y=600;h.face=-Math.PI/2;d.x=-sign*24;d.y=h.y;h.side=-sign;
 for(let i=0;i<34;i++){s.age+=dt;W.protect();skating.stickPos(h);F.battle()}
 assert.ok(h.shield>.9&&sign*s.p.x>9&&W.resistance(h,d)>.9);
 d.x=sign*24;assert.equal(W.resistance(h,d),0);
 d.y=h.y-22;d.x=0;for(let i=0;i<22;i++)W.protect();
 near(h.shield,0);near(h.shelter,0);
 d.y=h.y+21;for(let i=0;i<22;i++)W.protect();
 assert.ok(h.shield>.9);
 A.release(h,40,120);near(h.shield,0);near(h.shelter,0)
}
// Удержание до конца. Подбирает третий игрок любого цвета на обычном игровом шаге.
for(const [x,y] of normals)for(const t of [0,1]){
 const {h,d}=pair(x,y);
 F.collide();assert.ok(s.pin);
 const a=s.pin.sign;
 while(s.pin&&s.age<.7){s.age+=dt;W.step()}
 assert.ok(!s.pin&&!s.p.holder&&s.age<=.67&&h.lock>0&&d.lock>0&&s.p.lock===0);
 const m=match.player(t,2,s.p.x-y*a*6,s.p.y+x*a*6);
 m.stick={x:s.p.x,y:s.p.y};s.men.push(m);F.battle();
 assert.equal(s.p.holder,m);
 assert.equal(s.stats.scrums[1],1)
}
match.begin('boards');step(50);assert.equal(s.age,0);
k.y=-1;step(15);assert.ok(s.pin);A.passKey();assert.equal(s.pin,null);
assert.equal(s.p.target,s.boardDrill.mate);step(110);assert.equal(s.p.holder,s.boardDrill.mate);
match.begin('boards');k.y=-1;step(14);A.actionDown();A.actionUp();step(40);
assert.ok(!s.pin&&s.shots[0]===1);
match.begin('boards');match.resetRound();match.resetRound();A.check(s.user);step(21);
assert.ok(s.pin);A.selectDefender();assert.ok(!s.pin&&s.user===s.boardDrill.mate);
match.begin('boards');k.x=1;step(18);assert.ok(s.pin);match.resetRound();
assert.ok(s.pin&&s.pin.h===s.user&&!s.boardDrill.started);
const from=s.age;step(100);near(s.age,from);assert.ok(s.pin);
A.passKey();step(90);assert.equal(s.boardDrill.result,'Пас дошёл');
match.resetRound();assert.ok(!s.pin&&!s.boardDrill.started);
match.begin();assert.ok(!s.pin&&!s.boardDrill);
// Прижим завершается при сирене и не переносится в овертайм.
for(const goal of [0,1]){
 const {h}=pair(0,-1);
 F.collide();s.time=dt/2;s.score[0]=goal;match.tick();
 assert.ok(!s.pin);assert.ok(s.events.some(e=>e.type==='unpin'&&e.kind==='end'));
 if(goal)assert.equal(s.phase,'end');
 else assert.ok(s.ot&&s.phase==='ready'&&!s.men.includes(h))
}
// Защитник на полной скорости может сбить игрока даже у борта.
{
 const {d,h}=pair(1,0,0,false,1,352);h.vx=-130;
 A.check(d,0);F.collide();assert.ok(!s.pin&&h.down>0&&!s.p.holder)
}
// Приём и замах не меняют крюк автоматически, даже если соперник рядом.
{
 const {h,d}=pair(1,0);h.face=-Math.PI/2;
 for(let i=0;i<10;i++){s.age+=dt;W.protect()}
 near(h.shield,0);s.age+=.2;W.protect();assert.ok(h.shield>0);
 A.actionDown();W.protect();near(h.shield,0);
 A.actionUp();W.protect();near(h.shield,0)
}
console.log('OK · борта, углы, обе команды, выход в обе стороны, защита, подбор, пас, бросок, смена и сброс')
