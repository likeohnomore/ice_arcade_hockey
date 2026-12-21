// Матчи с простым управлением красными. Считаем только основное время.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const skaters=Number(process.argv[5]||3);
assert.ok([3,5].includes(skaters));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,actions:a,match,hooks,dist,goal}=Rink;
hooks.smartPass=()=>true;
const result={skaters,version:read('index.html').match(/name="version" content="([^"]+)"/)[1],matches:Number(process.argv[4]||12)};
const style=process.argv[6]||'balance',levels=process.argv[7]?[process.argv[7]]:['normal','rookie','pro'];
assert.ok(Object.hasOwn(Rink.systems.styles,style));
assert.ok(levels.every(k=>['rookie','normal','pro'].includes(k)));
result.style=style;
s.profilesAI=[style,'balance'];
function play(level,i){
 s.difficulty=level;
 match.begin('match',false,skaters);s.age=i*3.711;
 let next=0,passAt=0,carries=0,free=0,faceoff=0;
 let last=null,serial=-1,pressure=0,height=0,losses=0,rushes=0,deadline=0,short=0;
 // Переход отслеживаем от первого контроля полевого до броска, без вбрасываний.
 function track(h){
  if(serial!==s.serial){last=null;deadline=0;serial=s.serial}
  if(s.p.frozen){deadline=0;last=null}
  if(h?.t===0)deadline=0;
  if(h?.t===1){
   if(last===0){losses++;deadline=s.age+2.5}
   const m=s.lines[0].pressure;
   if(m&&m!==s.user&&m.role==='press'&&dist(m,h)<75){
    height+=(Rink.H-m.y-Rink.G)/Rink.geo.FT;pressure++
   }
  }
  if(h)last=h.t;
 }
 for(let tick=0;tick<16800&&!s.ot&&s.phase!=='end';tick++){
  if(s.phase==='ready'&&s.serial!==faceoff&&s.stageTime<.18){
   faceoff=s.serial;
   if((i+faceoff)%2===0){k.x=i%4<2?1:-1;a.passKey()}
  }
  if(s.phase==='live'){
   const u=s.user,h=s.p.holder;track(h);
   if(h===u){
    carries++;
    if(s.lines[0].all.some(m=>m!==h&&dist(h,m)>42&&dist(h,m)<162&&!m.down&&!m.stun&&!m.rush&&!m.block&&a.laneClear(h,m)))short++;
    if(s.lines[0].all.some(m=>m!==h&&m.y<=h.y+25&&dist(h,m)>65&&dist(h,m)<340&&m.down<=0&&m.stun<=0&&a.laneClear(h,m)))free++;
   }
   if(s.age>=next){
    next=s.age+.17+(i%3)*.035;
    const drive=(x,y,boost)=>{
     const l=Math.max(50,Math.hypot(x-u.x,y-u.y));
     k.x=(x-u.x)/l;k.y=(y-u.y)/l;k.run=boost
    };
    if(h===u){
     drive(Math.sign(u.x||1)*Math.min(132,Math.max(14,(u.y-133)*.45)),111,u.y>288);
     const f=a.bestMate(u);
     if(dist(u,goal(0))<207&&!u.intent){a.actionDown();a.actionUp()}
     else if(f&&s.age>passAt&&a.laneClear(u,f)&&
      (f.y<u.y-54||s.lines[1].all.some(m=>dist(m,u)<90)&&f.y<u.y+56)){
      k.x=k.y=0;a.passKey();passAt=s.age+.64
     }
    }else if(s.p.target===u){
     k.x=k.y=0;
     if(dist(u,goal(0))<218&&s.p.last?.t===0){a.actionDown();a.actionUp()}
    }else drive(s.p.x,s.p.y+16,true)
   }
  }
  const shots=s.shots[1];match.tick();
  if(s.shots[1]>shots&&s.age<=deadline&&deadline){rushes++;deadline=0}
 }
 assert.ok(s.time===0);
 return {shots:s.shots,passes:s.stats.pass,complete:s.stats.complete,one:s.stats.one,goals:s.score,carries,free,pressure,height,losses,rushes,short}
}
for(const level of levels){
 const list=Array.from({length:result.matches},(_,i)=>play(level,i));
 const total={};
 for(const key of ['shots','passes','complete','one','goals'])total[key]=[0,1].map(t=>list.reduce((v,m)=>v+m[key][t],0));
 total.openPercent=+(100*list.reduce((v,m)=>v+m.free,0)/list.reduce((v,m)=>v+m.carries,0)).toFixed(1);
 const sum=k=>list.reduce((v,m)=>v+m[k],0);
 total.shortPct=sum('carries')?+(100*sum('short')/sum('carries')).toFixed(1):null;
 total.pressureFt=sum('pressure')?+(sum('height')/sum('pressure')).toFixed(1):null;
 total.losses=sum('losses');total.rushes=sum('rushes');
 total.rushPct=total.losses?+(100*total.rushes/total.losses).toFixed(1):null;
 result[level]={total,list};console.log(level,total)
}
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
