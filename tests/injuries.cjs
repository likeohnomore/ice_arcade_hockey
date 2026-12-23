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
Q.setAuto(true);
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
 storage.clear();load(w,h);Q.setAuto(true);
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
storage.clear();load();Q.setAuto(true);let c=C.create(16,'bears',{rulesetId:'nhl',length:1},2);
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

// Решение остаётся за игроком до нажатия. Меню открывается из настоящей остановки.
for(const [size,w,h] of [[16,390,844],[32,844,390],[16,1280,720]]){
 storage.clear();load(w,h);assert.equal(Q.auto,false);
 let cup=C.create(size,'bears',{rulesetId:'khl',length:1},size);
 while(C.entrants(cup).length>4)cup=C.advance(cup,C.pair(cup),[1,0]);
 storage.set(key,JSON.stringify(cup));load(w,h);menu();click('Играть 5×5');
 live();const h0=b.base(0)[0],rival=b.base(1)[1];
 g.actions.take(h0);g.penalties.signal(rival,'board',h0);assert.equal(s.rules.box.pending.length,1);
 for(const u of b.base(0))s.stamina[0][u.number].value=21;
 b.entry(0).age=25;s.time=28;s.rules.fraction=.65;
 forceCase(0,h0.number,1);Q.impact(h0,530);g.official.after();
 assert.equal(g.view.screen,'injury');assert.equal(s.rules.last.reason,'penalty');
 assert.equal(s.medical.log.length,0);assert.equal(s.stats.changes[0],0);
 assert.ok(!b.open()&&e.el('hud').hidden&&e.el('pad').hidden);
 const slot=s.rules.last.index,time=s.time,raw=read().checkpoint;
 assert.equal(raw.medical.choice.n,h0.number);assert.equal(raw.index,slot);
 assert.equal(raw.history.at(-1).number,rival.number);
 const bad=clone(raw);bad.medical.choice.n=1;assert.equal(g.checkpoint.decode(bad),undefined);
 assert.ok(!Q.choose(s.medical.choice,1)&&!Q.choose(s.medical.choice,h0.number));
 const snapshot=JSON.stringify(g.checkpoint.snapshot());
 for(let j=0;j<800;j++)g.match.tick();
 g.official.restart();e.key('Escape');g.ui.resumeGame();g.ui.pauseGame();
 assert.equal(g.view.screen,'injury');assert.equal(JSON.stringify(g.checkpoint.snapshot()),snapshot);
 assert.equal(Q.candidates().length,5);const alt=Q.candidates()[1],options=e.items.map(i=>i.innerHTML);
 assert.match(options[0],/Совет тренера/);assert.match(html(),/удаление/);
 load(w,h);menu();click('Продолжить матч');
 assert.equal(g.view.screen,'injury');assert.equal(s.time,time);
 assert.deepEqual(e.items.map(i=>i.innerHTML),options);assert.equal(s.rules.last.number,rival.number);
 assert.equal(s.rules.box.calls.length,1);
 const select=e.items[1].onclick;select();select();
 assert.equal(g.view.screen,'play');assert.equal(s.phase,'ready');assert.equal(s.draw.index,slot);
 assert.ok(!e.el('hud').hidden&&!s.medical.choice);assert.equal(s.medical.log.length,1);
 assert.equal(s.stats.changes[0],1);assert.equal(s.user.number,alt.number);assert.equal(g.stamina.percent(0,alt.number),100);
 assert.equal(b.base(1).length,4);assert.ok(g.penalties.short(1));check();
 assert.equal(read().checkpoint.medical.choice,undefined);
 load(w,h);menu();click('Продолжить матч');check();
 assert.equal(g.view.screen,'play');assert.equal(s.medical.log[0].sub,alt.number);
 assert.equal(s.user.number,alt.number);assert.equal(s.rules.box.calls.length,1);
 assert.equal(s.rules.box.calls[0].left,raw.box.calls[0].left);finish();
 assert.equal(read().squads.bears.numbers[0],alt.number);assert.equal(read().squads.bears.out[0].left,1)
}
console.log('OK · ручной выбор, пауза, отложенный штраф, сохранение до и после решения в 16/32');
// Свободные смены и травмы независимы. ИИ соперника и зрительские игры не ожидают ввода.
storage.clear();load();game(3);live();
const hit=b.base(0)[1];forceCase(0,hit.number);Q.impact(hit,530);
assert.equal(g.view.screen,'injury');const best=Q.candidates()[0];
click('Совет тренера');check();assert.equal(b.base(0)[1].number,best.number);
live();incident(b.base(1)[1]);restart();check();assert.equal(g.view.screen,'play');
g.ui.pauseGame();click('Замены ·');const oldAuto=b.entry(0).auto;
click('Автозамена при травме · Выкл');assert.equal(Q.auto,true);
assert.equal(b.entry(0).auto,oldAuto);click('Автосмена звеньев');assert.equal(Q.auto,true);
load();g.benchPanel.practice('injury');assert.equal(g.view.screen,'play');restart();check();
g.ui.pauseGame();click('Замены ·');click('Автозамена при травме · Вкл');load();
g.benchPanel.practice('injury');assert.equal(g.view.screen,'injury');click('Совет тренера');check();
assert.ok(!storage.has(key)&&!storage.has('led.match.save.0501'));
g.match.begin('match',true,5,null,{clubs:['bears','wolves']});live();incident(b.base(0)[2]);restart();check();
console.log('OK · 3×3, тренировка, оба режима, независимая автосмена, ИИ');
// Удержанный стик не переставляет выбор. Подтверждение крестиком, на клавиатуре — Enter.
for(const gamepad of [true,false]){
 storage.clear();load(1280,720);g.benchPanel.practice('injury');
 const number=Q.candidates()[1].number;
 e.items.forEach((v,i)=>Object.assign(v,{offsetTop:54*i,offsetLeft:0,offsetHeight:50,focus(){e.ctx.document.activeElement=v},
  scrollIntoView(){},click(){v.onclick()}}));
 e.items[0].focus();
 if(gamepad){
  e.poll(0,1);e.poll(0,1,9);assert.equal(g.view.screen,'injury');
  assert.equal(e.ctx.document.activeElement,e.items[0]);
  e.poll(0,0);e.poll(0,1);e.poll(0,0);
  assert.equal(e.ctx.document.activeElement,e.items[1]);e.poll(0,0,0)
 }else{
  e.key('ArrowDown');e.key('ArrowDown',false);assert.equal(e.ctx.document.activeElement,e.items[1]);
  e.key('Space');assert.equal(g.view.screen,'injury');e.ctx.document.activeElement.click()
 }
 assert.equal(s.user.number,number);assert.equal(g.view.screen,'play');check()
}
console.log('OK · выбор с клавиатуры и виртуального геймпада, защита от удержания стика');
