'use strict';
// Сетка и результаты моделируются, сами матчи здесь не разыгрываются.
const assert=require('node:assert/strict');
const {boot}=require('./stick-0701.cjs');
const {cup:C,rosters}=boot().game;
const clone=x=>JSON.parse(JSON.stringify(x));
let paths=0;
for(const [rulesetId,periods] of [['standard',3],['khl',3],['nhl',3],['simple',1],['simple',3]])for(const size of [16,32])for(const {id} of rosters.clubs){
 const rounds=Math.log2(size);
 for(let lose=0;lose<=rounds;lose++){
  let c=C.create(size,id,{length:1,rulesetId,periods},paths++),start=clone(c.field);
  assert.ok(C.valid(c));assert.equal(c.cfg.rulesetId,'standard');assert.equal(c.cfg.periods,3);
  assert.ok(C.valid({...c,cfg:{...c.cfg,rulesetId,periods}}));assert.equal(c.field.length,size);assert.equal(new Set(c.field).size,size);
  for(let k=0;k<rounds;k++){
   const pair=C.pair(c),before=JSON.stringify(c);
   assert.equal(pair[0],id);assert.notEqual(pair[0],pair[1]);
   assert.throws(()=>C.advance(c,[id,id],[1,0]));assert.throws(()=>C.advance(c,pair,[1,1]));
   const score=lose===k?[3,4]:[4,3];
   const next=C.advance(c,pair,score,k%3);
   assert.equal(JSON.stringify(c),before);
   assert.equal(JSON.stringify(C.advance(clone(c),pair,score,k%3)),JSON.stringify(next));
   c=clone(next);assert.ok(C.valid(c));assert.deepEqual(c.field,start);
   assert.deepEqual(clone(C.run(c)[k].goals),score);
   assert.equal(C.run(c)[k].rival,pair[1]);
   if(lose===k)break;
   assert.equal(c.rounds.length,k+1)
  }
  assert.equal(C.pair(c),null);assert.equal(C.champion(c)===id,lose===rounds);
  assert.equal(c.rounds.flat().length,size-1);
  assert.equal(C.run(c).length,Math.min(rounds,lose+1));
  assert.throws(()=>C.advance(c,[id,id],[4,2]));
  const bad=clone(c);bad.rounds[0][0].score=[0,0];assert.equal(C.valid(bad),false)
 }
}
console.log('OK ·',paths,'путей, все клубы, оба размера, вылет в каждом раунде и титул');
