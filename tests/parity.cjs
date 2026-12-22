// Испытания симметрии на обычной сложности и владения без действий защитника.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {match,actions,state:s,keys:k,physics,skating,tactics,teams,dir,dt}=Rink;
const positions=require('./positions.json');
const fixed=v=>{assert.ok(Number.isFinite(v));return Math.round(v*1e5)/1e5||0};
s.difficulty='normal';
let passes=0;
for(const t of [0,1])for(const v of [-322,-130,130,322])for(const lane of [-5,0,5]){
 match.begin('match',true,5);s.phase='live';s.draw.done=true;
 const h=s.lines[t].all[0],d=s.lines[1-t].all[0];
 s.men=[h,d];s.keepers=[];
 Object.assign(h,{x:0,y:610,face:dir(t)*Math.PI/2});
 actions.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
 // Один проезд через саму шайбу, включая скорости выше прежнего порога.
 Object.assign(d,{x:s.p.x-10*Math.sign(v),y:s.p.y+lane,vx:v,vy:0});
 for(let i=0;i<20;i++){
  d.x+=v*dt;skating.stickPos(d);physics.collide();physics.battle();
  assert.equal(s.p.holder,h);assert.ok(!s.stats.steals[1-t]&&!d.poke&&!d.rush)
 }
 passes++
}
// Одинаковые позиции обоих звеньев с разворотом площадки на пол-оборота.
function snapshot(n,id,t,side){
 match.begin('match',true,n);s.phase='live';s.age=4;s.draw.done=true;
 s.profilesAI=['balance','balance'];
 const d=dir(t),lines=[s.lines[t],s.lines[1-t]];
 for(const [j,line] of lines.entries())for(const m of line.all){
  const [x,z]=positions[id][j][m.i];
  Object.assign(m,{x:side*x*d,y:t?z:Rink.H-z,face:dir(m.t)*Math.PI/2,course:dir(m.t)*Math.PI/2,drawLock:0});
  skating.stickPos(m)
 }
 const h=lines[0].all[0];
 actions.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
 if(id==='B4'){const to=lines[1].all[1];actions.take(to);skating.stickPos(to);Object.assign(s.p,to.stick)}
 if(id==='B5'){actions.release(h,0,0);Object.assign(s.p,{x:17*side*d,y:t?955:245})}
 tactics.plan();Rink.crease.prepare();s.collecting=true;
 const result=lines.map(line=>[line.card,line.pressure?.i,line.wing?.i,line.call?.pass?.i,line.anchor?.i,
  ...line.all.map(m=>{
   m.aiDelay=m.think=0;teams.ai(m);
   return [m.role,m.task?.opponent,m.intent?.kind,m.intent?.to?.i,
    fixed(m.motion?.[0]*d),fixed(m.motion?.[1]*d),m.motion?.[2],m.poke,!!m.challenge]
  })]);
 s.collecting=false;return result
}
let pairs=0;
for(const n of [3,5])for(const id of Object.keys(positions))for(const side of [-1,1]){
 if(id==='A5'&&n===5)continue;
 const left=snapshot(n,id,0,side),right=snapshot(n,id,1,side);
 assert.deepEqual(left,right,[n,id,side].join('/'));pairs++
}
// Управляемый игрок в защите не должен лишать команду прессингующего.
for(const n of [3,5]){
 match.begin('match',false,n);s.phase='live';s.draw.done=true;s.age=3;
 const h=s.lines[1].all[0],u=s.user;
 Object.assign(h,{x:84,y:530});Object.assign(u,{x:84,y:555});
 actions.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
 tactics.plan();assert.ok(s.lines[0].pressure&&s.lines[0].pressure!==u);
 k.contest={s:u,pressure:true};s.age+=.3;tactics.plan();assert.equal(s.lines[0].pressure,u)
}
console.log('OK · проезд без отбора',passes,'· зеркальные пары',pairs,'· передача прессинга партнёру');
