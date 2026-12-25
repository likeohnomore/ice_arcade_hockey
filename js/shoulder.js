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
 function pace(s,a,t,assist=false){return Math.min(tune.checkSpeed,launch(s,a)+(assist?34:0)+t*thrust)}
 function travel(s,a,t,assist=false){
  const v=pace(s,a,0,assist),ramp=Math.min(t,(tune.checkSpeed-v)/thrust);
  return ramp*(v+.5*thrust*ramp)+(t-ramp)*tune.checkSpeed
 }
 function start(s,a,near=null){
  s.checkAt=state.age;s.checkStick=s.poke>.05||state.age-s.lastJab<.68||s.bladeZ>12;s.poke=0;
  s.closeTarget=near;s.checkCarrier=state.p.holder;
  s.cpuCheck=state.aiOnly||s!==state.user;
  if(state.mode==='match'){state.stats.checks[s.t]++;Rink.hooks.checkStart?.(s)}
  const v=pace(s,a,0,!!near);
  s.runIn=clamp((s.vx*cos(a)+s.vy*sin(a))/tune.sprint,0,1);
  const h=state.p.holder;
  const across=h?(h.y-s.y)*cos(a)-(h.x-s.x)*sin(a):0;
  s.leadSide=abs(across)>1.5?Math.sign(across):-s.side;
  s.challenge=null;s.rush=near?.255:tune.checkTime;s.cool=near?.71:.92;
  if(near)Rink.record('checkStart',{team:s.t,number:s.number,target:near.number,carrier:h===near,angle:a});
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
 // События без шайбы не меняют её скорость, последний контакт и адрес передачи.
 function away(a,b,nx,ny,closing){
  if(state.mode!=='match'||state.p.frozen||state.phase!=='live')return false;
  const striker=a.rush>0?a:b.rush>0?b:null;
  if(!striker){
   if(closing<195||a.bump?.at>state.age-.22||b.bump?.at>state.age-.22)return false;
   Rink.record('bump',{team:a.t,number:a.number,target:b.number,closing:Math.round(closing),x:a.x,y:a.y});
   // Встреча на скорости на короткое время мешает обоим резко менять курс.
   const wobble=clamp((closing-125)/515,.21,.65);
   recoil(a,-nx,-ny,wobble);recoil(b,nx,ny,wobble);
   skating.spray(a,3);Rink.playSound('nudge');return true
  }
  const other=striker===a?b:a,sign=striker===a?1:-1;
  const square=sign*(cos(striker.face)*nx+sin(striker.face)*ny);
  if(closing<(striker.closeTarget===other?64:110)||square<.42||striker.stun||other.stun)return false;
  const kind=striker.checkCarrier===other?'late':'offPuck';
  // Не считаем неизбежное завершение движения сразу после паса провокацией.
  const elapsed=state.age-(other.releasedAt??-10);
  if((kind==='late'&&(elapsed>=.21||striker.checkAt>other.releasedAt))||
     (kind==='offPuck'&&striker.closeTarget===other&&!(state.p.target===other&&Rink.dist(state.p,other)<22)))
   Rink.reactions.contact(striker,other,kind);
  Rink.fouls.away(striker,other,closing,square);
  const power=clamp(closing*square/450,.26,.88);
  recoil(other,sign*nx,sign*ny,power);
  recoil(striker,-sign*nx,-sign*ny,power*.43);
  state.stats.rough[striker.t]++;
  if(kind==='late')state.stats.late[striker.t]++;
  Rink.record('rough',{kind,team:striker.t,number:striker.number,target:other.number,
   targetTeam:other.t,x:other.x,y:other.y,closing:Math.round(closing),intentional:striker.closeTarget===other&&kind==='offPuck'});
  skating.spray(other,5);Rink.playSound('shoulder');Rink.impact(power*.65);
  if(!state.aiOnly&&(striker===state.user||other===state.user))
   Rink.accent(kind==='late'?'ПОЗДНИЙ СИЛОВОЙ':'КОНТАКТ БЕЗ ШАЙБЫ',.59);
  Rink.squad?.impact(other,closing*square,true);
  return true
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
   force=closing*(.46+.54*square)*(.55+.45*alignment)*(.72+.28*hit.runIn)/support;
   // Короткое движение плечом при параллельном ходе. Усиление зависит от угла.
   if(hit.closeTarget===h&&closing>46&&square>.53)
    force=Math.max(force,Math.min(221,115+closing*.45)*(.68+.32*square)*alignment/support)
  }
  const leverage=eligible?(hit.skill?.strength??1)/(h.skill?.strength??1):1;
  const squareContact=clamp(force/225,0,1);
  force*=leverage;
  if(eligible)Rink.fouls.body(hit,h,dx,dy,closing,force);
  if(state.phase==='whistle'||Rink.boards.engage(a,b,l,closing,force))return;
  // Импульс вдоль нормали равен и противоположен, касательная скорость сохраняется.
  const base=.54+.082*clamp(force/440,0,1);
  // При скользящем касании вклад опоры мал. Половина скорости
  // сближения гасит относительное движение, остальное разводит игроков.
  const push=clamp((leverage-1)*.55,-.12,.15)*squareContact;
  const j=closing*Math.max(.5,base+push);
  a.vx-=nx*j;a.vy-=ny*j;b.vx+=nx*j;b.vy+=ny*j;
  const charged=a.rush>0||b.rush>0;
  const contact=h!==a&&h!==b&&!a.down&&!b.down&&away(a,b,nx,ny,closing);
  if(charged)a.rush=b.rush=0;
  if(contact)return;
  if(a.down>0||b.down>0)return;
  if(!eligible||closing<=(hit.closeTarget===h?46:tune.hitClosing)||force<95){
   if(closing>175||charged&&closing>55){
    const w=clamp(closing/780,.15,.45);
    recoil(a,-nx,-ny,w);recoil(b,nx,ny,w);
    skating.spray(a,3);Rink.playSound('nudge')
   }
   if(eligible)signal(hit,h,'brush',closing,force);
   return
  }
  // При устойчивом контакте чаще сохраняем ход. Порог одинаков у обеих сторон.
  const lost=force>=tune.dislodge,fall=force>=tune.fallForce;
  const kind=fall?'fall':lost?'knock':'hold';
  Rink.reactions.contact(hit,h,'clean');
  state.stats.hits[hit.t]++;
  recoil(hit,-dx,-dy,clamp(force/830,.16,.56));
  recoil(h,dx,dy,clamp(force/310,.39,1));
  if(lost){
   state.stats.dislodged[hit.t]++;
   h.down=fall?clamp(.48+(force-tune.fallForce)*.001,.48,.72):0;
   h.stun=fall?h.down+.055:clamp(.14+(force-tune.dislodge)*.00072,.14,.27);
   h.poke=h.deke=0;h.challenge=null;
   if(fall){
    state.stats.falls[hit.t]++;
    h.fall={duration:h.down,angle:Math.atan2(dy,dx)}
   }
   // Отрыв от крюка. Часть скорости сохраняется от движения до контакта.
   const blade=hit.skill?.bladeTransfer??.67;
   actions.release(h,hx*.78+dx*j*blade,hy*.78+dy*j*blade,h.stun+.065)
  }
  skating.spray(h,fall?14:lost?9:5);
  Rink.playSound(fall?'hit':lost?'shoulder':'nudge');
  Rink.impact(fall?1.55:lost?.83:.32);
  signal(hit,h,kind,closing,force);
  if(lost)Rink.squad?.impact(h,force,state.rules?.box.pending.some(q=>q.t===hit.t&&q.number===hit.number))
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
