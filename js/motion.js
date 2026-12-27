// Два соседних состояния для вывода. Симуляция и обработчики ввода видят только оригиналы.
'use strict';
Rink.motion=(()=>{
 const {state:s,view:v,clamp,mix,PI,TAU,geo:{FT}}=Rink;
 const poses=new WeakMap();
 let stamp=0,serial,events,puck,tick,scale,frozen,alpha=1,active=false;
 // Разрыв больше двух футов за такт у игрока или четырёх у шайбы
 // означает перестановку. Обычное перемещение за 1/120 с существенно короче.
 const playerLimit=(2*FT)**2,puckLimit=(4*FT)**2;
 function reset(){
  active=false;alpha=1;events=puck=frozen=null
 }
 function playing(){return v.screen==='play'&&s.p&&!v.demonstrating&&!s.aiOnly}
 function capture(m){
  let a=poses.get(m);
  if(!a){
   // Один объект на участника розыгрыша. Дискретные признаки читаем с оригинала.
   const pose=Object.create(m);
   if(m.stick)pose.stick={x:0,y:0};
   a={pose};poses.set(m,a)
  }
  a.stamp=stamp;a.x=m.x;a.y=m.y;a.vx=m.vx;a.vy=m.vy;
  if(m===puck){a.z=m.z;return}
  a.number=m.number;a.lean=m.lean;a.glance=m.glance;
  if(m.keeper){
   a.body=m.body;a.drop=m.drop;a.reach=m.reach;a.handReach=m.handReach;
   a.eye=m.eye;a.secondReach=m.secondReach
  }else{
   a.face=m.face;a.course=m.course;a.step=m.step;a.drive=m.drive;
   a.transfer=m.transfer;a.braking=m.braking;a.bladeZ=m.bladeZ||0;
   a.tipX=m.stick.x;a.tipY=m.stick.y
  }
 }
 // Даже при нескольких тактах за кадр нужен только последний интервал.
 function before(rate){
  const drop=s.phase==='ready'&&s.stageTime<=Rink.dt;
  if(!playing()||s.phase!=='live'&&!drop){reset();return}
  stamp++;serial=s.serial;events=s.events;tick=s.tick;scale=rate;
  puck=s.p;frozen=puck.frozen;
  capture(puck);
  for(const m of s.men)capture(m);
  for(const g of s.keepers)capture(g)
 }
 function angle(from,to){
  const delta=to-from;
  return from+alpha*(Math.abs(delta)>PI?delta-TAU*Math.round(delta/TAU):delta)
 }
 function blend(m){
  const a=poses.get(m);
  if(!a||a.stamp!==stamp)return;
  const dx=m.x-a.x,dy=m.y-a.y,disc=m===puck;
  // Смена владельца сама по себе не разрывает путь шайбы.
  if(dx*dx+dy*dy>(disc?puckLimit:playerLimit)||
    (disc?(m.frozen||frozen):m.number!==a.number)){
   a.stamp=-1;return
  }
  const b=a.pose;
  b.x=a.x+dx*alpha;b.y=a.y+dy*alpha;
  b.vx=mix(a.vx,m.vx,alpha);b.vy=mix(a.vy,m.vy,alpha);
  if(disc){b.z=mix(a.z,m.z,alpha);return}
  b.glance=angle(a.glance,m.glance);b.lean=mix(a.lean,m.lean,alpha);
  if(m.keeper){
   b.body=angle(a.body,m.body);b.drop=mix(a.drop,m.drop,alpha);
   b.reach=mix(a.reach,m.reach,alpha);b.secondReach=mix(a.secondReach,m.secondReach,alpha);
   b.handReach=mix(a.handReach,m.handReach,alpha);b.eye=mix(a.eye,m.eye,alpha)
  }else{
   b.face=angle(a.face,m.face);b.course=angle(a.course,m.course);
   b.step=mix(a.step,m.step,alpha);b.drive=mix(a.drive,m.drive,alpha);
   b.transfer=mix(a.transfer,m.transfer,alpha);b.braking=mix(a.braking,m.braking,alpha);
   b.bladeZ=mix(a.bladeZ,m.bladeZ||0,alpha);
   b.stick.x=mix(a.tipX,m.stick.x,alpha);b.stick.y=mix(a.tipY,m.stick.y,alpha)
  }
 }
 function prepare(fraction,rate){
  if(!playing()||s.phase!=='live'||s.p!==puck||s.events!==events||s.serial!==serial||s.tick!==tick+1||scale!==rate){
   reset();return
  }
  alpha=clamp(fraction,0,1);active=true;
  blend(puck);
  for(const m of s.men)blend(m);
  for(const g of s.keepers)blend(g)
 }
 function at(m){
  if(!active)return Rink.post.active?Rink.post.at(m):m;
  const a=poses.get(m);
  return a?.stamp===stamp?a.pose:m
 }
 return {before,prepare,reset,at,get active(){return active},get alpha(){return alpha}}
})();
