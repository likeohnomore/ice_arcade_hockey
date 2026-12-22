'use strict';
const assert=require('node:assert/strict');
const {boot,storage}=require('./fixture.cjs');
storage.set('led.match.rules.v1',JSON.stringify({rulesetId:'simple'}));
const {game:g,items,el,key,poll}=boot(393,724,true);
const {state:s,ruleDrills:c,ruleSchool:school,match,actions:a,controls,ui}=g;
const choose=label=>{
 const b=typeof label==='number'?items[label]:items.find(b=>b.innerHTML.includes(label));
 assert.ok(b,'Нет кнопки '+label);b.onclick()
};
const ticks=n=>{for(let i=0;i<n;i++)match.tick()};
controls.device('touch');ui.lobby();ui.practices();choose('Школа правил');
assert.equal(g.view.screen,'ruleSchool');
assert.ok(!items.some(b=>b.innerHTML.includes('Гонка за шайбой')));
choose('Синяя линия');choose(1);choose('Повторить момент');choose('Свисток');choose('Второй момент');
choose('Игра продолжается');choose('К заданию');choose('На лёд');
assert.equal(s.ruleDrill.id,'entry');ticks(90);assert.equal(s.tick,0);
ui.pauseGame();choose('Продолжить');g.keys.y=-1;ticks(200);ui.showHUD();
assert.ok(s.ruleDrill.ok);assert.ok(school.completed().includes('entry'));
choose('К урокам');choose('Правила · Упрощённые');assert.equal(school.completed().length,0);
assert.ok(items.some(b=>b.innerHTML.includes('Гонка за шайбой')));
assert.deepEqual(JSON.parse(storage.get('led.ruleSchool.v1')).simple,['entry']);
assert.equal(g.rulePanel.selected.rulesetId,'simple');
let attempts=0;
for(const [profile,n] of [['simple',3],['simple',5],['nhl',5],['khl',5]])for(const side of [-1,1]){
 for(const id of c.ids){
  if(profile==='simple'&&id==='race')continue;
  for(let part=0;part<(id==='contact'?3:1);part++){
   g.view.screen='play';const q=c.begin(id,profile,side,part,n);
   const p={pointerId:6,preventDefault(){}};
   const tap=(id,down)=>el(id)[down?'onpointerdown':'onpointerup'](p);
   ticks(60);assert.equal(s.tick,0);
   if(id==='save'||id==='clear'){tap('main',true);tap('main',false)}
   if(id==='contact'&&part){tap('pass',true);if(part===1)tap('pass',false)}
   for(let j=0;j<800&&!q.done;j++){
    if(['entry','length','race'].includes(id)){g.keys.y=-1;g.keys.run=true}
    if(id==='return')g.keys.y=q.out?-1:1;
    if(id==='length'&&s.p.y<565&&!q.sent&&!s.user.intent){
     tap('main',true);tap('pass',true);tap('pass',false);tap('main',false)
    }
    if(id==='contact'&&!part){g.keys.y=-1;g.keys.x=j<26?.38:0}
    match.tick()
   }
   ui.clearInput();
   assert.ok(q.ok,[profile,id,n,side,part,q.note].join(' / '));
   assert.equal(s.events.filter(e=>e.type==='ruleLesson').length,1);attempts++
  }
 }
}
for(const pad of [true,false]){
 g.bind.select('casual');controls.device(pad?'pad':'keyboard');
 for(const part of [1,2]){
  const q=c.begin('contact','simple',1,part);
  const press=down=>pad?poll(0,0,...down?[0]:[]):key('Space',down);
  press(true);ticks(part===1?10:98);press(false);ticks(100);assert.ok(q.ok)
 }
}
const q=c.begin('contact','simple',1,1);
g.defense.begin('pass','',false);ticks(30);assert.ok(q.done&&!q.ok);
c.begin('length','simple');a.actionDown();a.actionUp();ticks(80);assert.ok(s.ruleDrill.done&&!s.ruleDrill.ok);
ui.startGame('match',false,5,null,{rulesetId:'nhl'});assert.equal(s.ruleDrill,null);
s.phase='live';s.draw.done=true;
g.official.blow('offside',1,6,'Вход раньше шайбы',97);ui.showHUD();ui.pauseGame();
const before=JSON.stringify([s.rules,s.tick,s.time,s.stageTime,s.p.x,s.p.y]);
choose('Почему свисток?');assert.match(el('panel').innerHTML,/Синие №97/);
choose('Сравнить правила');assert.equal(g.view.screen,'ruleCompare');
key('Escape');assert.equal(g.view.screen,'ruleCall');key('Escape',false);
choose('Продолжить матч');
assert.equal(JSON.stringify([s.rules,s.tick,s.time,s.stageTime,s.p.x,s.p.y]),before);
console.log('OK ·',attempts,'заданий на льду, два фланга, три профиля, повтор, прогресс и разбор из паузы');
