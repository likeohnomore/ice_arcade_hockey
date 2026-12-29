// Судья ведёт собственную траекторию. В заявке, борьбе и принятии решений его нет.
'use strict';
Rink.referee=(()=>{
 const {state:s,geo:{FT},mix,diff,clamp,turn,approach,PI}=Rink;
 const {abs,cos,sin,atan2,hypot,min,max}=Math;
 const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
 const body=()=>({referee:true,side:1,i:-1,opacity:1,vx:0,vy:0,step:0,drive:0,lean:0,
  braking:0,transfer:0,signal:0,point:0,whistle:0,bend:0,give:0,puckHeight:null});
 const m=body(),prev=body(),pose=body(),film=body();
 let puck,attempt,lane,elapsed=0;
 const fields=['x','y','face','course','glance','step','drive','signal','point','whistle','bend','give'];
 const active=()=>s.mode==='match'&&!s.aiOnly&&!Rink.view.demonstrating&&!Rink.main.deviceTest&&
  (s.draw?.practice||Rink.post.enabled());
 function wait(){
  const q=s.draw.spot;
  lane=Rink.profiles.side?-1:q.side||-1;
  // Нижняя рука у точки. Пока бросок не состоялся, шайба лежит в ладони.
  m.x=q.x+lane*3.12*FT;m.y=q.y+lane*.68*FT;
  m.face=m.course=m.glance=lane>0?PI:0;
  m.bend=.56+.44*smooth((.94-s.stageTime)/.7);
  m.give=1-smooth((.23-s.stageTime)/.18);
  m.puckHeight=(4.22-.61*m.bend)*(1-smooth((.23-s.stageTime)/.23))
 }
 function init(){
  if(puck===s.p&&attempt===s.penaltyShot)return;
  puck=s.p;attempt=s.penaltyShot;elapsed=0;lane=-1;
  Object.assign(m,body());
  if(s.draw?.spot&&!attempt)wait();
  else{
   m.x=-21*FT;m.y=(attempt?.t?181:19)*FT;
   m.face=m.course=m.glance=atan2(s.p.y-m.y,s.p.x-m.x)
  }
  for(const field of fields)prev[field]=m[field]
 }
 function advance(h){
  if(!active())return;
  init();
  if(elapsed===0&&s.draw?.released){m.give=0;m.bend=1}
  for(const field of fields)prev[field]=m[field];
  elapsed+=h;m.puckHeight=null;
  const post=Rink.post.shot,p=Rink.post.at(s.p);
  const x=m.x/FT,y=m.y/FT,px=p.x/FT,py=p.y/FT;
  const goal=s.phase==='goal',stopped=s.phase!=='live',penalty=!!s.rules?.box?.pending.length;
  const end=goal?Rink.opp(s.goalTeam)/FT:0;
  // Сопровождение с фланга. В зоне атаки судья занимает место сбоку от ворот.
  const exit=!attempt&&elapsed<.54&&!stopped;
  const attack=clamp((py-100)/55,-1,1);
  let tx=lane*(21.5+4*abs(attack)+9*smooth((lane*px-10)/14));
  let ty=clamp(py+attack*7+clamp(p.vy/FT*.21,-12,12),13.5,186.5);
  if(exit){tx=x+lane*15;ty=y}
  else if(goal){tx=lane*14;ty=end+(end<100?4:-4)}
  else if(attempt){tx=lane*16;ty=attempt.t?184:16}
  else if(stopped){
   const spot=s.rules?.last&&Rink.faceoff.spots[s.rules.last.index];
   tx=spot?spot.x/FT+lane*5:x;ty=spot?spot.y/FT:y
  }
  const pace=stopped?post?.done?0:goal?15:10:33;
  const dx=tx-x,dy=ty-y,k=min(3,pace/(hypot(dx,dy)||1));
  let vx=k*dx,vy=k*dy;
  // Уступает дорогу катающимся. Только его собственная скорость меняется.
  for(const player of s.men){
   const u=Rink.post.at(player),rx=x-(u.x+u.vx*.16)/FT,ry=y-(u.y+u.vy*.16)/FT;
   const d2=rx*rx+ry*ry;
   if(d2>=56.25)continue;
   const d=Math.sqrt(d2)||.01,away=(7.5-d)*5.45/d;
   vx+=rx*away;vy+=ry*away
  }
  if(!exit&&!stopped&&!attempt&&lane*px>10&&abs(py-y)<12&&abs(px-x)<10)vy+=(py<y?1:-1)*19;
  const cap=min(1,35/(hypot(vx,vy)||1)),accel=115*h;
  m.vx=approach(m.vx,vx*cap*FT,accel*FT);m.vy=approach(m.vy,vy*cap*FT,accel*FT);
  const yy=clamp(y+h*m.vy/FT,8,192);
  const limit=14.5+Math.sqrt(25**2-max(0,abs(yy-100)-72)**2);
  // Обходит створ и закругления бортов, в том числе по пути к следующей точке.
  const inside=9*smooth((abs(yy-100)-73)/11);
  const xx=lane*clamp(lane*(x+h*m.vx/FT),inside,limit);
  if(abs(xx)===limit||abs(xx)===inside)m.vx=0;
  if(yy===8||yy===192)m.vy=0;
  m.x=xx*FT;m.y=yy*FT;
  const run=hypot(m.vx,m.vy)/FT;
  const look=goal?atan2(end-yy,-xx):atan2(py-yy,px-xx);
  const heading=run>2?atan2(m.vy,m.vx):look;
  // При откате от точки коньки идут спиной вперёд, взгляд остаётся на шайбе.
  const bearing=abs(diff(look,heading))>PI*.57?heading+PI:heading;
  m.course=turn(m.course,bearing,h*5);
  m.face=turn(m.face,goal?look:m.course+clamp(diff(look,m.course),-.85,.85),h*6);
  m.glance=m.face+clamp(diff(look,m.face),-1,1);
  m.step+=h*(2+min(run,30)*.33);
  m.drive=approach(m.drive,min(.92,run/28),h*4);
  m.signal=approach(m.signal,penalty&&!stopped?1:0,h*5);
  m.point=approach(m.point,goal&&post?.age<1.38?1:0,h*6);
  m.whistle=approach(m.whistle,s.phase==='whistle'&&post?.age<.85?1:0,h*6);
  m.bend=approach(m.bend,0,h*3.1);m.give=approach(m.give,0,h*7)
 }
 function finish(a){
  a.transfer=sin(a.step)*a.drive;a.lean=a.transfer*.24;
  a.vx=cos(a.course)*a.drive*150;a.vy=sin(a.course)*a.drive*150;
  return a
 }
 function onIce(f,roster){
  let a=roster.referee;
  if(!f.replay){
   if(!active())return null;
   init();
   if(s.phase==='ready'&&s.draw?.spot)wait();
   const k=Rink.motion.active?Rink.motion.alpha:1;
   for(let i=0;i<fields.length;i++){
    const name=fields[i],v=prev[name];
    pose[name]=i>=2&&i<=4?v+diff(m[name],v)*k:mix(v,m[name],k)
   }
   pose.puckHeight=s.phase==='ready'?m.puckHeight:null;a=finish(pose)
  }
  if(!a)return null;
  // Силуэт гаснет при наложении на шайбу или выбранного хоккеиста в текущей проекции.
  const pos=Rink.camera.project(a),u=f.k*pos.sp;
  if(pos.clipped||pos.sx< -5*u||pos.sx>f.W+5*u||pos.sy< -3*u||pos.sy>f.H+9*u)return null;
  if(a.puckHeight!==null){a.opacity=1;return a}
  const p=f.replay?roster.p:Rink.motion.at(s.p);
  const disc=Rink.camera.project(p,(p.z||0)/FT);
  const gap=max(abs(pos.sx-disc.sx)-1.04*u,abs(pos.sy-disc.sy-3*u*f.Z)-2.9*u*f.Z);
  let opacity=.16+.84*smooth(gap/(u*1.52));
  if(!f.replay&&s.user){
   const v=Rink.camera.project(Rink.motion.at(s.user));
   const distance=hypot(pos.sx-v.sx,(pos.sy-v.sy)*.69);
   opacity=min(opacity,.16+.84*smooth((distance/u-1.42)/2))
  }
  const fade=!f.replay&&s.draw?.released?smooth((s.age-s.draw.at)/.12):1;
  a.opacity=mix(1,opacity,fade);
  return a
 }
 // Поля по порядку соответствуют дополнительным 12 значениям заголовка повтора.
 function write(data,j){
  init();
  for(let i=0;i<fields.length;i++)data[j+i]=m[fields[i]]
 }
 function read(data,j,b,k){
  for(let i=0;i<fields.length;i++){
   const x=data[j+i],y=data[b+i];
   film[fields[i]]=i>=2&&i<=4?x+diff(y,x)*k:mix(x,y,k)
  }
  return finish(film)
 }
 return {advance,onIce,write,read}
})();
