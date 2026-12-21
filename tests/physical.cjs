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
 for(const [x,y] of [[1,0],[-1,0],[0,-1],[0,1],[.6,-.8]]){
  const r=setup(n),u=s.user;
  Object.assign(u,{x:52,y:713});Object.assign(s.p,{x:52,y:713});
  a.take(u);Object.assign(k,{x,y});a.actionDown();s.age+=.25;
  if(phone)k.freeAim=true;else a.passKey();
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
console.log('OK · 3×3/5×5, пять направлений, сброс, обычный бросок, проброс, плечо, пас и столкновение');
