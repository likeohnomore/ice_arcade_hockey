// Скамейка и составы в движке. Отдельно проверяем движение и полные матчи.
'use strict';
const assert=require('node:assert/strict'),{boot}=require('./fixture.cjs');
const {game:g}=boot(),{state:s,bench:b,match:m,official:o,penalties:p,dt}=g;
g.hooks.finish=()=>{};
function start(n=5,ai=false){
 m.begin('match',ai,n,null,{rulesetId:n===3?'simple':'khl',length:5});
}
function live(){
 s.phase='live';s.draw.done=true;s.tick++;o.before()
}
const nums=t=>Array.from(b.base(t),u=>u.number);
function check(){
 if(!b.eligible())return;
 for(let t=0;t<2;t++){
  const roster=s.men.filter(u=>u.t===t),keepers=s.keepers.filter(u=>u.t===t);
  assert.equal(keepers.length+roster.filter(u=>u.extra).length,1);
  assert.ok(roster.length<=6&&roster.length>=3);
  assert.equal(new Set(roster.map(u=>u.number)).size,roster.length);
  assert.equal(new Set(roster.map(u=>u.i)).size,roster.length);
  assert.equal(s.lines[t].all.length,roster.length);
  assert.ok(roster.every(u=>s.lines[t].all.includes(u)));
  assert.ok([...roster,...keepers].every(u=>Number.isFinite(u.x+u.y+u.vx+u.vy)));
  if(['ready','live'].includes(s.phase))
   assert.ok(roster.every(u=>!s.rules.box.calls.some(q=>q.number===u.number&&q.t===t)));
 }
 assert.ok(s.men.includes(s.user)&&s.user.t===0)
}
function step(n){
 for(let i=0;i<Math.round(n/dt);i++){
  s.age+=dt;b.tick();
  for(const u of s.men)if(b.skate(u)){
   g.skating.move(u,...u.motion);u.motion=null;
   g.physics.wall(u,g.geo.bodyR,0);g.physics.netSolid(u,g.geo.bodyR)
  }
  for(const k of s.keepers.slice())b.guard(k);
  check()
 }
}
start();const q=s.draw,time=s.stageTime;
assert.ok(b.choose(0,1));assert.deepEqual(nums(0),[19,36,64,23,11]);
assert.ok(!b.swap(0,19,36));assert.ok(b.swap(0,19,91));
assert.deepEqual(nums(0),[91,36,64,23,11]);
assert.ok(b.replaceGoalie(0));assert.equal(b.goalie(0).number,30);
assert.ok(b.toggle(0,true));assert.ok(!b.goalie(0));check();
assert.equal(q,s.draw);assert.equal(time,s.stageTime);
b.entry(0).auto=true;
g.checkpoint.saveOption()[0][1].call({});
start();g.checkpoint.loadOption()[0][1]();
assert.ok(b.entry(0).auto&&b.extra(0));assert.deepEqual(nums(0),[91,36,64,23,11]);
assert.ok(b.toggle(0,false));assert.equal(b.goalie(0).number,30);check();
for(const t of [0,1]){
 start();live();const k=b.goalie(t);
 assert.ok(!b.replaceGoalie(t));assert.ok(b.toggle(t,true));step(.8);
 assert.ok(k.transit&&b.goalie(t)===k&&!b.extra(t));
 assert.ok(b.toggle(t,false));step(2);assert.ok(!k.transit);
 assert.ok(b.toggle(t,true));step(3.9);
 assert.ok(!b.goalie(t)&&b.extra(t));assert.equal(s.stats.pulls[t],1);
 assert.ok(b.choose(t,1));check();
 assert.ok(b.toggle(t,false));step(8);
 assert.ok(b.goalie(t)&&!b.goalie(t).transit&&!b.extra(t));
 start();assert.ok(b.toggle(t,true));live();
 g.physics.goalFor(1-t);
 assert.equal(s.score[1-t],1);assert.equal(s.stats.emptyGoals[1-t],1);
 s.stageTime=0;m.tick();assert.ok(b.goalie(t));check();
 start();live();b.entry(t).auto=true;
 const [owner,target]=b.base(t);g.actions.take(owner);
 s.p.target=target;
 assert.ok(b.choose(t,2));step(13);
 assert.ok(s.men.includes(owner)&&s.men.includes(target));
 assert.equal(s.stats.changes[t],3);
 s.p.target=null;g.actions.take(b.base(t).find(u=>u.i===2));step(9);
 assert.equal(s.stats.changes[t],5);assert.deepEqual(nums(t),Array.from(b.line(t,2)));
 start();live();o.blow('icing',t,3);
 assert.ok(!b.choose(t,1));o.restart();assert.ok(b.blocked(t));
 assert.ok(!b.toggle(t,true));live();b.tick();assert.ok(b.choose(t,1));
 start();live();const penalized=b.base(t)[1].number;
 p.signal(b.base(t)[1],'hook',null,{stop:true});o.restart();
 assert.ok(!b.reserve(t).includes(penalized));assert.ok(b.toggle(t,true));
 assert.equal(s.lines[t].all.length,5);assert.ok(p.short(t));
 live();p.advance(120);check();
 assert.equal(s.lines[t].all.length,6);assert.ok(nums(t).includes(penalized));
 start(5,true);live();s.rules.period=3;s.time=12;s.age=3;
 const u=b.base(t)[1];u.y=g.M+g.dir(t)*201;g.actions.take(u);
 Object.assign(s.p,{y:u.y,controlAt:1});b.tick();assert.ok(!b.entry(t).pull);
 s.score[1-t]=1;b.tick();assert.ok(b.entry(t).pull);
}
start();live();b.choose(0,1);step(1.7);
assert.ok(s.stats.changes[0]>0&&b.entry(0).queue.length>0);
o.blow('out',null,4);o.restart();assert.equal(s.stats.changes[0],5);
assert.deepEqual(nums(0),Array.from(b.line(0,1)));
live();b.choose(0,2);step(1);const partial=nums(0);
assert.ok(b.keep(0));step(4);assert.deepEqual(nums(0),partial);
o.blow('cover',1,1);o.restart();assert.deepEqual(nums(0),partial);
start();b.entry(0).auto=true;b.entry(0).age=32;live();o.blow('out',null,4);o.restart();
assert.deepEqual(nums(0),Array.from(b.line(0,1)));assert.equal(s.stats.changes[0],5);
start();b.replaceGoalie(0);g.penaltyShot.start({t:0,victim:97});
assert.equal(s.penaltyShot.g.number,30);assert.ok(!b.open());
for(const id of ['attack','defend','shift','pull']){
 g.benchPanel.practice(id);assert.equal(s.benchPractice,id);check();
 if(id==='attack'||id==='defend')assert.ok(b.extra(id==='attack'?0:1));
 for(let i=0;i<6/dt;i++){
  if(s.phase==='live'&&i===Math.round(2/dt)){
   if(id==='shift')b.choose(0,1);
   if(id==='pull')b.toggle(0,true)
  }
  m.tick();check()
 }
}
let frames=0;
for(const n of [3,5])for(const mask of [1,2,3])for(const count of [0,1,2]){
 start(n,true);
 for(let i=0;i<count;i++){live();p.signal(b.base(mask===2?0:1)[1],'trip',null,{stop:true});o.restart()}
 for(let t=0;t<2;t++)if(mask&(1<<t))assert.ok(b.toggle(t,true));
 check();
 for(let i=0;i<10/dt;i++){
  m.tick();frames++;check();
  if(!['live','ready'].includes(s.phase))break
 }
}
console.log('OK · звенья, номера, смена у борта, владение и пас, проброс, штрафы, ИИ, пустые ворота, сохранение, тренировки.',frames,'тиков');
