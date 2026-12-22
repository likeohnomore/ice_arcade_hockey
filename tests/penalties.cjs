'use strict';
const assert=require('node:assert/strict');
const {boot}=require('./fixture.cjs'),{game:g,poll,el}=boot(),{state:s,penalties:b,match:m,official:o,dt}=g;
g.hooks.finish=()=>{};
function start(n=5,r='nhl',ai=true){m.begin('match',ai,n,null,{rulesetId:r,length:5});s.phase='live';s.draw.done=true;o.before();return s.rules.box}
const pen=(t,idx=0,opt={})=>b.signal(s.lines[t].all[idx],'trip',null,{stop:true,...opt});
function resume(){o.restart();s.phase='live';s.draw.done=true;s.tick++;o.before()}

const eq=assert.equal,near=(v,w)=>assert.ok(Math.abs(v-w)<1e-6,v+' != '+w);
const team=(t,i=0)=>s.lines[t].all[i];
function roster(a,c){
 for(const t of [0,1]){
  const all=s.lines[t].all;
  eq(all.length,[a,c][t]);eq(new Set(all.map(u=>u.number)).size,all.length);
  assert.ok(!b.box().calls.some(q=>q.t===t&&all.some(u=>u.number===q.number)))
 }
 assert.ok(s.men.includes(s.user));eq(s.user.t,0)
}
for(const t of [0,1]){
 const u=start();const num=team(t).number;
 pen(t);eq(s.phase,'whistle');eq(s.rules.last.reason,'penalty');
 assert.ok([o.endSpot(t,1),o.endSpot(t,-1)].includes(s.rules.last.index));
 o.restart();roster(4+t,5-t);m.tick();eq(u.calls[0].left,120);assert.ok(s.user.number!==num);
 s.phase='live';s.draw.done=true;o.before();b.advance(119);roster(4+t,5-t);
 b.advance(1);roster(5,5);eq(u.calls.length,0);
 assert.ok(s.men.some(a=>a.number===num));
 for(const n of [3,5]){
  const x=start(n);pen(t);resume();pen(t);resume();pen(t);resume();
  eq(x.calls.length,3);assert.ok(x.calls[2].queued);roster(3+t*2,5-t*2);
  b.advance(121);eq(x.calls.length,1);eq(x.calls[0].left,119);eq(x.calls[0].queued,false);
  roster(4+t,5-t);b.advance(119);roster(5,5);
  o.blow('out',t,0);resume();roster(n,n)
 }
 for(const age of [119,121]){
  const x=start();pen(t,0,{double:true});resume();b.advance(age);
  g.physics.goalFor(1-t);eq(s.phase,'goal');eq(x.calls.length,age===119?1:0);
  if(age===119)eq(x.calls[0].left,120);eq(x.pp[1-t],1)
 }
 const big=start();pen(t,0,{major:true});resume();g.physics.goalFor(1-t);eq(big.calls[0].left,300);
 for(const active of [false,true]){
  const x=start();if(active){pen(t);resume()}
  const f=team(t);s.p.holder=team(1-t);
  assert.ok(b.signal(f,'interference'));eq(s.phase,'live');eq(x.pending.length,1);
  assert.ok(!b.signal(f,'trip'));o.touch(f,'poke');eq(s.phase,'live');
  g.physics.goalFor(1-t);eq(s.phase,'goal');eq(x.pending.length,0);
  eq(x.calls.length,+active);if(active)eq(x.calls[0].number,f.number)
 }
 for(const type of ['cover','control']){
  const x=start();b.signal(team(t),'hook');o.touch(team(t),'deflection');
  eq(x.pending.length,1);o.touch(team(t),type);eq(s.phase,'whistle');eq(x.calls.length,1)
 }
 for(const type of ['simple','khl']){
  const x=start(5,type);b.signal(team(t),'hook');b.signal(team(1-t),'interference');resume();
  const n=type==='simple'?5:4;roster(n,n);b.advance(120);roster(5,5);o.blow('out',t,0);resume();eq(x.calls.length,0);
  pen(t);resume();const p=s.p,player=team(t);
  p.y=g.M-285*g.dir(t);p.vy=160*g.dir(t);p.last=player;o.directed(player,'clear');
  eq(!!s.rules.ice,type==='simple');p.deflected=true;eq(b.out(t),false);
  p.deflected=false;eq(b.out(t),type!=='simple')
 }
}
// Равенство момента окончания со свистком, выход один на один и подстраховка.
for(const t of [0,1]){
 const x=start();pen(t);resume();x.calls[0].left=dt*2;s.rules.fraction=.5;
 o.blow('out',t,0);o.after();eq(x.calls.length,0);resume();roster(5,5);
 const h=team(1-t),a=team(t),d=g.dir(h.t);
 h.y=g.M+320*d;h.vy=175*d;a.y=h.y-21*d;h.x=a.x=0;s.p.holder=h;
 assert.ok(b.breakaway(a,h));team(t,2).y=h.y+50*d;assert.ok(!b.breakaway(a,h));
 b.signal(a,'hook',h,{lost:true});eq(s.phase,'live');eq(x.pending[0].award,false)
}
// Все длины периода, остановка посередине шага, перенос в новый период и ОТ.
for(const length of o.minutes){
 m.begin('match',false,5,null,{length});s.phase='live';s.draw.done=true;
 pen(0);resume();const q=b.box().calls[0];o.after();near(q.left,120-dt*20/length);
 s.tick++;o.before();s.rules.fraction=.25;o.blow('out',0,1);o.after();near(q.left,120-dt*1.25*20/length);
 const left=q.left;m.tick();near(q.left,left);
 resume();s.time=dt/2;o.after();eq(s.rules.last.reason,'period');near(q.left,left-dt*.5*20/length);
 resume();eq(s.rules.period,2);roster(4,5);
 s.rules.period=3;s.time=dt/2;o.after();eq(s.ot,true);roster(4,5);s.phase='live';o.before();o.after();near(q.left,left-dt*2*20/length)
}
start(3);pen(0);resume();roster(3,4);b.advance(120);roster(4,4);o.blow('out',1,0);resume();roster(3,3);
// Для каждого фола проверяем и разрешённое действие.
for(const t of [0,1])for(const foul of [false,true]){
 const pair=()=>{start();const a=team(t),h=team(1-t);
  Object.assign(h,{x:0,y:g.M,vy:0,vx:150,course:0,face:0});s.p.holder=h;
  Object.assign(h.stick,{x:17,y:g.M+8});Object.assign(s.p,h.stick);
  Object.assign(a,{x:-20,y:g.M,vx:50,vy:0,poke:.09});return [a,h]};
 const check=kind=>{eq(b.box().pending[0]?.kind,foul?kind:undefined,kind)};
 let [a,h]=pair();h.x=g.B-12;g.fouls.body(a,h,foul?1:0,0,254,355);check('board');
 [a,h]=pair();a.checkStick=foul;Object.assign(a.stick,{x:0,y:g.M});g.fouls.body(a,h,1,0,201,200);check('cross');
 [a,h]=pair();s.p.holder=team(1-t,1);h.releasedAt=s.age-(foul?.25:.12);a.checkAt=s.age-.3;a.closeTarget=h;g.fouls.away(a,h,175,.8);check('interference');
 [a,h]=pair();Object.assign(a.stick,g.skating.blade(h,-1));a.bladeZ=foul?0:6;g.fouls.sticks();check('trip');
 [a,h]=pair();Object.assign(a.stick,{x:5.8,y:g.M+2.7});a.poke=foul?.09:.18;g.fouls.sticks();check('hook');
 [a,h]=pair();Object.assign(a,{x:0,y:g.M-20,vx:0,vy:foul?265:165,tipX:2,tipY:g.M+3,bladeZ:8});
 Object.assign(a.stick,{x:5.8,y:g.M+2.7});g.fouls.sticks();check('slash');
 [a,h]=pair();s.p.holder=null;Object.assign(a.stick,{x:0,y:g.M});a.bladeZ=foul?28:20;g.fouls.sticks();check('high')
}
// Перезапуск с сохранённой очередью. Номер выбранного игрока не может быть на скамейке.
start();pen(0);resume();pen(0);resume();pen(0);resume();b.advance(67);s.time=152;s.score[0]=2;
g.ui.pauseGame();g.checkpoint.saveOption()[0][1].call({});g.ui.lobby();
g.checkpoint.loadOption()[0][1]();eq(s.time,152);eq(s.score[0],2);roster(3,5);
eq(b.box().calls[0].left,53);eq(b.box().calls[2].queued,true);
s.phase='live';b.advance(54);roster(4,5);
for(const id of ['power','kill','delay','shoot','save']){
 g.rulePanel.practice(id);eq(s.penaltyPractice,id);
 if(id==='power')roster(5,4);if(id==='kill')roster(4,5);
 if(id==='delay'){eq(b.box().pending.length,1);eq(s.p.holder.t,0);eq(s.phase,'live')}
 if(!s.penaltyShot)continue;
 const t=+(id==='save');eq(s.penaltyShot.t,t);eq(s.men.length,1);eq(s.keepers.length,1);
 eq(b.box().calls.length,0);const time=s.time;
 for(let i=0;i<1200&&s.phase==='live';i++){
  if(!t){poll(0,-.8);if(i===295)g.actions.actionDown();if(i===325)g.actions.actionUp()}
  m.tick()
 }
 eq(s.time,time);assert.ok(['goal','whistle'].includes(s.phase));
 if(s.phase==='whistle')eq(s.rules.last.reason,'miss');
 s.penaltyPractice=null;s.stageTime=0;m.tick();eq(s.phase,'ready');roster(5,5);
 g.rulePanel.practice(id);g.physics.goalFor(t);eq(s.score[t],1);s.stageTime=0;m.tick();eq(s.penaltyShot.t,t);eq(s.phase,'live')
}
// Гол с движения через обычное управление и физику.
g.rulePanel.practice('shoot');
for(let j=0;j<600&&s.phase==='live';j++){
 g.keys.y=-1;g.keys.x=.21;g.keys.across=.95;
 if(j===247)g.actions.actionDown();if(j===300)g.actions.actionUp();m.tick()
}
eq(s.score[0],1);eq(s.shots[0],1);eq(s.phase,'goal');
console.log('Штрафные часы, очередь, сигналы, фолы с обеих сторон, голы, штрафные броски и сохранение проверены.');
