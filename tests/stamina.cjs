// Матчевые расчёты и кнопки работают в одном движке, без подмены решений о смене.
'use strict';
const assert=require('node:assert/strict'),{boot,storage}=require('./fixture.cjs');
storage.clear();
const env=boot(390,844,true),{game:g,el,items}=env;
const {state:s,stamina:a,bench:b,match:m,official:o,dt}=g;
const snap=()=>JSON.stringify(a.save());
const nums=t=>b.base(t).map(m=>m.number).join();
const click=text=>{const btn=items.find(i=>i.innerHTML.includes(text));assert.ok(btn,text);btn.onclick()};
const start=(n=5,clubs=['bears','wolves'])=>m.begin('match',false,n,null,{clubs,rulesetId:n===3?'simple':'khl',length:1});
function live(){s.phase='live';s.draw.done=true;s.tick++;o.before()}
function wait(seconds){for(let i=0;i<Math.round(seconds/dt);i++){s.age+=dt;b.tick()}}
function hold(t){
 const u=b.base(t)[0];u.y=g.M+g.dir(t)*220;g.actions.take(u);
 Object.assign(s.p,{y:u.y,controlAt:s.age-.4});return u
}
function spent(t,val=30){
 for(const u of b.base(t))s.stamina[t][u.number].value=val;
 b.entry(t).age=28
}
function whistle(reason='out',t=null){assert.ok(o.blow(reason,t,4));o.restart()}
function distinct(){
 for(let t=0;t<2;t++){
  const group=s.men.filter(m=>m.t===t);
  assert.equal(new Set(group.map(m=>m.number)).size,group.length);
  for(const m of group)assert.ok(m.card===s.clubs[t].byNo.get(m.number)&&Number.isFinite(a.value(t,m.number)))
 }
}
const values=g.rosters.clubs.flatMap(c=>c.cards.filter(m=>m.pos!==3).map(m=>m.endurance));
assert.equal(values.length,480);assert.equal(Math.min(...values),64);assert.equal(Math.max(...values),96);
for(const c of g.rosters.clubs)for(const card of c.cards){
 if(card.pos===3)assert.equal(card.endurance,null);
 assert.equal(card.grade,g.rosters.grade(card.v,card.pos))
}
function run(seconds,sprint){
 start();live();const u=s.user;
 u.vx=sprint?g.tune.sprint:g.tune.speed;u.sprint=Number(sprint);
 wait(seconds);return a.value(0,u.number)
}
const short=run(3,true),long=run(21,true),regular=run(21,false);
assert.ok(short>85&&regular>long+15&&long<55);
function accelerate(stamina,steps){
 start();live();const u=s.user;s.stamina[0][u.number].value=stamina;
 for(let i=0;i<steps;i++)g.skating.move(u,1,0,true,null);
 return g.speed(u)
}
for(const n of [12,140]){
 const full=accelerate(100,n);
 assert.equal(full,accelerate(60,n));
 const tired=accelerate(0,n);assert.ok(tired<full*.9&&tired>full*.65)
}
// Одинаковые номера у двух клубов и две карточки одного клуба не делят состояние.
start(5,['brook','brook']);live();
const team=b.base(0).sort((x,y)=>x.card.endurance-y.card.endurance);
for(const u of team){u.vx=240;u.sprint=1}
const slow=team[0].number,fit=team.at(-1).number;
wait(10);
assert.ok(a.value(0,slow)<a.value(0,fit));assert.ok(a.value(1,slow)>a.value(0,slow));
const before=a.value(0,slow),other=a.value(0,fit);
whistle();assert.equal(a.value(0,slow),before);
assert.ok(b.choose(0,1));assert.equal(a.value(0,slow),before);
live();wait(5);assert.ok(a.value(0,slow)>before&&a.value(0,fit)-other>a.value(0,slow)-before);
whistle();const after=a.value(0,slow);
b.choose(0,0);assert.equal(a.value(0,slow),after);assert.ok(b.base(0).some(m=>m.number===slow));
live();spent(0);const stale=snap();
s.phase='goal';wait(3);s.phase='whistle';wait(3);s.phase='ready';wait(3);
assert.equal(stale,snap());
g.penaltyShot.start({t:0,victim:slow});wait(1);assert.equal(stale,snap());
// Свежесть важнее таймера и номера следующего звена.
for(const n of [3,5])for(const t of [0,1]){
 start(n);live();const c=b.entry(t);assert.ok(c.auto);
 c.age=100;whistle();assert.equal(c.index,0);live();spent(t);
 for(const id of b.line(t,1))s.stamina[t][id].value=35;
 whistle();assert.equal(c.index,2);assert.equal(s.stats.changes[t],n);
 assert.equal(nums(t),b.line(t,2).slice(0,n).join());distinct();
 start(n);live();spent(t);hold(1-t);wait(.5);assert.equal(b.entry(t).queue.length,0);
 const carrier=hold(t);s.p.target=b.base(t)[1];wait(.025);
 const route=b.entry(t).route;
 assert.ok(route&&route.m!==s.user&&route.m!==s.p.target&&route.m!==carrier);
 s.p.holder=null;s.p.flight=.2;wait(.05);assert.equal(b.entry(t).route,route);
 hold(1-t);wait(.05);assert.ok(!b.entry(t).route&&!route.m.changing);
 whistle();assert.equal(b.entry(t).index,1);distinct()
}
// Безопасное владение в бессрочном ОТ, реальный обмен у калитки.
start();s.ot=true;s.time=0;live();spent(0);hold(0);
for(let i=0;i<8/dt&&!s.stats.changes[0];i++){
 s.age+=dt;b.tick();
 for(const u of s.men)if(b.skate(u)){
  g.skating.move(u,...u.motion);u.motion=null;g.physics.wall(u,g.geo.bodyR,0);g.physics.netSolid(u,g.geo.bodyR)
 }
}
assert.equal(s.stats.changes[0],1);distinct();
assert.ok(s.events.some(e=>e.type==='substitution'&&e.live));
b.setAuto(0,false);assert.equal(b.entry(0).queue.length,0);
const mixed=nums(0);whistle();assert.equal(nums(0),mixed);b.setAuto(0,true);
start();live();spent(0);const first=nums(0);whistle('icing',0);
assert.ok(b.blocked(0));assert.equal(nums(0),first);assert.equal(s.stats.changes[0],0);
live();wait(.1);whistle();assert.equal(b.entry(0).index,1);
// Меньшинство, шестой полевой, штрафная скамейка и загрузка.
start();live();spent(0);const off=b.base(0)[1];
assert.ok(g.penalties.signal(off,'hook',null,{stop:true}));o.restart();
assert.ok(g.penalties.short(0));assert.equal(b.base(0).length,4);
assert.ok(!b.reserve(0).includes(off.number));distinct();
live();spent(0);hold(0);wait(2);assert.equal(b.entry(0).queue.length,0);
assert.ok(a.value(0,off.number)>30&&a.value(0,off.number)<33);
whistle();assert.ok(b.toggle(0,true));const extra=b.extra(0);assert.ok(extra);live();
hold(0);wait(2);assert.ok(a.value(0,extra.number)<100);assert.ok(!b.entry(0).queue.length);
g.penalties.advance(120);assert.equal(s.lines[0].all.length,6);distinct();
const saved=snap();g.checkpoint.saveOption()[0][1].call({});
start();g.checkpoint.loadOption()[0][1]();assert.equal(saved,snap());
assert.equal(b.extra(0).number,extra.number);distinct();
const old=g.checkpoint.snapshot();delete old.stamina;g.checkpoint.restore(old);
assert.ok(a.save().every(team=>Object.values(team).every(x=>x===100)));
start();live();spent(0);const n=s.user.number;whistle('period');
assert.ok(a.value(0,n)>30&&a.value(0,n)<70);
const rested=snap();m.resetRound(0,'load');assert.equal(rested,snap());
// Меню на телефоне. Ручной режим не выключает автосмену ИИ.
el('playFive').onclick();live();spent(0,26);g.ui.showHUD();
assert.ok(!el('energy').hidden);assert.match(el('energy').textContent,/26%/);
const paused=snap();g.ui.pauseGame();click('Замены ·');assert.match(el('panel').innerHTML,/26%/);
click('Автосмена звеньев');assert.ok(!b.entry(0).auto&&b.entry(1).auto);
click('Заменить игрока');click('№91');assert.ok(items.some(i=>i.innerHTML.includes('100% · Готов')));
click('Назад');click('Назад');click('Продолжить');assert.equal(paused,snap());
g.ui.pauseGame();click('Составы и карточки');click('№91');
assert.match(el('panel').innerHTML,/Выносливость/);assert.match(el('panel').innerHTML,/Запас сил <b>26%/);
g.ui.resumeGame();whistle();assert.equal(b.entry(0).index,0);
start();assert.ok(!b.entry(0).auto);b.setAuto(0,true);
g.ui.startGame('shoulder');assert.ok(el('energy').hidden&&!s.stamina);
g.benchPanel.practice('shift');assert.ok(!s.stamina&&!b.entry(0).auto);
console.log('OK · 480 полевых · 3 с рывка / 21 с рывка / 21 с катания', [short,long,regular].map(Math.round));

