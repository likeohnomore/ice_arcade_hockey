// node tools/build.cjs && node tests/cup-0702g.cjs [16|32] [win|loss]
// Полные периоды на тактах матча. Решающие голы задаёт стенд через goalFor.
// Для отдельной проверки без подсказанного исхода см. input-0702g.cjs.
'use strict';
const assert=require('node:assert/strict');
const {fixture,clone,root,manual,copy,cupKey}=require('./pause-0702g.cjs');
const oldCup=cupKey.replace('0702g','0702e');
function open(data){
 const a=fixture(data),{g}=a;
 let rows,title;
 g.ui.panels=(t,body,items)=>{title=t;rows=items};
 g.broadcast.entrance=g.broadcast.stop=()=>{};
 g.post.final=done=>done();
 g.design.result=(review,table,replay,done)=>done();
 g.squad.setAuto(true);g.tape.set(false);
 g.cupPanel.open();
 return {...a,select(label){
  const r=rows.find(([key])=>key===label);assert(r,label+' @ '+title);r[1]()
 },title:()=>title}
}
function play(size,win){
 const init=fixture(),C=init.g.cup;
 init.start(3);assert(init.cp.save(null));
 const data=init.data,prior=data.get(manual),c=C.create(size,'aurora',{length:1,difficulty:'normal'},117);
 c.cfg.reactions=1;c.cfg.enabledFeatures.push('reactions');
 const old=JSON.stringify(c);data.set(oldCup,old);
 let a=open(data),cup=c,round=0;
 while(!C.champion(cup)){
  const ids=C.pair(cup);
  // 16 клубов подряд на одной странице, 32 с перезапусками между раундами.
  if(size===32&&round)a=open(data);
  const {s,g}=a;
  a.select('Играть 5×5');
  assert.equal(s.rules.stage,'cup');assert.equal(s.rules.reactions,0);assert(!g.reactions.enabled());
  assert.deepEqual(clone(s.clubs.map(q=>q.id)),ids);assert.equal(s.rules.periods,3);
  assert.equal(s.rules.period,1);assert.equal(s.time,60);
  const target=win?0:1,seen=new Set();
  let ticks=0,scripted=0;
  while(s.phase!=='end'&&++ticks<90000){
   seen.add(s.rules.period);
   if(s.phase==='live'&&!s.penaltyShot&&!s.rules.award&&!s.rules.box.pending.length){
    // Держим запас для прохода или вылета, не изменяя время, счёт и турнир напрямую.
    if(s.score[target]<s.score[1-target]+2&&s.time>3){
     const n=s.score[target];g.physics.goalFor(target);scripted+=s.score[target]-n
    }
   }
   g.match.tick();
   assert(!s.medical?.choice);
  }
  assert.equal(s.phase,'end');assert.deepEqual([...seen],[1,2,3]);assert(ticks>=3*60/g.dt-1);
  assert.equal(s.score[0]>s.score[1],win);assert.deepEqual(clone(s.stats.responses),[0,0]);
  cup=JSON.parse(data.get(cupKey));assert(C.valid(cup));assert.equal(cup.checkpoint,null);
  assert.equal(cup.cfg.reactions,0);assert(!cup.cfg.enabledFeatures.includes('reactions'));
  const runs=C.run(cup);assert.equal(runs.length,++round);
  assert.deepEqual(runs.at(-1).goals,s.score);assert.equal(runs.at(-1).rival,ids[1]);
  assert.equal(data.get(oldCup),old);assert.equal(data.get(manual),prior);assert(!data.has(copy));
  console.log(size,win?'win':'loss',round,ids[1],s.score.join(':'),ticks,scripted,a.title());
  const raw=data.get(cupKey);g.cupPanel.finish('');assert.equal(data.get(cupKey),raw);
 }
 assert.equal(round,win?Math.log2(size):1);
 assert.equal(C.champion(cup)===cup.user,win);
 assert.equal(cup.rounds.flat().length,size-1);
 assert.equal(open(data).title(),win?'Кубок твой!':'Вылет из Кубка');
}
for(const size of process.argv[2]?[+process.argv[2]]:[16,32])
 for(const win of process.argv[3]?[process.argv[3]==='win']:[true,false])play(size,win);
