'use strict';
// node tests/kits.cjs
const assert=require('node:assert/strict');
const {boot,storage}=require('./fixture.cjs');
const g=boot().game,{rosters:r,kits:K,crests,checkpoint:save,state:s,cup:C}=g;
const copy=value=>JSON.parse(JSON.stringify(value));
const selections=p=>p.sets.map(k=>k.index).join('');
const count={'01':0,'00':0,'11':0,'10':0};
const ids=new Set(),logos=new Set();
let minimum=Infinity;
for(const a of r.clubs){
 ids.add(a.id);
 const k=K.get(a);
 logos.add(crests.badge(k));
 assert.match(crests.badge(k,false,true),/currentColor/);
 assert.equal(K.get(a,1).id,a.id);
 assert.notEqual(K.get(a,1).main,k.main);
 for(const b of r.clubs){
  const pair=K.resolve([a,b]),rev=K.resolve([b,a],1);
  assert.equal(pair.sets[0],rev.sets[1]);
  assert.equal(pair.sets[1],rev.sets[0]);
  assert.equal(pair.sets[0].id,a.id);assert.equal(pair.sets[1].id,b.id);
  if(a===b)assert.equal(selections(pair),'01');
  assert.equal(pair.switched,selections(pair)!=='01');
  assert.ok(pair.contrast>=4.5,[a.id,b.id]);
  count[selections(pair)]++;
  minimum=Math.min(minimum,pair.contrast);
  assert.equal(selections(K.resolve([a,b],0,copy(K.snapshot(pair)))),selections(pair))
 }
}
assert.equal(ids.size,32);assert.equal(logos.size,32);
assert.deepEqual(count,{'01':640,'00':370,'11':14,'10':0});
console.log('OK · 32 клуба, 64 комплекта, 1 024 пары для обеих сторон управления',count,minimum.toFixed(3));
for(const [a,b,n,expected] of [['bears','lynx',5,'00'],['lighthouse','sparrows',3,'11'],['aurora','aurora',5,'01']]){
 g.ui.startGame('match',false,n,null,{rulesetId:n===3?'simple':'khl',clubs:[a,b]});
 const picked=s.uniform;
 assert.equal(selections(picked),expected);
 if(a===b)assert.notEqual(K.label(0),K.label(1));
 g.bench.choose(0,2);g.bench.replaceGoalie(0);g.match.resetRound(0,'load');
 assert.equal(s.uniform,picked);
 const v=copy(save.snapshot());
 assert.deepEqual(v.uniform,copy(K.snapshot(picked)));
 for(const uniform of [v.uniform,undefined,{ids:[b,a],host:1,sets:[1,0]},{host:0,sets:[7,7]}]){
  save.restore(save.decode(copy({...v,uniform})));
  assert.deepEqual(copy(K.snapshot(s.uniform)),v.uniform)
 }
}
console.log('OK · смены, вбрасывание, старые и новые сохранения быстрого матча 3×3 и 5×5');
const key='led.cup.0502';
for(const size of [16,32]){
 let event;
 for(let seed=1;seed<100;seed++){
  event=C.create(size,'bears',{rulesetId:'khl',length:3,periods:3},seed);
  if(C.host(event)===1)break
 }
 assert.equal(C.host(event),1);
 storage.clear();storage.set(key,JSON.stringify(event));
 const member=C.pair(event).join('/');
 let expected;
 for(const mode of ['start','resume','legacy']){
  if(mode==='legacy'){
   const v=JSON.parse(storage.get(key));delete v.checkpoint.uniform;storage.set(key,JSON.stringify(v))
  }
  const env=boot(390,844,true),game=env.game;
  const click=text=>env.items.find(i=>i.innerHTML.includes(text)).onclick();
  game.ui.lobby();env.el('cup').onclick();click(mode==='start'?'Играть 5×5':'Продолжить матч');
  const p=game.state.uniform;
  assert.equal(p.host,1);assert.equal(p.sets.map(k=>k.id).join('/'),member);
  if(!expected)expected=copy(K.snapshot(p));
  assert.deepEqual(copy(K.snapshot(p)),expected);
  game.ui.pauseGame();click('К сетке Кубка');
  assert.deepEqual(JSON.parse(storage.get(key)).checkpoint.uniform,expected)
 }
}
console.log('OK · игрок в гостях, Кубок на 16 и 32 клуба, загрузка с комплектами и без них');