// Контур только у игрока под управлением. Реальные расчёты проекции с перехватом штрихов Canvas.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
for(const [w,h] of [[390,844],[844,390],[1280,720]]){
 const z=boot(w,h,w<1000),G=z.game,S=G.state,ctx=G.view.c,arcs=[];
 Object.assign(ctx,{save(){},restore(){},translate(){},scale(){},beginPath(){},closePath(){},
  lineTo(){},moveTo(){},fill(){},stroke(){},ellipse(...a){arcs.push(a)}});
 G.players={draw(){}};
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/actors.js'),'utf8'),z.ctx);
 G.ui.startGame('match',false,5);const first=S.user,second=S.men[1];
 for(const side of [true,false]){
  G.profiles.switchTo(side);
  for(const p of [0,1,2,3]){
   G.profiles.preset(p);
   for(const v of [100,77,59,23,0]){
    arcs.length=0;S.user=first;S.stamina[0][first.number].value=v;
    G.actors.draw(first);G.actors.draw(second);G.actors.draw(S.keepers[0]);
    assert.equal(arcs.length,v?2:1);
    const [x,y,rx,ry,,a,b]=arcs[0],pt=G.camera.project(first);
    assert.ok(x===pt.sx&&y===pt.sy&&rx>0&&ry>0&&a>b);
    if(v)assert.ok(Math.abs((a-arcs[1][6])/(a-b)-v/100)<1e-8);
    assert.equal(ctx.strokeStyle,v===0?'#0b223b':v<30?'#ff5337':v<60?'#ffbd25':'#33eb9c');
    S.user=second;arcs.length=0;G.actors.draw(first);assert.equal(arcs.length,0);
    G.actors.draw(second);assert.equal(arcs.length,2);
    S.penaltyShot={t:0};arcs.length=0;G.actors.draw(second);assert.equal(arcs.length,0);S.penaltyShot=null
   }
  }
 }
}
console.log('OK · длина и цвет дуги, 8 ракурсов, 3 размера экрана, смена управления и буллит');
