'use strict';
// Заданные результаты в сетке и контрольные эпизоды на границе овертайма.
const assert=require('node:assert/strict');
const {fixture,clone,cupKey}=require('./pause-0702g.cjs');
const C=fixture().g.cup;
let paths=0;
for(const size of [16,32])for(let seed=1;seed<=128;seed++)for(let loss=0;loss<=Math.log2(size);loss++){
 let c=C.create(size,'aurora',{length:2,periods:3},seed);
 while(!C.champion(c)){
  const score=c.rounds.length===loss?[1,2]:[2,1];
  c=clone(C.advance(c,C.pair(c),score,seed%2));
  assert(C.valid(c));assert.deepEqual(C.run(c).at(-1).goals,score);
 }
 assert.equal(C.champion(c)==='aurora',loss===Math.log2(size));
 assert.equal(C.run(c).length,Math.min(loss+1,Math.log2(size)));
 assert.equal(c.rounds.flat().length,size-1);paths++
}
console.log('OK paths:',paths);
for(const size of [16,32]){
 const data=new Map(),c=C.create(size,'aurora',{length:1},117);
 data.set(cupKey,JSON.stringify(c));
 function load(label){
  const a=fixture(data),{g}=a;let rows;
  g.ui.panels=(t,b,items)=>{rows=items};g.broadcast.entrance=()=>{};
  g.cupPanel.open();rows.find(r=>r[0]===label)[1]();return a
 }
 const a=load('Играть 5×5');
 a.s.rules.period=3;a.s.time=.001;a.s.phase='live';a.s.draw.done=true;
 for(let i=0;i<2000&&!a.s.ot;i++)a.g.match.tick();
 assert(a.s.ot);assert.equal(a.s.rules.otNumber,1);
 assert(a.g.cupPanel.checkpoint());
 const {g,s}=load('Продолжить матч');
 assert(s.ot);assert.equal(s.rules.otNumber,1);assert.equal(s.time,60);
 g.post.final=done=>done();g.design.result=(r,t,j,done)=>done();
 for(let i=0;i<2000&&s.phase!=='live';i++)g.match.tick();
 assert.equal(s.phase,'live');g.physics.goalFor(size===16?0:1);
 for(let i=0;i<2000&&s.phase!=='end';i++)g.match.tick();
 assert.equal(s.phase,'end');
 const saved=JSON.parse(data.get(cupKey));assert(C.valid(saved));assert.equal(C.run(saved)[0].ot,1);
 assert.equal(!!C.champion(saved),size===32);assert.equal(C.run(saved).length,1);
 console.log('OK OT / save / reload / golden goal',size)
}
