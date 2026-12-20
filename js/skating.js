// Опорная нога, ускорение, поворот, следы лезвий и физическая точка крюка.
'use strict';
(() => {
const { G, H, N, PI, abs, angle, approach, clamp, cos, diff, dist, dt, goal, hyp, impact, keys, mix, physics, playSound, sin, speed, state, tune, turn } = Rink;

function stickPos(s){
 const a=s.face;
 const carry=state.p.holder===s;
 const drag=s.intent?sin(PI*s.intent.left/s.intent.total):0;
 // На дуге шайба выходит на внешнюю сторону.
 const drawBack=Math.max(s.wind,drag);
 const stride=Math.sin(s.step)*s.drive;
 const carryWidth=23+7*sin(a)**4;
 let side=s.side*(carry?carryWidth+sin(state.age*7.7+s.i)*4.2+drawBack*6:23+sin(state.age*3+s.number)*1.3);
 side-=carry?s.lean*8:stride*4;
 if(carry&&s.deke>0){
  const t=1-s.deke/.36,burst=sin(t*PI);
  side=mix(side,s.cutSide*39,burst)
 }
 let fwd=24+(carry?6:1)+s.follow*52-18*drawBack+stride*2;
 if(s.reachForPass>.2&&!carry)fwd+=5*s.reachForPass;
 if(s.poke>0){const reach=sin(PI*s.poke/.23);fwd+=reach*26;side*=1-reach*.96}
 if(state.mode!=='free'&&!carry&&s.poke<=0&&dist(s,state.p)<66&&s.lock<=0){
  let lat=(state.p.y-s.y)*cos(a)-(state.p.x-s.x)*sin(a);
  side=mix(side,clamp(lat,-22,22),.78)
 }
 const k=s.stick;k.x=s.x+cos(a)*fwd-sin(a)*side;k.y=s.y+sin(a)*fwd+cos(a)*side;
 // Плавно выносим крюк, когда он проходит по оси корпуса. Одинаково для обеих команд.
 if(carry){
  const lateral=abs(k.x-s.x),depth=abs(k.y-s.y);
  const reach=clamp(1-(lateral/24)**2,0,1);
  k.y+=Math.sign(k.y-s.y)*reach*reach*Math.max(0,54-depth);
 }else if(state.phase==='ready'&&s.i===0){
  k.x=s.t===0?8:-8;k.y=Rink.M+(s.t===0?5:-5)
 }
 if(state.p.target===s){
  const reach=clamp(dist(s,state.p)-3,9,29),aTo=angle(s,state.p);
  const weight=clamp((120-dist(s,state.p))/62,0,1);
  k.x=mix(k.x,s.x+cos(aTo)*reach,weight);k.y=mix(k.y,s.y+sin(aTo)*reach,weight)
 }
 if(carry&&s.contact){
  const t=s.intent?.one?0:clamp((state.age-s.contact.at)/.12,0,1);
  k.x=mix(s.x+s.contact.x,k.x,t);k.y=mix(s.y+s.contact.y,k.y,t);
  if(t===1)s.contact=null
 }
 physics.wall(k,6,0);
 for(const d of [1,-1]){
  const y=d===1?G:H-G;
  if(abs(k.x)<N+4&&(k.y-y)*d<0&&(k.y-y)*d>-36){
   if((s.y-y)*d>0)k.y=y+d*(carry&&abs(k.x)<N-8.5?-3:3);else if(abs(s.x)>N)k.x=Math.sign(s.x)*(N+5);else k.y=y-d*36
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
 const push=s.drive*Math.max(0,sin(phi));
 const lift=s.drive*Math.max(0,-cos(phi));
 const spread=state.phase==='ready'&&s.i===0?3:0;
 // Разножка на прокате, длинный толчок наружу и возврат ноги под центр тяжести.
 const lateral=i*(8.9+push*11.2-lift*3.1+stop*2.2+spread)+s.lean*4;
 const forward=i*s.side*(1-s.drive)*4.65-push*(10+clamp(speed(s)/80,0,4))+lift*6+stop*i*4;
 const bearing=s.course+(s.back?PI:0);
 const x=s.x+cos(bearing)*forward-sin(bearing)*lateral;
 const y=s.y+3+Math.max(0,-sin(s.face))*3+sin(bearing)*forward*.69+cos(bearing)*lateral*.62;
 return {x,y,lift,angle:bearing+i*(.21+push*.44)+s.side*stop*1.24}
}

function cutIce(s){
 if(s.glide>0)return;
 s.glide=.042;
 if(s.down>0||speed(s)<60){s.edges=null;return}
 const now=[blade(s,-1),blade(s,1)];
 for(let i=0;i<2;i++){
  const b=now[i],a=s.edges?.[i];
  if(!a||b.lift>.52||a.lift>.52||dist(a,b)>28)continue;
  state.marks.push({x:b.x,y:b.y,vx:b.x-a.x,vy:b.y-a.y,life:4.2,cut:s.brake});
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
 const v=speed(s),m=clamp(hyp(x,y),0,1),charging=s.intent||s===state.user&&keys.held&&state.p.holder===s;
 let want=m>.08?Math.atan2(y,x):s.course;
 if(v>6)s.course=Math.atan2(s.vy,s.vx);
 let da=diff(want,s.course);
 let stop=m>.08&&abs(da)>2.02&&v>51;
 if(s.down>0||s.stun>0){const drag=s.down>0?.984:.976;s.vx*=drag;s.vy*=drag;s.skating=false;s.brake=false}
 else if(s.rush<=0){
  const was=s.brake;s.brake=stop||brake;
  if(s.brake&&!was&&v>98){spray(s,16);if(s===state.user){playSound('brake');impact(.23)}}
  s.back=!!focus&&m>.08&&abs(diff(want,angle(s,focus)))>1.91&&!s.intent;
  const boost=fast&&m>.66&&!s.brake&&!s.back;
  if(boost&&s.sprint===0){
   s.startBurst=.23;
   if(s===state.user){playSound('push');spray(s,5)}
  }
  s.sprint=approach(s.sprint,boost?1:0,dt*6.8);
  const speedCap=mix(tune.speed,tune.sprint,s.sprint)*(s.back?.78:1)*(charging?.83:1);
  let u=v;
  if(brake||stop)u=Math.max(0,v-(brake?tune.brake:985)*dt);
  else if(m<=.08)u=Math.max(0,v-(tune.drag+v*.31)*dt);
  else{
  const manual=s===state.user&&!state.aiOnly&&state.p.target!==s;
  const turnRate=14.2-10.75*clamp(v/310,0,1)+(manual?2.45:0);
   s.course=v<54?want:turn(s.course,want,turnRate*dt);
   // Усилие сильнее в середине толчка. На прямой скорости выравниваются.
   const thrust=.89+.23*abs(sin(s.step))+(s.startBurst>0?.36:0);
   u=approach(v,speedCap*m*(1-.26*Math.min(1,abs(da))),dt*(v>speedCap*m?487:tune.push*thrust))
  }
  s.vx=u*cos(s.course);s.vy=u*sin(s.course);
  let look=m>.08?s.course:s.face;
  if(focus&&(s.back||v<42||dist(s,focus)<84||state.p.target===s&&dist(s,state.p)<135))look=angle(s,focus);
  if(s.poke>0)look=angle(s,state.p);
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
  if(s===state.user)playSound('edge')
 }
 const loaded=s===state.user&&keys.held&&state.p.holder===s;
 const load=loaded?clamp((state.age-keys.start)/tune.releaseTime,0,1):0;
 s.wind=approach(s.wind,load,dt*10);
 s.transfer=mix(s.transfer,s.drive*sin(s.step),dt*22);
 s.reachForPass=approach(s.reachForPass,state.p.target===s?1:0,dt*8);
 const lookAt=focus||state.p.holder===s&&goal(s.t);
 const glanceAim=lookAt?s.face+clamp(diff(angle(s,lookAt),s.face),-.86,.86):s.face;
 s.glance=turn(s.glance,glanceAim,dt*13);
 s.x+=s.vx*dt;s.y+=s.vy*dt;
 cutIce(s)
}

Object.assign(Rink.skating, { stickPos, spray, blade, move });
})();
