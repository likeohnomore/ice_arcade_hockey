// Матч 5×5, дополнительные полевые игроки и возврат к малым составам.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,match,actions:a,physics,tactics}=Rink;
const step=n=>{while(n-->0)match.tick()};
function checkRoster(n){
 assert.equal(s.skaterCount,n);assert.equal(s.men.length,n*2);
 assert.equal(s.keepers.length,2);
 for(const {t,all,rivals} of s.lines){
  assert.equal(s.keepers.filter(g=>g.t===t).length,1);
  assert.equal(all.length,n);assert.equal(rivals.length,n);
  assert.equal(new Set(all.map(m=>m.number)).size,n);
  for(const m of all){
   assert.ok(Number.isInteger(m.number)&&Math.abs(m.x)<Rink.B);
   const other=rivals.find(o=>o.i===m.i);
   assert.equal(m.x,-other.x);assert.equal(m.y+other.y,Rink.M*2)
  }
 }
}
const start=()=>match.begin('match',false,5);
for(const direction of [-1,1]){
 start();checkRoster(5);
 k.x=direction;s.stageTime=.002;a.passKey();step(1);
 assert.equal(s.p.target,s.user);assert.equal(Math.sign(s.user.x),direction);
 step(65);assert.ok(s.men.every(m=>Number.isFinite(m.x+m.y+m.vx+m.vy)));
}
for(const t of [0,1]){
 start();s.phase='live';
 const g=s.keepers[t];s.p.frozen=g;g.hold=.34;
 tactics.plan();
 assert.deepEqual(s.lines[t].all.map(m=>m.outletSide).sort((a,b)=>a-b),[-1,-.5,0,.5,1]);
 step(45);assert.equal(s.p.frozen,null);assert.equal(s.p.last,g);
 for(const i of [3,4]){
  start();s.phase='live';s.p.last=s.lines[t].all[i];
  physics.goalFor(t);assert.equal(s.score[t],1);assert.equal(s.scorer,s.lines[t].all[i]);
  assert.ok(s.goalLabel.includes(String(s.scorer.number)));
  s.stageTime=.001;step(1);checkRoster(5);assert.equal(s.phase,'ready')
 }
}
for(const i of [1,2,3,4]){
 start();s.phase='live';const h=s.user,f=s.lines[0].all[i];
 const offsets=[null,[-150,0],[150,0],[0,150],[0,-150]];
 for(const m of s.lines[0].all.slice(1)){
  m.x=h.x+offsets[m.i][0];m.y=h.y+offsets[m.i][1];Rink.skating.stickPos(m)
 }
 for(const o of s.lines[1].all){o.y=188;Rink.skating.stickPos(o)}
 a.take(h);Object.assign(s.p,h.stick);tactics.plan();
 for(const line of s.lines)assert.deepEqual(line.all.filter(m=>m.spacing).map(m=>m.spacing).sort(),[-1,1]);
 k.x=(f.x-h.x)/150;k.y=(f.y-h.y)/150;
 a.passKey();assert.equal(s.p.target,f);assert.equal(s.user,f);
 start();s.phase='live';const defender=s.lines[0].all[i];
 s.p.x=defender.x;s.p.y=defender.y;
 a.selectDefender();assert.equal(s.user,defender)
}
start();s.phase='live';s.time=.001;step(1);
assert.ok(s.ot);checkRoster(5);assert.equal(s.phase,'ready');
s.phase='live';s.p.last=s.lines[1].all[4];physics.goalFor(1);s.stageTime=.001;step(1);
assert.equal(s.phase,'end');
for(const [type,n] of [['trio',5],['pair',3],['bank',1],['solo',1],['shoulder',2]]){
 start();match.begin(type);assert.equal(s.men.length,n);assert.equal(s.skaterCount,0)
}
match.begin('match');checkRoster(3);
console.log('OK · 5×5, обе стороны, вбрасывания, выход от вратаря, пас и смена, голы, овертайм, тренировки и 3×3')
