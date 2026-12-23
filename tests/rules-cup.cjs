'use strict';
// node tests/rules-cup.cjs
const assert=require('node:assert/strict');
const {boot,storage}=require('./fixture.cjs');
const key='led.cup.0502',quick='led.match.save.0501',read=()=>JSON.parse(storage.get(key));
const {cup:C,rosters}=boot().game;
const clone=x=>JSON.parse(JSON.stringify(x));
let paths=0;
for(const size of [16,32])for(const {id} of rosters.clubs){
 const rounds=Math.log2(size);
 for(let lose=0;lose<=rounds;lose++){
  let c=C.create(size,id,{length:1,rulesetId:'nhl'},paths++),start=clone(c.field);
  assert.ok(C.valid(c));assert.equal(c.field.length,size);assert.equal(new Set(c.field).size,size);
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
let env,g,s,view;
function load(w=390,h=844){
 env=boot(w,h,w<1000);g=env.game;s=g.state;view=g.view;g.ui.lobby()
}
const html=()=>env.el('panel').innerHTML;
function click(text){
 const option=env.items.find(i=>i.innerHTML.includes(text));assert.ok(option,text+' / '+html().slice(0,120));
 option.onclick()
}
function live(){
 s.phase='live';s.draw.done=true;s.tick++;g.official.before()
}
function horn(){
 s.time=.001;live();g.match.tick()
}
function restart(){
 assert.equal(s.phase,'whistle');s.stageTime=0;g.match.tick();assert.equal(s.phase,'ready')
}
function finish(a,b){
 s.score=[a,b];s.rules.period=s.rules.periods;horn();
 assert.equal(view.screen,'cup');assert.equal(s.phase,'end')
}
function menu(){env.el('cup').onclick();assert.equal(view.screen,'cup')}
for(const [size,w,h] of [[16,390,844],[32,844,390],[32,1280,720]]){
 storage.clear();load(w,h);
 env.el('playFive').onclick();s.score=[7,5];g.checkpoint.saveOption()[0][1].call({});g.ui.lobby();
 const fast=storage.get(quick);
 menu();click(size===16?'16 клубов':'32 клуба');click('Выбрать клуб');click('Предыдущие');click('Ручей');
 click('Сложность · Обычный');click('Правила · КХЛ');click('Период · 2');click('Жеребьёвка');
 click('Вся сетка');
 const pages=new Set();
 for(let i=0;i<size/8;i++){
  const sheet=html();pages.add(sheet);assert.equal(sheet.split('class="cupGame').length-1,4);click('Матчи ›')
 }
 assert.equal(pages.size,size/8);assert.ok(html().includes('myClub'));
 env.items[1].onclick();assert.ok(html().includes('Победитель №1'));env.key('Escape');
 click('Перемешать');assert.ok(!storage.has(key));click('Начать Кубок');
 const initial=read();assert.equal(initial.user,'brook');assert.equal(initial.field.length,size);
 assert.equal(initial.cfg.length,3);assert.equal(initial.cfg.rulesetId,'nhl');
 click('Составы');assert.equal(view.screen,'roster');assert.match(html(),/Ручей/);
 env.items[1].onclick();env.items[3].onclick();env.key('Escape');click('К Кубку');
 click('Играть 5×5');assert.equal(s.difficulty,'pro');assert.equal(s.skaterCount,5);
 assert.equal(s.rules.stage,'cup');assert.equal(s.time,180);
 assert.equal(g.checkpoint.saveOption().length,0);
 s.score=[2,2];horn();restart();assert.equal(s.rules.period,2);
 assert.equal(read().checkpoint.period,2);assert.equal(s.time,180);
 g.bench.choose(0,2);g.bench.replaceGoalie(0);
 live();const target=g.bench.base(1)[1];
 assert.ok(g.penalties.signal(target,'hook',null,{stop:true}));restart();
 assert.equal(s.rules.box.calls.length,1);s.time=17.25;
 s.stamina[1][target.number].value=52.75;
 s.stamina[0][s.user.number].value=39.25;
 const energy=clone(g.stamina.save());
 g.ui.pauseGame();click('К сетке Кубка');
 assert.equal(s.difficulty,'normal');click('Главное меню');
 assert.equal(storage.get(quick),fast);
 load(w,h);menu();click('Продолжить матч');assert.equal(s.time,17.25);assert.deepEqual(clone(g.stamina.save()),energy);
 assert.equal(s.rules.period,2);assert.equal(s.rules.box.calls[0].number,target.number);
 assert.equal(g.bench.entry(0).index,2);assert.equal(g.bench.goalie(0).number,30);
 assert.equal(s.clubs[1].id,C.pair(initial)[1]);assert.equal(s.rules.rulesetId,'nhl');
 horn();restart();horn();assert.ok(s.ot);assert.equal(s.rules.otNumber,1);
 assert.equal(s.time,180);assert.equal(s.rules.goals.length,3);
 live();s.time=g.dt;s.rules.fraction=1;g.physics.goalFor(1);assert.equal(s.phase,'live');
 g.official.after();restart();assert.equal(s.rules.otNumber,2);assert.equal(s.time,180);
 g.ui.pauseGame();click('К сетке Кубка');load(w,h);menu();click('Продолжить матч');
 assert.equal(s.rules.otNumber,2);assert.equal(s.time,180);assert.equal(env.el('clock').dataset.period,'ОТ 2');
 live();g.physics.goalFor(0);assert.equal(s.phase,'goal');s.stageTime=0;g.match.tick();
 assert.equal(view.screen,'cup');assert.ok(!read().checkpoint);assert.equal(read().rounds.length,1);
 assert.equal(C.run(read())[0].ot,2);assert.deepEqual(clone(C.run(read())[0].goals),[3,2]);
 click('Статистика матча');assert.match(html(),/Овертайм 2/);click('К Кубку');
 for(let i=1;i<Math.log2(size);i++){
  const before=read();
  click('Главное меню');load(w,h);menu();assert.deepEqual(read(),before);
  click('Играть 5×5');assert.equal(s.clubs[1].id,C.pair(before)[1]);assert.equal(s.rules.period,1);
  assert.ok(g.stamina.save().every(team=>Object.values(team).every(v=>v===100)));
  assert.equal(s.rules.box.calls.length,0);assert.equal(s.score.join(),'0,0');assert.ok(!s.ot);
  finish(4,1)
 }
 assert.match(html(),/Кубок твой!/);assert.equal(C.champion(read()),'brook');
 assert.equal(read().rounds.flat().length,size-1);const done=storage.get(key);
 load(w,h);menu();assert.match(html(),/Кубок твой!/);click('Сетка Кубка');assert.match(html(),/Финал/);
 click('Назад');click('Новый Кубок');click('Жеребьёвка');click('К настройкам');click('Назад');
 assert.equal(storage.get(key),done);click('Новый Кубок');click(size===16?'32 клуба':'16 клубов');
 click('Правила · КХЛ');click('Правила · NHL');click('Три периода');click('Жеребьёвка');
 click('Заменить Кубок');assert.notEqual(read().field.length,size);click('Играть 5×5');
 assert.equal(s.rules.periods,1);assert.equal(s.rules.stage,'cup');finish(0,2);
 assert.match(html(),/Вылет из Кубка/);assert.notEqual(C.champion(read()),'brook');
 assert.equal(read().rounds.flat().length,read().field.length-1);
 const lost=storage.get(key);
 click('Главное меню');assert.equal(g.rosterPanel.ids()[0],'bears');
 g.checkpoint.loadOption()[0][1]();assert.equal(s.rules.stage,'match');assert.equal(s.score.join(),'7,5');
 assert.equal(storage.get(key),lost);assert.equal(storage.get(quick),fast)
}
console.log('OK · меню, 2 ОТ, удаления, составы, перезагрузка перед финалом и быстрый матч');
storage.clear();load();menu();click('Жеребьёвка');click('Начать Кубок');click('Играть 5×5');
g.ui.pauseGame();const bad=read();bad.checkpoint.clubs.reverse();storage.set(key,JSON.stringify(bad));
load();menu();assert.match(html(),/Сетка восстановлена/);click('Играть 5×5');assert.equal(s.score.join(),'0,0');
storage.set(key,'broken');g.ui.pauseGame();assert.equal(storage.get(key),'broken');
load();menu();click('Жеребьёвка');assert.match(html(),/повреждённое/);click('Заменить Кубок');
assert.ok(C.valid(read()));env.ctx.localStorage.setItem=()=>{throw Error('disabled')};
click('Играть 5×5');finish(2,1);assert.match(html(),/только до закрытия страницы/);
click('Играть 5×5');assert.equal(s.rules.stage,'cup');
console.log('OK · повреждённая запись, конфликт вкладок, нет доступа к памяти');
