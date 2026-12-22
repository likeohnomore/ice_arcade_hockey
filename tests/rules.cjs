// Парные проверки решений судьи и времени.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {match:m,actions:a,state:s,keys:k,faceoff:f,dist,dt}=Rink;
const step=n=>{while(n-->0)m.tick()};
const {official:o,M,G,H,dir,opp,geo,physics}=Rink;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
function setup(n=5,cfg={}){
 m.begin('match',false,n,null,cfg);s.phase='live';s.draw.done=true;
 s.score=[2,1];s.shots=[6,4];s.saves=[3,4];s.time=49;
 return s.rules
}
function travel(x,y){
 const p=s.p,px=p.x,py=p.y;p.x=x;p.y=y;
 return o.segment(px,py)
}
function crossed(t,side,carrier=true,ahead=18,n=5,profile='simple'){
 const r=setup(n,{rulesetId:profile}),[h,w]=s.lines[t].all,d=dir(t),y=o.line(t),x=side*98;
 Object.assign(h,{x,y:y+8*d});Object.assign(w,{x:side*171,y:y+ahead*d});
 Object.assign(s.p,{x,y:y-9*d,vx:0,vy:430*d,holder:carrier?h:null,last:h});
 if(!carrier)o.directed(h,'pass');
 o.before();travel(x,y+5*d);return {r,h,w,y,d,x}
}
function verify(reason,index,t){
 const r=s.rules,q=r.last,old=s.serial;
 assert.equal(s.phase,'whistle');assert.equal(q.index,index);assert.equal(q.reason,reason);assert.equal(q.team,t);
 assert.ok(!o.blow(reason,t,index));assert.ok(!k.held&&!k.queue);
 const time=s.time;
 a.actionDown();a.actionUp();a.passKey();
 for(let i=0;i<330&&s.phase==='whistle';i++)m.tick();
 assert.equal(s.phase,'ready');assert.equal(s.draw.index,index);assert.equal(s.draw.reason,reason);
 assert.equal(s.serial,old+1);assert.equal(s.time,time);
 assert.equal(s.draw.practice,false);assert.equal(s.draw.accepted,null);
 assert.equal(s.men.length,s.skaterCount*2);assert.equal(s.keepers.length,2);
 assert.deepEqual(s.score,[2,1]);assert.deepEqual(s.saves,[3,4]);assert.deepEqual(s.shots,[6,4]);
 assert.equal(s.events.filter(e=>e.type==='whistle').length,1);
 s.stageTime=.15;a.passKey();step(16);assert.equal(s.time,time);
 step(4);assert.equal(s.phase,'live');assert.ok(s.time<time);assert.equal(s.draw.accepted.kind,'back');
 assert.equal(s.events.filter(e=>e.type==='faceoff').length,1);
 for(let i=0;i<270&&!s.draw.done;i++)m.tick();
 assert.ok(s.draw.done&&s.p.holder);assert.equal(s.draw.team,s.p.holder.t);assert.equal(s.stats.draws[0]+s.stats.draws[1],1)
}
let sets=0;
for(const t of [0,1])for(const side of [-1,1])for(const n of [3,5]){
 const d=dir(t),x=side*98,bl=o.line(t),index=(t?5:3)+(side>0?1:0);
 const face=o.endSpot(t,side);
 let q=crossed(t,side,true,18,n);verify('offside',index,t);
 // Непрерывный контроль у въезжающего и одна опора партнёра на линии.
 q=crossed(t,side,true,3,n);assert.equal(s.phase,'live');assert.ok(!q.r.delay);
 q=crossed(t,side,false,18,n);assert.equal(s.phase,'live');assert.equal(q.r.delay.numbers[0],q.h.number);
 assert.ok(o.support(q.w)[1]*d<0);
 o.touch(s.lines[1-t].all[0],'deflection');assert.ok(q.r.delay);
 a.take(q.w);verify('offside',index,t);
 q=crossed(t,side,false,18,n);
 q.h.y=bl-d*15;o.after();assert.equal(q.r.delay.numbers.length,1);
 q.w.y=bl-d*16;o.after();assert.equal(q.r.delay,null);
 physics.goalFor(t);assert.equal(s.phase,'whistle');assert.equal(s.score[t],t?1:2);
 q=crossed(t,side,false,18,n);
 travel(x,bl-d*8);assert.ok(!q.r.delay&&!q.r.blocked);
 q=crossed(t,side,false,18,n);
 q.h.y=q.w.y=bl-d*15;o.after();a.take(q.w);physics.goalFor(t);
 assert.equal(s.phase,'goal');assert.equal(s.score[t],t?2:3);
 // Долгий вынос со своей половины, на линии, с рикошетом и без касания.
 function send(origin=-40,profile='simple'){
  const r=setup(n,{rulesetId:profile}),h=s.lines[t].all[0];
  Object.assign(s.p,{x,y:M+d*origin,vy:d*620,vx:0,last:h});o.directed(h,'clear');
  return r
 }
 let r=send();assert.ok(r.ice);
 travel(x,bl+8*d);assert.ok(r.ice.visible);
 travel(x,opp(t)+d*2);verify('icing',face,t);
 r=send(2);travel(x,opp(t)+2*d);assert.equal(s.phase,'live');assert.ok(!r.ice);
 r=send();o.touch(s.lines[1-t].all[0],'deflection');travel(x,opp(t)+2*d);assert.equal(s.phase,'live');
 r=send();Object.assign(s.p,{x:side*255,vx:side*200});physics.wall(s.p,geo.puckR,.82);
 assert.ok(r.ice);travel(-x,opp(t)+d*2);verify('icing',face,t);
 r=send();travel(0,opp(t)+d*2);assert.equal(s.phase,'goal');assert.ok(!r.ice);
 r=send();Object.assign(s.keepers[1-t],{y:opp(t)-d*52,x,vy:-d*60});
 travel(x,opp(t)-d*70);assert.ok(!r.ice);
 if(n===5)for(const mode of ['khl','nhl'])for(const win of [true,false]){
  r=send(-40,mode);travel(x,bl+d*8);
  const ahead=s.lines[win?t:1-t].all[2];
  Object.assign(ahead,{x,y:opp(t)-d*30,course:Math.PI*d/2});
  travel(x,opp(t)-d*119);travel(x,opp(t)-d*86);
  assert.equal(s.events.filter(e=>e.type==='icingRace').length,1);
  travel(x,opp(t)+2*d);
  assert.equal(s.phase,win?'live':'whistle')
 }
 // Один и тот же бросок в ловушку с давлением и с безопасным пасом.
 for(const pressure of [true,false]){
  r=setup(n);const g=s.keepers[t];
  Object.assign(s.p,{x:side*2,y:g.y+d*5,vx:0,vy:-180*d,attempt:7,last:s.lines[1-t].all[0],shot:true});
  for(const u of s.lines[t].all){u.x=side*100;u.y=g.y+d*(120+u.i*28)}
  if(pressure)Object.assign(s.lines[1-t].all[0],{x:side*30,y:g.y+d*55});
  const saves=s.saves[t];Rink.goalies.stop(g,'body');assert.equal(s.p.frozen,g);assert.equal(s.saves[t],saves+1);
  for(let i=0;i<100&&s.p.frozen&&s.phase==='live';i++)Rink.goalies.outlet(g);
  assert.equal(s.saves[t],saves+1);
  if(pressure){assert.equal(s.phase,'whistle');assert.equal(r.last.index,face);assert.equal(r.last.reason,'cover');assert.equal(s.stats.outlets[t],0)}
  else{assert.equal(s.phase,'live');assert.equal(s.stats.outlets[t],1);assert.equal(s.p.frozen,null)}
 }
 r=setup(n);
 const g=s.keepers[t];Object.assign(s.p,{x:6,y:g.y+d*4,vx:0,vy:-d*950,attempt:9,last:s.lines[1-t].all[0],shot:true});
 Rink.goalies.stop(g,'pad');assert.ok(!s.p.frozen&&s.p.rebound>0&&s.phase==='live');
 sets++
}
console.log(sets,'зеркальных серий · вход, выход, гол, проброс, борт, гонка, ловушка, отскок и возобновление OK');
// Сравниваем конец последнего шага с моментом прохождения задней кромки шайбы.
for(const t of [0,1])for(const goal of [true,false]){
 setup();s.rules.period=s.rules.periods;const d=dir(t);s.score=[0,0];s.time=.004;s.keepers=[];
 Object.assign(s.p,{x:0,y:opp(t)-d*(goal?1:4),vy:800*d,vx:0,shot:true,lock:1});
 m.tick();assert.equal(s.score[t],goal?1:0);
 if(goal){assert.equal(s.phase,'goal');assert.ok(s.time>0)}
 else{assert.ok(s.ot);assert.equal(s.draw.reason,'overtime')}
}
for(const length of o.minutes){
 m.begin('match',false,5,null,{length,periods:3});
 const r=s.rules;near(s.time*r.clockScale,1200);
 step(80);near(s.time,length*60);
 s.phase='live';s.draw.done=true;step(120);
 near(s.time,length*60-1);near(s.time*r.clockScale,1200-20/length);
 for(const period of [1,2]){
  s.time=.001;s.score=[2,2];m.tick();assert.equal(s.phase,'whistle');assert.equal(r.last.reason,'period');
  step(236);assert.equal(r.period,period+1);assert.equal(s.phase,'ready');assert.equal(s.draw.index,0);near(s.time,length*60);
  s.phase='live'
 }
 s.time=.001;m.tick();assert.ok(s.ot&&s.skaterCount===5&&s.phase==='ready');
 s.phase='live';physics.goalFor(1);step(230);assert.equal(s.phase,'end');assert.deepEqual(s.score,[2,3])
}
// Синяя остаётся частью зоны, пока шайба не выйдет целиком.
for(const t of [0,1]){
 const d=dir(t),y=o.line(t),x=114;
 const entered=crossed(t,1,true,1);
 entered.w.y=y+d*24;
 travel(x,y);travel(x,y+d*6);
 assert.equal(s.phase,'live');assert.equal(s.events.filter(e=>e.type==='blueEntry').length,1);
 travel(x,y-d*6);travel(x,y+d*6);assert.equal(s.phase,'whistle');
 const {h,w,r}=crossed(t,1,false);
 h.y=y-d*18;o.after();assert.equal(r.delay.number,w.number);
 o.touch(h,'deflection');assert.equal(r.last.number,w.number);
 // Игрок должен тормозить и при быстрой, но слишком далёкой передаче.
 setup();const runner=s.lines[t].all[2],sender=s.lines[t].all[0];
 Object.assign(runner,{y:y-19*d,vy:199*d});
 Object.assign(s.p,{x,y:y-103*d,last:sender,vy:570*d});
 o.directed(sender,'pass');assert.ok(o.support(runner)[4]);
 s.p.y=y-6*d;assert.equal(o.support(runner),null);
 s.p.y=M-42*d;o.directed(sender,'clear');runner.role='chase';travel(x,y+20*d);
 assert.ok(s.rules.ice.visible);
 assert.ok(o.support(runner)[2]&&o.support(runner)[1]*d>0);
 // Последний шаг фиксации вратарём против сирены. В ОТ часов нет.
 for(const mode of ['period','end','tie','ot','cover'])for(const left of [.367,.370,.375]){
  const r=setup(5,{periods:3}),g=s.keepers[t];
  if(mode!=='period')r.period=3;
  if(mode==='tie'||mode==='ot')s.score=[1,1];
  if(mode==='ot')s.ot=true;
  const rival=s.lines[1-t].all[0];
  Object.assign(s.p,{x:2,y:g.y+d*5,vx:0,vy:-180*d,attempt:7,last:rival,shot:true});
  Object.assign(rival,{x:30,y:g.y+d*55,drawLock:.5});Rink.goalies.stop(g,'body');assert.equal(s.p.frozen,g);
  s.time=mode==='cover'?.395:left;
  for(let i=0;i<60&&s.phase==='live';i++)m.tick();
  if(mode==='period'){assert.equal(r.last.reason,'period');assert.equal(r.last.index,0)}
  if(mode==='end')assert.equal(s.phase,'end');
  if(mode==='tie')assert.ok(s.ot&&s.draw.reason==='overtime');
  if(mode==='ot'||mode==='cover'){
   assert.equal(r.last.reason,'cover');near(s.time,mode==='ot'?left:.020)
  }else assert.ok(!r.history.some(item=>item.reason==='cover'))
 }
}
m.begin('match',false,3,7,{length:1});assert.equal(s.rules,null);
m.begin('pair');assert.equal(s.rules,null);
console.log('Часы, шесть длительностей, три периода, сирена, овертайм, тренировки OK');
