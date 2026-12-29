// Опорная нога, ускорение, поворот, следы лезвий и физическая точка крюка.
'use strict';
(() => {
const { G, H, N, PI, abs, angle, approach, clamp, cos, diff, dir, dist, dt, goal, hyp, impact, keys, mix, physics, playSound, sin, speed, state, tune, turn } = Rink;

function stickPos(s){
 const a=s.poke>0&&s.pokeAngle!=null?s.pokeAngle:s.face;
 const carry=state.p.holder===s;
 const drag=s.intent?sin(PI*s.intent.left/s.intent.total):0;
 // На дуге шайба выходит на внешнюю сторону.
 const drawBack=Math.max(s.wind,drag);
 const stride=carry||state.p.target===s?Math.sin(s.step)*s.drive:0;
 const reach=Rink.geo.modelUnit;
 let side=s.side*(carry?21+sin(state.age*7.7+s.i)*3.1+drawBack*4:19+sin(state.age*3+Rink.tactics.aimPhase(s)));
 side-=carry?s.lean*5:stride*3;
 if(carry&&s.shelter&&!s.deke)side=mix(side,Math.sign(s.shelter)*29,abs(s.shelter));
 if(carry&&s.deke>0&&!s.movePuck)side=mix(side,s.cutSide*36,sin(PI*s.deke/.36));
 let fwd=(carry?29:27)+s.follow*20-14*drawBack+stride*2;
 if(s.reachForPass>.2&&!carry)fwd+=5*s.reachForPass;
 if(s.poke>0){
  const phase=1-s.poke/.23;
  const t=sin(PI*clamp(phase+((.1-(s.skill?.delay??.1))/.23)*sin(phase*PI),0,1));
  fwd+=t*19;side*=1-t*.96
 }
 if(!carry&&s.poke<=0&&dist(s,state.p)<45&&s.lock<=0){
  const lat=((state.p.y-s.y)*cos(a)-(state.p.x-s.x)*sin(a))/reach;
  side=mix(side,clamp(lat,-20,20),.84)
 }
 const k=s.stick;k.x=s.x+reach*(cos(a)*fwd-sin(a)*side);k.y=s.y+reach*(sin(a)*fwd+cos(a)*side);
 if(carry&&s.movePuck)Rink.dekes.blade(s,k);
 if(!carry&&s.i===0){
  if(state.phase==='ready'){k.x=state.p.x-Math.sign(s.x-state.p.x)*4;k.y=state.p.y-dir(s.t)*3}
  else if(s.drawLock>0&&state.draw?.tied>0){
   const q=state.draw;
   k.x=q.spot.x+q.side*5*Math.sin((.36-s.drawLock)*16);k.y=q.spot.y-dir(s.t)*1.5
  }
 }
 if(state.p.target===s){
  const aTo=angle(s,state.p);
  const offHand=s.skill&&sin(aTo-s.face)*s.side<-.45;
  const reach=clamp(dist(s,state.p)-2,5,21*(s.skill?.catch??1)*(offHand?.93:1));
  const weight=clamp((120-dist(s,state.p))/62,0,1);
  k.x=mix(k.x,s.x+cos(aTo)*reach,weight);k.y=mix(k.y,s.y+sin(aTo)*reach,weight)
 }
 if(carry&&s.contact){
  const t=s.intent?.one?0:clamp((state.age-s.contact.at)*(s.skill?.catch??1)/.12,0,1);
  k.x=mix(s.x+s.contact.x,k.x,t);k.y=mix(s.y+s.contact.y,k.y,t);
  if(t===1)s.contact=null
 }
 if(s.block>0&&!carry)Rink.crease.blade(s,Rink.crease.stance(s));
 const {netDepth,puckR,postR}=Rink.geo;
 physics.wall(k,puckR,0);
 for(const d of [1,-1]){
  const y=d===1?G:H-G,off=(k.y-y)*d,edge=N+postR+puckR;
  if(abs(k.x)<edge&&off<puckR&&off> -netDepth-puckR){
   if((s.y-y)*d>0)k.y=y+d*(carry&&abs(k.x)<N-postR-puckR?-Rink.geo.goalEdge-.25:puckR);
   else if(abs(s.x)>N)k.x=Math.sign(s.x)*edge;
   else k.y=y-d*(netDepth+puckR)
  }
 }
}

function spray(s,n){
 if(state.dust.length>100)return;
 for(let j=0;j<n;j++){
  const a=j*2.39+state.age*7;state.dust.push({x:s.x,y:s.y,vx:cos(a)*(20+j*4)-s.vx*.12,vy:sin(a)*(20+j*4)-s.vy*.12,life:.17+j*.009})
 }
}

// Одни координаты для коньков и царапин. Возвращаем свободную ногу над льдом.
function blade(s,i){
 const phi=s.step+(i<0?PI:0),stop=s.braking;
 const lean=s.movePuck?.id==='shoulder'?Rink.dekes.lean(s):0;
 const plant=Math.max(0,i*lean),extend=Math.max(0,-i*lean);
 const push=s.drive*Math.max(0,sin(phi))*(1-Math.abs(lean))+.84*extend;
 const lift=s.drive*Math.max(0,-cos(phi))*(1-Math.abs(lean));
 const spread=state.phase==='ready'&&s.i===0?3:0;
 // Разножка на прокате, длинный толчок наружу и возврат ноги под центр тяжести.
 const lateral=i*(8.9+push*11.2-lift*3.1+stop*2.2+spread+plant*3.6)+s.lean*4;
 const forward=i*s.side*(1-s.drive)*4.65-push*(10+clamp(speed(s)/80,0,4))+lift*6+stop*i*4+plant*6;
 const bearing=s.movePuck?.id==='spin'&&!s.intent?s.face:s.course+(s.back?PI:0);
 const x=s.x+(cos(bearing)*forward-sin(bearing)*lateral)*Rink.geo.modelUnit;
 const y=s.y+(sin(bearing)*forward+cos(bearing)*lateral)*Rink.geo.modelUnit;
 const angle=bearing+i*(.21+push*.44)+s.side*stop*1.24;
 if(s.block>0&&!s.down&&!s.stun){
  const w=Rink.crease.wing(s,i),t=w.k;
  return {x:mix(x,w.x,t),y:mix(y,w.y,t),lift:lift*(1-t),angle:angle+diff(w.angle,angle)*t}
 }
 const pose=Rink.shoulder.fallPose(s);
 if(!pose)return {x,y,lift,angle};
 const {tilt:t,angle:a}=pose,u=Rink.geo.modelUnit;
 return {x:mix(x,s.x-u*(27*cos(a)+10*i*sin(a)),t),
         y:mix(y,s.y+u*(10*i*cos(a)-27*sin(a)),t),lift:lift*(1-t),
         angle:angle+diff(a+i*.51,angle)*t}

}

function cutIce(s){
 if(s.glide>0)return;
 s.glide=.042;
 if(s.down>0||speed(s)<60){s.edges=null;return}
 const now=[blade(s,-1),blade(s,1)];
 const tracks=!Rink.quality?.economy;
 if(!tracks&&!s.brake){s.edges=now;return}
 for(let i=0;i<2;i++){
  const b=now[i],a=s.edges?.[i];
  if(!a||b.lift>.52||a.lift>.52||dist(a,b)>28)continue;
  if(tracks)state.marks.push({x:b.x,y:b.y,vx:b.x-a.x,vy:b.y-a.y,life:4.2,cut:s.brake});
  if(s.brake&&state.dust.length<100){
   for(let j=0;j<3;j++){
    const off=(i?1:-1)*(24+j*18);
    state.dust.push({x:b.x,y:b.y,vx:.22*s.vx-sin(s.course)*off,vy:.22*s.vy+cos(s.course)*off-12*j,life:.17+j*.02})
   }
  }
 }
 s.edges=now;
 while(state.marks.length>540)state.marks.shift()
}

function move(s,x,y,fast,focus,brake=false){
 s.balance=Math.max(0,s.balance-3.1*dt);
 // Пока распознаётся связка, стик управляет коньками в полном объёме.
 if(s.movePuck&&!brake){
  const g=Rink.dekes.guide(s,x,y);
  if(g){x=g.x;y=g.y;brake=g.brake;fast=false}
 }
 const v=speed(s),m=clamp(hyp(x,y),0,1),charging=s.intent||s===state.user&&keys.held&&state.p.holder===s;
 let want=m>.08?Math.atan2(y,x):s.course;
 if(v>6)s.course=Math.atan2(s.vy,s.vx);
 let da=diff(want,s.course);
 let stop=m>.08&&abs(da)>2.02&&v>51;
 if(s.down>0||s.stun>0){const drag=s.down>0?.984:.976;s.vx*=drag;s.vy*=drag;s.skating=false;s.brake=false}
 else if(s.rush>0)Rink.shoulder.stride(s);
 else if(!Rink.crease.glide(s)&&!Rink.boards.glide(s)){
  const was=s.brake;s.brake=stop||brake;
  if(s.brake&&!was&&v>98){spray(s,16);if(s===state.user){playSound('brake');impact(.23)}}
  // При явной команде рывка разворачиваемся по ходу движения.
  // Сохраняем исходную амплитуду для прицела и распознавания финтов.
  const padRun=s===state.user&&!state.aiOnly&&Rink.view.device==='pad'&&keys.run&&fast&&m>.28&&!brake;
  s.back=!padRun&&!!focus&&m>.08&&abs(diff(want,angle(s,focus)))>1.91&&!s.intent;
  const boost=fast&&(m>.66||padRun)&&!s.brake&&!s.back;
  if(boost&&s.sprint===0){
   s.startBurst=.23;
   if(s===state.user){playSound('push');spray(s,5)}
  }
  s.sprint=approach(s.sprint,boost?1:0,dt*6.8);
  const tired=state.stamina?Rink.stamina.fatigue(s):0;
  const speedCap=mix(tune.speed,tune.sprint,s.sprint)*(1-tired*(.1+.09*s.sprint))*(s.skill?.speed??1)*(s.back?.78:1)*(charging?.83:1);
  let u=v;
  if(brake||stop)u=Math.max(0,v-(brake?tune.brake*(s.skill?.turn??1):985)*dt);
  else if(m<=.08)u=Math.max(0,v-(tune.drag+v*.31)*dt);
  else{
   const manual=s===state.user&&!state.aiOnly&&state.p.target!==s;
   const turnRate=(14.2-10.75*clamp(v/310,0,1)+(manual?2.45:0))*(1-s.balance*.63);
   s.course=v<54?want:turn(s.course,want,turnRate*dt*(s.skill?.turn??1));
   // Усилие сильнее в середине толчка. На прямой скорости выравниваются.
   const thrust=.89+.23*abs(sin(s.step))+(s.startBurst>0?.36:0);
   const target=speedCap*(padRun?1:m);
   u=approach(v,target*(1-.26*Math.min(1,abs(da))),dt*(v>target?487:tune.push*thrust*(1-.26*tired)*(s.skill?.accel??1)*(1-.74*s.balance)))
  }
  s.vx=u*cos(s.course);s.vy=u*sin(s.course);
  let look=m>.08?s.course:s.face;
  if(focus&&(s.back||v<42||dist(s,focus)<84||state.p.target===s&&dist(s,state.p)<135))look=angle(s,focus);
  if(s.poke>0)look=s.pokeAngle??angle(s,state.p);
  if(s.intent)look=angle(s,s.intent);
  if(state.p.target===s&&keys.queue>0&&s===state.user)look=angle(s,goal(s.t));
  s.face=turn(s.face,look,(s.intent?16:s.poke>0?18:11.5)*dt);
  s.lean=mix(s.lean,s.brake?0:clamp(da,-1,1)*u/255,dt*11);
  s.skating=m>.12&&!s.brake&&v>14;
 }
 // Остановка не обрывает фазу шага. Подтягиваем свободный конёк к опорному.
 const moving=s.skating&&s.rush<=0&&s.stun<=0&&s.down<=0;
 s.drive=mix(s.drive,moving?1:0,dt*(moving?19:10));
 s.braking=mix(s.braking,s.brake?clamp(v/126,0,1):0,dt*19);
 const oldLeg=s.pushLeg;
 s.step+=dt*(moving?6.8+v*.033:1.75);
 s.pushLeg=sin(s.step)<0?-1:1;
 if(s.pushLeg!==oldLeg&&moving&&v>119){
  if(v>211)spray(s,2);
  if(s===state.user)playSound('edge');else if(state.aiOnly&&v>150&&Rink.view?.screen==='home')Rink.audio?.ice?.('edge')
 }
 const loaded=s===state.user&&keys.held&&state.p.holder===s;
 const load=loaded?Rink.actions.shotPower():0;
 s.wind=approach(s.wind,load,dt*10);
 s.transfer=mix(s.transfer,s.drive*sin(s.step),dt*22);
 s.reachForPass=approach(s.reachForPass,state.p.target===s?1:0,dt*8);
 const lookAt=focus||state.p.holder===s&&goal(s.t)||
  (s.role==='cut'||s.role==='wing'||s.role==='point')&&state.p;
 const glanceAim=lookAt?s.face+clamp(diff(angle(s,lookAt),s.face),-.86,.86):s.face;
 s.glance=turn(s.glance,glanceAim,dt*13);
 if(s.movePuck)Rink.dekes.rotate(s);
 s.x+=s.vx*dt;s.y+=s.vy*dt;
 cutIce(s)
}

Object.assign(Rink.skating, { stickPos, spray, blade, move });
})();
