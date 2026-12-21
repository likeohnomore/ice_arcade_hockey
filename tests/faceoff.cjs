// Розыгрыш на каждой отметке. Приём, физическое владение и счёт — три отдельных события.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {match:m,actions:a,state:s,keys:k,faceoff:f,dist,dt}=Rink;
const step=n=>{while(n-->0)m.tick()};
const cases=[['back',0],['wing',1],['wing',-1],['tie',1],['tie',-1]];
assert.equal(new Set(f.spots.map(p=>p.x+','+p.y)).size,9);
let played=0,perfect=0;const byLevel={rookie:0,normal:0,pro:0};
for(const n of [3,5])for(let i=0;i<9;i++)for(const level of ['rookie','normal','pro']){
 s.difficulty=level;let options=0;
 for(const [kind,x] of cases){
  m.begin('match',false,n,i);
  const q=s.draw;
  assert.equal(q.index,i);assert.equal(q.practice,true);
  assert.equal(dist(s.p,q.spot),0);
  assert.equal(s.men.length,n*2);
  for(const u of s.men){
   const test={x:u.x,y:u.y};Rink.physics.wall(test,Rink.geo.bodyR,0);
   assert.ok(dist(u,test)<1e-5);
   if(u.i===0)assert.equal(dist(u.stick,s.p),5);
   for(const v of [...s.men,...s.keepers])if(u!==v)assert.ok(dist(u,v)>Rink.geo.bodyR*2)
  }
  step(274);assert.equal(s.phase,'ready');assert.ok(f.open());
  k.x=x;kind==='tie'?a.actionDown():a.passKey();
  assert.equal(q.accepted.kind,kind);assert.equal(k.queue,0);
  k.x=-x;a.passKey();a.actionDown();a.actionUp();
  assert.equal(q.accepted.kind,kind);if(x)assert.equal(q.accepted.side,x);
  assert.equal(s.events.filter(e=>e.type==='drawInput').length,1);
  while(s.phase==='ready')m.tick();
  assert.equal(q.move,kind);assert.equal(q.done,false);assert.equal(s.p.holder,null);
  assert.equal(s.time,90);assert.deepEqual(s.stats.draws,[0,0]);
  if(q.scramble){
   assert.ok(kind==='tie'||q.countered);
   assert.equal(s.p.target,null);assert.ok(s.men.filter(v=>!v.i).every(v=>v.drawLock>0));
  }else{
   assert.equal(s.p.target,s.user);
   if(kind==='wing')assert.equal(s.user.number,x===1?88:17);
   if(kind==='back')assert.ok(n===5?s.user.i>=3:s.p.route.y>s.user.y)
  }
  k.x=0;step(250);
  assert.ok(q.done&&s.p.holder);
  assert.equal(q.team,s.p.holder.t);assert.equal(q.number,s.p.holder.number);
  assert.equal(s.stats.draws[q.team],1);
  assert.deepEqual(s.stats.pass,[0,0]);assert.deepEqual(s.stats.complete,[0,0]);assert.deepEqual(s.shots,[0,0]);
  assert.equal(s.events.filter(e=>e.type==='drawResult').length,1);
  if(q.team===0){perfect++;byLevel[level]++;options++}
  else assert.ok(q.countered,'Потеря без противодействия');
  played++
 }
 assert.ok(options>=2)
}
assert.ok(byLevel.rookie>byLevel.normal&&byLevel.normal>byLevel.pro);
console.log(byLevel);
console.log(played,'розыгрышей с точным вводом. У красных',perfect);
s.difficulty='normal';
for(const n of [3,5]){
 for(let i=0;i<9;i++){
  m.begin('match',false,n,i);step(550);
  assert.equal(s.draw.accepted,null);assert.equal(s.draw.team,1);
  assert.match(f.feedback(s.draw),/Поздно/);
  m.begin('match',false,n,i);
  a.actionDown();step(460);assert.match(f.feedback(s.draw),/Рано/);
  m.begin('match',false,n,i);s.stageTime=.45;a.passKey();assert.equal(s.draw.accepted,null);
  s.stageTime=.44;a.actionDown();assert.equal(s.draw.accepted.kind,'tie');
  step(72);assert.equal(s.draw.move,'tie');assert.equal(k.held,false);
  m.begin('match',false,n,i);s.stageTime=.001;step(1);
  a.passKey();a.actionDown();a.actionUp();
  assert.equal(s.draw.late,true);assert.ok(!k.held&&!k.queue);assert.equal(s.user.i,0);
  m.begin('match',false,n);s.time=47.2;s.score=[2,1];s.shots=[6,4];s.phase='live';
  assert.ok(f.restart(i,'stop'));assert.equal(s.draw.reason,'stop');
  assert.equal(dist(s.p,f.spots[i]),0);
  assert.equal(s.phase,'ready');assert.equal(s.skaterCount,n);
  assert.ok(!f.restart(99,'missing'));
  assert.ok(!f.restart(-1,'missing'));
  s.stageTime=.16;a.passKey();
  while(s.phase==='ready'){assert.equal(s.time,47.2);m.tick()}
  assert.equal(s.time,47.2-dt);assert.deepEqual(s.score,[2,1]);assert.deepEqual(s.shots,[6,4]);
  step(120);assert.equal(s.stats.draws[0]+s.stats.draws[1],1)
 }
 m.begin('match',false,n);s.phase='live';Rink.physics.goalFor(0);s.stageTime=.001;m.tick();
 assert.equal(s.draw.reason,'goal');assert.equal(s.draw.index,0);assert.equal(s.score[0],1);
 s.phase='live';s.time=.001;s.score=[1,1];m.tick();
 assert.equal(s.draw.reason,'overtime');assert.equal(s.draw.index,0);assert.ok(s.ot);
 m.begin('pair');assert.equal(s.draw,null);
}
console.log('Границы окна, ранний ввод, повтор, опоздание, смена точки, гол, время и овертайм OK');
