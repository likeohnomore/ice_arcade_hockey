// Высота нижней плоскости шайбы. Все координаты в единицах движка, время в секундах.
'use strict';
Rink.flight=(()=>{
 const {state,geo:{FT,goalH,postR,puckH,puckR,goalEdge},N,H,G,clamp,hyp,abs,dir,opp,record}=Rink;
 const gravity=9.81*FT/.3048,bladeTop=2.05,skateTop=4.2;
 const highPower=.28/Rink.tune.releaseTime,barZ=goalH+postR;
 const floor=p=>{p.z=p.vz=0;p.air=null};
 const height=(p,t)=>Math.max(0,(p.z||0)+(p.vz||0)*t-gravity*t*t*.5);
 function descent(p,level=bladeTop){
  const v=p.vz||0,z=p.z||0,disc=v*v+2*gravity*(z-level);
  return disc<=0?0:Math.max(0,(v+Math.sqrt(disc))/gravity)
 }
 // Прогноз точки, где крюк снова достанет шайбу. Положение шайбы не исправляется.
 function chase(p,time){
  if(p.z>bladeTop&&!p.shot)time=Math.max(time,Math.min(.48,descent(p)));
  return {x:p.x+p.vx*time,y:p.y+p.vy*time}
 }
 function step(p,t){
  if(!p.z&&!p.vz)return;
  p.z+=p.vz*t-gravity*t*t*.5;p.vz-=gravity*t;
  if(p.z>0)return;
  const incoming=-p.vz;
  p.z=0;
  if(incoming>17){
   const soft=p.air==='saucer';
   p.vz=incoming*(soft?.12:.29);
   p.vx*=.965;p.vy*=.965;
   record('land',{x:p.x,y:p.y,kind:p.air,impact:incoming,vz:p.vz,attempt:p.attempt});
   if(p.vz<6)floor(p)
  }else floor(p)
 }
 // Время до створа используется только при выпуске. Никакого наведения в полёте.
 function shoot(s,a){
  const p=state.p,range=(opp(s.t)-p.y)*dir(s.t),v=p.vy*dir(s.t);
  if(a.putBack||range<=0||v<80)return;
  const power=a.one?.55:a.power;
  if(power<.42)return;
  const time=Math.min(.76,(range+goalEdge)/v);
  const target=power<highPower?3+27*(power-.42):
   13+8.8*(power-highPower)/(1-highPower)+clamp((s.vy*dir(s.t)-174)/19,0,4.3)*clamp((power-.87)/.13,0,1);
  p.vz=Math.min(Rink.speed(p)*.41,target/time+gravity*time*.5);
  p.air=power>=highPower?'high':'wrist';
  if(p.air==='high')state.stats.highShots[s.t]++;
  record('lift',{team:s.t,kind:p.air,vz:p.vz,attempt:p.attempt})
 }
 // Обычный пас летит низом. Для подкидки нужен свободный приём и помеха
 // на средней части маршрута. Сквозь корпус или сетку передачу не планируем.
 function passPlan(s,f,r,p=state.p){
  if(s.keeper||!f||state.pin||f.down||f.stun)return null;
  const to={x:r.tipX,y:r.tipY},dx=to.x-p.x,dy=to.y-p.y,len=hyp(dx,dy);
  if(len<98||len>413||Rink.passing.netBetween(p,to))return null;
  const speed=Math.min(r.speed,len/.44),time=.9*len/speed;
  const vz=gravity*time*.5;
  let obstacle=false;
  for(const m of state.men){
   if(m===s||m===f)continue;
   const hit=(q,reach)=>{
    const rx=dx-m.vx*Math.min(.23,len/speed),ry=dy-m.vy*Math.min(.23,len/speed);
    const u=clamp(((q.x-p.x)*rx+(q.y-p.y)*ry)/(rx*rx+ry*ry||1),0,1);
    if(hyp(q.x-p.x-u*rx,q.y-p.y-u*ry)>reach)return null;
    const t=u*len/speed;
    return {u,z:t*(vz-gravity*t*.5)}
   };
   const torso=hit(m,7.8);
   if(torso&&(!m.down||torso.z<9))return null;
   if(m.t===s.t)continue;
   if(Rink.dist(m,to)<21)return null;
   const b=hit(m.stick,11);
   if(b&&b.z>bladeTop+.55&&b.u>.09&&b.u<.8)obstacle=true
  }
  return obstacle?{speed,vz}:null
 }
 function saucer(s,plan){
  const p=state.p;
  p.air='saucer';p.vz=plan.vz;
  state.stats.saucers[s.t]++;
  record('saucer',{team:s.t,to:p.target.number,speed:plan.speed,vz:p.vz});
  if(!state.aiOnly&&s.t===0){Rink.accent('ПОДКИДКА',.48);Rink.feedback('Подкидка через крюк')}
 }
 // Расстояние от оси круглой перекладины до прямоугольного сечения
 // цилиндра в плоскости YZ. Дробим движение до первого касания.
 function bar(p,x,y,z,part){
  if(Math.max(z,p.z)+puckH<goalH||Math.min(z,p.z)>barZ+postR)return false;
  const line=y<H/2?G:H-G,dy=p.y-y,dz=p.z-z,dx=p.x-x;
  if(abs(y-line)>abs(dy)+goalEdge||Math.min(abs(x),abs(p.x))>N+puckR)return false;
  const gap=(v,r)=>v-clamp(v,-r,r);
  const Y=t=>gap(y-line+dy*t,puckR),Z=t=>gap(z+puckH/2-barZ+dz*t,puckH/2);
  const inside=t=>Y(t)**2+Z(t)**2<=postR**2;
  const slope=t=>dy*Y(t)+dz*Z(t);
  if(slope(0)>=0)return false;
  let lo=0,hi=1;
  if(!inside(1)){
   if(slope(1)<=0)return false;
   for(let i=0;i<14;i++){const m=(lo+hi)/2;if(slope(m)>0)hi=m;else lo=m}
   if(!inside(hi))return false;
   lo=0
  }
  for(let i=0;i<15;i++){const m=(lo+hi)/2;if(inside(m))hi=m;else lo=m}
  const t=hi,len=hyp(Y(t),Z(t));
  if(!len||abs(x+dx*t)>N+puckR)return false;
  const ny=Y(t)/len,nz=Z(t)/len,k=p.vy*ny+p.vz*nz;
  if(k>=0)return false;
  const before=Rink.speed(p);
  p.vy=.985*p.vy-1.77*k*ny;p.vz=.985*p.vz-1.77*k*nz;p.vx*=.985;
  p.y=y+dy*t+ny*.002;p.z=z+dz*t+nz*.002;p.x=x+dx*t;
  Rink.contacts.loose(p);p.deflected=true;
  if(state.rules)Rink.official.cancelIce('перекладина');
  if(p.last&&p.vy*dir(p.last.t)<=0)p.shot=false;
  Rink.contacts.note('bar',before);
  record('bar',{x:p.x,y:p.y,z:p.z,attempt:p.attempt});
  Rink.feedback('Перекладина');Rink.accent('ПЕРЕКЛАДИНА',.7);Rink.impact(1.2);Rink.playSound('post');
  const rest=part*(1-t);
  p.x+=p.vx*rest;p.y+=p.vy*rest;p.z+=p.vz*rest;
  return true
 }
 // Скос сетки от планки к задней дуге. Перелёт над воротами не
 // даёт гола при падении на сетку снаружи.
 function overNet(p,oldZ){
  const depth=G-Math.min(p.y,H-p.y);
  if(depth<0||depth>Rink.geo.netDepth+puckR||abs(p.x)>N+puckR)return false;
  const top=barZ-.3*FT*clamp(depth/(1.75*FT),0,1);
  if(Math.max(p.z,oldZ)<top)return false;
  if(depth<=1.75*FT+puckR&&p.z<=top&&p.vz<0){
   p.z=top+.01;p.vz=-p.vz*.23;p.vx*=.72;p.vy*=.72;
   if(abs(p.vy)<30)p.vy=p.y<H/2?-30:30;
   p.deflected=true;p.shot=false;Rink.contacts.loose(p);Rink.contacts.note('mesh',Rink.speed(p))
  }
  return true
 }
 // Единая проверка створа для матча, тренировок и переноса на крюке.
 function inside(x,z){return abs(x)<N-postR-puckR&&z+puckH<goalH}
 function crossed(p,x,y,z){
  const dy=p.y-y;
  if(!dy)return false;
  const t=dy<0?0:1,d=dir(t),edge=opp(t)+goalEdge*d;
  if((y-edge)*d>=0||(p.y-edge)*d<0)return false;
  const f=(edge-y)/dy;
  if(!inside(x+(p.x-x)*f,z+(p.z-z)*f))return false;
  Rink.physics.goalFor(t,x+(p.x-x)*f,z+(p.z-z)*f);return true
 }
 return {gravity,bladeTop,skateTop,highPower,barZ,floor,height,descent,chase,step,shoot,passPlan,saucer,bar,overNet,inside,crossed}
})();
