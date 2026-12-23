'use strict';
// Заявка, контакты и перезагрузка турнира. Запуск из корня ветки.
const assert=require('node:assert/strict'),{boot,storage}=require('./fixture.cjs');
const key='led.cup.0502',read=()=>JSON.parse(storage.get(key)),clone=v=>JSON.parse(JSON.stringify(v));
let e,g,s,b,Q,C;
function load(w=390,h=844){
 e=boot(w,h,w<1000);g=e.game;s=g.state;b=g.bench;Q=g.squad;C=g.cup;
 g.ui.lobby()
}
load();
const html=()=>e.el('panel').innerHTML;
const menu=()=>e.el('cup').onclick();
function click(text){
 const option=e.items.find(i=>i.innerHTML.includes(text));assert.ok(option,text+' / '+html().slice(0,120));
 option.onclick()
}
function live(){
 s.phase='live';s.draw.done=true;s.tick++;g.official.before()
}
function restart(){
 assert.equal(s.phase,'whistle');s.stageTime=0;g.match.tick();assert.equal(s.phase,'ready')
}
function finish(){
 s.score=[2,0];s.rules.period=s.rules.periods;s.time=.001;live();g.match.tick();
 assert.equal(s.phase,'end');assert.equal(g.view.screen,'cup')
}
function game(n=5,clubs=['bears','wolves']){
 g.ui.startGame('match',false,n,null,{clubs,rulesetId:n===3?'simple':'khl',length:1})
}
function check(){
 for(let t=0;t<2;t++){
  const a=s.medical.plans[t],c=s.clubs[t];
  assert.ok(Q.valid(c,a,true));
  assert.deepEqual(clone(c.numbers),clone(a.numbers));
  const players=s.men.filter(m=>m.t===t);
  assert.equal(new Set(players.map(m=>m.number)).size,players.length);
  for(const u of players){
   assert.ok(u.card&&u.card===c.byNo.get(u.number)&&u.skill===u.card.skill);
   assert.ok(!s.rules.box.calls.some(q=>q.t===t&&q.number===u.number));
   assert.ok(!a.out.some(q=>q.n===u.number));assert.ok(s.stamina[t][u.number])
  }
 }
}
// Поиск воспроизводимого случая для каждой тяжести без изменения шанса в игре.
function forceCase(t,n,delay,force=530){
 const med=s.medical;
 for(let i=0;i<10000;i++){
  const rand=C.random(Math.imul(i+1,0x45d9f3b)+Math.imul(s.tick,31)+n*11);
  const x=rand(),v=rand()+Math.min(.18,(force-285)/1600);
  if(x<.01&&(delay==null||(v>.94?2:v>.4?1:0)===delay)){med.serial=i;return}
 }
 throw Error('Нет контрольного эпизода')
}
function incident(m,delay=null){
 forceCase(m.t,m.number,delay);
 Q.impact(m,530);
 assert.equal(s.phase,'whistle');assert.ok(s.rules.last.injury.includes('№'+m.number));
 assert.ok(!b.open());g.ui.showHUD();
 assert.match(e.el('banner').innerHTML,/→/);
 return s.medical.log.at(-1)
}
const names=new Set(g.rosters.clubs.flatMap(c=>c.cards.map(m=>m.name)));
for(const c of g.rosters.clubs){
 const pool=Q.pool(c),plan=Q.fresh(c);
 for(const m of pool.values())if(m.reserve&&!m.youth){assert.ok(m.name&&!names.has(m.name),c.id+' '+m.name);names.add(m.name)}
 assert.equal(pool.size,37);assert.equal(new Set([...pool.values()].map(m=>m.name)).size,37);
 assert.equal(Q.options(c,plan,0).length,5);
 assert.equal(Q.options(c,plan,0)[0].pos,1);
 assert.equal(Q.options(c,plan,4)[0].pos,2);
 const base=c.numbers.slice(),avg=c.average;
 for(let i=0;i<6;i++){
  const old=plan.numbers[i],sub=Q.replace(c,plan,old,1);
  assert.equal(pool.get(sub).youth,i===5);assert.ok(Q.valid(c,plan,true));
  assert.ok(!Q.exchange(c,plan,i,old));assert.ok(!Q.exchange(c,plan,i,30));
  assert.equal(Q.team(c,plan).cards.length,17);
  assert.equal(Q.team(c,plan).byNo.get(sub).line,Math.floor(i/5))
 }
 assert.equal(c.average,avg);assert.deepEqual(c.numbers,base);
 const next=Q.next(plan,[]);assert.equal(next.back.length,6);assert.equal(next.plan.out.length,0);
 assert.ok(Q.exchange(c,next.plan,5,base[5]));assert.ok(Q.valid(c,next.plan))
}
console.log('OK · 32 клуба, пять запасных, молодёжка, возврат, карточки и номера');
assert.equal(Q.risk(230,0,true,true),0);
assert.ok(Q.risk(430,25,true,true)>Q.risk(430,100,false,false));
assert.ok(Q.risk(430,100,false,false)>Q.risk(320,100,false,false));
// По обеим сторонам реальный силовой с падением, единичная травма, автоматическая замена.
for(const t of [0,1])for(const count of [3,5]){
 game(count,['bears','bears']);live();b.entry(t).auto=false;
 const u=b.base(1-t)[1],h=b.base(t)[1],d=g.dir(1-t);
 Object.assign(u,{x:0,y:600,vx:0,vy:d*360,rush:.28,runIn:1,face:d*Math.PI/2});
 Object.assign(h,{x:0,y:600+d*15,vx:0,vy:-d*206,face:-d*Math.PI/2});
 g.actions.take(h);g.skating.stickPos(h);Object.assign(s.p,h.stick);
 forceCase(t,h.number);g.shoulder.resolve(u,h,g.dist(u,h));
 assert.ok(s.events.some(e=>e.type==='shoulder'&&e.kind==='fall'));
 assert.equal(s.rules.last.reason,'injury');const injury=s.medical.log[0];assert.equal(injury.left,0);
 Q.impact(h,1000);assert.equal(s.medical.log.length,1);restart();check();
 assert.equal(b.base(t).length,count);assert.ok(b.base(t).some(m=>m.number===injury.sub));
 assert.ok(!b.reserve(t).includes(h.number)&&!b.line(t,0).includes(h.number));
 assert.equal(b.line(1-t,0)[1],h.number);assert.equal(s.stats.changes[t],1);
 assert.equal(s.rules.box.calls.length,0);assert.equal(g.stamina.percent(t,injury.sub),100);
 for(const k of [1,2,0]){b.choose(t,k);check()}
 g.checkpoint.saveOption()[0][1].call({});const saved=clone(Q.snapshot());game();
 assert.ok(!s.medical.log.length);g.checkpoint.loadOption()[0][1]();check();assert.deepEqual(clone(Q.snapshot()),saved);
 assert.ok(!b.reserve(t).includes(h.number));g.ui.pauseGame();assert.match(html(),/Травмы и замены/);
 const bad=clone(g.checkpoint.snapshot());bad.medical.plans[t].numbers[0]=h.number;
 assert.equal(g.checkpoint.decode(bad),undefined);
 const legacy=clone(g.checkpoint.snapshot());delete legacy.medical;
 assert.ok(g.checkpoint.decode(legacy))
}
console.log('OK · силовой на льду, 3×3 и 5×5, сохранение, ручной режим, одинаковые клубы');
// Отложенное удаление не пропадает при остановке. Бережём и запасного шестого полевого.
game();live();const offender=b.base(1)[1];
g.actions.take(b.base(0)[0]);g.penalties.signal(offender,'board',b.base(0)[0]);
assert.ok(s.rules.box.pending.length);
incident(b.base(0)[0]);assert.equal(s.rules.last.reason,'penalty');restart();check();
assert.ok(g.penalties.short(1));assert.equal(b.base(1).length,4);
assert.ok(b.toggle(1,true));const extra=b.extra(1);live();
incident(extra);restart();check();assert.ok(!b.extra(1)&&b.goalie(1));
assert.equal(b.base(1).length,4);assert.ok(!b.reserve(1).includes(extra.number));
live();g.penalties.advance(120);check();assert.equal(b.base(1).length,5);
assert.ok(b.base(1).some(m=>m.number===offender.number));
const second=incident(b.base(0)[1]);restart();check();live();
Q.impact(b.base(0)[0],1000);assert.equal(s.phase,'live');assert.equal(s.medical.log.at(-1),second);
g.benchPanel.practice('shift');assert.equal(s.medical,null);
const priorCup=storage.get(key);g.benchPanel.drills();click('Травма и замена');
assert.equal(s.rules.last.reason,'injury');const demo=s.medical.log[0];restart();check();
assert.ok(b.base(0).some(m=>m.number===demo.sub));assert.ok(!g.checkpoint.saveOption().length);
g.ui.pauseGame();click('Почему свисток?');assert.match(html(),/→/);assert.ok(!html().includes('Время периода истекло'));
click('К паузе');click('Замены ·');assert.match(html(),/Травмы и замены/);assert.equal(storage.get(key),priorCup);
console.log('OK · штраф, меньшинство, шестой полевой, лимит травм и тренировка');
// Две игры пропуска, перезагрузка полуфинала и финала, смена вратаря и обмен между звеньями.
for(const [size,w,h] of [[16,390,844],[32,844,390],[16,1280,720]]){
 storage.clear();load(w,h);
 let c=C.create(size,'bears',{rulesetId:'khl',length:1},size);
 while(C.entrants(c).length>8)c=C.advance(c,C.pair(c),[1,0]);
 storage.set(key,JSON.stringify(c));load(w,h);menu();click('Играть 5×5');
 live();const prev=incident(b.base(0)[0],2);restart();check();finish();
 assert.equal(read().squads.bears.out[0].left,2);
 click('Играть 5×5');live();const hurt=incident(b.base(0)[2],1);restart();check();
 assert.equal(hurt.left,1);assert.equal(s.medical.plans[0].out.length,2);
 const before=clone(Q.snapshot());g.ui.pauseGame();click('К сетке Кубка');
 assert.ok(!e.items.some(i=>i.innerHTML.includes('Управление составом')));
 load(w,h);menu();click('Продолжить матч');check();assert.deepEqual(clone(Q.snapshot()),before);
 finish();assert.equal(C.entrants(read()).length,2);
 assert.ok(read().squads.bears.out.every(q=>q.left===1));assert.match(html(),/Вне заявки/);
 const raw=storage.get(key);click('Управление составом');click('ВР ·');click('Отмена');assert.equal(storage.get(key),raw);
 click('Управление составом');click('ВР ·');
 const plan=read().squads.bears,map=Q.pool(C.club('bears')),sub=Q.options(C.club('bears'),plan,2)[0];
 click('№'+hurt.sub+' ');assert.ok(!e.items.some(i=>i.innerHTML.includes('№'+hurt.n+' ')));
 click('№'+sub.number+' ');click('№'+plan.numbers[4]+' ');click('Из звеньев');click('№'+plan.numbers[9]+' ');
 click('Сохранить заявку');const stored=read().squads.bears;
 assert.equal(stored.numbers[2],sub.number);assert.equal(stored.goal,30);
 assert.equal(stored.numbers[4],plan.numbers[9]);assert.equal(stored.numbers[9],plan.numbers[4]);
 load(w,h);menu();click('Составы');assert.ok(e.items.some(i=>i.innerHTML.includes(sub.name)));
 click('К Кубку');click('Играть 5×5');check();
 assert.equal(b.goalie(0).number,30);assert.equal(b.base(0)[2].number,sub.number);
 assert.ok(!s.clubs[0].numbers.includes(hurt.n)&&!s.clubs[0].numbers.includes(prev.n));
 assert.ok(!s.medical.log.length);assert.equal(s.medical.plans[0].out.length,2);
 assert.equal(map.get(sub.number).grade,b.base(0)[2].card.grade);
 g.ui.pauseGame();click('К сетке Кубка');load(w,h);menu();click('Продолжить матч');check();
 assert.equal(b.goalie(0).number,30);assert.equal(b.base(0)[2].number,sub.number);
 finish();assert.equal(C.champion(read()),'bears');assert.equal(read().squads.bears.out.length,0);
 assert.equal(read().back.length,2);assert.equal(C.club('bears').numbers[2],hurt.n)
}
console.log('OK · четвертьфинал → полуфинал → финал, 16/32, сохранение обеих сторон, обмен, выбор ВР');

