// Последние шесть секунд атаки. Шайба пишется каждый такт, позы через четыре.
// Кольцо хранит числа. В нём нет ссылок на живых хоккеистов или снимков экрана.
'use strict';
Rink.tape=(()=>{
 const {state:s,view:v,post,dt,clamp,mix,diff,dir,opp,geo:{goalEdge}}=Rink;
 const stride=4,capacity=192,slots=12,width=46,header=23,size=header+slots*width;
 const ticks=capacity*stride,discWidth=5,preRoll=6,tailTicks=36;
 let data,disc,head=0,count=0,stamp=-1,serial,events,goal=null,clip=null;
 const key='led.replay.v1';
 let preference=!v.reduce;
 const enabled=()=>preference&&Rink.broadcast?.mode!=='arcade';
 try{
  const x=Rink.storage.getItem(key);
  if(x==='on'||x==='off')preference=x==='on'
 }catch{}
 function reset(){
  count=head=0;stamp=-1;serial=s.serial;events=s.events;goal=clip=null;
  if(!enabled()||s.aiOnly||s.mode!=='match')data=disc=null
 }
 function set(on){
  preference=!!on;reset();
  try{Rink.storage.setItem(key,preference?'on':'off');return true}catch{return false}
 }
 function write(m,j){
  const a=data;
  a[j]=m.t;a[j+1]=m.number;a[j+2]=m.keeper?1:0;
  a[j+3]=m.x;a[j+4]=m.y;a[j+5]=m.vx;a[j+6]=m.vy;
  a[j+7]=m.glance;a[j+8]=m.lean;a[j+9]=m.poke;
  if(m.keeper){
   a[j+10]=m.body;a[j+11]=m.drop;a[j+12]=m.reach;a[j+13]=m.handReach;
   a[j+14]=m.secondReach;a[j+15]=m.eye;a[j+16]=m.slide;
   a[j+17]=m.highSide;a[j+18]=m.handZ;a[j+19]=m.pokeAngle??dir(m.t)*Math.PI/2;
   return
  }
  a[j+10]=m.face;a[j+11]=m.course;a[j+12]=m.step;a[j+13]=m.drive;
  a[j+14]=m.transfer;a[j+15]=m.braking;a[j+16]=m.bladeZ||0;
  a[j+17]=m.stick.x;a[j+18]=m.stick.y;a[j+19]=m.side;a[j+20]=m.back?1:0;
  a[j+21]=Rink.visibleWind(m);a[j+22]=m.follow;a[j+23]=m.goalPose;
  a[j+24]=m.box;a[j+25]=m.boxSide;a[j+26]=m.shield;a[j+27]=m.shelter;
  a[j+28]=m.balance;a[j+29]=m.stun;a[j+30]=m.rush;a[j+31]=m.leadSide;
  a[j+32]=m.challenge?1:0;a[j+33]=m.block;a[j+34]=m.skill?.delay??.1;
  a[j+35]=m.down;a[j+36]=m.fall?.duration||0;a[j+37]=m.fall?.angle||0;
  a[j+38]=m.bump?.at??-10;a[j+39]=m.bump?.x||0;a[j+40]=m.bump?.y||0;
  a[j+41]=Rink.dekes.lean(m);
  const move=m.intent?null:m.movePuck;
  a[j+42]=move?.id==='shoulder'?1:move?.id==='spin'?2:move?.id==='reach'?3:0;
  a[j+43]=move?.span?m.deke/move.span:0;
  a[j+44]=s.pin&&(s.pin.h===m||s.pin.d===m)?clamp((s.age-s.pin.at)*12,0,1):0;
  a[j+45]=m.drawLock>0&&!m.i?1:0
 }
 function record(crossing=false,after=false){
  if(!enabled()||!post.enabled()||s.men.length+s.keepers.length>slots)return;
  if(serial!==s.serial||events!==s.events||stamp>=0&&(s.tick<stamp||s.tick>stamp+1))reset();
  if(!data){data=new Float32Array(size*capacity);disc=new Float64Array(ticks*discWidth)}
  const t=s.tick,p=after?post.at(s.p):s.p,u=(t%ticks)*discWidth;
  disc[u]=t;disc[u+1]=crossing?goal.x:p.x;disc[u+2]=crossing?goal.y:p.y;
  disc[u+3]=crossing?goal.z:p.z;disc[u+4]=p.holder?1:p.shot||crossing||after?2:0;
  stamp=t;
  const last=(head+capacity-1)%capacity,delta=t-data[last*size];
  if(count&&delta>0&&delta<stride&&!crossing)return;
  const f=count&&delta===0?last:head,j=f*size;
  data[j]=t;data[j+1]=s.age;data[j+2]=s.time;data[j+3]=s.men.length+s.keepers.length;
  const lens=Rink.camera.display();
  data[j+4]=lens.worldX;data[j+5]=lens.worldY;data[j+6]=lens.k;
  data[j+7]=lens.cx/lens.W;data[j+8]=lens.cy/lens.H;data[j+9]=lens.Y;data[j+10]=Math.atan2(lens.sinY,lens.cosY);
  // 12 чисел отдельно от двух команд. Номер судьи не может стать автором гола.
  Rink.referee.write(data,j+11);
  let at=j+header;
  for(const m of s.men){write(after?post.at(m):m,at);at+=width}
  for(const g of s.keepers){write(after?post.at(g):g,at);at+=width}
  if(f===head){head=(head+1)%capacity;count=Math.min(capacity,count+1)}
 }
 // Точка целиком пересёкшей линию шайбы приходит из того же отрезка, что и решение судьи.
 function score(team,x,z){
  if(!enabled()||!post.enabled()||count===0||serial!==s.serial||events!==s.events||
   stamp<s.tick-1||s.tick<stamp||s.men.length+s.keepers.length>slots)return;
  const last=s.p.last;
  goal={team,x,y:opp(team)+dir(team)*goalEdge,z,tick:s.tick,age:s.age,
   author:last?.t===team?last.number:null,name:last?.t===team?last.card?.name:null,
   empty:!s.keepers.some(g=>g.t!==team),kits:s.uniform,clubs:s.clubs?.map(c=>c.abbr),
   side:v.optics.sideCam,wide:v.optics.wide,persp:v.optics.invD,width:v.optics.W,
   period:s.ot?(s.rules.stage==='cup'?'ОТ '+s.rules.otNumber:'ОТ'):s.rules.period+' пер.'};
  record(true)
 }
 function tail(){
  if(!goal||s.tick-goal.tick>tailTicks)return;
  record(false,true);
  if(!goal||s.tick-goal.tick!==tailTicks)return;
  const indices=[];
  for(let i=0;i<count;i++){
   const j=((head-count+capacity+i)%capacity)*size;
   if(data[j]>goal.tick-preRoll/dt-stride)indices.push(j)
  }
  const start=Math.max(data[indices[0]],goal.tick-preRoll/dt);
  if(!Number.isFinite(start)||start>=goal.tick||disc[(start%ticks)*discWidth]!==start)return;
  clip={...goal,start,end:s.tick,indices,score:s.score.slice(),clock:s.ot&&s.rules.stage!=='cup'?null:Rink.rulePanel.clock()}
 }
 const moves=[null,{id:'shoulder'},{id:'spin'},{id:'reach',span:1}];
 function read(m,j,b,k){
  const a=data,u=i=>mix(a[j+i],a[b+i],k),angle=i=>a[j+i]+diff(a[b+i],a[j+i])*k;
  m.t=a[j];m.number=a[j+1];m.keeper=!!a[j+2];
  m.x=u(3);m.y=u(4);m.vx=u(5);m.vy=u(6);m.glance=angle(7);m.lean=u(8);m.poke=u(9);
  if(m.keeper){
   m.body=angle(10);m.drop=u(11);m.reach=u(12);m.handReach=u(13);m.secondReach=u(14);
   m.eye=u(15);m.slide=a[j+16];m.highSide=a[j+17];m.handZ=u(18);m.pokeAngle=angle(19);
   return
  }
  m.face=angle(10);m.course=angle(11);m.step=angle(12);m.drive=u(13);m.transfer=u(14);
  m.braking=u(15);m.bladeZ=u(16);m.stick.x=u(17);m.stick.y=u(18);m.side=a[j+19];m.back=!!a[j+20];
  m.wind=u(21);m.follow=u(22);m.goalPose=u(23);m.box=u(24);m.boxSide=a[j+25];m.shield=u(26);
  m.shelter=u(27);m.balance=u(28);m.stun=u(29);m.rush=u(30);m.leadSide=a[j+31];
  m.challenge=a[j+32];m.block=u(33);m.skill.delay=a[j+34];m.down=u(35);
  m.fall.duration=a[j+36];m.fall.angle=a[j+37];m.bump.at=a[j+38];m.bump.x=a[j+39];m.bump.y=a[j+40];
  m.replayLean=u(41);m.movePuck=moves[a[j+42]];m.deke=u(43);m.replayPress=u(44);m.drawLock=a[j+45]
 }
 const cast=Array.from({length:slots},()=>({stick:{},fall:{},bump:{},skill:{},i:0}));
 const frame={men:[],keepers:[],p:{}};
 function sample(t,keeperOnly=false){
  if(!clip)return null;
  const ids=clip.indices;
  t=clamp(t,clip.start,clip.end);
  let lo=0,hi=ids.length;
  while(lo+1<hi){
   const mid=(lo+hi)>>1;
   if(data[ids[mid]]<=t)lo=mid;else hi=mid
  }
  const a=ids[lo],b=ids[lo+1]??a,k=b===a?0:(t-data[a])/(data[b]-data[a]);
  frame.tick=t;frame.age=mix(data[a+1],data[b+1],k);frame.time=mix(data[a+2],data[b+2],k);
  frame.worldX=mix(data[a+4],data[b+4],k);frame.worldY=mix(data[a+5],data[b+5],k);
  frame.k=mix(data[a+6],data[b+6],k);frame.cx=mix(data[a+7],data[b+7],k);frame.cy=mix(data[a+8],data[b+8],k);
  frame.Y=mix(data[a+9],data[b+9],k);frame.yaw=mix(data[a+10],data[b+10],k);
  frame.uniform=clip.kits;frame.men.length=frame.keepers.length=0;frame.author=frame.goalie=null;
  for(let i=0;i<data[a+3];i++){
   const m=cast[i],j=a+header+i*width;
   if(keeperOnly&&(!data[j+2]||data[j]===clip.team))continue;
   let next=b+header+i*width;
   if(i>=data[b+3]||data[next]!==data[j]||data[next+1]!==data[j+1]||data[next+2]!==data[j+2]||
    Math.abs(data[next+3]-data[j+3])+Math.abs(data[next+4]-data[j+4])>72)next=j;
   read(m,j,next,k);m.replayAge=frame.age;m.replayKit=clip.kits?.sets[m.t];
   (m.keeper?frame.keepers:frame.men).push(m);
   if(m.t===clip.team&&m.number===clip.author)frame.author=m;
   if(m.keeper&&m.t!==clip.team)frame.goalie=m
  }
  const l=Math.floor(t),u=(l%ticks)*discWidth,r=(Math.ceil(t)%ticks)*discWidth;
  const p=frame.p,f=t-l;
  p.x=mix(disc[u+1],disc[r+1],f);p.y=mix(disc[u+2],disc[r+2],f);p.z=mix(disc[u+3],disc[r+3],f);
  p.shot=disc[u+4]===2;p.holder=disc[u+4]===1;
  if(keeperOnly)return frame;
  frame.referee=Rink.referee.read(data,a+11,b+11,k);
  // Симметричное окно сглаживает панораму даже при перемотке назад.
  // Шайба и метка при этом остаются в исходных координатах.
  let x=0,y=0,total=0;
  for(let i=-24;i<=24;i+=3){
   const j=(clamp(l+i,clip.start,clip.end)%ticks)*discWidth;
   const h=(clamp(l+i+1,clip.start,clip.end)%ticks)*discWidth,w=25-Math.abs(i);
   x+=w*mix(disc[j+1],disc[h+1],f);y+=w*mix(disc[j+2],disc[h+2],f);total+=w
  }
  frame.focusX=x/total;frame.focusY=y/total;
  return frame
 }
 return {reset,set,record,score,tail,sample,get enabled(){return enabled()},get preference(){return preference},get clip(){return clip},
  get pending(){return !!goal&&!clip?.played&&s.phase==='goal'&&s.tick>=goal.tick},
  get bytes(){return data?data.byteLength+disc.byteLength:0},get count(){return count}}
})();
