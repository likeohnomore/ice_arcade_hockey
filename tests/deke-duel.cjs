// Проверяем реальную работу защитника, владение и вывод разбора.
'use strict';
const assert=require('node:assert/strict');
const {boot}=require('./fixture.cjs');
const {game:g,items,el}=boot(393,724,true);
const {state:s,keys:k,dekeSchool:S,controls:c,match,ui,profiles}=g;
c.device('touch');
const tick=n=>{for(let i=0;i<n&&!s.dekeDrill.done;i++)match.tick()};
function begin(id,r=1,variant=0){
 S.start(id,r,false,null,variant);
 const q=s.dekeDrill,oldY=q.foe.y;
 tick(12);assert.equal(q.foe.y,oldY);assert.equal(q.tick,0);
 k.y=-1;tick(10);assert.ok(q.foe.y>oldY+1);
 return q
}
for(const r of [-1,1]){
 const straight=begin('shoulder',r);tick(360);
 assert.ok(straight.stolen&&!straight.ok);
 const lesson=begin('shoulder',r);tick(18);
 assert.ok(g.dekes.start(lesson.u,'shoulder',r,lesson.heading,'stick'));
 let left=0,right=0;const start=lesson.u.x;
 for(let j=0;j<44;j++){
  tick(1);const x=(lesson.u.x-start)*r;
  if(j<12)left=Math.min(left,x);right=Math.max(right,x);
 }
 assert.ok(left< -1&&right>20);
 tick(250);assert.ok(lesson.ok&&lesson.read?.bite?.side===-r);
 assert.ok(lesson.read.bite.shift>3);
 ui.showHUD();assert.match(el('panel').innerHTML,/ложным движением/);
 for(const variant of [0,1,2]){
  const q=begin('duel',r,variant);tick(16);
  assert.ok(g.dekes.start(q.u,'shoulder',r,q.heading,'stick'));
  tick(510);assert.ok(q.done);
  if(q.ok)assert.ok(s.p.holder===q.u&&s.age-q.aheadAt>=.25);
  if(!variant)assert.ok(q.ok);
  ui.showHUD();assert.equal(g.view.screen,'dekeResult');
  items[1].onclick();assert.equal(s.dekeDrill.variant,variant);
  ui.pauseGame();assert.equal(g.view.screen,'pause');
  items[0].onclick();assert.equal(g.view.screen,'play');
  k.y=-1;tick(500);ui.showHUD();assert.equal(g.view.screen,'dekeResult');
  items[0].onclick();assert.equal(s.dekeDrill.variant,(variant+1)%3)
 }
 const late=begin('duel',r);tick(39);
 assert.ok(g.dekes.start(late.u,'shoulder',r,late.heading,'stick'));
 tick(150);assert.ok(late.stolen&&!late.ok&&late.actual==='shoulder');
 ui.showHUD();assert.match(el('panel').innerHTML,/Синий выиграл дуэль/);
 items[3].onclick();assert.equal(g.view.screen,'drills')
}
for(const tv of [false,true]){
 profiles.switchTo(tv);
 S.start('shoulder');const q=s.dekeDrill;
 for(const p of [q.u,q.foe,q.gate]){
  const a=g.camera.project(p);
  assert.ok(!a.clipped&&a.sx>0&&a.sx<g.view.optics.W&&a.sy>0&&a.sy<g.view.optics.H)
 }
 const close=g.view.optics.k;
 S.start('duel');assert.ok(g.view.optics.k<close);
 ui.redo();assert.equal(s.dekeDrill.id,'duel')
}
console.log('OK · Шаг, отбор, перенос веса, две стороны, свободная дуэль, пауза, камера');
