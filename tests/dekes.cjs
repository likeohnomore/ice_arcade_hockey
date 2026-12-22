// Обработчики клавиш, опрос Gamepad API, события сенсорного стика и игровой цикл.
'use strict';
const assert=require('node:assert/strict');
const {boot,storage}=require('./fixture.cjs');
const arrow='↑↗→↘↓↙←↖',step=Number(process.argv[2]||8);
const ptr=(x=0,y=0)=>({pointerType:'touch',pointerId:1,clientX:x,clientY:y,timeStamp:100,preventDefault(){}});
const errors=[];
let inputs=0,demos=0;
for(const device of ['keyboard','pad','touch']){
 storage.clear();
 const touch=device==='touch';
 const {game:g,items,el,key,poll}=touch?boot(393,724,true):boot();
 const {state:s,keys:k,match,controls,profiles,bind,dekeSchool:school,dekes,dekeDrills}=g;
 function tick(n){
  for(let i=0;i<n&&!s.dekeDrill.done;i++)match.tick()
 }
 for(const tv of [false,true])for(const casual of touch?[true]:[false,true]){
  controls.device(device);profiles.switchTo(tv);bind.select(casual?'casual':'standard');
  if(device==='pad')poll(0,0);
  for(const id of Object.keys(dekes.names))for(const r of [1,-1]){
   school.start(id,r);
   const q=s.dekeDrill,cmd=school.command(id,r,q);
   const seq=Array.from(cmd).filter(c=>arrow.includes(c));
   if(touch)el('rink').onpointerdown(ptr(110,320));
   let codes=[];
   for(const [j,l]of seq.entries()){
    const a=arrow.indexOf(l)*Math.PI/4,x=Math.round(Math.sin(a)),y=-Math.round(Math.cos(a));
    if(device==='pad')poll(x,y,...casual?[]:[4]);
    else if(touch)el('rink').onpointermove(ptr(110+48*x,320+48*y));
    else{
     for(const code of codes)key(code,false);
     codes=[x&&(x>0?'ArrowRight':'ArrowLeft'),y&&(y>0?'ArrowDown':'ArrowUp')].filter(Boolean);
     for(const code of codes)key(code);
     if(!casual&&!j)key('KeyE')
    }
    tick(step)
   }
   inputs++;
   if(id!==q.actual)errors.push([device,tv,casual,r,id,cmd,q.actual,q.tick,Math.round(q.u.y),k.x,k.y,k.combo?.first]);
   assert.equal(s.shots[0],0);
   if(touch)el('rink').onpointerup(ptr());
   else if(device==='pad')poll(0,0);
   else{key('KeyE',false);for(const code of codes)key(code,false)}
  }
 }
 if(device!=='pad')for(const id of dekeDrills.ids)for(const r of [-1,1]){
  school.start(id,r,true);
  const q=s.dekeDrill;tick(680);
  if(!q.ok)errors.push([device,id,r,q.note]);
  demos++;g.ui.showHUD();
  assert.equal(g.view.screen,'dekeResult');
  assert.match(el('panel').innerHTML,/dekeTrack/);
  if(id==='give')assert.ok(q.returned&&s.stats.complete[0]===2&&q.u===s.user);
  if(q.loose)assert.ok(q.picked);
 }
}
console.log({step,inputs,demos,errors:errors.length});
if(errors.length){console.table(errors.slice(0,25));process.exitCode=1}

