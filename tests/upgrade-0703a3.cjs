'use strict';
// В корне нужны обе сборки HTML, из веток Rev_07.03a.2 и Rev_07.03a.3.
const assert=require('node:assert/strict');
const {fixture,clone,root,manual,copy,cupKey}=require('./pause-0703a3.cjs');
const old='led.0703a2.',binding='led.input.v3';
for(const size of [16,32]){
 const data=new Map(),a=fixture(data,false,true),{g,s}=a;
 g.bind.select('standard');
 assert(g.bind.assignMouse('shoot','Mouse11').message);
 assert(g.bind.assignMouse('pass',null).message);
 g.bind.setMouseLock(false);g.bind.setMobileAssist(false);g.ui.setPace('slow');
 const profile=JSON.parse(data.get(old+binding));
 profile.profiles.standard.pc.trick=[null];
 profile.profiles.standard.pc.cut=['KeyU',null];
 profile.profiles.standard.pc.aimL=[null];
 profile.profiles.standard.pad.trick=[null];
 data.set(old+binding,JSON.stringify(profile));
 g.ui.startGame('match',false,3,null,{reactions:1,clubs:['aurora','wolves'],length:2});
 s.time=68.5;s.rules.period=2;s.score=[2,1];
 assert(a.cp.save());s.time=55;a.event('blur');assert(data.has(old+'interrupted'));
 const C=g.cup;
 let c=C.create(size,'aurora',{length:2,reactions:1,difficulty:'normal'},182);
 c=C.advance(c,C.pair(c),[2,1]);const ids=C.pair(c);
 g.ui.startGame('match',false,5,null,{...c.cfg,clubs:ids,host:C.host(c),medical:{plans:ids.map(id=>C.plan(c,id))}});
 s.rules.period=3;s.time=37;s.score=[1,2];s.rules.goals=[[1,0],[1,1]];
 c.checkpoint=clone(g.checkpoint.snapshot());assert(C.valid(c));assert(g.checkpoint.decode(c.checkpoint));
 data.set(old+'led.cup.0502',JSON.stringify(c));data.set(old+'chosen','1');
 const source=[...data];
 for(let round=0;round<2;round++){
  const b=fixture(data,round===1),bind=b.g.bind;
  assert.equal(b.cp.read().time,68.5);assert.equal(b.cp.interrupted().time,55);
  assert.deepEqual(clone(b.cp.read().score),[2,1]);assert.equal(b.cp.read().cfg.reactions,1);
  assert.equal(b.v.playRate,.5);assert(!bind.mouseLock);assert(!bind.mobileAssist);
  assert.equal(bind.lookupCode('pc','Mouse11','attack'),'shoot');
  assert.equal(bind.lookupCode('pc','KeyU','attack'),'cut');
  for(const key of ['KeyE','Mouse0','Mouse2'])assert.equal(bind.lookupCode('pc',key,'attack'),undefined);
  assert.equal(bind.lookupCode('pad',4,'attack'),undefined);
  bind.setMouseLock(false);
  const updated=JSON.parse(data.get(root+binding)).profiles.standard;
  assert.deepEqual(updated.pc.trick,[null]);assert.deepEqual(updated.pad.trick,[null]);
  assert.deepEqual(updated.pc.cut,['KeyU',null]);
  b.cp.restore(b.cp.read());assert.equal(b.s.rules.period,2);assert.equal(b.s.skaterCount,3);
  b.g.ui.lobby();
  let actions;b.g.ui.panels=(t,body,items)=>{actions=items};b.g.cupPanel.open();
  actions.find(r=>r[0]==='Продолжить матч')[1]();
  assert.equal(b.s.rules.period,3);assert.equal(b.s.time,round?29:37);assert.equal(b.s.rules.stage,'cup');
  assert.deepEqual(clone(b.s.score),[1,2]);assert.equal(b.s.rules.reactions,1);
  assert.deepEqual(clone(b.s.clubs.map(c=>c.id)),ids);
  b.s.time=29;b.event('pagehide');
  const current=JSON.parse(data.get(cupKey));assert.equal(current.checkpoint.time,29);
  assert.deepEqual(current.rounds,c.rounds);assert(data.get(manual));assert(data.has(copy));
  for(const [k,v]of source)assert.equal(data.get(k),v,k)
 }
 console.log('OK',size,'match, automatic copy, Cup, two boots, pace, buttons and empty slots')
}
