// Проброс на разных скоростях с двух флангов в обеих стойках.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,actions:A,match,skating}=Rink;
function trial(side,x,vx,vy,ticks,hand,brake=false){
 match.begin();s.phase='live';s.age=3;
 const h=s.user;
 s.men=[h];Rink.tactics.reset();
 const face=Math.atan2(vy||-1,vx*side);
 Object.assign(h,{x:x*side,y:617,side:hand,vx:vx*side,vy,face,course:face});
 A.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
 k.x=side;k.run=true;
 for(let j=0;j<ticks;j++)match.tick();
 const route=Rink.bank.plan();
 assert.ok(route?.aimed);
 A.passKey();assert.ok(s.p.chip&&!s.p.target&&!s.p.shot&&!s.p.holder);assert.equal(s.stats.pass[0],0);
 for(let i=0;i<150&&!s.p.holder;i++){
  if(brake&&i===5){k.x=0;k.brake=true}
  match.tick();
 }
 const events=s.events.filter(e=>e.type==='contact').map(e=>e.part);
 if(!events.includes('board'))return 'miss';
 if(s.p.holder!==h)return 'lost';
 return 'ok'
}
const result={ok:0,lost:0,miss:0};
for(const side of [1,-1])for(const hand of [1,-1])for(const x of [126,143,170,195,220,239,247]){
 for(const [vx,vy] of [[0,0],[0,-185],[0,-290],[150,-130],[225,0],[0,145]])for(const t of [0,10,20,30]){
  const r=trial(side,x,vx,vy,t,hand);result[r]++
 }
}
console.log(result);
assert.ok(result.ok>630);assert.equal(result.miss,0);
for(const side of [1,-1]){
 assert.equal(trial(side,143,0,0,0,side,true),'lost');
 assert.equal(s.p.chip,null)
}
function wing(){
 match.begin();s.phase='live';
 const h=s.user;Object.assign(h,{x:152,y:600});
 for(const m of s.men)if(m!==h){m.x=m.i===1?-130:20;m.y=m.t===0?815:300}
 A.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);k.x=1;
 assert.ok(Rink.bank.plan()?.aimed);return h
}
for(const [x,y] of [[0,0],[0,-1],[0,1],[-1,0],[.1,0]]){
 wing();k.x=x;k.y=y;A.passKey();assert.ok(s.p.target&&!s.p.chip)
}
wing();Object.assign(s.men[1],{x:223,y:606});
assert.equal(Rink.bank.plan(),null);A.passKey();assert.equal(s.p.target,s.men[1]);
wing();A.passKey(true);assert.ok(s.p.target&&!s.p.chip);
wing();k.held=true;assert.equal(Rink.bank.plan(),null);
wing();s.pin={h:s.user};assert.equal(Rink.bank.plan(),null);
wing();k.aimX=-1;assert.equal(Rink.bank.plan(),null);
wing();s.user.x=82;assert.equal(Rink.bank.plan(),null);
wing();s.user.y=140;assert.equal(Rink.bank.plan(),null);
wing();A.passKey();k.x=-1;match.tick();assert.equal(s.p.chip,null);
wing();A.passKey();A.selectDefender();assert.equal(s.p.chip,null);
// Защитник на линии перехватывает, номер игрока не прыгает к партнёру.
const h=wing(),d=s.men[3];
const {rail}=Rink.bank.plan();
Object.assign(d,{x:(rail.x+s.p.x)*.5+14,y:(rail.y+s.p.y)*.5,face:Math.PI});
skating.stickPos(d);
A.passKey();
for(let i=0;i<34&&!s.p.holder;i++){s.age+=Rink.dt;Rink.physics.puckStep()}
assert.equal(s.p.holder,d);assert.equal(s.p.chip,null);assert.equal(s.user,h);
console.log('OK · проброс, обычный пас, перехват и отмена помощи');