storage.clear();
{
 const {game:g,items,el,key}=boot(),{state:s,keys:k,actions:a,dekeSchool:S,controls:c,match:m}=g;
 c.device('keyboard');g.profiles.switchTo(false);
 const ticks=n=>{for(let i=0;i<n&&!s.dekeDrill?.done;i++)m.tick()};
 // Арка, удержание, медленный разворот, торможение и ложные срабатывания.
 function solo(scheme='casual'){
  g.bind.select(scheme);g.view.screen='play';m.begin('solo');
  const u=s.user;Object.assign(u,{x:0,y:520,vy:-180});
  g.skating.stickPos(u);Object.assign(s.p,u.stick);g.camera.updateCam(1);return u
 }
 const move=(x,y,n=9)=>{c.setMotion(x,y);ticks(n)};
 for(const r of [-1,1])for(const seq of [
   [[r,0,72]],[[0,1,65]],[[0,1],[0,-1]],[[r,0],[r,-1,12],[0,-1]],[[0,-1],[r,-1],[r,0],[r,1],[0,1]],
   [[r,0,44],[-r,0]],[[.25,0],[-.25,0]]
 ]){
  const u=solo();for(const args of seq)move(...args);
  assert.ok(s.p.holder===u&&!s.events.some(e=>e.type==='deke'),JSON.stringify(seq))
 }
 const u=solo('standard');move(1,0);move(-1,0);assert.ok(!u.deke);
 solo('standard');key('KeyE');ticks(3);key('ArrowDown');ticks(8);
 key('ArrowDown',false);key('ArrowRight');ticks(6);assert.equal(s.user.movePuck?.id,'drag');
 key('ArrowRight',false);key('KeyE',false);
 assert.ok(!g.dekes.start(s.user,'cut',1));
 a.actionDown();a.actionUp();ticks(20);assert.equal(s.shots[0],1);assert.ok(!s.user.movePuck);
 solo();s.user.x=200;g.skating.stickPos(s.user);Object.assign(s.p,s.user.stick);
 assert.equal(S.allowLoose,false);move(0,1);move(0,-1);assert.ok(s.p.holder===s.user);
 S.menu();items[6].onclick();assert.equal(S.allowLoose,true);assert.ok(boot().game.dekeSchool.allowLoose);
 solo();move(0,1);move(0,-1);assert.ok(s.p.holder===s.user);
 solo();s.user.x=200;g.skating.stickPos(s.user);Object.assign(s.p,s.user.stick);
 move(0,1);move(0,-1);assert.ok(s.p.chip&&!s.p.holder);
 solo();a.release(s.user,0,-227,.36);move(-1,0);move(1,0);assert.ok(!s.user.deke);
 S.start('shoulder');ticks(50);assert.equal(s.dekeDrill.tick,0);
 g.ui.pauseGame();assert.equal(g.view.screen,'pause');g.ui.resumeGame();assert.equal(g.view.screen,'play');
 g.ui.redo();assert.equal(s.dekeDrill.id,'shoulder');
 S.series(0);const run=s.dekeDrill.run;
 assert.equal(run.list.filter(v=>v.side===1).length,5);
 for(let i=0;i<10;i++){
  move(0,-1,346);assert.ok(s.dekeDrill.done);g.ui.showHUD();
  if(i<9)items[0].onclick()
 }
 assert.equal(run.attempts.length,10);assert.match(el('panel').innerHTML,/Лишние финты/);
 m.begin('match');assert.equal(s.dekeDrill,null);
 // Одинаковая траектория у синей. Право войти спиной остаётся только при контроле.
 const o=g.official;
 for(const release of [false,true])for(const team of [0,1]){
  m.begin('match',false,5,null,{rulesetId:'nhl'});s.phase='live';s.draw.done=true;
  const h=s.lines[team].all[0],d=g.dir(team),y=o.line(team);
  Object.assign(h,{x:56,y:y+14*d,face:-d*Math.PI/2,vy:155*d});a.take(h);
  Object.assign(s.p,{x:56,y:y-6*d});assert.ok(g.dekes.start(h,'spin',1));
  if(release){a.release(h,0,245*d);o.directed(h,'thread')}
  o.before();s.p.y=y+4*d;o.segment(56,y-6*d);
  assert.equal(!!s.rules.delay,release);assert.equal(s.phase,'live')
 }
}
console.log('OK · Движение, бросок, выпуск шайбы, сохранение, серия, граница зоны');
