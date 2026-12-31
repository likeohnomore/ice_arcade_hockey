'use strict';
// Костюм с отдельным подолом, мягкие сочленения, помпоны и волосы в той же проекции, что игроки.
(()=>{
 const g=Rink,{view,mesh,iceShow:show,kits}=g;
 const {PI,cos,sin,abs,max,min,sqrt}=Math;
 const {add,sub,mul,at,up,unit,dir,right,form,ball,rod,flat,begin,finish,joint}=mesh;
 const ink=0x121a2d,paper=0xfffcf4,steel=0x9cbdce,ice=0xe5f7ff;
 const palettes=[
  [0xd28a5d,0x391b22,0x81402d,1.005],
  [0x99533c,0x201526,0x473046,.983],
  [0xffc299,0x91341c,0xe37236,1.018],
  [0xf8af7b,0xbd6b27,0xffdb75,1],
  [0xe8a274,0x3c1a17,0x7d3523,.97]
 ];
 const foil=Array.from({length:44},(_,j)=>{
  const z=(j+.5)/22-1,r=sqrt(1-z*z),phi=j*2.399963;
  return {x:r*cos(phi),y:r*sin(phi),z,tip:5.7+1.23*sin(j*77.1)}
 });
 const chevron=Array.from({length:16},(_,i)=>1.5-2.85*abs(sin(i*PI/8))**3);
 const flute=Array.from({length:24},(_,i)=>.42*cos(i*PI)+.37*sin(i*PI/6));
 function pom(o,r,m,d,palette,lite){
  const turn=.32*m.b*d+.35*sin(2*PI*m.b+d),a=sin(turn),b=cos(turn);
  ball(o,5.25,5.06,5.25,palette[0],r,.48);
  const limit=lite?22:44;
  for(let j=0;j<limit;j++){
   const k=lite?j*2:j,{x,y,z,tip}=foil[k];
   const ray=[x*b-y*a,y*b+x*a,z],col=palette[(j*3+d+10)%8],t=add(o,ray,tip+.38*sin(PI*m.b*2+j));
   const w=lite?1.7:1.28;
   form(at(o,t,.47),t,up,[[0,w,w,col],[.81,w*.86,w*.75,col],[1,w*.26,.32]],4,.93)
  }
 }
 function skate(toe,a,r,tip,detail){
  const axis=dir(a),t=(y,z)=>add(add(toe,axis,y),up,z+y*tip);
  rod(t(-3.2,.36),t(5.2,.36),.41,ink);
  rod(t(5.2,.36),t(5.8,1.12),.34,steel);
  for(const i of [-2,3.2])rod(t(i,.7),t(i,2.38),.5,steel);
  form(t(-3,2),t(5.61,1.94),up,[[0,.61,1.85,ink],[.5,.4,2.06,ink],[1,.36,1.32]],7);
  form(t(-3,3.42),t(5.85,3.05),up,[[0,1.65,1.9,ice],[.39,2.26,2.16,paper],[.79,1.39,2,paper],[1,.8,1.39]],9,.23);
  form(t(0,3.27),t(-.72,8.35),r,[[0,2.18,2.86,paper],[.77,2.35,2.65,steel],[.84,2.36,2.67,paper],[1,2.34,2.5]],9);
  if(detail)for(let i=0;i<3;i++)rod(add(t(2.46-.31*i,4.48+.92*i),r,-1.47),add(t(2.46-.31*i,4.48+.92*i),r,1.47),.17,0x7d95a6)
 }
 function face(m,top,yaw,n,skin,hair,sheen,kit,detail){
  const a=yaw+m.gaze,f=dir(a),r=right(a-PI);
  const neck=add(add(top,f,1.4),up,2.85);
  const o=add(add(neck,f,1.48+m.ride),up,5.8-.8*m.ride);
  // Слегка поднятый подбородок при взгляде с верхнего яруса.
  const pitch=.09+.26*view.optics.Y-.14*m.dip-.08*m.ride;
  const pt=(x,y,z)=>add(add(add(o,r,x),f,y*cos(pitch)-z*sin(pitch)),up,z*cos(pitch)+y*sin(pitch)+x*.042*m.tilt);
  rod(top,neck,2.75,kit.main);rod(neck,o,2.08,skin);
  form(pt(0,.35,-5.27),pt(0,0,4.66),r,[[0,1.72,2.57,skin],[.14,3.26,3.93,skin],[.4,4.37,4.7,skin],[.77,4.51,4.8,skin],[1,2.67,3.47]],14,.06);
  ball(pt(0,-1.8,.84),5.24,4.73,5.82,hair,r,.12);
  ball(pt(0,-.17,3.32),5.01,4.94,3.46,hair,r,.2);
  const part=n%2?-1:1;
  for(const d of [-1,1]){
   const h=d*part>0?1:0;
   rod(pt(d*3.86,1.67,3.4),pt(d*4.64,.2,-2.62),1.46,hair,.64);
   rod(pt(d*1.94,3.56,3.77+h*.34),pt(d*4.2,2.28,1.28+h),1.45,hair,.63);
   if(detail){
    rod(pt(d*1.04,3.52,4.74),pt(d*3.99,2.88,2.49+h),.48,sheen,.23);
    ball(pt(4.53*d,.26,-1.2),.54,.79,1.18,skin,r);
    ball(pt(4.74*d,.56,-2.13),.44,.52,.52,kit.trim,r,.42);
    rod(pt(d*1.04,4.6,.81),pt(d*2.56,3.88,1.07),.19,hair)
   }
   const blink=abs(sin((m.b+n*.55)*.469))<.037;
   ball(pt(1.81*d,4.42,-.45),.51,.39,blink?.17:.83,ink,r);
   if(detail&&!blink)ball(pt(1.77*d,4.77,-.12),.16,.16,.22,paper,r);
   rod(pt(d*1.15,4.21,-2.3),pt(0,4.23,-2.82),.32,0x8a2633)
  }
  if(detail)rod(pt(-.75,4.43,-2.27),pt(.75,4.43,-2.27),.21,paper);
  const tie=pt(0,-4.05,4.46),length=[.85,1.04,1.22,1.1,.94][n];
  ball(tie,2.65,2.73,2.49,kit.trim,r,.22);
  // У хвоста отдельные точки с запаздыванием. Кончик отлетает на вращении.
  const swing=m.hairWind+part*3.2,whip=sin(PI*m.b-.65);
  const arc=pt(.42*swing,-8.25,6.42+.55*whip);
  const mid=pt(swing,-11.3-m.ride*2,3.3+1.15*whip+.66*m.beat);
  const tip=pt(1.37*swing+part*1.8,-11.7-length*3-2*m.ride,-3.56*length+1.46*whip+2.25*m.ride);
  const end=pt(1.5*swing+part*3.5,-10.9-length*5-m.ride*2,-4.87*length+1.67*whip+2.25*m.ride);
  const nodes=[tie,arc,mid,tip,end],ws=[1.86,3.25,2.8,1.7,.32];
  for(let j=0;j<4;j++){
   rod(nodes[j],nodes[j+1],ws[j],hair,ws[j+1]);
   if(detail)rod(add(nodes[j],r,ws[j]*.93),add(nodes[j+1],r,ws[j+1]*.93),ws[j]*.2,sheen,ws[j+1]*.23)
  }
  if(detail)ball(arc,3.17,3.3,3.16,hair,r,.19)
 }
 function draw(m,model,origin,z){
  begin(view.optics,origin,z);
  const n=m.performer,kit=show.uniform,base=kit.main,white=kit.second,gold=kit.trim,navy=kit.pants;
  const [skin,hair,sheen,height]=palettes[n],a=m.face,f=dir(a),r=right(a-PI);
  const detail=z*view.can.height/view.optics.H>1.08&&!g.quality.economy;
  const lite=g.quality.economy||z*view.can.height/view.optics.H<.64;
  const lift=7.1*m.jump,P=(x,y,h)=>add(add([0,0,h+lift],r,x),f,y);
  const hipH=35.8*height-m.bend;
  const hip=P(m.sway,0,hipH);
  for(const d of [-1,1]){
   const push=max(0,d*m.drive)*m.ride,free=max(0,d*m.free);
   const kick=max(0,d*m.leg)*m.kick;
   const rear=push*11+free*(12+4*m.pirouette);
   const tuck=abs(m.free),side=4.46+push*7.7+free*8.6+kick*14.64+2*m.dip-2.4*tuck;
   const toe=P(d*side,2.44-rear+kick*11.83+m.jump*3.5*d,4.6*push+(3.36+13.8*m.pirouette)*free+9.64*kick);
   const ankle=add(toe,up,4.95),socket=add(hip,r,d*3.24);
   const knee=joint(socket,ankle,15.92*height,15.6*height,add(f,r,d*.32));
   form(socket,knee,r,[[-.02,3.92,3.68,navy],[.29,3.52,3.51,navy],[.81,2.43,2.62,navy],[1.09,2.13,2.3]],9,.07);
   form(knee,ankle,r,[[-.1,2.23,2.26,navy],[.31,2.53,2.46,navy],[.48,2.34,2.37,white],[.55,2.28,2.35,gold],[.6,2.23,2.27,base],[.77,1.97,1.98,paper],[1,1.87,1.96]],9);
   skate(toe,a-d*(.18+.41*push+.36*free),r,-.37*free-.12*push+.14*kick,detail)
  }
  const yaw=a+m.twist,F=dir(yaw),R=right(yaw-PI);
  const top=P(m.sway*.5+m.tilt,2.47+5.33*m.ride+3.46*m.dip,hipH+17.26*height-1.6*m.ride-m.dip);
  const spine=unit(sub(top,hip)),bod=at(hip,top,.34);
  form(hip,top,R,[[-.06,7.63,4.7,navy],[.23,5.81,4.01,base],[.42,5.65,4.06,base],[.58,6.56,4.51,gold,chevron],[.65,7.16,4.89,white,chevron],[.78,7.7,4.96,base,chevron],[.96,8.24,4.28,base],[1,7.6,4.03,white],[1.086,3.15,2.96,base],[1.16,2.55,2.57]],16,.14);
  const flare=1.98*m.pirouette+1.22*m.jump;
  const hem=add(add(add(hip,up,-7.12+flare),r,-.56*m.sway),f,-.5*m.ride);
  form(hem,bod,r,[[0,11.98+flare,9.97+flare,white,flute],[.068,11.81+flare,9.87+flare,gold,flute],[.157,11.58+flare,9.6+flare,base,flute],[.71,7.46,5.57,base],[.84,6.7,4.84,white],[.945,6.43,4.57,gold],[1,6.16,4.56]],24,.13);
  if(detail){
   const o=add(at(hip,top,.753),F,5.06);
   const logo=(x,y)=>add(add(o,R,(x-8)*.325),spine,(8-y)*.318);
   for(const [x,x1,y,color]of g.crests.stamp(kit))flat(logo(x,y),logo(x1,y),logo(x1,y+1),logo(x,y+1),color)
  }
  const colors=show.palette;
  for(const d of [-1,1]){
   const alpha=(d<0?m.angleL:m.angleR)+.048*m.beat;
   const sh=add(add(top,R,d*6.86),up,-.5+d*.33*m.tilt);
   const forward=2.03+6.6*m.dip+4.3*m.twirl-6.4*m.drive*d*m.ride;
   const reach=sqrt(max(30,(21.63*m.reach)**2-forward**2));
   const hand=add(add(add(sh,R,d*reach*cos(alpha)),up,reach*sin(alpha)),F,forward);
   const elbow=joint(sh,hand,10.98,11.06,add(add([0,0,-1],F,-.7),R,d*.45));
   form(sh,elbow,F,[[-.24,1.28,1.4,base],[-.074,3.03,2.99,base],[.33,2.61,2.64,gold],[.395,2.59,2.62,white],[.53,2.42,2.42,base],[1.1,1.97,2.02]],9);
   form(elbow,hand,F,[[-.13,1.86,1.87,base],[.23,2.17,2.19,base],[.57,1.9,1.93,white],[.66,1.8,1.81,gold],[.74,1.77,1.78,navy],[1,1.51,1.55]],8);
   pom(hand,R,m,d,colors,lite)
  }
  face(m,top,yaw,n,skin,hair,sheen,kit,detail);
  finish(view.c,0,0)
 }
 show.draw=draw;
})();
