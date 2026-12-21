// Проверки на игровом шаге, в том числе зеркальные контакты и смена владения.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {match,actions:A,shoulder:S,state:s,physics:F,skating,keys,geo,dt,speed,contacts:C}=Rink;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
function scenario({team=0,mirror=1,run=245,v=-190,lateral=0,offset=0,brake=0,lean=0,reverse=false,level='normal',manual=true,late=false}={}){
 s.difficulty=level;
 match.begin();s.phase='live';s.keepers=[];
 const u=s.men[team*3],h=s.men[(1-team)*3],d=Rink.dir(team);
 s.men=reverse?[h,u]:[u,h];
 Object.assign(u,{x:0,y:600,vy:d*run});
 Object.assign(h,{x:mirror*offset,y:600+d*28,vx:lateral*mirror,vy:v*d,braking:brake,lean,face:v>0?u.face:h.face});
 A.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
 if(manual)A.check(u,u.face);
 if(late){A.release(h,243,156);s.p.target=match.player(h.t,1,86,612)}
 const start=speed(u);
 const vx=u.vx+h.vx,vy=u.vy+h.vy;
 const energy=speed(u)**2+speed(h)**2;
 for(let i=0;i<32;i++){
  for(const p of s.men){p.x+=p.vx*dt;p.y+=p.vy*dt}
  s.age+=dt;
  F.collide();
  if(s.events.some(e=>e.type==='shoulder')||u.balance>0)break
 }
 near(u.vx+h.vx,vx);near(u.vy+h.vy,vy);
 assert.ok(speed(u)**2+speed(h)**2<=energy+1e-5);
 const events=s.events.filter(e=>e.type==='shoulder');
 assert.ok(events.length<=1);
 return {u,h,start,...events[0]}
}
const face=scenario();
assert.equal(face.kind,'fall');assert.ok(!s.p.holder&&face.h.down>0&&face.h.stun>=face.h.down);
assert.equal(s.stats.dislodged[0],1);assert.equal(s.stats.falls[0],1);
assert.ok(face.u.balance>0&&face.h.balance>face.u.balance);
assert.equal(face.u.rush,0);
A.check(face.u);assert.equal(face.u.rush,0);
F.collide();assert.equal(s.stats.hits[0],1);
const h=face.h;
h.down=h.fall.duration-.16;near(S.fallPose(h).tilt,1);
for(const [i,side] of [-1,1].entries()){
 const foot=skating.blade(h,side),shape=C.parts(h)[i];
 assert.equal(shape.kind,'skate');
 near(shape.x+3.1*geo.modelUnit*Math.cos(foot.angle),foot.x);
 near(shape.y+3.1*geo.modelUnit*Math.sin(foot.angle),foot.y)
}
h.down=.04;assert.ok(S.fallPose(h).tilt<.2);
h.down=0;assert.equal(S.fallPose(h),null);
const chase=scenario({v:196});
assert.equal(chase.kind,'hold');assert.equal(s.p.holder,chase.h);
assert.ok(!chase.h.down&&!chase.h.stun&&chase.h.balance>0);
const weak=scenario({v:0,run:0}),strong=scenario({v:0,run:200});
assert.ok(strong.start>weak.start&&strong.force>weak.force);
assert.equal(weak.kind,'hold');assert.equal(strong.kind,'knock');
assert.ok(strong.h.stun>0&&!strong.h.down&&!s.p.holder);
assert.ok(scenario({brake:1}).force<face.force);
assert.ok(scenario({lean:.84}).force>face.force);
const glancing=scenario({offset:13.12});
assert.equal(glancing.kind,'brush');assert.equal(s.p.holder,glancing.h);
near(glancing.u.vx,-glancing.h.vx);
assert.ok(Math.abs(glancing.h.vx)>1);assert.equal(s.stats.hits[0],0);
for(const reverse of [true,false])for(const team of [1,0])for(const mirror of [1,-1])for(const level of ['normal','rookie']){
 const off=scenario({reverse,team,mirror,level,offset:13.12});
 assert.equal(off.force,glancing.force);near(off.u.vx*mirror,glancing.u.vx);
 const contact=scenario({team,mirror,reverse,level});
 assert.equal(contact.kind,face.kind);assert.equal(contact.force,face.force);
 assert.equal(s.stats.hits[team],1);assert.equal(s.stats.hits[1-team],0)
}
const pass=scenario({late:true});
assert.ok(!pass.kind&&!pass.h.stun&&!pass.h.down&&s.p.target);
assert.equal(pass.u.rush,0);assert.equal(s.stats.hits[0],0);
const casual=scenario({manual:false});
assert.ok(!casual.kind&&s.p.holder===casual.h&&!casual.h.down);
assert.ok(casual.h.balance>0);
for(let i=0;i<50;i++)skating.move(casual.h,0,0,false,null);
assert.equal(casual.h.balance,0);
// Оба защитника смотрят на положение нападающего в начале одного и того же шага.
for(const t of [0,1]){
 match.begin('match',true);s.phase='live';
 const hitter=s.men[t*3],target=s.men[(1-t)*3];
 A.take(target);skating.stickPos(target);Object.assign(s.p,target.stick);
 Object.assign(target,{vx:155,vy:56});
 Object.assign(hitter,{x:target.x,y:target.y+56,face:-Math.PI/2,vy:-146});
 hitter.challenge={carrier:target,at:s.age,angle:-Math.PI/2};
 const intercept=Rink.defense.intercept;
 const before={x:target.x,y:target.y};
 let observed=false;
 Rink.defense.intercept=(m,v,d)=>{
  if(m===hitter){near(before.x,v.x);near(before.y,v.y);observed=true}
  return intercept(m,v,d)
 };
 match.tick();assert.ok(observed);
 Rink.defense.intercept=intercept
}
// Срыв замаха после паса. Исходящий игрок не становится целью без шайбы.
match.begin();s.phase='live';A.take(s.user);
const opponent=s.men[3];
opponent.challenge={carrier:s.user,at:0,angle:opponent.face};
A.release(s.user,230,10);Rink.teams.challenge(opponent);
assert.ok(!opponent.challenge&&!opponent.rush);
// Торможение и смена управляемого игрока после падения.
match.begin();s.phase='live';
const u=s.user;
u.x=Rink.B-geo.bodyR-.1;A.check(u,0);skating.move(u,0,0,false,null);F.collide();
assert.ok(u.vx<=0&&!u.rush);
u.down=u.stun=.38;A.passKey();assert.notEqual(s.user,u);
match.begin('shoulder');
for(const k of ['fall','knock','hold']){
 const initial=s.age;
 for(let i=0;i<12;i++)match.tick();
 assert.equal(s.age,initial);
 A.check(s.user);
 for(let i=0;i<180;i++)match.tick();
 assert.equal(s.checkDrill.kind,k);assert.ok(s.checkDrill.finished);
 assert.equal(s.checkDrill.carrier.down,0);
 match.resetRound()
}
match.begin('shoulder');keys.x=1;A.check(s.user,0);
for(let i=0;i<230;i++)match.tick();
assert.equal(s.checkDrill.kind,'miss');assert.equal(s.stats.hits[0],0);
match.begin();assert.equal(s.checkDrill,null);assert.ok(s.men.every(p=>!p.bump&&!p.balance&&!p.fall));
console.log('OK · импульс, угол, разбег, опора, стороны, уровень, падение и восстановление, пас, промах и три упражнения');
