'use strict';
// node tests/long-0703a5.cjs. 60 минут по часам матча на ускоренном стенде.
const assert=require('node:assert/strict');
const {fixture,clone}=require('./pause-0703a5.cjs');
const {s,g}=fixture();
g.squad.setAuto(true);g.ui.setLevel('normal',false);
g.ui.startGame('match',false,5,null,{clubs:['aurora','wolves'],length:20,discipline:'medium',reactions:1});
g.broadcast.stop=()=>{};g.tape.set(false);
const seen=new Set(),phases=new Set();
let ticks=0;
while(s.phase!=='end'&&++ticks<900000){
 seen.add(s.rules.period);phases.add(s.phase);g.match.tick();
 if(ticks%1000===0){
  assert(Number.isFinite(s.time)&&s.time>=0);
  assert([...s.men,s.p].every(o=>Number.isFinite(o.x+o.y+o.vx+o.vy)));
  assert(g.reactions.enabled());
 }
}
assert.equal(s.phase,'end');assert.deepEqual([...seen],[1,2,3]);assert(ticks>=3600/g.dt-1);
assert(s.stats.responses.every(n=>Number.isInteger(n)&&n>=0));assert.notEqual(s.score[0],s.score[1]);
const review=g.review.capture();
assert.equal(review.finished,true);assert.deepEqual(review.totals.score,s.score);
console.log({ticks,score:s.score,shots:s.shots,phases:[...phases],penalties:s.rules.box.count,hits:s.stats.hits,periods:s.rules.goals});
