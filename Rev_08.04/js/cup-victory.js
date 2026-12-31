// Матч и дерево Кубка уже завершены. Сцена читает только снимок состава и результат пары.
'use strict';
Rink.cupVictory=(()=>{
 const {iceShow:ice,geo:{FT,modelUnit},scene,view:{c},clamp,mix}=Rink;
 const {ramp,windowed,world,pool,beam}=ice;
 const {PI,sin,cos,min,max,hypot,atan2}=Math;
 const lapStart=8,lapTime=14,finish=lapStart+lapTime,seconds=24.5;
 const radius=30,straight=95,bend=PI*radius,perimeter=2*(straight+bend);
 const blendAngle=(a,b,h)=>a+atan2(sin(b-a),cos(b-a))*h;
 function create(size,team,club,kit,withDance){
  const final=size===2,duration=withDance?(final?24:size===4?9:6):0;
  const event={size,team,final,dance:duration,duration:duration+(final?seconds:0)};
  if(!final)return event;
  // Заявка матча уже учитывает замены и травмы. Равный рейтинг решает порядок заявки.
  const cards=club.cards.filter(card=>card.pos!==3);
  const captain=cards.reduce((a,b)=>a.grade>=b.grade?a:b);
  const line=[captain,...cards.filter(m=>m!==captain).slice(0,4),club.cards.find(m=>m.pos===3)];
  const award={lift:0},squad=line.map((card,j)=>{
   const m=card.pos===3?Rink.match.goalie(team):Rink.match.player(team,j,0,0);
   Object.assign(m,{i:j+1,number:card.number,side:card.hand||1,entry:0,slot:j,replayKit:kit,arrival:1});
   if(!j)m.award=award;
   return m
  });
  const official=Object.assign(Rink.match.player(team,1,0,0),{presenter:true,award,arrival:1});
  return Object.assign(event,{captain,award,squad,official,roster:{men:[],keepers:[],p:{x:0,y:100*FT,frozen:true}}})
 }
 // Две прямые вдоль бортов и две полуокружности перед воротами. Параметр — пройденные футы.
 function lap(s){
  const end=straight/2;
  if(s<end)return [radius,-s];
  s-=end;
  if(s<bend)return [radius*cos(s/radius),-end-radius*sin(s/radius)];
  s-=bend;
  if(s<straight)return [-radius,s-end];
  s-=straight;
  if(s<bend)return [-radius*cos(s/radius),end+radius*sin(s/radius)];
  return [radius,end-(s-bend)]
 }
 const cubic=(a,b,c,d,h)=>a*(1-h)**3+3*b*h*(1-h)**2+3*c*h*h*(1-h)+d*h**3;
 const delay=j=>j?j*.405+.17:0;
 function path(j,t,side){
  const local=t-delay(j);
  const pos=j?[0,10.6,5,-5,-10.6,-16][j]:1.94;
  const back=j?-9.2+Math.abs(pos)*.14:0;
  const [x,y]=world(pos,back,side);
  if(local<5.55){
   const a=j?1-ramp(-.3,1.65,t):1-ramp(0,1.83,t);
   return world(pos+a*(j?.34*pos:7),back-a*(j?4.7:1.55),side)
  }
  if(local<lapStart){
   const h=(local-5.55)/(lapStart-5.55);
   // Касательная у входа на прямую совпадает со скоростью колонны.
   return [cubic(x,x+3,radius,radius,h),100+cubic(y-100,y-94,perimeter/lapTime*2.45/3,0,h)]
  }
  const u=clamp((local-lapStart)/(lapTime-j*.18),0,1);
  // Последняя секунда отведена торможению.
  const h=u<.92?u/.96:1-(1-u)**2/(.16*.96);
  const d=h*perimeter,[lx,ly]=lap(d);
  // Последняя прямая. Каждый тормозит на своём месте в дуге за капитаном.
  const [dx,dy]=world((side?[0,11.4,5.6,-5.6,-11.4,-17]:[0,5.7,-5.7,11.4,-11.4,-17])[j],
   [0,-5.8,-6.8,-7.2,-6.1,-3.9][j],side);
  const spread=ramp(perimeter-57,perimeter-4,d);
  return [lx+(dx-(side?0:6))*spread,100+ly+(dy-100)*spread]
 }
 function pose(m,age,side){
  const j=m.slot,t=age-delay(j),front=side?0:PI/2;
  const [x,y]=path(j,age,side),[x0,y0]=path(j,age-.02,side),[x1,y1]=path(j,age+.02,side);
  const vx=(x1-x0)*25,vy=(y1-y0)*25,speed=hypot(vx,vy);
  let a=j?front+(j-2.6)*-.08:front+1.47*(1-ramp(2.6,3.8,age));
  const rest=finish-j*.18;
  const move=ramp(5.43,6.23,t)*(1-ramp(rest-.71,rest+.1,t));
  if(t>5.54)a=blendAngle(a,atan2(vy,vx),move);
  const drive=min(speed/15,1)*(.64+.32*cos(t*2.9)),phase=t*8.6+j*.43;
  m.face=m.course=m.body=a;m.glance=a+.15*sin(t*3.1);
  m.x=x*FT;m.y=y*FT;m.vx=vx*FT;m.vy=vy*FT;
  m.u=side?100-y:x;m.v=side?x:y-100;
  m.replayAge=age;m.drive=drive;m.step=phase;m.transfer=drive*sin(phase);
  m.lean=drive*.28*sin(phase);m.braking=.68*windowed(t,rest-.87,rest+.27,.45);
  if(!j||m.keeper)return;
  m.goalPose=.85*max(windowed(age-.11*j,3.15,5.9,.45),ramp(rest-.24,rest+.39,t),.79*windowed(t,10.1,11.86,.39),.72*windowed(t,16.3,18.3,.52));
  m.stick.x=m.x+modelUnit*(cos(a)*26-sin(a)*18*m.side);
  m.stick.y=m.y+modelUnit*(sin(a)*26+cos(a)*18*m.side)
 }
 function present(event,f,t){
  const {award:q,squad:[m],official:ref}=event,side=f.sideCam;
  const step=1-ramp(0,1.8,t),depart=ramp(2.65,5.9,t);
  const [rx,ry]=world(-1.96-4.9*step-23*depart,-1.55*step-2.4*depart,side);
  ref.x=rx*FT;ref.y=ry*FT;ref.face=ref.course=ref.glance=(side?0:PI/2)-1.51+depart*3;
  ref.step=t*8;ref.transfer=sin(t*8)*step*.35;ref.replayAge=t;
  ref.drive=.47*(step+windowed(t,2.7,5.95,.85));
  ref.grasp=1-ramp(2.15,2.77,t);ref.arrival=1-ramp(4.4,5.56,t);
  m.grasp=ramp(1.02,1.95,t);
  ref.carry=t<2.1;m.carry=!ref.carry;
  const lift=ramp(3.15,4.24,t),handoff=ramp(2.06,2.74,t);
  q.lift=lift;m.goalPose=.84*lift;
  // Один трофей. Руки обоих участников до передачи тянутся к общим опорным точкам.
  q.angle=blendAngle((side?0:PI/2)+PI/2,m.face,ramp(2.46,3.8,t));
  const reach=19.8-21*lift+3*m.drive;
  const [ox,oy]=world(-4.9*step,-1.55*step,side);
  q.x=mix(ox*FT,m.x+modelUnit*(cos(m.face)*reach),handoff);
  q.y=mix(oy*FT,m.y+modelUnit*(5*(1-lift)+sin(m.face)*reach),handoff);
  q.z=50.4+3.1*handoff+26.5*lift+lift*(sin(4.3*t)*.48-m.drive*2);
  if(t<5.56)event.roster.men.push(ref)
 }
 function set(f,t){
  const event=f.fest,{roster,squad}=event;
  roster.men.length=roster.keepers.length=0;
  for(const m of squad){
   pose(m,t,f.sideCam);(m.keeper?roster.keepers:roster.men).push(m)
  }
  present(event,f,t);
  // Только трансляционный объектив. Направление трибуны сохраняется, настройки матча не меняются.
  const m=squad[0],follow=ramp(4.92,7.36,t),close=windowed(t,0,6.75,1.72),group=ramp(20.1,22.94,t);
  f.age=t;f.beat=t*2;
  f.worldX=m.x/FT*follow;f.worldY=mix(100,m.y/FT,follow);
  f.Y=clamp(f.baseY,.40,.62)-.1*close;f.Z=Math.sqrt(1-f.Y*f.Y);
  f.k=mix(min(f.W/41,f.room/25),min(f.W/16,f.room/13.8),close);
  f.k=mix(f.k,min(f.W/31,f.room/20),follow);
  f.k=mix(f.k,min(f.W/40,f.room/17),group);
  f.cy=f.room*.52+f.k*f.Z*mix(1.8,3.6,max(close,follow));
  f.cx=f.W*.5+group*2.7*f.k;
  const distance=f.invD?f.Z/f.invD:0;
  f.camX=f.worldX+distance*f.sinY;f.camY=f.worldY+distance*f.cosY;
  return roster
 }
 function danceFloor(f){
  const {age:t,fade,fest}=f;
  if(!fest.final){
   if(fest.size===4)for(const d of [-1,1])pool(f,20*d*cos(t),14*d*sin(t),12,'rgba(97,241,231,',.64*fade,1);
   return
  }
  pool(f,0,0,27,'rgba(255,176,58,',fade*.6,1);
  Rink.cupEntrance.trophy(f);
  for(const d of [-1,1])pool(f,25*d*cos(t*.62),18*d*sin(t*.62),15,'rgba(251,187,78,',fade*.55,1)
 }
 function floor(f){
  const {fade,age:t,fest:{squad,official}}=f;
  if(f.Y<.015)return;
  const captain=squad[0],u=captain.u,v=captain.v;
  if(fade){
   c.save();ice.iceClip();
   const g=c.createLinearGradient(0,0,0,f.H);g.addColorStop(0,'#05132c');g.addColorStop(.64,'#152e53');g.addColorStop(1,'#0c203f');
   c.fillStyle=g;c.globalAlpha=fade*.92;c.fillRect(0,0,f.W,f.H);
   c.globalCompositeOperation='screen';
   pool(f,u,v,19,'rgba(255,170,54,',.65*fade,1);
   for(const d of [-1,1])pool(f,u+d*(16+3*cos(t*2)),v+6*d*sin(t*1.1),12,'rgba('+ice.accent+',',.62*fade,1);
   if(t>5){
    Rink.cupEntrance.trophy(f,ramp(5,6.5,t))
   }
   for(const m of squad)pool(f,m.u,m.v,m.slot?3.77:5.52,m.slot?'rgba(181,218,255,':'rgba(255,238,172,',fade*.78);
   if(official.arrival)pool(f,f.sideCam?100-official.y/FT:official.x/FT,f.sideCam?official.x/FT:official.y/FT-100,4.14,'rgba(201,239,255,',.66*fade*official.arrival);
   const wave=(t-3.96)/1.69;
   if(wave>0&&wave<1){c.globalAlpha=fade*(1-wave);scene.drawIceCircle(0,100,2+wave*23,null,'#fff2a1',.16,60)}
   c.restore();
   for(const i of [0,4])beam(f,u,v,i,.72)
  }
  for(const m of f.fest.roster.men.concat(f.fest.roster.keepers)){
   scene.drawIceCircle(m.x/FT,m.y/FT,1.35,'#0a1c4154',null,.1,18);
   if(m.presenter||m.drive<.08||Rink.quality.economy)continue;
   c.save();c.lineWidth=max(.7,.058*f.k);c.strokeStyle=fade?'#e1faff91':'#268abe55';
   for(const d of [-1,1]){
    c.beginPath();
    for(let i=0;i<9;i++){
     const [x,y]=path(m.slot,t-i*.046,f.sideCam);
     const p=scene.project(x+d*.48*sin(m.face),y-d*.48*cos(m.face));c.lineTo(p.sx,p.sy)
    }
    c.stroke()
   }
   c.restore()
  }
 }
 // Короткий дождь конфетти после подъёма. Ни случайных чисел матча, ни таймеров в фоне.
 function foil(f){
  if(!f.award||Rink.quality.economy)return;
  const t=f.age;
  if(t<3.93||t>9.2&&t<21.23)return;
  const time=t>=21.23?t-21.23:t-3.93;
  c.save();
  for(let i=0;i<134;i++){
   const h=(time-(i%29)*.045)/(2.65+.65*sin(17*i));if(h<0||h>1)continue;
   const a=5.2*time+i*3.94,x=f.W*(.5+.55*sin(i*81.3)+.04*sin(a*.8)),y=f.H*(-.045+1.22*h*h);
   c.globalAlpha=(.45+.53*sin(h*PI))*(Math.abs(x/f.W-.5)<.136?.28:1);
   c.fillStyle=['#ffe99a','#ffbe34','#fff7db','#ffdd67'][i%4];
   const r=min(f.W,f.H)*.006;
   c.translate(x,y);c.rotate(a);c.fillRect(-r,-.52*r,2*r,max(1.2,r*cos(a*3)));c.rotate(-a);c.translate(-x,-y)
  }
  c.restore()
 }
 return {create,set,floor,danceFloor,foil}
})();
