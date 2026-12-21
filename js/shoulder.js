// Борьба корпусом. Позиции и скорости заданы в координатах льда.
// Общие правила для двух звеньев, сенсорная помощь только выбирает направление.
'use strict';
Rink.shoulder=(()=>{
 const {state,geo:{bodyR},tune,dt,speed,cos,sin,abs,hyp,clamp,actions,skating}=Rink;
 const diameter=2*bodyR;
 // Ускорение при толчке ограничено. Разворот против хода гасит скорость.
 const thrust=685;
 function launch(s,a){
  return clamp(262+.40*(s.vx*cos(a)+s.vy*sin(a)),132,tune.checkSpeed)
 }
 // Прогноз для ассиста. Интегрируем тот же разгон, что и при катании.
 function pace(s,a,t){return Math.min(tune.checkSpeed,launch(s,a)+t*thrust)}
 function travel(s,a,t){
  const v=launch(s,a),ramp=Math.min(t,(tune.checkSpeed-v)/thrust);
  return ramp*(v+.5*thrust*ramp)+(t-ramp)*tune.checkSpeed
 }
 function start(s,a){
  const v=launch(s,a);
  s.runIn=clamp((s.vx*cos(a)+s.vy*sin(a))/tune.sprint,0,1);
  const h=state.p.holder;
  const across=h?(h.y-s.y)*cos(a)-(h.x-s.x)*sin(a):0;
  s.leadSide=abs(across)>1.5?Math.sign(across):-s.side;
  s.challenge=null;s.rush=tune.checkTime;s.cool=.92;
  s.vx=cos(a)*v;s.vy=sin(a)*v;s.face=s.course=a;
  s.back=s.brake=false;
  Rink.playSound('swish')
 }
 function stride(s){
  const v=Math.min(tune.checkSpeed,speed(s)+thrust*dt);
  s.vx=cos(s.face)*v;s.vy=sin(s.face)*v
 }
 // При очень быстрой встрече за один шаг игроки уже проехали точку
 // первого касания. Нормаль в ней определяет величину обмена импульсом.
 function normal(a,b,l){
  const x=b.x-a.x,y=b.y-a.y,vx=a.vx-b.vx,vy=a.vy-b.vy;
  const vv=vx*vx+vy*vy,dot=x*vx+y*vy;
  if(vv>0&&l<diameter){
   const t=(Math.sqrt(dot*dot+vv*(diameter*diameter-l*l))-dot)/vv;
   if(t>=0&&t<=dt)return [(x+vx*t)/diameter,(y+vy*t)/diameter]
  }
  return l?[x/l,y/l]:vv?[vx/Math.sqrt(vv),vy/Math.sqrt(vv)]:[1,0]
 }
 function recoil(s,x,y,weight){
  s.bump={at:state.age,x:x*weight,y:y*weight};
  s.balance=Math.max(s.balance,weight);
  s.edges=null
 }
 function resolve(a,b,l){
  const [nx,ny]=normal(a,b,l),vx=a.vx-b.vx,vy=a.vy-b.vy;
  const closing=vx*nx+vy*ny;
  if(closing<=0)return;
  // Только попытка против текущего владельца может сорвать владение.
  // Встреча с третьим игроком или поздний контакт расходуют толчок.
  const h=state.p.holder;
  const hit=h===b&&a.rush>0?a:h===a&&b.rush>0?b:null;
  const sign=hit===b?-1:1,dx=sign*nx,dy=sign*ny;
  const eligible=hit&&hit.down<=0&&hit.stun<=0&&h.down<=0&&h.stun<=0;
  let force=0,hx,hy;
  if(eligible){
   hx=h.vx;hy=h.vy;
   const square=clamp(cos(hit.face)*dx+sin(hit.face)*dy,0,1);
   const alignment=closing/(hyp(vx,vy)||1);
   // В крутом повороте и на финте сложнее удержать равновесие.
   // Торможение на двух лезвиях и встреча лицом повышают устойчивость.
   const braced=clamp(-(cos(h.face)*dx+sin(h.face)*dy),0,1);
   const turn=clamp(abs(h.lean)+.65*Number(h.deke>0),0,1);
   const support=1+.19*Rink.boards.resistance(h,hit)+.14*braced+.21*h.braking-.18*turn-.16*h.balance;
   force=closing*(.46+.54*square)*(.55+.45*alignment)*(.72+.28*hit.runIn)/support
  }
  if(Rink.boards.engage(a,b,l,closing,force))return;
  // Импульс вдоль нормали равен и противоположен, касательная скорость сохраняется.
  const j=closing*(.54+.082*clamp(force/440,0,1));
  a.vx-=nx*j;a.vy-=ny*j;b.vx+=nx*j;b.vy+=ny*j;
  const charged=a.rush>0||b.rush>0;
  if(charged)a.rush=b.rush=0;
  if(a.down>0||b.down>0)return;
  if(!eligible||closing<=tune.hitClosing||force<95){
   if(closing>175||charged&&closing>55){
    const w=clamp(closing/780,.15,.45);
    recoil(a,-nx,-ny,w);recoil(b,nx,ny,w);
    skating.spray(a,3);Rink.playSound('nudge')
   }
   if(eligible)signal(hit,h,'brush',closing,force);
   return
  }
  const lost=force>=202,fall=force>=315;
  const kind=fall?'fall':lost?'knock':'hold';
  state.stats.hits[hit.t]++;
  recoil(hit,-dx,-dy,clamp(force/830,.16,.56));
  recoil(h,dx,dy,clamp(force/310,.39,1));
  if(lost){
   state.stats.dislodged[hit.t]++;
   h.down=fall?clamp(.48+(force-315)*.001,.48,.72):0;
   h.stun=fall?h.down+.055:clamp(.14+(force-202)*.00072,.14,.27);
   h.poke=h.deke=0;h.challenge=null;
   if(fall){
    state.stats.falls[hit.t]++;
    h.fall={duration:h.down,angle:Math.atan2(dy,dx)}
   }
   // Отрыв от крюка. Часть скорости сохраняется от движения до контакта.
   actions.release(h,hx*.78+dx*j*.67,hy*.78+dy*j*.67,h.stun+.065)
  }
  skating.spray(h,fall?14:lost?9:5);
  Rink.playSound(fall?'hit':lost?'shoulder':'nudge');
  Rink.impact(fall?1.55:lost?.83:.32);
  signal(hit,h,kind,closing,force)
 }
 function signal(hit,h,kind,closing,force){
  if(state.checkDrill&&!state.checkDrill.kind){
   state.checkDrill.kind=kind;state.checkDrill.at=state.age
  }
  Rink.record('shoulder',{team:hit.t,number:hit.number,target:h.number,
   kind,closing:Math.round(closing),force:Math.round(force)});
  if(state.aiOnly)return;
  if(hit===state.user)Rink.accent(kind==='brush'?'ПО КАСАТЕЛЬНОЙ':kind==='hold'?'СОПЕРНИК УСТОЯЛ':'СИЛОВОЙ',.56);
  else if(h===state.user)Rink.accent(kind==='brush'||kind==='hold'?'УСТОЯЛ':kind==='fall'?'СБИТ С НОГ':'ПОТЕРЯ ШАЙБЫ',.54)
 }
 // Одни координаты для коньков в модели и для попадания шайбы при падении.
 function fallPose(s){
  const u=s.fall;
  if(!u||s.down<=0)return null;
  const smooth=x=>x*x*(3-2*x);
  const tilt=smooth(clamp(Math.min((u.duration-s.down)/.125,s.down/.205),0,1));
  const angle=s.face+Rink.diff(u.angle,s.face)*tilt;
  return {tilt,angle}
 }
 // В упражнении задаются только исходный разбег и курс соперника.
 // Дальше работают обычные кнопки, катание, подбор и столкновения.
 function drill(){
  const cases=[
   ['Навстречу',0,78,207,0,208],
   ['Сбоку',-29,72,170,121,0],
   ['Вдогонку',0,38,269,0,-200]
  ];
  const index=(state.serial-1)%cases.length;
  const [title,x,d,run,vx,vy]=cases[index];
  const defender=Rink.match.player(0,0,0,Rink.M+35);
  const carrier=Rink.match.player(1,0,x,defender.y-d);
  const angle=Math.atan2(vy,vx);
  Object.assign(defender,{vy:-run,drive:.8});
  Object.assign(carrier,{vx,vy,face:angle,course:angle,glance:angle,drive:.8});
  return {title,index,defender,carrier,vx,vy,from:state.age,started:false,finished:false,kind:null}
 }
 function evaluate(caseInfo){
  const u=caseInfo.defender;
  if(!caseInfo.kind){
   const done=u.cool>0&&u.rush<=0&&u.poke<=0;
   const kind=state.p.holder!==caseInfo.carrier?'stick':
    (done||state.age-caseInfo.from>=1.55)?'miss':null;
   if(kind){caseInfo.kind=kind;caseInfo.at=state.age}
  }
  if(caseInfo.kind&&state.age-caseInfo.at>.88){
   caseInfo.finished=true;
   Rink.hooks.resetInput()
  }
 }
 return {start,stride,travel,pace,resolve,fallPose,drill,evaluate}
})();
