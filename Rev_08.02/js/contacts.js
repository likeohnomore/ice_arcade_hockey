// Материалы и геометрия касаний на льду и в полёте. Единицы те же, что у катания.
// Первые два числа задают возврат нормальной скорости при мягком и сильном ударе.
// Третье — сохранение касательной скорости, четвёртое — вклад движения преграды.
'use strict';
Rink.contacts=(()=>{
 const {state,geo:{puckR,modelUnit:u},clamp,hyp,sin,cos,speed,dt}=Rink;
 const materials={
  board:[.85,.70,.982,0],post:[.88,.78,.985,0],
  stick:[.48,.33,.84,.68],skate:[.53,.39,.87,.58],
  glove:[.28,.17,.4,.36],blocker:[.46,.32,.6,.51],mask:[.54,.4,.66,.36],
  pad:[.37,.23,.55,.44],body:[.32,.20,.43,.32],poke:[.52,.36,.78,.6]
 };
 // В системе движущейся поверхности меняем только входящую скорость.
 function reflect(p,kind,nx,ny,vx=0,vy=0){
  const [soft,hard,friction,share]=materials[kind];
  vx*=share;vy*=share;
  const x=p.vx-vx,y=p.vy-vy,inward=-(x*nx+y*ny);
  if(inward<=0)return 0;
  const k=soft+(hard-soft)*clamp((inward-100)/720,0,1);
  p.vx=vx+friction*(x+inward*nx)+k*inward*nx;
  p.vy=vy+friction*(y+inward*ny)+k*inward*ny;
  return inward
 }
 function note(kind,before,who=null){
  const p=state.p,after=speed(p);
  Rink.record('contact',{part:kind,team:who?.t,number:who?.number,attempt:p.attempt,
   x:+p.x.toFixed(2),y:+p.y.toFixed(2),z:+p.z.toFixed(2),before:Math.round(before),after:Math.round(after)});
  if(Math.max(before,after)<98)return;
  p.bounce={x:p.x,y:p.y,at:state.age,kind};
  p.trail.push({x:p.x,y:p.y,z:p.z,time:state.age});
  if(p.trail.length>8)p.trail.shift()
 }
 function loose(p){
  if(p.target?.t===0){Rink.keys.queue=0;Rink.keys.queuedAim=null;Rink.keys.returnPass=null;state.handOff=null}
  p.target=null;p.route=null;p.flight=0
 }
 // Продолговатый крюк и два ботинка. Положение опоры зависит от курса и торможения,
 // а не от кадра шага. Крюк и модель используют одну точку носка и пятку.
 function heel(s){
  const a=s.face,x=cos(a),y=sin(a);
  const k=Rink.crease.stance(s);
  return {x:s.stick.x-u*((11.8*x+4.46*s.side*y)*(1-k)-k*34*y*s.side),
          y:s.stick.y+u*((4.46*s.side*x-11.8*y)*(1-k)-k*34*x*s.side)}
 }
 // Высоту активной клюшки ограничивает скорость подъёма рук.
 function lift(s){
  const p=state.p,old=s.bladeZ||0;
  const reach=s.poke>0&&!p.holder&&!s.down&&!s.stun&&Rink.dist(s,p)<47;
  const target=reach?clamp(p.z+p.vz*.035,0,31):0;
  s.bladeZ=Rink.approach(old,target,dt*235)
 }
 function parts(s){
  const a=s.course+(s.back?Math.PI:0),x=cos(a),y=sin(a),out=(8.9+5*s.braking)*u;
  const arr=[];
  if(s.down<=0&&s.stun<=0&&s.follow<.045){
   const b=heel(s);
   arr.push({kind:'stick',z:s.bladeZ||0,x:b.x,y:b.y,dx:s.stick.x-b.x,dy:s.stick.y-b.y,r:puckR+.83})
  }
  for(const side of [-1,1]){
   const fallen=s.down>0||s.block>0?Rink.skating.blade(s,side):null;
   const b=fallen?fallen.angle:a+side*(.21+.24*s.braking);
   const cx=fallen?fallen.x:s.x-y*side*out,cy=fallen?fallen.y:s.y+x*side*out;
   arr.push({kind:'skate',x:cx-3.1*u*cos(b),y:cy-3.1*u*sin(b),
    dx:8.1*u*cos(b),dy:8.1*u*sin(b),r:puckR+2.85*u})
  }
  const k=Rink.crease.stance(s);
  if(k>.52){
   const l=Rink.skating.blade(s,-1),r=Rink.skating.blade(s,1);
   arr.push({kind:'skate',x:l.x,y:l.y,dx:r.x-l.x,dy:r.y-l.y,r:puckR+2.6*k})
  }
  return arr
 }
 // Движение преграды за шаг учитываем в её системе координат. Ближний конец
 // отрезка и дальний закруглены. Один и тот же игрок может коснуться шайбы
 // повторно только после выхода из зоны контакта. От дребезга на стыке двух крюков — 32 мс.
 function equipment(p,s,shapes,remaining){
  let best=null,depth=0;
  const x=p.x+s.vx*remaining,y=p.y+s.vy*remaining;
  // Два конька, голени и корпус на разной высоте. Низом остаётся
  // просвет между ботинками. Лежащий защитник закрывает широкую нижнюю полосу.
  const z=p.z||0,k=Rink.crease.stance(s);
  if(z>Rink.flight.skateTop&&z<(s.down?8:33-14*k)){
   const wide=k>.2||s.down;
   const a=s.face,side=wide?7:0;
   const b=side*sin(a),d=side*cos(a);
   shapes=[...shapes,{kind:'body',x:s.x+b,y:s.y-d,dx:-2*b,dy:2*d,r:puckR+(wide?4.7:z<13?4:6.25)}]
  }
  for(const b of shapes){
   if(b.kind==='stick'&&(z>(b.z||0)+Rink.flight.bladeTop||z+Rink.geo.puckH<(b.z||0)))continue;
   if(b.kind==='skate'&&z>Rink.flight.skateTop)continue;
   const rx=x-b.x,ry=y-b.y;
   const along=clamp((rx*b.dx+ry*b.dy)/(b.dx*b.dx+b.dy*b.dy||1),0,1);
   const dx=rx-b.dx*along,dy=ry-b.dy*along;
   const r2=dx*dx+dy*dy;
   if(r2>=b.r*b.r)continue;
   const len=Math.sqrt(r2);
   if(b.r-len<=depth)continue;
   const v=hyp(p.vx-s.vx,p.vy-s.vy)||1;
   const nx=len?dx/len:(s.vx-p.vx)/v,ny=len?dy/len:(s.vy-p.vy)/v;
   if(nx===0&&ny===0)continue;
   best={kind:b.kind,nx,ny,depth:b.r-len};
   depth=best.depth
  }
  if(!best){
   if(p.loose-p.contacts.get(s)>.032)p.contacts.delete(s);
   return false
  }
  if(p.contacts.has(s))return false;
  const {kind,nx,ny}=best,before=speed(p);
  const inward=reflect(p,kind,nx,ny,s.vx,s.vy);
  if(!inward)return false;
  if(state.rules&&Rink.official.touch(s,'deflection'))return true;
  if(state.rules&&kind==='stick'&&s.bladeZ>0)Rink.official.raised(s,Math.max(z,s.bladeZ),26);
  p.touchedBy=s;
  if(z>0)p.vz=kind==='body'?-Math.max(14,Math.abs(p.vz)*.49):p.vz*.68;
  p.x+=nx*(depth+.015);p.y+=ny*(depth+.015);
  p.contacts.set(s,p.loose);p.lock=Math.max(p.lock,.038);
  const shot=p.shot,blocked=shot&&p.last?.t!==s.t;
  const active=blocked&&p.blockedAttempt!==p.attempt&&Rink.crease.stance(s)>.35;
  if(active)Rink.crease.blockHit(s);
  if(blocked&&p.blockedAttempt!==p.attempt){
   state.stats.blocks[s.t]++;p.blockedAttempt=p.attempt
  }
  Rink.record(blocked?'block':'touch',{active,part:kind,attempt:p.attempt,team:s.t,number:s.number});
  p.chip=null;loose(p);p.deflected=true;
  // После скользящего касания опасный бросок может остаться в створе.
  if(shot&&(speed(p)<335||p.vy*Rink.dir(p.last?.t??1-s.t)<=0))p.shot=false;
  note(kind,before,s);
  if(inward>54)Rink.playSound(kind==='body'?'block':kind);
  if(shot&&before>335){
   Rink.feedback(kind==='stick'?'Рикошет от крюка':kind==='body'?'Блок корпусом':'Рикошет от конька');
   if(inward>335)Rink.impact(.34)
  }
  return true
 }
 // Геометрию строим только для тех, кого шайба может достичь за этот шаг.
 function nearby(p){
  const list=[],travel=speed(p)*dt;
  for(const s of state.men){
   // В начале розыгрыша клюшки выполняют один взмах, не бьют шайбу повторно.
   if(!s.i&&s.lock>0&&state.draw?.released&&!state.draw.done&&p.loose<.115)continue;
   if(s===p.last&&s.lock>0&&!p.deflected)continue;
   const r=40+travel;
   if(Math.abs(s.x-p.x)>r||Math.abs(s.y-p.y)>r){p.contacts.delete(s);continue}
   list.push({s,shapes:parts(s)})
  }
  return list
 }
 return {reflect,note,loose,heel,lift,parts,equipment,nearby}
})();
