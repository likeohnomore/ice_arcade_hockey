// Передача самому себе от бокового борта. Отметки строятся в координатах льда.
// Одна проверка используется для надписи, пунктира и нажатия кнопки паса.
'use strict';
Rink.bank=(()=>{
 const {state,keys,geo,B,H,R,dir,hyp,clamp,abs,dist,actions}=Rink;
 const wall=B-geo.puckR;
 function plan(){
  const {p,user:s,mode,bank}=state;
  if(state.aiOnly||state.phase!=='live'||!s||p.holder!==s||
     !(mode==='match'||mode==='pair'||mode==='trio'||bank?.stage==='start')||
     state.pin||s.stun||s.down||s.deke||s.intent||keys.held||Rink.crease.canClear(s))return null;
  const side=Math.sign(s.x),d=dir(s.t);
  if(abs(s.x)<B-130||s.y<R+110||s.y>H-R)return null;
  const {x,y}=keys,m=hyp(x,y);
  const aimed=m>=.52&&x*side>m*.81&&hyp(keys.aimX,keys.aimY)<.15;
  if(!aimed&&!bank)return null;
  // Прямое указание на партнёра важнее стенки, включая закрытый пас.
  if(aimed&&state.men.some(f=>f.t===s.t&&f!==s&&!f.stun&&!f.down&&!f.rush&&dist(s,f)>=31&&
      (x*(f.x-s.x)+y*(f.y-s.y))>.84*m*dist(s,f)))return null;
  const b=path(s,p);return b&&{...b,aimed}
 }
 function path(s,p){
  const side=Math.sign(s.x),d=dir(s.t),room=d===1?H-s.y:s.y;
  if(abs(s.x)<B-130||room<R+110||room>H-R)return null;
  const gap=wall-side*p.x;
  const forward=clamp(s.vy*d,0,290),out=clamp(s.vx*side,-200,300);
  const lead=clamp(109+.122*forward+.09*(gap-75),100,Math.min(163,room-R));
  const target={x:side*clamp(abs(s.x)+out*.055,106,wall-46),y:s.y+d*lead};
  // При поперечном движении даём время переложить коньки.
  const time=.61-.00026*forward+.00057*abs(out)+.00105*Math.max(0,-s.vy*d);
  const back=wall-side*target.x;
  // Считаем два отрезка с реальным материалом борта. Торможение на льду
  // уменьшает скорость, но не поворачивает вектор полёта.
  let vx=(gap+back)/time,vy;
  for(let i=0;i<3;i++){
   const v={vx,vy:1};
   Rink.contacts.reflect(v,'board',-1,0);
   const ratio=-v.vx/vx,across=gap+back/ratio;
   vx=across/time*(1+.145*time)+13;
   vy=(target.y-p.y)*vx/(gap+v.vy*back/ratio)
  }
  const rail={x:wall*side,y:p.y+gap*vy/vx};
  if(rail.y<R||rail.y>H-R)return null;
  return {side,rail,target,vx:vx*side,vy,time}
 }
 function send(b,s=state.user){
  const {p,bank}=state;
  if(bank)bank.stage='out';
  actions.release(s,b.vx,b.vy,.25);if(Rink.state.rules)Rink.official.directed(s,'bank');
  p.chip={owner:s,side:b.side,target:b.target,until:state.age+b.time+.17};
  if(s===state.user&&!state.aiOnly){
   if(!bank)Rink.accent('НА ПОДБОР',.44);
   keys.queuedAim=keys.returnPass=null
  }
  s.follow=.13;
  Rink.record('bank',{number:s.number,side:b.side,x:b.rail.x,y:b.rail.y});
  Rink.playSound('pass')
 }
 // Пока игрок держит направление, помогаем выйти к отскоку. Остановка,
 // разворот к центру или чужое касание немедленно возвращают ручной ход.
 function skate(s){
  const p=state.p,b=p.chip;
  if(!b||s!==b.owner)return null;
  const m=hyp(keys.x,keys.y);
  if(s!==b.owner||p.holder||p.frozen||state.age>b.until||m<.18||keys.brake||
     keys.x*b.side<-.5*m||keys.y*dir(s.t)<-.63*m){
   p.chip=null;return null
  }
  const dx=b.target.x-s.x,dy=b.target.y-s.y;
  const eta=b.until-.17-state.age;
  const scale=1/Math.max(28,hyp(dx,dy),eta*Rink.tune.speed);
  const brake=eta>.22&&(s.vx*b.side>110||Rink.speed(s)*eta>hyp(dx,dy)*1.31+12);
  return {x:dx*scale,y:dy*scale,brake}
 }
 return {plan,path,send,skate}
})();
