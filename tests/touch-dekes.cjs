// Воспроизведение хода пальца через события экрана. Без прямой записи в keys.
// Вторым аргументом можно указать каталог предыдущей версии для сравнения.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const previous=process.argv[2];
const {boot}=require(previous?path.resolve(previous,'tests/fixture.cjs'):'./fixture.cjs');
const {game:g,el,items}=boot(393,724,true);
const {state:s,match:m,controls,profiles,actions,bind,dekeSchool:school}=g;
controls.device('touch');
const ptr=(x=0,y=0,type='pointermove',pointerId=1)=>({type,pointerType:'touch',pointerId,clientX:108+x,clientY:490+y,preventDefault(){}});
const stick=el('rink'),report={lesson:{},match:{}};
const up=(cancel=false)=>cancel?stick.onpointercancel(ptr(0,0,'pointercancel')):stick.onpointerup(ptr(0,0,'pointerup'));
function start(tv,interval=1){
 let xx=0,yy=0;
 stick.onpointerdown(ptr(0,0,'pointerdown'));
 return (x,y,n)=>{
  const div=Math.max(1,Math.floor(n*.64));
  for(let i=1;i<=n&&!s.dekeDrill?.done;i++){
   if(i<=div&&(i%interval===0||i===div)){
    const vx=xx+(x-xx)*i/div,vy=yy+(y-yy)*i/div;
    stick.onpointermove(ptr(tv?-vy:vx,tv?vx:vy))
   }
   controls.stickMove();m.tick()
  }
  xx=x;yy=y
 }
}
function lesson(kind,tv=false){
 const out={attempts:0,correct:0,passed:0};
 profiles.switchTo(tv);
 for(const r of [1,-1])for(const pad of [28,48])for(const duration of [120,175,240,310])for(const lead of [0,10,20]){
  school.start('shoulder',r);
  const q=s.dekeDrill,move=start(tv);
  if(lead)move(0,-pad,lead);
  const d=Math.round(duration*.55*.12),y=kind==='direct'?0:-pad;
  move(-pad*r,y,d);
  move(pad*r,y,d);
  move(0,-pad,11);
  for(let i=q.tick;i<670&&!q.done;i++)m.tick();
  up();out.attempts++;
  if(q.actual==='shoulder'&&q.actualSide===r)out.correct++;
  if(q.ok)out.passed++
 }
 report.lesson[(tv?'tv_':'end_')+kind]=out;
 if(!previous){
  assert.equal(out.correct,out.attempts);
  if(kind==='direct')assert.equal(out.passed,out.attempts)
 }
}
for(const tv of [false,true])for(const kind of ['direct','zig'])lesson(kind,tv);
// Обычный темп и состав 5 на 5. В начале траектории перед игроком свободный лёд.
function match(speed){
 g.view.screen='play';m.begin('match',false,5,null,{rulesetId:'khl'});
 s.phase='live';s.draw.done=true;
 const u=s.user;
 Object.assign(u,{x:52,y:590,vx:0,vy:-speed,face:-Math.PI/2,course:-Math.PI/2});
 let i=0;
 for(const z of s.men)if(z!==u)Object.assign(z,{x:(z.t?1:-1)*171,y:710+(i++)*40});
 actions.take(u);g.skating.stickPos(u);Object.assign(s.p,u.stick);g.camera.updateCam(1);
 return u
}
for(const tv of [false,true]){
 profiles.switchTo(tv);
 for(const kind of ['direct','zig','turn','arc','slow','brake','wiggle']){
  const out={attempts:0,correct:0,other:0};
  for(const r of [1,-1])for(const pad of [26,44,58])for(const ms of [120,175,240,310])for(const speed of [165,290]){
   const u=match(speed),move=start(tv),d=Math.round(ms*.12);
   move(0,-pad,13);
   if(kind==='turn')move(-pad*r,0,72);
   if(kind==='slow'){move(-pad*r,0,73);move(pad*r,0,d)}
   if(kind==='brake'){move(0,pad,40);move(0,-pad,d)}
   if(kind==='wiggle'){move(-pad*r*.3,-pad,d);move(pad*r*.3,-pad,d)}
   if(kind==='arc')for(let j=1;j<=14;j++)move(-pad*r*Math.sin(j/14*Math.PI),-pad*Math.cos(j/14*Math.PI),6);
   if(kind==='direct'){move(-pad*r,0,d);move(pad*r,0,d)}
   if(kind==='zig'){move(-pad*r,-pad,d);move(pad*r,-pad,d)}
   const events=s.events.filter(e=>e.type==='deke'&&e.team===u.t&&e.number===u.number);
   assert.equal(s.p.holder===u,true);
   const wanted=['direct','zig'].includes(kind);
   out.attempts++;
   if(wanted?events.length===1&&events[0].id==='shoulder'&&events[0].side===r:!events.length)out.correct++;
   else if(events.length)out.other++;
   up()
  }
  report.match[(tv?'tv_':'end_')+kind]=out;
  if(!previous)assert.equal(out.correct,out.attempts,kind+JSON.stringify(out))
 }
}
if(!previous){
 // После смены камеры до первого движения пальца проходят пустые кадры.
 // Редкие события не должны фиксировать ось старой камеры.
 for(const tv of [true,false]){
  profiles.switchTo(tv);
  for(const r of [-1,1]){
   const u=match(196);
   stick.onpointerdown(ptr(0,0,'pointerdown'));
   for(let i=0;i<4;i++)m.tick();
   for(const [x,y] of [[0,-37],[-37*r,-37],[37*r,-37]]){
    stick.onpointermove(ptr(tv?-y:x,tv?x:y));
    for(let i=0;i<9;i++)m.tick()
   }
   assert.equal(u.movePuck?.id,'shoulder');assert.equal(u.movePuck.side,r);up()
  }
 }
 profiles.switchTo(false);
 school.start('shoulder');
 const move=start(false);move(-38,0,7);g.ui.showHUD();
 assert.match(el('joy').dataset.deke,/✓ ←/);
 assert.match(el('status').textContent,/теперь →/);
 move(38,0,9);g.ui.showHUD();
 assert.match(el('joy').dataset.deke,/ФИНТ/);
 up();
 for(const cancel of [true,false]){
  const u=match(196);
  start(false)(-38,0,8);
  stick.onpointermove(ptr(38,0));up(cancel);
  m.tick();assert.equal(u.movePuck?.id,cancel?undefined:'shoulder')
 }
 profiles.switchTo(true);
 for(const r of [-1,1]){
  const skater=match(165),turn=start(true,4);
  turn(0,-26,13);turn(-26*r,0,72);
  assert.ok(!s.events.some(e=>e.type==='deke'&&e.team===skater.t&&e.number===skater.number));up()
 }
 profiles.switchTo(false);
 const u=match(196);start(false)(-38,0,8);
 actions.take(s.men.find(z=>z.t!==u.t));actions.take(u);
 stick.onpointermove(ptr(38,0));m.tick();m.tick();m.tick();
 assert.ok(!u.deke);up();
 school.menu();assert.equal(bind.mobileDeke,'off');
 items[7].onclick();assert.equal(bind.mobileDeke,'button');
 for(const tv of [false,true])for(const r of [-1,1])for(const lead of [0,10,20,30,40]){
  profiles.switchTo(tv);school.start('shoulder',r);
  const q=s.dekeDrill,move=start(tv);move(0,-36,lead||1);
  el('deke').onpointerdown(ptr(0,0,'pointerdown',2));
  el('deke').onpointerup(ptr(0,0,'pointerup',2));
  for(let i=0;i<500&&!q.done;i++)m.tick();
  assert.equal(q.actual,'shoulder');assert.ok(q.ok,q.note);up()
 }
 school.menu();items[7].onclick();assert.equal(bind.mobileDeke,'off');
 report.checks=['delayedFirstMove','hud','pointercancel','pointerup','ownership','optionalButton']
}
console.log(JSON.stringify(report,null,2))
