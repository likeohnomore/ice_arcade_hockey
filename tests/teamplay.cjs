// Проверяем траектории, симметрию решений и время до давления в игровых шагах.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,actions:a,match,tactics,skating,hooks,dist}=Rink;
const step=n=>{for(let i=0;i<n;i++)match.tick()};
function place(m,x,y,vx=0,vy=0){Object.assign(m,{x,y,vx,vy});skating.stickPos(m)}
function own(m){a.take(m);skating.stickPos(m);Object.assign(s.p,m.stick);tactics.plan()}
hooks.smartPass=()=>true;
function route(x,y,vx,vy,ox,oy){
 match.begin('pair');
 const [h,f,o]=s.men;
 place(f,x,y,vx,vy);place(o,ox,oy);
 const safe=a.laneClear(h,f);a.passKey();
 assert.equal(s.p.target,f);assert.equal(safe,s.p.route.safe);
 return s.p.route
}
assert.equal(route(85,450,0,0,10,224).kind,'stick');
const fast=route(85,450,0,-210,10,224);
assert.equal(fast.kind,'lead');assert.ok(fast.y<405);
const blocked=route(85,450,0,-210,84,390);
assert.equal(blocked.kind,'stick');assert.ok(blocked.y>fast.y+20);
const wall=route(216,470,180,0,0,215);
assert.equal(wall.kind,'stick');assert.ok(Rink.passing.validIce(wall.x,wall.y));
assert.equal(route(83,450,0,-210,0,476).kind,'lead');
assert.ok(!Rink.passing.validIce(225,40));
assert.ok(!Rink.passing.validIce(0,66));
function early(mode,x){
 match.begin(mode);k.y=-1;step(88);a.passKey();assert.equal(s.p.route.kind,'lead');
 k.y=0;k.x=x;step(20);
 const pos={puck:[s.p.x,s.p.y],x:s.user.x};
 a.actionDown();a.actionUp();step(70);
 assert.equal(s.stats.one[0],1);assert.equal(s.stats.complete[0],1);
 return pos
}
for(const mode of ['pair','trio']){
 const base=early(mode,0);
 for(const side of [-1,1]){
  const trial=early(mode,side);
  assert.deepEqual(trial.puck,base.puck);
  assert.ok(side*(trial.x-base.x)>4)
 }
}
// Полевые и защитники ставятся зеркально по обеим осям. Контроль у дальней штанги.
function attack(t,side,guard){
 match.begin('match');s.phase='live';
 const line=s.lines[t],[h,b,f]=line.all,[o,q,d]=line.rivals;
 const point=guard==='post'?[-51,143]:guard==='return'?[54,136]:[156,238];
 for(const [m,x,y]of [[h,129,257],[b,16,417],[f,-62,134],[o,188,308],[q,-168,250],[d,...point]]){
  place(m,x*side,t?Rink.H-y:y)
 }
 own(h);return {h,b,f,d,line}
}
for(const side of [-1,1]){
 for(const guard of ['post','puck']){
  const {h,b,f,d,line}=attack(0,side,guard);
  assert.equal(b.role,'point');assert.equal(a.bestMate(h),guard==='post'?b:f);
  if(guard==='post'){
   assert.equal(a.bestMate(h,-side,-.55),f);
   assert.ok(dist(tactics.support(f,line),d)>60)
  }
  own(d);
  assert.equal(line.safety,b);assert.equal(b.role,'slot');
  assert.ok(tactics.defend(b,line).y<=430,'Страхующий встречает контратаку');
  step(15);assert.ok(b.y<435)
 }
 for(const t of [0,1]){
  for(const guard of ['puck','return']){
   const {h,b,f,line}=attack(t,side,guard);
   a.sendPass(h,f);tactics.plan();
   assert.equal(b.role,'point');
   assert.equal(h.role,guard==='puck'?'cut':'wing');
   if(guard==='return'){
    assert.equal(s.run,null);
    assert.ok((tactics.support(h,line).y-f.y)*Rink.dir(t)<0)
   }else{
    assert.equal(s.run.cover,b);assert.equal(s.run.runner,h);
    b.stun=.35;tactics.plan();assert.equal(s.run,null)
   }
  }
  const {h,f}=attack(t,side,'return');a.sendPass(h,f,true);tactics.plan();
  assert.ok(s.run.manual);assert.equal(h.role,'cut')
 }
}
function pressure(level,side){
 match.begin('match');s.phase='live';s.difficulty=level;
 const [h,b,f,o,q,d]=s.men;
 for(const [m,x,y]of [[h,118,606],[b,0,714],[f,-130,567],[o,118,453],[q,-124,345],[d,-58,257]])place(m,side*x,y);
 own(h);k.y=-1;
 let n=0;while(n<180&&dist(h,o)>60&&s.p.holder===h){step(1);n++}
 assert.equal(s.p.holder,h);assert.ok(n<180);return n
}
for(const side of [-1,1]){
 const normal=pressure('normal',side),rookie=pressure('rookie',side);
 console.log('Давление · фланг',side,'шаги',normal,rookie);
 assert.ok(rookie>normal+20)
}
// Соперник сходится с шайбой у борта. Красным условия силового не меняем.
function challenge(level,team,speed){
 match.begin('match');s.phase='live';s.difficulty=level;
 const {all:[o,q,d],rivals:[h,b,f]}=s.lines[team];
 const sign=team?1:-1;
 for(const [m,x,y]of [[h,144,606],[b,0,714],[f,-130,567],[o,144,536],[q,-124,345],[d,-58,257]]){
  place(m,x,team?y:Rink.H-y,0,m===o?speed*sign:0)
 }
 own(h);s.age+=.6;o.think=0;assert.equal(s.lines[team].pressure,o);
 Rink.teams.ai(o);
 return o.challenge?+(o.challenge.at-s.age).toFixed(3):null
}
for(const level of ['normal','rookie'])assert.equal(challenge(level,0,120),.125);
assert.equal(challenge('normal',1,120),.125);
assert.equal(challenge('rookie',1,120),null);
assert.equal(challenge('rookie',1,150),.19);
function series(level,side,smart){
 const total={passes:0,complete:0,one:0,lead:0,stick:0};
 for(let i=0;i<10;i++){
  s.difficulty=level;match.begin('trio');hooks.smartPass=()=>smart;
  if(side>0){
   for(const m of s.men){m.x*=-1;m.side*=-1;skating.stickPos(m)}
   Object.assign(s.p,s.user.stick);tactics.reset();tactics.plan()
  }
  k.y=-1;step(88+i*4);a.passKey();step(13);k.y=0;step(6);
  a.actionDown();a.actionUp();step(95);
  total.passes+=s.stats.pass[0];total.one+=s.stats.one[0];total.complete+=s.stats.complete[0];
  total.lead+=s.stats.lead[0];total.stick+=s.stats.stick[0]
 }
 assert.equal(total.lead+total.stick,smart?total.passes:0);
 assert.equal(total.one,total.complete);return total
}
for(const smart of [false,true])for(const side of [-1,1]){
 const normal=series('normal',side,smart),rookie=series('rookie',side,smart);
 console.log(smart?'Казуал':'Стандарт',side,normal,rookie);
 assert.ok(rookie.complete>=normal.complete&&normal.complete>=8)
}
