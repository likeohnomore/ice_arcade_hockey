// Исполняем тот же цикл экрана, что в сборке. Подменяем только отрисовку и часы браузера.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict'),{boot,storage}=require('./fixture.cjs');
const source=fs.readFileSync(path.resolve(__dirname,'../js/main.js'),'utf8');
const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' ≠ '+y);
function setup(fps=60){
 const f=boot(393,724,true),{game:g,ctx,items,el}=f;
 let now=100,step;
 const click=str=>{const b=items.find(n=>n.innerHTML.includes(str));assert.ok(b,str);b.onclick()};
 const frames=n=>{for(let i=0;i<n;i++)step(now+=1000/fps)};
 ctx.requestAnimationFrame=fn=>step=fn;
 g.camera.render=()=>{};
 vm.runInContext(source,ctx);step(now);
 const live=()=>{
  el('playFive').onclick();g.controls.device('touch');
  const {state:s}=g;
  s.phase='live';s.draw.done=true;
  const u=s.user;
  Object.assign(u,{x:0,y:578,face:-Math.PI/2,course:-Math.PI/2,vy:-180,vx:0});
  let i=0;
  for(const z of s.men)if(z!==u)Object.assign(z,{x:(z.t?1:-1)*187,y:695+42*(i++)});
  g.actions.take(u);g.skating.stickPos(u);Object.assign(s.p,u.stick);
  g.camera.updateCam(1)
 };
 return {...f,frames,click,live}
}
const speeds=[['Медленная',.5],['Обычная',.75],['Турбо',1]];
const report=[];
for(const [name,rate] of speeds)for(const hz of [30,60,120,144]){
 storage.clear();
 const {game:g,frames,el,click,live}=setup(hz),{state:s,view:v,ui}=g;
 assert.equal(v.playRate,.75);assert.match(el('paceName').textContent,/0,75×/);
 el('pace').onclick();click(name);assert.equal(v.screen,'home');assert.equal(v.playRate,rate);
 assert.equal(boot().game.view.playRate,rate);live();
 const start=s.time;
 frames(hz);
 near(s.age,rate);near(start-s.time,1);assert.equal(s.tick,120*rate);
 report.push([hz,rate,s.tick,+(start-s.time).toFixed(4)]);
 const before=[s.tick,s.time,s.p.x,s.p.y,s.user,s.difficulty];
 ui.pauseGame();click('Скорость');frames(8);click('Турбо');
 assert.equal(v.screen,'pause');assert.equal(v.playRate,1);frames(6);
 assert.deepEqual([s.tick,s.time,s.p.x,s.p.y,s.user,s.difficulty],before);
 click('Продолжить');frames(Math.round(hz/10));
 near(s.tick-before[0],Math.round(hz/10)*120/hz,1.01);
 ui.lobby();g.dekeSchool.start('duel');ui.pauseGame();click('Скорость');click(name);
 click('Продолжить');frames(2);assert.equal(s.dekeDrill.tick,0);
 const stick=el('rink'),ptr=(x,y)=>({pointerType:'touch',pointerId:5,clientX:130+x,clientY:490+y});
 stick.onpointerdown(ptr(0,0));stick.onpointermove(ptr(0,-92));frames(Math.ceil(hz*.09));
 assert.equal(g.keys.run,true);
 stick.onpointermove(ptr(-28,-89));frames(Math.ceil(hz*.08));
 stick.onpointermove(ptr(24,-101));frames(Math.ceil(hz*.05));
 assert.equal(s.dekeDrill.actual,'shoulder');assert.equal(s.dekeDrill.actualSide,1);
 stick.onpointerup({...ptr(0,0),type:'pointerup'});
 // Тот же темп, левая рука на экране. Разгон вправо под ТВ-камерой.
 g.profiles.switchTo(true);g.dekeSchool.start('duel');
 stick.onpointerdown(ptr(0,0));stick.onpointermove(ptr(84,0));frames(Math.ceil(hz*.28));
 assert.ok(!g.keys.combo&&!s.dekeDrill.actual);
 stick.onpointermove(ptr(-71,5));frames(Math.ceil(hz*.10));
 assert.equal(g.keys.combo?.first,4);assert.ok(!s.dekeDrill.actual);
 stick.onpointermove(ptr(68,4));frames(Math.ceil(hz*.105));
 assert.equal(s.dekeDrill.actual,'shoulder');
 assert.equal(s.events.filter(e=>e.type==='deke').length,1);
 stick.onpointerup({...ptr(0,0),type:'pointerup'});
}
for(const [name,rate] of speeds){
 const {game:g,el,click,live,key,frames}=setup(),{state:s,view:v}=g;
 el('pace').onclick();key('Escape');assert.equal(v.screen,'home');
 el('pace').onclick();click(name);
 live();g.ui.pauseGame();click('Скорость');key('Escape');assert.equal(v.screen,'pause');
 click('Продолжить');s.time=.06;frames(6);
 assert.equal(s.phase,'whistle');assert.equal(s.rules.last.reason,'period');
 near(s.time,0);
 // Последний шаг перед сиреной. Гол и приоритет свистка в каждом темпе.
 for(const t of [0,1])for(const goal of [true,false]){
  g.match.begin('match',false,5,null,{length:2});s.phase='live';s.draw.done=true;
  s.rules.period=s.rules.periods;const d=g.dir(t);
  s.time=.004/rate;s.keepers=[];
  Object.assign(s.p,{x:0,y:g.opp(t)-d*(goal?1:4),vy:800*d,vx:0,shot:true,lock:1});
  g.match.tick(g.dt/rate);
  assert.equal(s.score[t],goal?1:0);assert.ok(goal?s.phase==='goal':s.ot)
 }
}
// На телефоне обе стороны жеста могут попасть в один кадр. Проверяем и отмену.
for(const cancel of [true,false]){
 const {game:g,el,frames}=setup(),stick=el('rink');
 g.controls.device('touch');g.profiles.switchTo(false);g.dekeSchool.start('duel');
 const pt=x=>({pointerId:2,pointerType:'touch',clientX:128+x,clientY:440});
 stick.onpointerdown({...pt(0),clientY:552});
 stick.onpointermove({...pt(0),getCoalescedEvents:()=>[pt(0),pt(-24),pt(25)]});
 if(cancel)stick.onpointercancel({...pt(0),type:'pointercancel'});
 else stick.onpointerup({...pt(0),type:'pointerup'});
 frames(5);
 assert.equal(g.state.dekeDrill.actual,cancel?undefined:'shoulder');
 assert.equal(g.keys.run,false)
}
for(const scheme of ['casual','standard']){
 const {game:g,key,frames,live}=setup();
 g.bind.select(scheme);live();g.profiles.switchTo(false);
 key('KeyW');key('ShiftLeft');frames(5);key('KeyA');frames(5);key('KeyA',false);
 frames(1);key('KeyD');frames(4);
 assert.equal(g.state.user.movePuck?.id,scheme==='casual'?'shoulder':undefined)
}
storage.set('led.pace.v1','unknown');assert.equal(boot().game.view.playRate,.75);
storage.clear();
console.log('Гц, скорость, такты физики, секунды периода',report)
