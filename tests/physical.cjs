// Свободный вынос и контакт без шайбы.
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
for(const n of [3,5])for(const phone of [true,false]){
 Rink.hooks.defenseAssist=()=>phone;
 for(const x of [-1,0,1])for(const mode of ['tap','neutral','hold','outside','cancel','loss','cross']){
  const r=setup(n),u=s.user;
  Object.assign(u,{x:20,y:mode==='outside'?700:944});Object.assign(s.p,{x:20,y:u.y});
  a.take(u);k.x=x;k.y=1;
  assert.equal(a.canQuickClear(),mode!=='outside');
  a.actionDown();
  if(mode==='loss')a.release(u,231,0);
  if(mode==='cancel')Rink.clearKeys();
  if(mode==='cross')s.p.y=719;
  if(mode==='neutral')k.x=0;
  s.inputTime+=mode==='hold'?.32:.08;
  a.actionUp();
  if(mode==='outside'||mode==='hold'){
   assert.equal(u.intent.kind,'shot');assert.equal(s.stats.clears[0],0);continue
  }
  if(mode==='loss'||mode==='cancel'){
   assert.ok(!u.intent&&!s.stats.clears[0]);continue
  }
  assert.ok(!s.p.holder&&!s.p.shot&&!s.p.target&&s.p.vy<0);
  if(x)assert.equal(Math.sign(s.p.vx),x);
  assert.equal(s.stats.clears[0],1);assert.equal(s.shots[0],6);
  assert.ok(r.ice&&s.events.some(e=>e.type==='clear'&&e.quick))
 }
 for(const [x,y] of [[1,0],[-1,0],[0,-1],[0,1],[.6,-.8]]){
  const r=setup(n),u=s.user;
  Object.assign(u,{x:52,y:713});Object.assign(s.p,{x:52,y:713});
  a.take(u);Object.assign(k,{x,y});a.actionDown();s.inputTime+=.25;
  a.passKey();
  a.actionUp();assert.equal(u.intent.kind,'dump');
  for(let i=0;i<32&&s.p.holder===u;i++)m.tick();
  const v=Rink.speed(s.p);assert.ok(v>=575&&v<=894);
  near(s.p.vx/v,x);near(s.p.vy/v,y);
  assert.ok(!s.p.target&&!s.p.shot&&!s.p.attempt&&!k.held&&!k.queue);
  assert.equal(s.shots[0],6);assert.equal(s.stats.clears[0],1);assert.equal(s.stats.pass[0],0);
  assert.equal(r.source.kind,'clear');assert.equal(!!r.ice,y<0);
  assert.equal(s.events.filter(e=>e.type==='clear').length,1)
 }
 for(const test of ['cancel','loss','ordinary','neutral']){
  setup(n);const u=s.user;
  a.take(u);k.x=test==='neutral'?0:1;a.actionDown();
  if(test==='loss')a.release(u,112,-56);
  if(test==='cancel')Rink.clearKeys();
  if(test==='neutral')a.passKey();
  a.actionUp();
  assert.equal(u.intent?.kind,test==='ordinary'?'shot':test==='neutral'?'dump':undefined);
 }
 for(const mode of ['away','pass','bump','wrong','team']){
  setup(n);Rink.hooks.defenseAssist=()=>phone;
  const u=s.user,[h,b]=s.lines[1].all;
  Object.assign(h,{x:0,y:465});Object.assign(u,{x:0,y:M,face:0,course:0});
  Object.assign(b,{x:21,y:M,face:Math.PI,course:Math.PI});
  s.men=[u,b,h];k.x=1;k.y=0;
  a.take(mode==='pass'?b:h);Object.assign(s.p,{x:0,y:465});
  if(mode==='bump'){u.vx=185;b.vx=-125}
  else if(mode==='team'){b.t=u.t;assert.equal(Rink.defense.marked(u),null);continue}
  else if(mode==='wrong'){k.x=-1;assert.equal(Rink.defense.marked(u),null);continue}
  else{
   if(mode==='away')assert.equal(Rink.defense.marked(u),b);
   if(phone)Rink.defense.press();else a.check(u);
   assert.ok(u.rush>0);
   if(mode==='pass'){a.release(b,48,-420);s.p.target=h}
  }
  for(let i=0;i<12;i++){
   for(const z of [u,b]){z.x+=z.vx*dt;z.y+=z.vy*dt}
   s.age+=dt;physics.collide()
  }
  assert.ok(b.balance>0&&!b.stun&&!b.down);
  assert.equal(s.stats.hits[0],0);assert.equal(s.stats.rough[0],Number(mode!=='bump'));
  const ev=s.events.filter(e=>e.type==='rough'||e.type==='bump');assert.equal(ev.length,1);
  if(mode==='pass'){
   assert.equal(ev[0].kind,'late');assert.equal(s.p.target,h);
   assert.equal(s.p.vx,48);assert.equal(s.p.vy,-420)
  }else{
   assert.equal(s.p.holder,h);
   if(mode==='away')assert.ok(ev[0].kind==='offPuck'&&ev[0].intentional);
   else assert.equal(ev[0].type,'bump')
  }
 }
}
// Вход по диагонали с фланга. Владелец находится прямо по курсу.
for(const n of [3,5])for(const phone of [true,false])for(const side of [-1,1]){
 for(const d of [28,48,68,82]){
  setup(n);Rink.hooks.defenseAssist=()=>phone;
  const u=s.user,[h,b]=s.lines[1].all;
  Object.assign(u,{x:0,y:M,face:0});Object.assign(h,{x:0,y:M-62});
  Object.assign(b,{x:side*d,y:M,vx:0,vy:0});s.men=[u,b,h];k.x=k.y=0;
  a.take(h);Object.assign(s.p,{x:0,y:M-62});assert.equal(Rink.defense.pick(u),h);
  k.x=side*.82;k.y=-.56;
  assert.equal(Rink.defense.pick(u),b);assert.equal(Rink.defense.hint(),'rough');
  if(phone){Rink.defense.press();Rink.defense.release(false)}else a.check(u);
  assert.ok(u.rush>0&&u.vx*side>0);
  for(let i=0;i<32&&u.rush;i++){
   Rink.skating.move(u,0,0,false,null);u.rush-=dt;s.age+=dt;physics.collide()
  }
  assert.ok(s.stats.rough[0]===1&&s.p.holder===h&&s.stats.hits[0]===0)
 }
}
// В пробной траектории без помех шайба должна обойти сетку и выйти из зоны.
for(const x of [-181,-38,-14,0,12,39,180])for(const depth of [-35,-28,8,90,202]){
 if(depth<0&&Math.abs(x)>95)continue;
 if(depth<25&&depth>0&&Math.abs(x)<25)continue;
 setup();const u=s.user;
 Object.assign(s.p,{x,y:Rink.own(0)-depth});Object.assign(u,{x,y:s.p.y});
 a.take(u);s.men=[];s.keepers=[];k.x=k.y=0;
 a.actionDown();a.actionUp();
 assert.equal(s.stats.clears[0],1);
 for(let i=0;i<258&&s.p.y>750&&s.phase==='live';i++){s.age+=dt;physics.puckStep()}
 assert.ok(s.p.y<751&&s.phase==='live',JSON.stringify({x,depth,px:s.p.x,py:s.p.y}))
}
console.log('OK · 3×3/5×5, пять направлений, сброс, обычный бросок, проброс, плечо, пас и столкновение');
