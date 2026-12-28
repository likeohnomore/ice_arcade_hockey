'use strict';
const assert=require('node:assert/strict');
// Те же действия в равных условиях. Отдельно проверяем регистрацию команды
// и итог контакта. Параметры ассиста зависят от схемы.
const {boot}=require('./stick-0609.cjs');
for(const [device,scheme] of [['keyboard','standard'],['pad','standard'],['keyboard','casual'],['pad','casual'],['touch','casual']]){
 const touch=device==='touch',pc=device==='keyboard',casual=scheme==='casual';
 const {game:g,el,poll,key}=boot(touch?390:1280,touch?844:720,touch);
 const {state:s,view:v,controls:c,keys:k}=g;
 g.ui.setLevel('normal',false);g.bind.select(scheme);g.profiles.switchTo(false);g.profiles.preset(0);
 c.device(device);v.screen='play';v.demonstrating=false;
 let count=0,y=0;
 const down=(shot=false,on=true)=>{
  if(touch){
   const type=on?'pointerdown':'pointerup';
   el(shot?'main':'pass')['on'+type]({pointerType:'touch',pointerId:shot?16:15,clientX:309,clientY:490,timeStamp:1000+count*1000/120,type,preventDefault(){}})
  }else if(pc)key(shot?(casual?'KeyX':'KeyK'):(casual?'Space':'KeyJ'),on,1000+count*1000/120);
  else poll(0,y,...(on?[shot?2:0]:[]))
 };
 const move=dy=>{y=dy;if(pc){key('KeyW',!!y);c.dirKeys()}else if(touch){
  const ev={pointerType:'touch',pointerId:8,clientX:80,clientY:590,timeStamp:1000+count*1000/120,preventDefault(){}};
  if(y){el('rink').onpointerdown(ev);el('rink').onpointermove({...ev,clientY:536});c.stickMove()}else el('rink').onpointerup({...ev,type:'pointerup'})
 }else poll(0,y)};
 const tap=(shot=false)=>{down(shot);down(shot,false)};
 const step=n=>{for(let i=0;i<n&&!s.lesson?.over;i++){count++;g.match.tick()}};
 for(const id of ['exit','pair','rebound']){
  g.ui.clearInput();const q=g.school.begin(id,1,true);g.camera.updateCam(1);g.ui.showHUD();
  if(id==='rebound')tap(true);else tap();
  if(id==='rebound')assert.ok(k.crease);
  if(id==='pair'){step(7);tap(true);assert.ok(k.queue>0)}
  if(id==='exit')move(-1);
  step(550);if(id==='exit')move(0);
  assert.ok(q.ok,device+' '+scheme+' '+id+' '+q.note);
  if(id==='rebound')assert.equal(s.stats.followShots[0],1);
  else assert.equal(q.passes,1)
 }

 g.ui.clearInput();g.match.begin('match',false,5);s.stageTime=.16;tap();
 assert.equal(s.draw.accepted.kind,'back');
 // Для короткого и длинного нажатия фиксируем одно и то же взаимное положение.
 for(const distance of [105,182])for(const press of [false,true]){
  g.ui.clearInput();g.match.begin('match',false,5);s.phase='live';s.draw.done=true;s.age=3;
  const u=s.user,h=s.lines[1].all[0];
  for(const [i,q] of s.men.entries())Object.assign(q,{x:180,y:300+i*58,drawLock:2,vx:0,vy:0});
  Object.assign(u,{drawLock:0,x:0,y:660,face:-Math.PI/2,course:-Math.PI/2});
  Object.assign(h,{x:0,y:u.y-distance});g.actions.take(h);g.skating.stickPos(h);Object.assign(s.p,h.stick);
  g.camera.updateCam(1);g.ui.showHUD();
  const contact=on=>{
   if(casual)return down(false,on);
   if(pc)key('KeyC',on,1000+count*1000/120);else poll(0,0,...(on?[4]:[]))
  };
  contact(true);assert.ok(k.contest);step(press?120:2);contact(false);step(95);
  const calls=s.events.filter(e=>/checkTap|pressureStart/.test(e.type)).map(e=>e.type);
  assert.deepEqual(calls,[press?'pressureStart':'checkTap']);
  if(press)assert.deepEqual([s.stats.steals[0],s.stats.hits[0]],[1,0]);
  else if(distance===105)assert.equal(s.stats.hits[0],1);
  else assert.equal(s.stats.hits[0],device==='pad'&&casual?1:0)
 }
 console.log(device,scheme,'draw, exit, one-timer, rebound, hit and pressure OK')
}
