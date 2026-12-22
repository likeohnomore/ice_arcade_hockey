// Проверка высоты с одинаковой геометрией у обоих ворот.
'use strict';
const assert=require('node:assert/strict');
const {boot}=require('./fixture.cjs'),{game:g}=boot(),{state:s,match:m,physics:f,geo,dt,flight:F,dir,opp}=g;
function start(t=0,z=0,vz=0,distance=11,v=800){
 m.begin('match',false,5,null,{rulesetId:'nhl'});s.phase='live';s.draw.done=true;s.keepers=[];s.men=[];
 const p=Object.assign(s.p,{y:opp(t)-dir(t)*distance,vy:v*dir(t),x:0,z,vz,shot:true,attempt:7,last:s.lines[t].all[0]});
 g.official.before();return p}
function run(n){for(let i=0;i<n&&!s.p.holder&&!s.p.frozen&&s.phase==='live';i++){s.age+=dt;s.tick++;f.puckStep()}}
const seen=type=>s.events.some(e=>e.type===type);
const count=type=>s.events.filter(e=>e.type===type).length;
const cases=[['Щиток отбил шайбу','Гол над щитком'],['Гол под планкой','Отскок от перекладины'],['Крюк прервал пас','Партнёр принял пас']];
for(const side of [false,true])for(const t of [0,1]){
 g.profiles.switchTo(side);g.ui.startGame('height');
 for(let i=0;i<3;i++){
  m.resetRound(0,'start',false,{t,index:i});g.camera.updateCam(1);
  for(const high of [false,true]){
   g.flightDrill.choose(high);
   const q=s.airDrill;
   for(let j=0;j<150&&!q.done;j++){m.tick();g.ui.showHUD()}
   assert.equal(q.t,t);assert.equal(q.index,i);assert.ok(q.done);
   assert.equal(q.result,cases[i][Number(high)]);
   assert.equal(q.peak>0,high||i===1);
   if(i===2&&high){
    assert.equal(s.p.holder,q.mate);assert.equal(s.p.z,0);assert.equal(s.p.vz,0);
    assert.equal(s.stats.saucers[t],1);assert.ok(seen('land'))
   }
   if(i===0&&high)assert.ok(s.p.z>10)
  }
 }
}
for(const t of [0,1]){
 const d=dir(t);
 for(const [z,bar,goal] of [[0,false,true],[23.45,false,true],[23.55,true,true],[23.75,true,false],[24.25,true,false],[25.1,false,false]]){
  const p=start(t,z);run(4);
  assert.equal(seen('bar'),bar);assert.equal(count('goal'),Number(goal));
  assert.equal(s.score[t],Number(goal));
  if(goal){for(let j=0;j<116;j++)m.tick();assert.equal(s.score[t],1);assert.equal(p.z,0)}
 }
 for(const rules of [true,false]){
  const p=start(t,0,0,0,120);if(!rules)s.rules=null;
  run(1);assert.equal(s.score[t],0);assert.ok((p.y-opp(t))*d<geo.goalEdge);
  run(1);assert.equal(s.score[t],1)
 }
 for(const offset of [-.0001,0,.0001]){
  const p=start(t,9,0,2,780);
  s.time=(2+geo.goalEdge)/780+offset;
  run(1);assert.equal(s.score[t],Number(offset>0))
 }
 const post=start(t,12);post.x=g.N;run(3);
 assert.ok(seen('post'));assert.equal(s.score[t],0);
 for(const z of [23,25,29]){
  const p=start(t);g.official.raised(p.last,z,26);run(4);
  assert.equal(s.score[t],Number(z<24));
  if(z>24)assert.equal(s.rules.last.reason,'highGoal')
 }
 for(const same of [true,false]){
  const p=start(t);g.official.raised(p.last,29,26);
  g.official.touch(s.lines[same?t:1-t].all[1],'control');
  assert.equal(s.phase,same?'whistle':'live');
  if(same)assert.equal(s.rules.last.reason,'high');else assert.equal(s.rules.high,null)
 }
 for(const [ms,air] of [[110,null],[220,'wrist'],[279,'wrist'],[280,'high'],[390,'high']]){
  const p=start(t,0,0,185),u=s.user=p.holder=p.last;
  Object.assign(u,{face:d*Math.PI/2,x:0,y:p.y-d*13});
  g.actions.actionDown(100);g.actions.actionUp(100+ms);g.actions.fire(u);
  assert.equal(p.air,air);assert.equal(p.vz>0,!!air);
  assert.equal(s.stats.highShots[t],Number(air==='high'))
 }
 for(const z of [30,54])for(const deflected of [true,false]){
  const p=start(t,z);Object.assign(p,{x:g.B-1,y:g.M,vx:460,vy:0,deflected});
  run(1);
  if(z===30){assert.ok(p.vx<0);assert.equal(s.phase,'live')}
  else {assert.equal(s.rules.last.reason,'out');assert.equal(s.events.find(e=>e.type==='out').direct,!deflected)}
 }
 const high=start(t,9);Object.assign(high,{y:g.official.line(t)-d*2,air:'saucer',shot:false});
 g.official.before();run(2);assert.equal(s.rules.zone,t);assert.ok(high.z>F.bladeTop);
 g.actions.take(high.last);assert.equal(high.holder,null);
 const p=start(t,18,0,12,175),k=m.goalie(1-t);
 const h=dir(k.t);
 Object.assign(k,{drop:0,lean:0});
 Object.assign(p,{x:k.x+h*9.4,y:k.y+h*4});
 assert.equal(g.goalies.touch(k,p),'glove');
 p.x=k.x-h*9.4;assert.equal(g.goalies.touch(k,p),'blocker');
 p.z=36;assert.equal(g.goalies.touch(k,p),null);
 p.x=k.x+h*9.4;p.z=18;g.goalies.stop(k,'glove');
 assert.equal(p.frozen,k);assert.equal(p.z,0);assert.equal(p.vz,0)
}
console.log('OK · Две камеры, двое ворот, 24 повтора. Проверены створ, рикошеты, сирена, высота контакта, стекло, синяя линия, приём, ловушка и блин.');
