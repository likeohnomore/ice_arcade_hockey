// Сенсорная защита. Все направления уже переведены из координат экрана в координаты льда.
'use strict';
Rink.defense=(()=>{
 const {state,keys,hooks,tune,geo,dt,physics,actions,dist,angle,gap,hyp,clamp,diff,cos,sin,abs}=Rink;
 const diameter=geo.bodyR*2;
 const enabled=()=>!!hooks.defenseAssist?.()&&!state.aiOnly&&(state.mode==='match'||state.mode==='shoulder'||state.mode==='boards');
 function carrier(s){
  const h=state.p.holder;
  if(state.phase!=='live'||state.p.frozen||!h||h.keeper||h.t===s.t||h.down>0||
     s.down>0||s.stun>0||s.rush>0||s.poke>0||keys.brake)return null;
  return h
 }
 function future(h,t){
  const dest={x:h.x+h.vx*t,y:h.y+h.vy*t};
  physics.wall(dest,geo.bodyR,0);
  return dest
 }
 // Не направляем игрока сквозь сетку, вратаря или третьего хоккеиста.
 function blocked(s,end,h,t){
  for(const g of state.keepers)if(gap(s,end,g)<geo.bodyR+8)return true;
  for(const y of [Rink.G,Rink.H-Rink.G]){
   if(Math.min(abs(s.y-y),abs(end.y-y))>geo.netDepth+geo.bodyR&&
      (s.y-y)*(end.y-y)>0)continue;
   const rear=y+(y<Rink.M?-1:1)*geo.netDepth;
   for(const x of [-Rink.N,0,Rink.N])
    if(gap(s,end,{x,y:(y+rear)/2})<geo.bodyR+geo.netDepth*.57)return true
  }
  for(const q of state.men){
   if(q===s||q===h)continue;
   // Расстояние между движущимися игроками в один и тот же момент.
   if(gap(s,{x:end.x-q.vx*t,y:end.y-q.vy*t},q)<diameter)return true
  }
  return false
 }
 // Ищем встречу с движущимся корпусом в пределах одного рывка.
 // Учитываем скругление борта и реальный порог скорости столкновения.
 function intercept(s,h,d){
  const v=tune.checkSpeed,limit=tune.checkTime-dt;
  if(d>(v+Rink.speed(h))*limit+diameter)return null;
  let lo=0,hi=limit;
  const reachable=t=>{
   const point=future(h,t),a=angle(s,point);
   return dist(s,point)<=Rink.shoulder.travel(s,a,t)+diameter-2
  };
  if(!reachable(hi))return null;
  for(let i=0;i<7;i++){
   const t=(lo+hi)*.5;
   if(reachable(t))hi=t;else lo=t
  }
  // За длинный разгон соперник успевает повернуть к воротам. Ограничиваем
  // дальнее упреждение, не заглядывая в его решение, маршрут или будущие кадры.
  const point=future(h,hi),speed=Rink.speed(h);
  const reach=clamp((hi-.04)/.15,0,1)*.28;
  const goal=Rink.goal(h.t),bearing=angle(h,goal);
  const pace=Math.min(speed,tune.speed*.55);
  point.x+=reach*(h.x+cos(bearing)*pace*hi-point.x);
  point.y+=reach*(h.y+sin(bearing)*pace*hi-point.y);
  physics.wall(point,geo.bodyR,0);
  const a=angle(s,point),dx=cos(a),dy=sin(a);
  const travel=Rink.shoulder.travel(s,a,hi);
  const closing=Rink.shoulder.pace(s,a,hi)-(h.vx*dx+h.vy*dy);
  if(closing<=tune.hitClosing+6||abs(diff(a,angle(s,h)))>1.08)return null;
  const end={x:s.x+travel*dx,y:s.y+travel*dy};
  if(blocked(s,end,h,hi))return null;
  return a
 }
 // На длине клюшки направляем плечо в корпус, компенсируя поперечный ход.
 // После старта ни цель, ни курс больше не меняются.
 function closeAngle(s,h){
  if(!h||h.keeper||h.t===s.t||h.down||state.mode!=='match')return null;
  const d=dist(s,h);
  if(d>33)return null;
  const base=angle(s,h),cross=h.vy*cos(base)-h.vx*sin(base);
  let a=base;
  for(let i=0;i<3;i++){
   const v=Rink.shoulder.pace(s,a,0)+34;
   a=base+Math.asin(clamp(cross/v,-.81,.81))
  }
  const along=h.vx*cos(base)+h.vy*sin(base);
  const closing=(Rink.shoulder.pace(s,a,0)+34)*cos(a-base)-along;
  const time=clamp((d-diameter)/Math.max(70,closing),dt,.16);
  const travel=Rink.shoulder.travel(s,a,time)+34*time;
  const end={x:s.x+cos(a)*travel,y:s.y+sin(a)*travel};
  return blocked(s,end,h,time)?null:a
 }
 // Без шайбы разрешаем только явно направленный толчок в соседнего соперника.
 function marked(s){
  const h=state.p.holder;
  if(state.mode!=='match'||state.phase!=='live'||state.aiOnly||state.p.frozen||state.pin||
     s!==state.user||h?.t===s.t||h?.keeper||s.down||s.stun||s.cool||s.rush||
     s.poke||keys.brake||hyp(keys.x,keys.y)<.65||h&&dist(s,h)<=33)return null;
  const a=Math.atan2(keys.y,keys.x);
  if(h&&abs(diff(a,angle(s,h)))<.85)return null;
  let target=null,range=29;
  for(const q of state.men){
   if(q===h||q.t===s.t||q.down||q.stun||abs(diff(a,angle(s,q)))>.40)continue;
   const d=dist(s,q);
   if(d<range&&closeAngle(s,q)!==null){range=d;target=q}
  }
  return target
 }
 function reversing(s,h){
  return hyp(keys.x,keys.y)>.48&&abs(diff(Math.atan2(keys.y,keys.x),angle(s,h)))>1.94
 }
 function choice(s,h){
  if(!h||s.cool>0||reversing(s,h))return 'wait';
  const d=dist(s,h),p=state.p;
  const close=closeAngle(s,h);
  if(close!==null)return close;
  const exposed=d<57&&dist(h,p)<34&&dist(s,p)<32&&gap(s,p,h)>7;
  // При встречном движении крюк не успеет выйти вперёд до столкновения.
  const approach=((h.x-s.x)*(s.vx-h.vx)+(h.y-s.y)*(s.vy-h.vy))/Math.max(1,d);
  if(exposed&&d<38&&approach<Math.min(180,(d-diameter)/.08))return 'poke';
  const a=intercept(s,h,d);
  if(a!==null)return a;
  return exposed?'poke':'close'
 }
 function hint(){
  const s=state.user,h=carrier(s);
  if(marked(s))return 'rough';
  if(keys.defense)return 'close';
  const move=choice(s,h);
  return typeof move==='number'?'hit':move
 }
 function commit(s,h){
  const move=choice(s,h);
  if(move==='wait'||move==='close')return false;
  keys.defense=null;
  if(move==='poke')actions.jab(s);
  else actions.check(s,move,dist(s,h)<=33?h:null);
  return true
 }
 function press(){
  const s=state.user,h=carrier(s);
  keys.defense=null;
  if(!enabled())return;
  if(marked(s)){actions.check(s);return}
  if(state.pin?.d===s||!h||reversing(s,h)||s.cool>.15)return;
  if(!commit(s,h))keys.defense={s,h,start:state.age,held:true}
 }
 function release(cancel){
  const req=keys.defense;
  if(!req)return;
  // Короткое касание слегка заранее запоминаем только при движении стиком.
  // После отпускания не продолжаем разгон и не доворачиваем без ввода.
  if(cancel||state.age-req.start>.15||hyp(keys.x,keys.y)<.2)keys.defense=null;
  else req.held=false
 }
 function steer(s){
  const h=carrier(s),m=hyp(keys.x,keys.y);
  if(!h||reversing(s,h)){keys.defense=null;return null}
  const req=keys.defense;
  if(req&&(req.s!==s||req.h!==h||state.age-req.start>(req.held?1.6:.3)||!req.held&&m<.2))keys.defense=null;
  if(keys.defense&&commit(s,h))return null;
  const held=keys.defense?.held,d=dist(s,h);
  if(!held&&(m<.1||d>175))return null;
  // Поправка идёт в точку встречи, а при погоне смещается к стороне крюка.
  const t=clamp((d-diameter)/(keys.run?tune.sprint:tune.speed),.025,held?.26:.19);
  const lead=future(h,t);
  if((h.x-s.x)*h.vx+(h.y-s.y)*h.vy>0&&d<88&&dist(h,state.p)<34){
   const f=.95*clamp((88-d)/46,0,1);
   lead.x+=(state.p.x-h.x)*f;lead.y+=(state.p.y-h.y)*f;
   physics.wall(lead,geo.bodyR,0)
  }
  const desired=angle(s,lead);
  if(held){
   const travel=Math.min(dist(s,lead),48);
   const end={x:s.x+cos(desired)*travel,y:s.y+sin(desired)*travel};
   if(blocked(s,end,h,travel/tune.speed))return null;
   return {x:cos(desired),y:sin(desired)}
  }
  // Без кнопки сохраняем силу стика и лишь уточняем курс при движении на соперника.
  const raw=Math.atan2(keys.y,keys.x),err=diff(desired,raw);
  const align=clamp((1.28-abs(err))/.63,0,1)*clamp((175-d)/83,0,1);
  if(!align)return null;
  const a=raw+clamp(err*.8,-.52,.52)*align;
  return {x:m*cos(a),y:m*sin(a)}
 }
 return {enabled,hint,press,release,steer,intercept,closeAngle,marked}
})();
