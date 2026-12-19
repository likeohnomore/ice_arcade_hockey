// Процедурная анимация в координатах площадки. Здесь нет изменений физики.
'use strict';
(() => {
const { PI, TAU, angle, arena, clamp, cos, dir, hyp, keys, mix, sin, speed, state, tune } = Rink;
const { c } = Rink.view;

const ink='#07192e', trim='#b4cfe4', snow='#f9ffff';
function puckDraw(){
 if(state.mode==='free'||state.p.frozen)return;
 if((state.p.shot||state.p.target)&&state.p.trail.length>0){
  let a=state.p.trail[0];
  for(let i=1;i<=state.p.trail.length;i++){
   const b=state.p.trail[i]||state.p, k=i/state.p.trail.length;
   c.globalAlpha=k*(state.p.shot?.52:.32);
   arena.line(a.x,a.y,b.x,b.y,'#183b62',.9+3.4*k);
   a=b
  }
  c.globalAlpha=1
 }
 arena.oval(state.p.x+1,state.p.y+2,8.1,5.6,'#06162b55');
 arena.oval(state.p.x,state.p.y,6.6,5.8,'#060e1a',snow,1.35);
 arena.oval(state.p.x,state.p.y-1.6,5.8,4.1,'#203049');
 arena.line(state.p.x-3,state.p.y-3,state.p.x+.45,state.p.y-3,'#67829e',1.2)
}

function between(a,b,u){return [mix(a[0],b[0],u),mix(a[1],b[1],u)]}
function rod(a,b,d,color,edge=1.4){
 if(edge>0)arena.line(...a,...b,ink,d+edge*2);
 arena.line(...a,...b,color,d)
}

function helmet(at,a,t,mask=false){
 const u=cos(a),v=sin(a),kit=arena.kits[t],crown=mask?snow:kit[0];
 c.save();c.translate(...at);
 // Шлем, подбородок и визор имеют разную форму в фас и со спины.
 arena.oval(.4,1,8.35,7.9,ink);
 if(v>-.58){
  c.save();c.translate(3.55*u,3.8+1.6*v);
  arena.oval(0,0,5.95,5.7,mask?'#ceddeb':'#f5b27d',ink,1.35);
  arena.oval(.4,2.7,4.65,2.55,mask?snow:'#bf7153');
  arena.line(-4,.2,4,.2,ink,3.25);
  arena.line(-2.8,-.25,1.1,-.25,'#9bdefb',1.15);
  if(mask){for(const x of [-3,0,3])arena.line(x,-1,x*.7,4,ink,.88);arena.line(-4,2,4,2,ink,1)}
  else arena.line(0,4,2.3*u,4,ink,.8);
  c.restore()
 }
 const y=-1.85-v*1.1;
 arena.oval(-.45,y,7.5,6.38,mask?'#a1bdd4':kit[1],ink,1.15);
 arena.oval(-.85,y-1.35,6.6,4.95,crown);
 c.save();c.translate(-.3,y-1.25);c.rotate(a);
 arena.line(-5.4,0,4.2,0,mask?kit[0]:kit[3],2.7);
 for(const side of [-1,1]){
  arena.line(-3,side*3.1,-.4,side*3.3,ink,1);
  arena.line(1.7,side*3,3,side*2.7,ink,.9)
 }
 c.restore();
 arena.oval(-3.7,y-3.1,2.7,1.23,'#ffffff8d','','',-.38);
 c.restore()
}

function glove(at,k,angle){
 c.save();c.translate(...at);c.rotate(angle);
 arena.rounded(-5.1,-4.5,10,9,3.2,ink,ink,1.05);
 arena.rounded(-3.9,-3.6,6.7,5.9,1.6,k[0]);
 arena.line(-2.9,-2.5,1.8,-2.5,k[2],1.4);
 arena.line(-.7,-2.7,-.7,1.1,ink,.96);arena.line(3,-2.75,3,2,k[3],1.3);
 c.restore()
}

function skate(pos,heading,side){
 c.save();c.translate(...pos);c.rotate(heading);
 // Лезвие с раздельными стойками и светлой кромкой.
 const edge=cos(heading)>0?1:-1;
 arena.line(-4.9,edge*2.8,6.6,edge*2.8,'#49647b',2.4);
 arena.line(-4.8,edge*2.6,6.8,edge*2.6,'#f3ffff',1.22);
 arena.rounded(-5,-3.7,12,6.9,2.3,ink,ink,.95);
 arena.line(-3.55,-side*1.6,.6,-side*1.9,'#51647c',1.7);
 for(let i=0;i<2;i++)arena.line(1.2+2*i,-1,1.2+2*i,1,trim,1);
 c.restore()
}

function marker(s){
 if(s!==state.user||state.aiOnly||state.phase==='goal')return;
 const owns=state.p.holder===s;
 const danger=state.p.rebound>0&&state.p.attackSide===0;
 const color=danger?'#e67511':owns?'#dd3a24':'#00896e';
 arena.oval(s.x,s.y+3,22.8,12.3,'#34608913',snow,4);
 arena.oval(s.x,s.y+3,22.8,12.3,'',color,2.25);
 arena.shape([[s.x-6,s.y+27],[s.x+6,s.y+27],[s.x,s.y+19]],color,snow,1.7);
 if(keys.held&&owns){
  c.beginPath();c.ellipse(s.x,s.y+3,24.8,14.4,0,-PI/2,-PI/2+TAU*clamp((state.age-keys.start)/tune.releaseTime,0,1));
  c.strokeStyle='#ffae13';c.lineWidth=3.1;c.stroke()
 }
}
// Таз следует движению, плечи разворачиваются за броском, голова следит за шайбой.
function drawSkater(s){
 const k=arena.kits[s.t],v=clamp(speed(s)/280,0,1.2);
 const a=s.face,u=cos(a),q=sin(a),side=s.side;
 const beat=state.age*3.8+s.number*1.7,breath=sin(beat),sway=cos(beat*.52);
 const wave=s.transfer,stop=s.braking,bank=s.lean;
 const faceOff=state.phase==='ready'&&s.i===0?1:0;
 const brace=s.challenge?clamp(1-(s.challenge.at-state.age)/.125,0,1):s.rush>0?1:0;
 const cheer=Math.max(0,s.goalPose),slump=Math.max(0,-s.goalPose);
 const recoil=clamp(s.follow/.245,0,1),wind=Math.max(s.wind,s.intent?sin(PI*s.intent.left/s.intent.total):0);
 const low=stop*5+v*2.8+wind*3+slump*5+(s.stun>0?6:0)+s.impactTime*10+brace*6+faceOff*4;
 const base=s.y+3+Math.max(0,-q)*3;
 const lat=bank*7-wave*3+1.2*sway+2.8*side*faceOff;
 const bob=breath*.86+Math.abs(wave)*2.1-cheer*(2+sin(state.age*14)*2.6);
 const tilt=4+v*6+recoil*4+slump*3+wind*1.6-cheer*4+faceOff*3;
 const hip=[s.x-q*lat*.34-u*2.35,base-14.4+low*.37+bob*.45+u*lat*.36];
 const chest=[s.x+u*tilt-q*lat,base-27.5+q*tilt*.55+low*.78+bob+u*lat*.42];
 const head=[chest[0]+u*(3.25+3*v)-q*bank*1.8,chest[1]-10.2+q*2.8+low*.2];
 const yaw=a+side*(wind*.68-recoil*.54+wave*.15+stop*.47+brace*.85)+bank*.28;
 const across=[-sin(yaw),cos(yaw)*.65];
 const shoulder=i=>[chest[0]+across[0]*i*9.7,chest[1]+(across[1]+bank*.21+wave*.09)*i*9.7+1];
 const back=q<-.27, far=cos(yaw)>=0?-1:1;
 const span=[s.stick.x,s.stick.y];
 if(state.p.holder===s){
  const gapHead=hyp(head[0]-state.p.x,head[1]-state.p.y);
  if(gapHead<17){
   const push=Math.min(5,17-gapHead);
   head[0]+=(head[0]-state.p.x)*push/(gapHead||1);
   head[1]+=(head[1]-state.p.y)*push/(gapHead||1);
   chest[0]+=(head[0]-state.p.x)*push*.023;
   chest[1]+=(head[1]-state.p.y)*push*.018;
  }
 }
 const grip=[chest[0]+u*4+q*side*3,chest[1]+7+q*2-6*wind-8*recoil];
 const heel=[span[0]-q*side*12-u*7,span[1]+u*side*12-q*7];
 if(!cheer&&recoil>.02){heel[1]-=recoil*12;span[1]-=recoil*12}
 if(cheer>0){
  const reach=24+sin(state.age*12)*3;
  grip[0]=mix(grip[0],chest[0]+side*15,cheer);grip[1]-=cheer*18;
  heel[0]=mix(heel[0],chest[0]+side*reach,cheer);
  heel[1]=mix(heel[1],chest[1]-44,cheer);
  span[0]=mix(span[0],heel[0]-side*11,cheer);span[1]=mix(span[1],heel[1]-2,cheer)
 }
 const shaftLength=hyp(heel[0]-grip[0],heel[1]-grip[1]);
 const lower=between(grip,heel,Math.min(.5,(15+3*s.reachForPass+2*wind)/Math.max(1,shaftLength)));
 c.save();c.lineCap='round';c.lineJoin='round';
 arena.oval(s.x+2,base+1,19+v*3,8.2,'#1745702e');
 arena.oval(s.x,base+1,13,5.5,'#16416421');
 marker(s);
 if(s.down>0){
  const dx=cos(s.course),dy=sin(s.course);
  const point=(f,r=0)=>[s.x+dx*f-dy*r,s.y+dy*f+dx*r-3];
  for(const i of [-1,1]){
   rod(point(-4,i*3),point(-19,i*7),6,snow);
   skate(point(-21,i*7),s.course+.5*i,i);
   rod(point(7,i*4),point(14,i*13),6,k[0])
  }
  rod(point(-4),point(10),15,k[0]);helmet(point(14),a,s.t);
  arena.line(...point(9,12),...point(-18,20),ink,2.45);c.restore();return
 }
 function leg(i){
  // Толчок и возврат ноги смещены по фазе. Под опорной ногой сгибается колено.
  const blade=Rink.skating.blade(s,i);
  const foot=[blade.x,blade.y-3*blade.lift];
  const knee=[mix(hip[0],foot[0],.48)+u*(6+4*stop)-q*i*2.8,mix(hip[1],foot[1],.46)+q*3-2+stop];
  rod(hip,knee,8.2,'#142d4b');
  rod(knee,foot,6.25,snow);
  rod(knee,between(knee,foot,.32),6.4,k[0],0);
  rod(between(knee,foot,.47),between(knee,foot,.56),5.9,k[1],0);
  skate(foot,blade.angle,i)
 }
 function shaft(){
  const knob=between(grip,heel,-.22);
  rod(knob,heel,2.85,ink,0);
  rod(between(knob,heel,.16),between(knob,heel,.79),1.25,'#ac815a',0);
  rod(heel,span,4.25,ink,0);
  rod(between(heel,span,.17),between(heel,span,.59),1.55,'#8ca2ac',0)
 }
 function sleeve(i){
  const anchor=shoulder(i), hand=i===side?lower:grip;
  const elbow=between(anchor,hand,.46);
  elbow[0]+=-q*i*(6+wind*3.4)-u*(3+wind*5);
  elbow[1]+=u*i*3+4.5-wind*2;
  rod(anchor,elbow,7.85,k[0]);rod(elbow,hand,6,k[1]);
  rod(between(anchor,elbow,.44),between(anchor,elbow,.64),7.6,k[3],0);
  rod(between(elbow,hand,.25),between(elbow,hand,.58),5.55,k[0],0);
  glove(hand,k,angle({x:elbow[0],y:elbow[1]},{x:hand[0],y:hand[1]}))
 }
 leg(far);leg(-far);
 if(back)shaft();
 sleeve(back?-side:far);
 rod([hip[0]-3,hip[1]+1],[hip[0]+3,hip[1]+1],10,'#172a46');
 const waist=between(hip,chest,.2);
 rod(waist,chest,16.9,k[1]);
 rod(shoulder(1),shoulder(-1),10.85,k[0]);
 rod([waist[0]-1.5,waist[1]],[chest[0]-1.4,chest[1]],13.3,k[0],0);
 c.save();c.translate(waist[0],waist[1]);c.rotate(bank*.32-u*.28+wave*.075);
 arena.line(-7,.3,7,.3,k[3],2.6);arena.line(-7,2.1,7,2.1,ink,1.25);c.restore();
 if(back){
  c.save();c.translate(chest[0],chest[1]+4);c.rotate(bank*.2-u*.2);
  arena.label(String(s.number),0,0,9.7,snow,k[4]);c.restore()
 }else if(q>.38){
  const x=chest[0],y=chest[1]+3;
  arena.shape([[x-5,y-3],[x+5,y-3],[x+4,y+2],[x,y+5],[x-4,y+2]],ink,k[3],1);
  arena.line(x-2,y-1,x,y+1,k[3],1.5);arena.line(x,y+1,x+2,y-1,k[3],1.5)
 }
 if(!back)shaft();
 sleeve(back?side:-far);
 if(!back){glove(grip,k,a);glove(lower,k,a)}
 helmet(head,s.glance+sway*.11,s.t);
 c.restore()
}

function drawGoalie(g){
 const d=dir(g.t),k=arena.kits[g.t],low=g.drop,shift=5*g.lean+g.slide*low*3;
 const lift=-22+low*9+sin(state.age*4)*.75;
 const hold=state.p.frozen===g;
 c.save();c.translate(g.x,g.y);
 c.lineCap=c.lineJoin='round';
 arena.oval(0,6,23+low*7,8,'#143c6044');
 for(const i of [-1,1]){
  const toe=i*(10+low*14);
  skate([toe,8],i>0?.31:PI-.31,i);
  const a=[i*6+shift*.3,-7],b=[toe,7];
  rod(a,b,11.8,snow);
  rod([a[0]-i*4,a[1]],[b[0]-i*4,b[1]],2.4,k[0],0);
  for(const u of [.25,.52,.78]){
   const [x,y]=between(a,b,u);
   arena.line(x-3,y,x+3,y,'#85a1ba',1.25)
  }
 }
 rod([0,-6],[shift,lift],21,k[0]);arena.line(-9,-5,9,-5,k[3],2.7);
 rod([shift-10,lift+2],[shift+10,lift+2],10,k[0]);
 if(d<0)arena.label('1',shift,lift+5,10,snow,ink);
 for(const i of [-1,1]){
  const hand=hold&&i===d?[d*13,lift+5]:[shift+i*(18+low*3+g.reach*4),lift+10-(i===g.slide?g.reach*9:0)];
  rod([shift+i*10,lift+3],hand,8.5,k[1]);
  if(i===d){
   arena.oval(...hand,7.65,7.13,'#fff0ce',ink,1.8);
   for(let j=-1;j<2;j++)arena.line(hand[0]-i*4,hand[1]+4,hand[0]+j*4,hand[1]-3,'#9b795a',1)
   if(hold)arena.oval(...hand,5.2,4.4,ink,snow,1);
  }else{
   const base=d>0?[-i*3,11]:[i*28,-31];
   const tip=Rink.goalies.blade(g);
   const end=g.poke>0?[tip.x-g.x,tip.y-g.y]:d>0?[-i*16,11]:[i*15,-34];
   const heel=g.poke>0?[end[0]+i*10,end[1]-d*4]:base;
   rod(hand,heel,3.8,ink,0);rod(heel,end,4.7,ink,0);
   arena.rounded(hand[0]-5.5,hand[1]-6,11,13,2.1,snow,ink,1.6);
   arena.line(hand[0]-3,hand[1]+2.5,hand[0]+3,hand[1]+2.5,k[0],2.2)
  }
 }
 helmet([shift,lift-9],g.glance,g.t,true);
 c.restore()
}

Object.assign(Rink.actors, { puckDraw, between, rod, helmet, glove, skate, marker, drawSkater, drawGoalie });
})();