// Четыре действующих пропуска, две новые травмы. Финал доступен даже при вызове из молодёжки.
storage.clear();load();let c=C.create(16,'bears',{rulesetId:'nhl',length:1},2);
while(C.entrants(c).length>4)c=C.advance(c,C.pair(c),[1,0]);
const a=Q.fresh(C.club(c.user));for(let i=0;i<4;i++)Q.replace(C.club(c.user),a,a.numbers[i],1);
c.squads.bears=a;storage.set(key,JSON.stringify(c));load();menu();click('Играть 5×5');
live();incident(b.base(0)[4],1);restart();live();const youth=incident(b.base(0)[0],1);restart();check();
assert.ok(s.clubs[0].byNo.get(youth.sub).youth);assert.equal(s.medical.plans[0].out.length,6);
g.ui.pauseGame();click('К сетке Кубка');load();menu();click('Продолжить матч');check();finish();
assert.equal(read().squads.bears.out.length,2);assert.equal(read().back.length,4);
load();menu();assert.match(html(),/Снова доступны/);click('Управление составом');click('№'+youth.sub+' ');
click('№91 ');click('Сохранить заявку');load();menu();click('Играть 5×5');check();
assert.equal(b.base(0)[0].number,91);finish();assert.equal(C.champion(read()),'bears');
console.log('OK · шесть недоступных полевых, молодёжка, загрузка, возвращение основного и победа');
