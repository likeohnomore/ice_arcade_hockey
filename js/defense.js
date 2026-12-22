// Выбор цели и помощь в защите. Все направления уже переведены из координат экрана в координаты льда.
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
 // Для игрока отдельно рассчитываем выход на корпус. После толчка курс фиксирован.
 function closeAngle(s,h){
  if(!h||h.keeper||h.t===s.t||h.down||state.mode!=='match')return null;
  const d=dist(s,h);
  if(d>132)return null;
  const base=angle(s,h);
  let a=base;
  // Прогнозируем точку первого контакта, включая движение поперёк курса.
  const limit=.23-dt;
  let lo=0,hi=limit;
  function reach(t){
   const q=future(h,t),bearing=angle(s,q);
   return dist(s,q)<=Rink.shoulder.travel(s,bearing,t,true)+diameter-2
  }
  if(!reach(hi))return null;
  for(let i=0;i<7;i++){
   const t=(lo+hi)*.5;
   if(reach(t))hi=t;else lo=t
  }
  const point=future(h,hi);
  if(d<=34){
   const cross=h.vy*cos(base)-h.vx*sin(base);
   for(let i=0;i<3;i++)a=base+Math.asin(clamp(cross/Rink.shoulder.pace(s,a,0,true),-.81,.81))
  }else{
   // Целимся чуть впереди центра, чтобы получить нормальный удар поперёк хода.
   const meet=future(h,Math.min(limit,hi+.010));
   // На длинном сближении игрок с шайбой часто закладывает дугу к воротам.
   if(h===state.p.holder){
    const b=angle(h,Rink.goal(h.t)),v=Math.min(Rink.speed(h),135);
    const w=clamp((hi-.04)/.15,0,1)*.39;
    meet.x+=w*(h.x+cos(b)*v*hi-meet.x);
    meet.y+=w*(h.y+sin(b)*v*hi-meet.y)
   }
   a=angle(s,meet)
  }
  const dx=cos(a),dy=sin(a),travel=Rink.shoulder.travel(s,a,hi,true);
  const end={x:s.x+travel*dx,y:s.y+travel*dy};
  const closing=Rink.shoulder.pace(s,a,hi,true)-(h.vx*dx+h.vy*dy);
  if((closing<88&&dist(point,end)>diameter-3)||abs(diff(a,base))>1.3||blocked(s,end,h,hi))return null;
  return a
 }
 const helped=()=>hooks.checkHelp?.()!==false;
 function available(s){
  const p=state.p;
  return !!s&&s===state.user&&state.mode==='match'&&state.phase==='live'&&!state.aiOnly&&
   !p.frozen&&!p.holder?.keeper&&p.holder?.t!==s.t&&p.target?.t!==s.t&&
   !s.down&&!s.stun&&!s.rush&&!s.poke&&!s.block&&s.cool<=.18&&!keys.brake&&!state.pin
 }
 function marked(s){
  if(!available(s))return null;
  const h=state.p.holder,active=hyp(keys.x,keys.y)>.25;
  const a=active?Math.atan2(keys.y,keys.x):s.face;
  const hd=h?dist(s,h):Infinity,ha=h?abs(diff(a,angle(s,h))):Infinity;
  // Нейтральный стик отдаёт предпочтение шайбе, движение выбирает фланг.
  if(!active&&hd<=132)return null;
  let target=null,best=Infinity;
  for(const q of state.men){
   if(q===h||q.t===s.t||q.keeper||q.down||q.stun)continue;
   const d=dist(s,q),err=abs(diff(a,angle(s,q)));
   if(d>(active?88:52)||err>(active?1.06:1.55))continue;
   if(hd<=132&&(ha<.55||err+.24>=ha)&&hd<d+38)continue;
   if(hd<=132&&ha<.75&&gap(s,h,q)<diameter)continue;
   const score=d+err*43;
   if(score>=best||blocked(s,q,q,Math.min(.2,d/340)))continue;
   best=score;target=q
  }
  return target
 }
 function pick(s){
  if(!available(s)||!helped())return null;
  const req=keys.defense;
  if(req?.tap&&req.s===s)return req.h;
  const q=marked(s);
  if(q)return q;
  const h=carrier(s);
  if(!h||dist(s,h)>132||reversing(s,h))return null;
  if(blocked(s,h,h,Math.min(.24,dist(s,h)/330)))return null;
  return h
 }
 function startTap(s,h,held){
  const a=closeAngle(s,h);
  if(a!==null&&s.cool<=0){
   keys.defense=null;
   Rink.shoulder.start(s,a,h);
   return
  }
  keys.defense={s,h,held,tap:true,start:state.age,owner:state.p.holder,angle:angle(s,h),
   course:Math.atan2(h.vy,h.vx),pace:Rink.speed(h),deke:h.deke}
 }
 function guide(s,req){
  const h=req.h,elapsed=state.age-req.start;
  const quit=()=>{keys.defense=null;return null};
  if(req.s!==s||!available(s)||!helped()||req.owner!==state.p.holder||!state.men.includes(h)||
     h.down||h.stun||elapsed>(req.held?1.6:.44)||reversing(s,h))return quit();
  // Не преследуем финт или резкий разворот и не меняем выбранного соперника.
  if(h.deke>req.deke+.01||abs(diff(angle(s,h),req.angle))>1.38||
     req.pace>100&&Rink.speed(h)>84&&abs(diff(Math.atan2(h.vy,h.vx),req.course))>1.04)return quit();
  const a=closeAngle(s,h);
  if(a!==null&&s.cool<=0){
   keys.defense=null;Rink.shoulder.start(s,a,h);return null
  }
  const time=clamp((dist(s,h)-diameter)/tune.sprint,.03,.24),to=future(h,time);
  const desired=angle(s,to),len=Math.min(48,dist(s,to));
  const end={x:s.x+cos(desired)*len,y:s.y+sin(desired)*len};
  if(blocked(s,end,h,len/tune.sprint))return null;
  return {x:cos(desired),y:sin(desired),fast:true}
 }
 function reversing(s,h){
  return hyp(keys.x,keys.y)>.48&&abs(diff(Math.atan2(keys.y,keys.x),angle(s,h)))>1.94
 }
 function choice(s,h){
  if(!h||s.cool>0||reversing(s,h))return 'wait';
  const d=dist(s,h),p=state.p;
  const close=closeAngle(s,h);
  if(close!==null)return close;
  if(state.mode==='match'&&d<=132)return 'close';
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
  const q=pick(s);
  if(q)return q!==state.p.holder?'rough':keys.defense?'close':'hit';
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
  const q=pick(s);
  if(q){startTap(s,q,true);return}
  if(state.pin?.d===s||!h||reversing(s,h)||s.cool>.15)return;
  if(!commit(s,h))keys.defense={s,h,start:state.age,held:true}
 }
 function release(cancel){
  const req=keys.defense;
  if(!req)return;
  if(req.tap){
   if(cancel)keys.defense=null;
   else req.held=false;
   return
  }
  // Дальнее сближение с удержанием остаётся отдельной командой.
  // После отпускания не продолжаем разгон и не доворачиваем без ввода.
  if(cancel||state.age-req.start>.15||hyp(keys.x,keys.y)<.2)keys.defense=null;
  else req.held=false
 }
 function steer(s){
  if(keys.defense?.tap)return guide(s,keys.defense);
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
 return {enabled,hint,press,release,steer,intercept,closeAngle,marked,pick,startTap}
})();
