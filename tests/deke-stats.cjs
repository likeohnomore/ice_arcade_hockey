// Контролируемый эксперимент. Считаем владение по факту через полсекунды
// после прохода. Оценка урока не влияет на сравнение с прямым ходом.
'use strict';
const assert=require('node:assert/strict');
const {boot}=require('./fixture.cjs');
const {game:g}=boot(),{state:s,keys:k,match:m,actions:a,dekeDrills:D}=g;
g.view.screen='play';g.bind.select('standard');
const report={revision:'03.12e',rate:120,duel:{},pair:{}};
for(const [name,at] of Object.entries({straight:null,early:0,onTime:12,late:24,after:40})){
 const result=report.duel[name]={at,starts:0,started:0,retained:0,stolen:0,examples:[]};
 for(const side of [-1,1])for(const grip of [-1,1])for(const variant of [0,1]){
  const q=D.begin('drag',side,false,false,variant);q.u.side=grip;
  g.skating.stickPos(q.u);Object.assign(s.p,q.u.stick);
  k.y=-1;result.starts++;
  let locked;
  for(let i=0;i<395&&!q.done;i++){
   if(i===at&&g.dekes.start(q.u,'drag',side,q.heading,'test'))result.started++;
   m.tick();
   if(q.foe.poke){locked??=q.foe.pokeAngle;assert.equal(q.foe.pokeAngle,locked)}
  }
  assert.ok(q.done);
  if(q.stolen)result.stolen++;
  const kept=!!q.past&&s.age-q.past>=.5&&s.p.holder===q.u;
  if(kept)result.retained++;
  result.examples.push({side,grip,variant,kept,move:q.at,jab:q.jab,loss:q.stolen?.time})
 }
}
const {straight,onTime,late}=report.duel;
assert.ok(straight.stolen>0&&straight.retained>0&&onTime.retained>straight.retained);
assert.ok(late.stolen>onTime.stolen&&late.examples.some(e=>e.loss&&e.move!==undefined&&e.loss>=e.move));
for(const [name,pass] of [['give',true],['carry',false],['carryWithPass',true],['giveWithoutPass',false]]){
 const row=report.pair[name]={starts:0,returned:0,shots:0,onTarget:0,goals:0};
 for(const side of [-1,1])for(const grip of [-1,1])for(const time of [14,17,20])for(const scheme of ['standard','casual']){
  g.bind.select(scheme);const q=D.begin(name.startsWith('give')?'give':'carry',side);
  q.u.side=grip;g.skating.stickPos(q.u);Object.assign(s.p,q.u.stick);
  row.starts++;k.y=-1;
  for(let i=0;i<485&&!q.done;i++){
   if(i===time&&pass)a.passKey();
   k.x=pass&&s.p.holder!==q.u?-.38*side:0;
   if(i>=(pass?112:88)&&!s.shots[0]&&s.p.holder===q.u&&!q.u.intent){
    k.goalX=side*.78;a.actionDown();a.actionUp()
   }
   m.tick();assert.equal(s.user,q.u)
  }
  assert.ok(q.done);if(q.returned&&s.stats.complete[0]===2)row.returned++;
  if(q.shot)row.shots++;if(q.saved?.onTarget||s.score[0])row.onTarget++;
  row.goals+=s.score[0]
 }
}
assert.ok(report.pair.give.returned>0&&report.pair.give.onTarget>0&&report.pair.carry.onTarget>0);
console.log(JSON.stringify(report,null,2));
