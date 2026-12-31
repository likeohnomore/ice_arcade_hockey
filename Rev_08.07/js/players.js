'use strict';
Rink.players=(()=>{
 const {state,clamp,speed,sin,cos,PI,dir}=Rink;
 const {add,sub,mul,dot,length,unit,cross,dir:forward,right,at,joint,up,begin,finish,form,ball,rod,flat}=Rink.mesh;
 const c=Rink.view.c;let Y,Z,sinY,cosY;
 const white=0xf5fbff,shadow=0x9caec6,black=0x081323,carbon=0x192a3b,metal=0xa7c7dd,skin=0xe6a075;
 const kits=[
  {main:0xe32426,light:0xff4430,dark:0x9e1120,trim:0xffdf96,pants:0x142039,helmet:0xc11520},
  {main:0x0966d3,light:0x168ef2,dark:0x063c95,trim:0x65f7ee,pants:0x0b1c3b,helmet:0x08448f}
 ];
 // Упрощение выбираем по высоте модели в пикселях игрового буфера.
 // Два порога исключают мерцание при небольшом движении камеры.
 const reduced=new WeakSet(),outfits=[new WeakMap(),new WeakMap()];
 let gear=null;
 function compact(s,zoom){
  if(!Rink.quality.economy||!(zoom>0)||Rink.main.deviceTest?.current?.reference)return null;
  const px=68*zoom*Rink.view.can.height/Rink.view.optics.H;
  const wasCompact=reduced.has(s);
  if(px>(wasCompact?116:104)){
   if(wasCompact)reduced.delete(s);
   return null
  }
  if(!wasCompact)reduced.add(s);
  const k=s.replayKit??state.uniform?.sets[s.t]??kits[s.t],map=outfits[s.keeper?1:0];
  let item=map.get(k);
  if(!item){item=equipment(k,!!s.keeper);map.set(k,item)}
  return item
 }
 // Только постоянные сечения. Позу, положение лезвий и освещение вычисляем на каждом кадре.
 function equipment(k,mask){
  const shell=mask&&!k.id?white:k.helmet,w=mask?1.11:1;
  // Перенос рисунка рукава из девяти узлов в шесть с сохранением углов.
  const a=k.sleeve,sleeve=a&&[a[0],(a[1]+a[2])*.5,a[3],(a[4]+a[5])*.5,a[6],(a[7]+a[8])*.5];
  const upper=seam=>[[-.3,2.4,2.46,k.light],[-.16,4.98*w,5*w,k.yoke??k.main],[.12,5.51*w,5.15*w,k.main,seam],[.68,4.37,4.49,k.stripe??k.dark,seam],[1.12,4,4]];
  return {
   neck:[[0,5.22,4.76,k.pants],[.54,4.5,4.1,k.trim],[.71,4.5,4.1,black],[1,3.44,3.46]],
   face:[[0,2.84,3.18,mask?white:0x975042],[.31,4.3,4.8,mask?white:skin],[1,4.14,4.01]],
   cap:[[0,5.35,5.55,mask?shadow:black],[.18,5.8,6.31,shell],[.48,5.8,6.49,shell],[.72,5.26,6,shell],[.92,3.47,4.16,shell],[1,1.51,1.63]],
   thigh:[[0,5.28,6.44,k.pants],[.38,5.76,6.06,k.pants],[.72,5.27,5.53,k.id?k.trim:0x263752],[.79,5.38,5.6,k.pants],[.88,5.47,5.56]],
   shin:[[-.23,4.4,4.52,k.dark],[.03,4.99,4.91,k.main],[.24,4.65,4.87,k.second??white],[.35,4.46,4.66,k.pants],[.46,4.4,4.61,k.trim],[.52,4.24,4.5,k.main],[.89,3.55,3.72,white],[1,3.2,3.33]],
   upper:upper(sleeve),other:k.pattern==='gust'?upper(null):null,
   lower:[[-.19,3.97,4.03,k.dark],[.05,4.17,4.31,k.second??white],[.22,4.11,4.14,k.id?k.main:k.pants],[.38,4,4.08,k.trim],[.48,3.93,4,k.main],mask?[.88,3.2,3.38]:[.58,3.85,3.9]],
   glove:[[.5,4.28,4.39,k.pants],[.64,4.37,4.14,k.light],[.72,4.24,4.29,black],[1.17,4.1,3.54,carbon],[1.28,2.35,1.94]]
  }
 }
 const shoe=[[0,2.4,2,carbon],[.26,3.14,2.74,black],[.69,3.2,2.12,carbon],[1,2.58,1.7]];
 const ankleGuard=[[0,3.22,3.86,carbon],[.74,3.32,3.94,black],[1,3.42,3.63]];
 const pos=(o,x,dx,y,dy,z=0)=>[o[0]+x[0]*dx+y[0]*dy,o[1]+x[1]*dx+y[1]*dy,o[2]+x[2]*dx+y[2]*dy+z];
 const digits=['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717'];
 function printNumber(num,origin,h,v,color){
  const put=(x,y)=>pos(origin,h,x,v,y);
  const str=String(num);
  for(let i=0;i<str.length;i++){
   const rows=digits[Number(str[i])],start=i*4-(str.length*4-1)/2;
   for(let j=0;j<5;j++){
    const bits=Number(rows[j]);
    for(let n=0;n<3;n++)if(bits&(4>>n)){
     const x=start+n,y=2.5-j;
     flat(put(x,y),put(x+1.04,y),put(x+1.04,y-1.04),put(x,y-1.04),color)
    }
   }
  }
 }
 function sweater(hip,neck,side,k,number,keeper=false){
  const z=unit(sub(neck,hip)),f=unit(cross(side,z)),r=cross(z,f),w=keeper?1.18:1;
  const seam=k.seam;
  form(hip,neck,r,[
   [-.08,9.7*w,6.45,k.dark],[.01,9.45*w,6.55,k.trim,seam],[.052,9.45*w,6.5,k.second??k.pants,seam],
   [k.id ? .114 : .102,9.38*w,6.46,k.id?k.trim:white,seam],[.168,9.4*w,6.39,k.main,seam],[.25,8.94*w,6.08,k.main],
   [.36,8.6*w,6.17,k.main],[.7,9.63*w,6.72,k.band??k.main],[.87,10.6*w,6.24,k.yoke??k.dark,k.shoulder],
   [k.id ? .95 : .93,10*w,5.75,k.light,k.shoulder],[1.045,5.4,4.52]],12);
  if(gear)form(add(neck,z,-.75),add(neck,z,2.52),r,gear.neck,6);
  else form(add(neck,z,-.75),add(neck,z,2.52),r,[[0,5.13,4.65,k.pants],[.54,4.36,3.98,k.trim],[.71,4.36,3.98,black],[1,3.35,3.36]],10);
  const mid=at(hip,neck,.58);
  // Спина и грудь не должны показывать плоскую графику с изнанки.
  if((f[0]*sinY+f[1]*cosY)*Z+f[2]*Y<0){
   printNumber(number,add(mid,f,-6.84),mul(r,1.61),mul(z,1.88),k.number??white);
   return
  }
  const front=add(mid,f,6.83);
  if(k.id){
   const scale=keeper ? .76 : .675;
   const point=(x,y)=>pos(front,r,(8-x)*scale,z,(8-y)*scale);
   for(const [x,end,y,col] of Rink.crests.stamp(k))flat(point(x,y),point(end,y),point(end,y+1),point(x,y+1),col);
   return
  }
  const emblem=(x,y)=>pos(front,r,x,z,y);
  flat(emblem(-4.4,3.7),emblem(4.4,3.7),emblem(3.2,-2.1),emblem(-3.2,-2.1),white);
  flat(emblem(-3.2,-2.1),emblem(3.2,-2.1),emblem(0,-4.75),emblem(0,-4.75),white);
  const mark=add(front,f,.13),m=(x,y)=>pos(mark,r,x,z,y);
  flat(m(-3.55,3.1),m(3.55,3.1),m(2.42,-1.95),m(-2.42,-1.95),k.pants);
  flat(m(-2.42,-1.95),m(2.42,-1.95),m(0,-3.85),m(0,-3.85),k.pants);
  if(k===kits[0])for(const i of [-1,0,1])rod(add(m(i*1.7,1.45),f,.25),add(m(i*1.55,-1.4-Math.abs(i)*.45),f,.22),.48,k.trim);
  else for(const i of [-1,1])rod(add(m(2.25*i,1.3),f,.21),add(m(0,-1.55),f,.21),.68,k.trim)
 }
 function helmet(o,a,k,mask=false){
  const f=forward(a),s=right(a),p=(x,y,z)=>pos(o,s,x,f,y,z);
  const shell=mask&&!k.id?white:k.helmet;
  if(gear){
   form(p(0,1.52,-6.8),p(0,1,1.5),s,gear.face,6);
   form(p(0,0,-1.9),p(0,.15,6),s,gear.cap,8,.48);
   // Козырёк, решётка вратаря и полоса клуба остаются видимыми с обеих сторон.
   for(const i of [-1,1]){
    rod(p(i*4.86,2.76,-.8),p(4.25*i,5.63,-1.06),.83,carbon);
    rod(p(4.25*i,5.63,-1.06),p(0,6.25,-1.25),1.02,0x263953);
    if(mask)rod(p(i*3.94,5.8,-1.2),p(2.39*i,5.15,-5.3),.54,carbon)
   }
   if(mask)rod(p(-3.8,5.96,-3.46),p(3.8,5.96,-3.46),.5,carbon);
   rod(p(0,-3.5,5.48),p(0,2.23,6.04),.62,mask&&!k.id?k.main:k.trim);
   return
  }
  form(p(0,1.52,-6.8),p(0,1,1.5),s,[[0,2.75,3.1,mask?white:0x975042],[.31,4.2,4.65,mask?white:skin],[.8,4.38,4.28,skin],[1,4,3.9]],10);
  form(p(0,0,-1.9),p(0,.15,6),s,[[0,5.25,5.46,mask?shadow:black],[.18,5.71,6.2,shell],
   [.48,5.71,6.38,shell],[.72,5.16,5.89,shell],[.92,3.4,4.08,shell],[1,1.48,1.6]],12,.48);
  for(const i of [-1,1]){
   ball(p(4.5*i,0,-1.68),.98,2.49,2.72,shell,s,.09);
   rod(p(4.2*i,1.9,-2.6),p(2.3*i,4.05,-5.43),.48,black);
   rod(p(2.42*i,-2.1,5.26),p(2.42*i,.71,5.62),.44,black);
   rod(p(4.49*i,-2.84,3.42),p(4.84*i,-.37,3.65),.37,black);
   rod(p(i*4.86,2.76,-.8),p(4.25*i,5.63,-1.06),.83,carbon);
   rod(p(4.25*i,5.63,-1.06),p(0,6.25,-1.25),1.02,0x263953);
   rod(p(i*4.06,5.85,-.76),p(0,6.59,-.76),.34,0xa7e9ff);
   if(mask){
    rod(p(i*3.94,5.8,-1.2),p(2.39*i,5.15,-5.3),.45,carbon);
    rod(p(i*1.27,6.38,-1.2),p(i,5.52,-5.65),.38,carbon)
   }
  }
  if(mask)rod(p(-3.8,5.96,-3.46),p(3.8,5.96,-3.46),.42,carbon);
  else rod(p(-1.6,5,-4.53),p(1.6,5,-4.53),.43,black);
  rod(p(0,-4.48,4.76),p(0,-1.79,5.93),.58,mask&&!k.id?k.main:k.trim);
  rod(p(0,-1.79,5.93),p(0,2.23,5.91),.58,mask&&!k.id?k.main:k.trim)
 }
 function boot(o,a){
  const f=forward(a),s=right(a),p=(x,y,z)=>pos(o,s,x,f,y,z);
  rod(p(0,-4,.59),p(0,6.45,.59),.62,metal);
  for(const i of [-1,1])rod(p(0,3.8*i,1),p(0,3.8*i,2.8),.9,white);
  if(gear){
   form(p(0,-5,4.6),p(0,6.9,4),s,shoe,6,.16);
   form(p(0,-.8,4),p(0,-1.47,9.2),s,ankleGuard,6);
   return
  }
  form(p(0,-5,4.6),p(0,6.9,4),s,[[0,2.33,1.95,carbon],[.26,3.04,2.66,black],[.69,3.1,2.05,carbon],[1,2.5,1.65]],8,.16);
  form(p(0,-.8,4),p(0,-1.47,9.2),s,[[0,3.12,3.74,carbon],[.74,3.22,3.83,black],[1,3.31,3.53]],8);
  for(let i=0;i<3;i++)rod(p(-1.66,1.94+i,7.44-i*.61),p(1.66,1.94+i,7.44-i*.61),.3,shadow)
 }
 function leg(hip,foot,a,i,dir,k){
  const ankle=add(foot,up,6.8),out=right(a);
  const knee=joint(hip,ankle,15.92,15.34,add(dir,out,i*.18));
  if(gear){
   form(hip,knee,out,gear.thigh,6);form(knee,ankle,out,gear.shin,6);
   boot(foot,a);return
  }
  form(hip,knee,out,[[0,5.14,6.28,k.pants],[.38,5.58,5.9,k.pants],[.72,5.1,5.37,k.id?k.trim:0x263752],[.79,5.22,5.44,k.pants],[.88,5.31,5.4]],9);
  form(knee,ankle,out,[[-.23,4.26,4.38,k.dark],[.03,4.84,4.76,k.main],[.24,4.52,4.72,k.second??white],[.35,4.33,4.52,k.pants],[.46,4.27,4.47,k.trim],[.52,4.1,4.37,k.main],[.61,3.97,4.16,k.id?k.main:white],[.89,3.44,3.61,white],[1,3.1,3.23]],9);
  boot(foot,a)
 }
 function arm(shoulder,hand,i,f,r,k,keeper=false){
  const pole=add(add(mul(r,i),f,-.79),up,-.62);
  const elbow=joint(shoulder,hand,11.3,11.25,pole);
  if(gear){
   form(shoulder,elbow,f,i===1&&gear.other?gear.other:gear.upper,6);
   form(elbow,hand,r,gear.lower,6);
   if(!keeper)form(elbow,hand,r,gear.glove,6,.18);
   return
  }
  const w=keeper?1.11:1;
  const sleeve=k.pattern==='gust'&&i===1?null:k.sleeve;
  form(shoulder,elbow,f,[[-.3,2.33,2.4,k.light],[-.16,4.82*w,4.92*w,k.yoke??k.main],[.12,5.36*w,5*w,k.main,sleeve],[.68,4.24,4.36,k.stripe??k.dark,sleeve],[1.12,3.91,3.89]],9);
  form(elbow,hand,r,[[-.19,3.85,3.91,k.dark],[.05,4.04,4.18,k.second??white],[.22,3.98,4.02,k.id?k.main:k.pants],[.38,3.88,3.95,k.trim],[.48,3.81,3.89,k.main],[.88,3.09,3.27]],8);
  if(keeper)return;
  form(elbow,hand,r,[[.5,4.15,4.26,k.pants],[.64,4.24,4.02,k.light],[.72,4.11,4.16,black],[1.17,3.98,3.42,carbon],[1.28,2.28,1.88]],8,.18);
  const side=mul(r,i);
  for(const t of [.77,.92,1.07]){
   const o=add(at(elbow,hand,t),side,3.19);
   rod(add(o,up,-1.95),add(o,up,1.84),.69,k.dark)
  }
 }
 function stick(grip,heel,tip,k){
  const top=at(grip,heel,-.135);
  rod(top,grip,1.22,black);
  rod(grip,heel,1.12,0x142535,.95);
  rod(at(grip,heel,.45),at(grip,heel,.65),1.16,k.trim);
  rod(at(grip,heel,.65),at(grip,heel,.78),1.11,k.main);
  rod(at(grip,heel,.78),at(grip,heel,.86),1.16,white);
  form(heel,tip,up,[[0,1.77,1.52,black],[.68,1.88,1.13,0x1d2c3b],[.81,1.98,1.05,black],[1,1.62,1]],7)
 }
 function skater(s,body){
  const a=s.face,f=forward(a),r=right(a),i=s.side;
  const wind=Rink.visibleWind(s);
  const slide=s.braking,run=s.drive,rate=clamp(speed(s)/286,0,1.2),swing=s.transfer;
  const deke=Rink.dekes.lean(s);
  const shoulder=s.movePuck?.id==='shoulder'?deke:0;
  const jab=s.poke>0?sin(PI*clamp(s.poke/.23,0,1)):0;
  const weight=Math.abs(shoulder);
  const raise=Math.max(0,s.goalPose);
  const follow=clamp(s.follow/.245,0,1),check=s.rush>0?1:s.challenge?.62:0;
  const leadSide=s.rush>0?s.leadSide:-i;
  const pose=Rink.shoulder.fallPose(s);
  const fall=pose?.tilt||0;
  const pulse=s.bump?clamp(((s.replayAge??state.age)-s.bump.at)/.32,0,1):1;
  const recoil=pulse<1?sin(PI*Math.sqrt(pulse))*(1-fall):0;
  const sideKick=recoil*((s.bump?.x||0)*r[0]+(s.bump?.y||0)*r[1]);
  const push=recoil*((s.bump?.x||0)*f[0]+(s.bump?.y||0)*f[1]);
  const ready=(state.phase==='ready'||s.drawLock>0)&&!s.i?1:0;
  const pin=state.pin,press=s.replayPress??(pin&&(pin.h===body||pin.d===body)?clamp((state.age-pin.at)*12,0,1):0);
  const guard=s.shelter,block=Rink.crease.stance(s),box=s.box/.19;
  const squat=14*block+box*3+press*4+s.shield*2.7+slide*4+check*3.5+ready*3+wind*1.9+Math.abs(deke)*4.5+weight*1.9+jab*4.6+(s.stun?5:0)+s.balance*4;
  const lean=4*s.boxSide*box+s.lean*6-guard*3.1+deke*5.7+shoulder*2.7+sideKick*10+check*leadSide*2.7,shift=lean*.59-swing*2.7*(1-weight);
  const lift=sin((s.replayAge??state.age)*4.7+s.number)*.43+Math.cos(s.step*2)*run*.86;
  let hip=pos([0,5,32.45+lift],f,-4-rate*2,r,shift,-squat*.78-rate*1.9+raise*2);
  const pitch=.48+jab*.24+weight*.11+.34*block+press*.2+rate*.24+ready*.29+check*.29+push*.43+wind*.18+follow*.18-raise*.4-Math.min(s.goalPose,0)*.26;
  let chest=pos(hip,f,19.5*sin(pitch),r,lean*.71-swing*1.21,19.5*cos(pitch));
  const axisAngle=pose?.angle??a;
  const prone=forward(axisAngle),across=right(axisAngle);
  if(fall){
   hip=at(hip,add([0,0,5.6],prone,-3),fall);
   chest=at(chest,add([0,0,6.6],prone,15),fall)
  }
  const yaw=axisAngle+(s.lean*.18+i*(wind*.68-follow*.55)-leadSide*check*.67+swing*.17+deke*.53+shoulder*.24+guard*.46+sideKick*.41)*(1-fall);
  const spine=unit(sub(chest,hip)),axis=right(yaw),front=forward(yaw);
  const head=pos(chest,prone,3.85+rate*1.05+fall*3,across,0,(6.32+raise*1.5)*(1-fall)+fall*.72);
  const k=s.replayKit??state.uniform?.sets[s.t]??kits[s.t];
  for(const j of [-1,1]){
   const blade=Rink.skating.blade(s,j);
   const foot=[(blade.x-s.x)/Rink.geo.modelUnit,(blade.y-s.y)/Rink.geo.modelUnit,blade.lift*4.24];
   leg(add(hip,across,j*4.36),foot,blade.angle,j,prone,k)
  }
  sweater(hip,chest,axis,k,s.number);
  rod(chest,head,3.68,k.dark);
  helmet(head,s.glance+shoulder*.50+Rink.diff(axisAngle,s.glance)*fall,k);
  let grip=pos(chest,f,9.83-5*block+check*3.5+6*jab,r,-i*4+deke*7+guard*5+i*6*block,-10.65-4*block+wind*6+follow*7);
  const h=1.83+follow*21+(s.bladeZ||0)/Rink.geo.modelUnit;
  let tip=[(s.stick.x-s.x)/Rink.geo.modelUnit,(s.stick.y-s.y)/Rink.geo.modelUnit,h];
  const back=Rink.contacts.heel(s);
  let heel=[(back.x-s.x)/Rink.geo.modelUnit,(back.y-s.y)/Rink.geo.modelUnit,h];
  if(fall){
   grip=at(grip,pos(chest,prone,6,across,-i*16,-1),fall);
   heel=at(heel,pos(chest,prone,-28,across,i*20,-4.8),fall);
   tip=at(tip,pos(chest,prone,-34,across,i*16,-4.8),fall)
  }else if(raise){
   grip=at(grip,pos(chest,f,5,r,i*13,5),raise);
   heel=at(heel,pos(chest,f,8,r,i*22,48),raise);
   tip=at(tip,pos(chest,f,11,r,i*10,50),raise)
  }
  let lower=at(grip,heel,Math.min(.57,(15.8+wind*1.9)/Math.max(1,length(sub(grip,heel)))));
  if(jab){
   grip=at(grip,heel,jab*.21);
   lower=at(lower,pos(chest,f,-6,r,i*15,-8),jab)
  }
  if(s.movePuck?.id==='reach'&&!s.intent){
   const extend=sin(PI*clamp(s.deke/s.movePuck.span,0,1));
   grip=at(grip,heel,.19*extend);
   lower=at(lower,pos(chest,f,-6,r,i*15,-8),extend)
  }
  stick(grip,heel,tip,k);
  for(const j of [-1,1]){
   const shoulder=add(add(chest,axis,j*9.18),spine,-1.68);
   arm(shoulder,j===i?lower:grip,j,front,axis,k)
  }
 }
 function keeper(g,body){
  const d=dir(g.t),k=g.replayKit??state.uniform?.sets[g.t]??kits[g.t],a=g.body??d*PI/2;
  const f=forward(a),r=[f[1],-f[0],0],save=g.drop;
  const shift=g.lean*7+g.slide*save*4;
  const hip=[shift*.36,0,26.8-save*11.4],chest=[shift+9*f[0],9*f[1],43.32-save*13.4+sin((g.replayAge??state.age)*4)*.46];
  const holding=state.p.frozen===body;
  for(const j of [-1,1]){
   const toe=[j*d*(11.7+save*15.25+(g.slide===j*d?g.secondReach*4.6:0)),7*d,0],knee=[j*d*(7.4-save*3.26)+shift*.55,9*d,19.7-save*12.3];
   if(g.entry!==undefined){
    // На церемонии коньки и щитки разворачиваются вместе с корпусом.
    const stride=j*g.transfer;
    const foot=pos([0,0,0],r,j*(11.7+stride*3),f,7+stride*8,0);
    const leg=pos([0,0,0],r,j*7.4+shift*.55,f,9+stride*3,19.7);
    for(let i=0;i<3;i++){toe[i]=foot[i];knee[i]=leg[i]}
   }
   const ankle=add(toe,up,4.1);
   boot(toe,a-j*.88);
   rod(add(hip,r,j*5),knee,6.88,k.pants);
   const pad=add(knee,f,3.5),low=add(ankle,f,3.5);
   form(low,pad,f,[[-.14,4.24,4.92,shadow],[0,4.48,5.02,white],[.24,4.83,5.02,k.id?k.trim:shadow],[.3,4.94,5.02,white],[.74,4.94,5.02,k.id?k.main:shadow],[.8,4.98,5.02,white],[1.27,4.96,4.9]],10);
   const stripe=unit(cross(unit(sub(pad,low)),f));
   for(const n of [1,2]){
    const p=pos(low,stripe,j*(n*2-1),f,4.64),q=pos(pad,stripe,j*(n*2-1),f,4.82);
    rod(at(p,q,-.07),at(p,q,1.13),.88,n===1?k.main:k.pants)
   }
  }
  sweater(hip,chest,mul(r,-1),k,g.number||1,true);
  const head=add(add(chest,up,8),f,2);
  head[0]+=(g.eye||0)*1.12;
  helmet(head,g.glance,k,true);
  for(const j of [-1,1]){
   let hand=pos(chest,r,j*(18.5+g.reach*5.2),f,8.4,-9+(g.slide===j*d?g.reach*12:0));
   if(g.highSide===j*d&&g.handReach>0&&!holding){
    const target=[j*d*12.85+1.6*g.lean,4*d,g.handZ];
    hand=at(hand,target.map(n=>n/Rink.geo.keeperUnit),g.handReach)
   }
   if(j===1&&holding)hand=pos(chest,r,11.5,f,10,-4);
   arm(add(chest,r,j*10.4),hand,j,f,r,k,true);
   if(j===1){
    ball(hand,7.94,4.81,8.6,white,r);
    const palm=add(hand,f,3.6);
    ball(palm,5.88,2.1,5.8,holding?black:0xad8460,r);
    for(const n of [-2,0,2])rod(pos(palm,r,n,f,2,-3),pos(palm,r,n*1.8,f,1.31,4.8),.42,0x5c4235);
    if(holding){
     const radius=Rink.geo.puckR/Rink.geo.keeperUnit;
     rod(add(palm,f,2.1),add(palm,f,2.1+radius*2/3),radius,black)
    }
   }else{
    const b=Rink.goalies.blade(g);
    const tip=g.poke>0?[(b.x-g.x)/Rink.geo.keeperUnit,(b.y-g.y)/Rink.geo.keeperUnit,2]:[d*8,23*d,2];
    if(g.entry!==undefined){tip[0]=f[0]*23+r[0]*8;tip[1]=f[1]*23+r[1]*8}
    const heel=add(tip,r,-17);
    stick(hand,heel,tip,k);rod(at(hand,heel,.43),heel,2.49,white);
    form(add(hand,up,-7.7),add(hand,up,7.28),r,[[0,5.44,3.38,white],[.36,5.83,3.53,k.pants],[.53,5.76,3.62,k.main],[.65,5.87,3.62,white],[1,5.12,3]],8)
   }
  }
 }
 // Живая модель трофея, в той же системе глубины, что перчатки и свитер.
 // За точку опоры принята середина между ручками.
 function cupMesh(o,f,r,age){
  const gold=0xffbd36,honey=0xcc7422,rim=0xffed9b,whiteGold=0xfff7ce;
  const p=(x,z,y=0)=>pos(o,r,x,f,y,z);
  const tilt=.06*sin(age*3.1),top=add(p(0,12),r,tilt*10);
  form(p(0,-12),top,r,[
   [0,7.7,7.7,black],[.055,7.65,7.65,gold],[.084,7.53,7.53,0x283349],
   [.19,6.35,6.35,rim],[.218,6.15,6.15,honey],[.25,4.7,4.7,gold],
   [.29,3.8,3.8,rim],[.32,2.4,2.4,honey],[.45,2,2,gold],
   [.477,2.95,2.95,whiteGold],[.52,2.8,2.8,gold],[.576,5.6,5.6,rim],
   [.61,6.9,6.9,honey],[.69,8.52,8.52,gold],[.908,10.22,10.22,rim],
   [.948,10.41,10.41,honey],[.963,10.55,10.55,whiteGold],[1,10.88,10.88,0x9a5019],
   [1,9.7,9.7,0x99501c],[.89,8.3,8.3]],20,.96);
  for(const d of [-1,1]){
   const h=(x,z)=>p(d*x,z);
   const arc=[[9,7.7],[14,8.1],[15.4,6.6],[14.5,-3.9],[12,-5.4],[7.3,-4.6],[4,-3.4]];
   for(let j=1;j<arc.length;j++)rod(h(...arc[j-1]),h(...arc[j]),1.16,j<3?rim:gold);
   rod(h(6.6,-10.9),h(6.5,-7.9),.42,rim);
   const s=(x,z)=>p(x,z,d*(8.95+.19*(z-4)));
   for(let j=0;j<10;j++){
    const dot=n=>s(sin(n*PI/5)*(n%2?1.86:3.75),4.4+cos(n*PI/5)*(n%2?1.86:3.75));
    const a=dot(j),b=dot(j+1),mid=s(0,4.4);
    flat(mid,a,b,b,j%2?whiteGold:honey)
   }
  }
  flat(p(-3.5,-10.4,7),p(3.5,-10.4,7),p(3.5,-8,7),p(-3.5,-8,7),gold)
 }
 // Единая форма арбитра в матче, на повторе и при вручении Кубка.
 const ink=0x080f1c,snow=0xfaffff,orange=0xff590b,slate=0x192435;
 const refereeKit={helmet:ink,trim:0x606d7a};
 // Цвет задаётся каждому сектору сечения. Полосы огибают тело и сгибаются с рукавом.
 const stripes=n=>Array.from({length:n},(_,i)=>i%2?snow:ink);
 const refBack=stripes(16),refSleeve=stripes(8);
 const refJersey=[[-.05,9.2,6.1,ink],[.025,9.3,6.2,snow,null,refBack],
  [.32,8.5,5.9,snow,null,refBack],[.84,10.36,6.4,snow,null,refBack],
  [.95,10,5.7,ink],[1.05,4.7,4.36,ink],[1.13,3.8,3.61]];
 const refUpper=[[-.28,2.52,2.3,ink],[-.13,4.22,4.17,snow,null,refSleeve],
  [.26,4.49,4.36,0xff8420],[.34,4.62,4.51,orange],[.82,4.38,4.27,0xd64400],
  [.88,4.28,4.22,ink],[1.12,3.81,3.72]];
 const refLower=[[-.14,3.83,3.66,snow,null,refSleeve],[.68,3.1,3.39,ink],[.85,2.59,2.67]];
 const refHand=[[.78,1.84,1.85,skin],[.98,2.28,2.33,skin],[1.16,1.85,1.75,skin],[1.28,1.01,1.09]];
 const refThigh=[[0,4.65,5,ink],[.4,5.05,5.26,slate],[.85,4.55,4.59,ink],[1.12,4.32,4.26]];
 const refShin=[[-.14,4.34,4.42,slate],[.14,4.36,4.37,ink],[.56,4.01,4.2,slate],[.92,4.28,4.3,ink],[1.08,4.32,4.33]];
 function referee(s){
  const award=s.presenter,q=s.award,a=s.face,f=forward(a),r=right(a),compact=Rink.quality.economy&&!award;
  const bend=award?.22:s.bend,run=s.drive,time=award?s.replayAge:s.step;
  const tilt=.115+.32*run+.46*bend;
  const hip=pos([0,0,35-3.1*run-4.1*bend+.38*cos(time*2)*run],r,s.transfer*1.83,f,-1.7-run);
  const chest=pos(hip,f,19.5*sin(tilt),r,0,19.5*cos(tilt)),head=pos(chest,r,0,f,2.16+1.6*bend,6.64);
  const front=unit(cross(r,sub(chest,hip))),axis=unit(sub(chest,hip));
  const o=award?[(q.x-s.x)/Rink.geo.modelUnit,(q.y-s.y)/Rink.geo.modelUnit,q.z]:null;
  for(const j of [-1,1]){
   const blade=Rink.skating.blade(s,j),out=right(blade.angle);
   const toe=[(blade.x-s.x)/Rink.geo.modelUnit,(blade.y-s.y)/Rink.geo.modelUnit,blade.lift*4.24];
   const legTop=add(hip,r,j*4.17),ankle=add(toe,up,6.9);
   const knee=joint(legTop,ankle,15.92,15.34,add(f,r,j*.12));
   form(legTop,knee,out,refThigh,8);form(knee,ankle,out,refShin,8);boot(toe,blade.angle)
  }
  form(hip,chest,r,refJersey,16);
  const patch=(x,z,d=1)=>add(pos(chest,r,x,axis,z),front,6.47*d);
  const facing=(front[0]*sinY+front[1]*cosY)*Z+front[2]*Y;
  if(facing<0){
   flat(patch(-6,-3,-1),patch(6,-3,-1),patch(6,-12,-1),patch(-6,-12,-1),ink);
   printNumber(27,add(patch(0,-7.5,-1),front,-.18),mul(r,1.34),mul(axis,1.37),snow)
  }else{
   // Нагрудный шеврон и свисток.
   flat(patch(1.9,-3),patch(6,-3),patch(5.5,-7.22),patch(2.4,-7.22),ink);
   rod(patch(2.61,-4),patch(5.4,-4),.58,orange);
   for(const j of [-1,1])rod(patch(j*2.88,-1.1),patch(0,-9.6),.42,ink);
   rod(patch(0,-9),patch(-1.73,-10.65),1.01,carbon);
   rod(patch(-1.63,-10.59),patch(-2.51,-11.5),.79,metal)
  }
  rod(chest,head,3.38,skin);helmet(head,s.glance,refereeKit);
  for(const j of [-1,1]){
   const shoulder=pos(chest,r,j*9.15,up,-1.86);
   let hand=pos(chest,r,j*(12+run*2),f,5+run*12*sin(time)*j,-20+4*run);
   if(award)hand=at(hand,pos(o,r,j*6.4,f,-1.1,-8.4),s.grasp);
   else if(j===1){
    if(s.give>0)hand=at(hand,pos([0,0,49-7*bend],r,7.6,f,34.94),s.give);
    if(s.signal>0)hand=at(hand,pos(chest,r,11.3,f,1.8,21.64),s.signal);
    if(s.point>0)hand=at(hand,pos(chest,r,7.3,f,22,-4),s.point)
   }else if(s.whistle)hand=at(hand,pos(head,r,-1.9,f,7.7,-3.78),s.whistle);
   const elbow=joint(shoulder,hand,11.2,11.74,pos([0,0,-.8],r,j*.76,f,-.63));
   form(shoulder,elbow,f,refUpper,8);form(elbow,hand,r,refLower,8);
   form(elbow,hand,r,refHand,6);
   if(!compact)rod(add(hand,r,-j*1.73),pos(hand,r,-j*2,f,1.56,1.42),.95,skin);
   if(s.point>0&&j===1)rod(hand,add(hand,f,5*s.point),.96,skin);
   if(s.whistle>.5&&j===-1)rod(add(hand,up,1.4),pos(head,r,0,f,5.6,-4),1.09,black)
  }
  if(award&&s.carry)cupMesh(o,forward(q.angle),right(q.angle),s.replayAge)
 }
 function ceremony(s){
  const k=s.replayKit,a=s.face;
  const f=forward(a),r=right(a),q=s.award,lift=q.lift,drive=s.drive;
  const bend=drive*2.7+.55*sin(s.step*2)*drive+.35*sin(s.replayAge*3.5);
  const hip=pos([0,0,32-bend],r,2.3*s.transfer,f,-2-drive*2);
  const pitch=.2+drive*.26-lift*.13;
  const chest=pos(hip,f,19.5*sin(pitch),r,0,19.5*cos(pitch));
  const head=pos(chest,f,2.45,r,0,6.7);
  for(const j of [-1,1]){
   const blade=Rink.skating.blade(s,j);
   const toe=[(blade.x-s.x)/Rink.geo.modelUnit,(blade.y-s.y)/Rink.geo.modelUnit,blade.lift*4.24];
   leg(add(hip,r,j*4.32),toe,blade.angle,j,f,k)
  }
  sweater(hip,chest,r,k,s.number);
   // Нашивка капитана.
   const point=(x,y)=>pos(chest,r,x,f,5.52,y);
   for(const [x,y,w,h]of [[4,-1.7,3,.72],[6.18,-5,.82,3.3],[4,-5,3,.72]])
    flat(point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h),k.number??white)
  rod(chest,head,3.8,k.dark);helmet(head,s.glance,k);
  const u=Rink.geo.modelUnit,o=[(q.x-s.x)/u,(q.y-s.y)/u,q.z];
  for(const j of [-1,1]){
   const shoulder=pos(chest,r,j*9.3,up,-1.4+lift*2.9);
   const low=pos(chest,r,j*13.8,f,7.3+drive*6*sin(s.step)*j,-18);
   const grip=pos(o,right(q.angle),j*13.65,up,-4);
   arm(shoulder,at(low,grip,s.grasp),j,f,r,k)
  }
  if(s.carry)cupMesh(o,forward(q.angle),right(q.angle),s.replayAge)
 }
 function draw(s,model=s,origin,zoom){
  ({Y,Z,sinY,cosY}=Rink.view.optics);
  gear=s.presenter||s.referee?null:compact(s,zoom);
  if(gear)Rink.renderer.stats.compactModels++;
  begin(Rink.view.optics,origin,zoom);
  if(s.referee||s.presenter)referee(model);else if(s.award)ceremony(model);else if(s.keeper)keeper(model,s);else skater(model,s);
  finish(c,0,0)
 }
 // Обе фигуры попадают в один буфер глубины. Опорная нога остаётся на льду,
 // при сближении корпус поворачивается, свободная нога уходит для страховки.
 const sideView={Y:.295,Z:Math.sqrt(1-.295*.295),sinY:0,cosY:1,qx:0,qy:0,qz:0,clipLocal:999};
 function confrontation(ctx,ids,poses,intervention){
  ({Y,Z,sinY,cosY}=sideView);
  gear=null;begin(sideView);
  for(const [t,p] of poses.entries()){
   const d=t?-1:1,k=kits[t],a=(t?PI:0)+d*.22,f=forward(a),r=right(a);
   const {strike,block,grab,recoil,step,breathe,rest}=p;
   const reach=Math.max(strike,grab),handSide=d;
   const base=[-d*(23+rest*8),0,0],pivot=add(base,f,step*2.7-recoil*2.5);
   const hip=add(add(pivot,f,-1.7),up,32.4-block*3-grab*2+breathe*.85);
   const yaw=a+d*(.25-strike*.91-grab*.4+recoil*.53),axis=right(yaw),front=forward(yaw);
   const pitch=.25+reach*.28-recoil*.5+block*.15-rest*.16;
   const chest=pos(hip,f,19.5*sin(pitch),r,0,19.5*cos(pitch));
   const head=pos(chest,f,2.4+block-recoil*2,r,0,6.6);
   for(const j of [-1,1]){
    const lead=j===handSide;
    const foot=pos(base,f,lead?8.5+step*4:-11-recoil*4,r,j*7.7,lead?step*1.35:0);
    leg(add(hip,r,j*4.2),foot,a+j*.24,j,f,k)
   }
   sweater(hip,chest,axis,k,ids[t]);rod(chest,head,3.8,k.dark);
   helmet(head,a-d*recoil*.45,k);
   for(const j of [-1,1]){
    const shoulder=pos(chest,axis,j*9.15,up,-1.6);
    const lead=j===handSide;
    const guard=pos(chest,f,lead?12:9,r,j*6.8,(lead?-.5:2)+block*5.2-rest*15+breathe);
    const extended=pos(shoulder,f,20.2,r,-j*3.2,grab?-4:3.3);
    const hand=at(guard,extended,lead?reach:grab*.88);
    arm(shoulder,hand,j,front,axis,k)
   }
  }
  if(intervention){
   // Посередине остаётся место для партнёра или арбитра, руки разведены в стороны.
   const ref=intervention==='ref',f=forward(PI/2),axis=right(PI/2);
   const k=ref?{main:white,dark:carbon,light:0xff7926,pants:black,trim:black,helmet:black}:kits[0];
   const hip=[0,3,32],chest=[0,5,51],head=[0,6,57.4];
   for(const j of [-1,1]){
    leg(add(hip,axis,j*4.2),[-j*11,3+j*5,0],PI/2+j*.25,j,f,k);
    arm(pos(chest,axis,j*9,up,-1),[-j*25,1,44],j,f,axis,k)
   }
   if(ref){
    form(hip,chest,axis,[[0,9.3,6.6,carbon],[.11,9.18,6.63,white],[.88,10.6,6.7,black],[1,6.4,4.1]],12);
    for(const i of [-6,-2,2,6]){
     const y=6.9-.04*i*i;
     rod(pos(hip,f,y,axis,i,2),pos(chest,f,y,axis,i,-2.5),.95,black)
    }
   }else sweater(hip,chest,axis,k,intervention);
   rod(chest,head,3.8,k.dark);helmet(head,PI/2+.24,k)
  }
  finish(ctx,0,0)
 }
 return {draw,confrontation}
})();
