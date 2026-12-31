// Выход в Кубке. Своя очередь моделей, часы церемонии и свет в координатах площадки.
'use strict';
Rink.cupEntrance=(()=>{
 const {iceShow:ice,geo:{FT,modelUnit},scene,view:{c},clamp,mix}=Rink;
 const {ramp,windowed,world,pool,beam}=ice;
 const {cos,sin,PI,atan2,hypot,abs,min,max}=Math;
 function create(size,clubs,uniform,live){
  const final=size===2,host=uniform.host;
  const roster={men:[],keepers:[],p:{x:0,y:100*FT,frozen:true}},squad=[],colors=[];
  for(let t=0;t<2;t++){
   const team=live?Rink.state.men.filter(m=>m.t===t):[];
   const kit=uniform.sets[t],ink=Rink.kits.mix(kit.main,kit.trim,.32);
   colors.push('rgba('+[ink>>16,ink>>8&255,ink&255].join(',')+',');
   for(let j=0;j<6;j++){
    const keeper=j===5,card=clubs[t].cards[keeper?15:j];
    const player=keeper?Rink.match.goalie(t):Rink.match.player(t,j,0,0);
    const start=live&&(keeper?Rink.state.keepers.find(g=>g.t===t):team[j]);
    // Не копируем скорость, штрафы и привязку к шайбе при вбрасывании.
    player.i=j+1;player.replayKit=kit;player.number=start?.number??card.number;
    if(!keeper)player.side=start?.side??card.hand;
    player.slot=j;
    player.entry=(final?(t===host?4.26:1.04):.35)+j*(final?.46:.39);
    player.travel=(final?4.43:3.85)-j*.22;
    squad.push(player)
   }
  }
  return {host,final,squad,colors,roster,duration:final?13:8}
 }
 function route(m,age,side){
  const t=clamp((age-m.entry)/m.travel,0,1),h=1-(1-t)**1.4;
  const j=m.slot,d=m.t?-1:1;
  // Разводим колонны до торможения. На боковой камере каждый клуб в два ряда.
  const next=j<3?1:-1;
  const targetX=side?next*4.85:d*((2.5-j)*m.spacing);
  const targetY=d*(side?9.9+(j%3)*m.spacing+next*.66:(m.t?10.3:16.5)+abs(j-2.5)**1.21);
  const x=mix(side?-46:-46*d,targetX,h);
  const y=mix(d*9,targetY,h*h*(3-2*h))+(side?0:3*d*sin(PI*h));
  return [x,100+y,t]
 }
 function skate(m,age,side,salute){
  if(age<=m.entry)return false;
  const [x,y,t]=route(m,age,side);
  const [ax,ay]=route(m,age-.025,side),[bx,by]=route(m,age+.025,side);
  const vx=(bx-ax)*20,vy=(by-ay)*20,drive=clamp(hypot(vx,vy)/17,0,1)*(1-ramp(.58,.94,t));
  const stop=ramp(.72,.995,t),phase=(age-m.entry)*9.1+m.slot,tilt=sin(phase);
  const heading=atan2(vy,vx),aim=(side?0:PI/2)+(side?m.t?-.25:.25:x*.017)+.06*sin(age*2+m.number);
  const a=heading+atan2(sin(aim-heading),cos(aim-heading))*stop;
  m.x=x*FT;m.y=y*FT;m.vx=vx*FT;m.vy=vy*FT;
  m.u=side?100-y:x;m.v=side?x:y-100;
  m.face=m.course=m.body=a;m.glance=a+.21*sin(age*2+m.slot);
  m.lean=drive*tilt*.3;m.arrival=ramp(46,42.85,abs(x));m.replayAge=age;
  m.drive=drive;m.step=phase;m.transfer=drive*tilt;m.braking=windowed(t,.74,1,.12)*.72;
  if(!m.keeper){
   const raise=stop*windowed(age-.08*m.slot,salute,salute+1.82,.47);
   m.goalPose=raise*.89;
   const reach=28-raise*15,lateral=19*m.side;
   m.stick.x=m.x+modelUnit*(cos(a)*reach-sin(a)*lateral);
   m.stick.y=m.y+modelUnit*(sin(a)*reach+cos(a)*lateral)
  }
  return true
 }
 function set(f){
  const {final,roster,squad}=f.entrance;
  roster.men.length=roster.keepers.length=0;
  f.gate=1-ramp(final?7.25:3.24,final?7.95:3.94,f.age);
  for(const m of squad){
   const half=f.W/(2*f.k);
   m.spacing=f.sideCam?clamp((half*.96-12.5)*.5,4.4,5.25):clamp((half*(1-20*f.invD*f.Z)-2.4)/2.5,5.2,7);
   if(!skate(m,f.age,f.sideCam,final?10.14:5.54))continue;
   (m.keeper?roster.keepers:roster.men).push(m)
  }
  return roster
 }
 // Ледовая проекция. Чаша, звезда и венок рисуются без растровых текстур.
 function trophy(f,intensity=1){
  const p=scene.project(0,100),x=scene.project(...world(1,0,f.sideCam)),y=scene.project(...world(0,1,f.sideCam));
  const age=f.age,reveal=ramp(.05,1.3,age),last=ramp(8.7,10.36,age);
  if(!reveal||p.clipped)return;
  c.save();
  c.transform(x.sx-p.sx,x.sy-p.sy,y.sx-p.sx,y.sy-p.sy,p.sx,p.sy);
  const k=.78+.22*reveal+.065*last;
  c.scale(k,k);c.globalAlpha=f.fade*reveal*intensity;
  const gold=c.createLinearGradient(-5,-3,5,4);
  for(const [stop,color]of [[0,'#bf731c'],[.22,'#ffec9f'],[.42,'#fffada'],[.54,'#ffc156'],[.85,'#f8ae39'],[1,'#fff1c1']])gold.addColorStop(stop,color);
  c.fillStyle=gold;c.strokeStyle=gold;c.lineCap='round';
  for(let i=0;i<2;i++){
   c.lineWidth=i?.095:.21;c.beginPath();c.arc(0,0,7.46+i*.54,-PI/2,PI*(2*reveal-.5));c.stroke()
  }
  for(const side of [-1,1]){
   c.save();c.scale(side,1);c.lineWidth=.48;
   c.beginPath();c.moveTo(3,-3.65);c.lineTo(5.2,-3.65);c.bezierCurveTo(5,-.87,4,0,2,.28);c.stroke();
   for(let i=0;i<7;i++){
    const a=1.19-.19*i;
    c.beginPath();c.ellipse(6.27*cos(a),6.27*sin(a),.58,.18,.81-a,0,PI*2);c.fill()
   }
   c.restore()
  }
  c.beginPath();c.moveTo(-3.52,-4.76);c.lineTo(3.52,-4.76);c.bezierCurveTo(3.35,-.65,2.4,.76,.55,1.44);
  c.lineTo(.55,3.38);c.lineTo(2.28,4.14);c.lineTo(2.28,4.77);c.lineTo(-2.28,4.77);c.lineTo(-2.28,4.14);
  c.lineTo(-.55,3.38);c.lineTo(-.55,1.44);c.bezierCurveTo(-2.4,.76,-3.35,-.65,-3.52,-4.76);
  c.closePath();
  for(let j=0;j<10;j++){const a=j*PI/5,r=j%2?.81:1.77;c[j?'lineTo':'moveTo'](sin(a)*r,-2.14-cos(a)*r)}
  c.closePath();c.fill('evenodd');c.restore()
 }
 function floor(f){
  const show=f.entrance,{squad,colors,final}=show,{age,fade}=f;
  if(f.Y<.015)return;
  c.save();ice.iceClip();
  if(fade){
   c.fillStyle=final?'#040e29':'#081e43';c.globalAlpha=fade*(final?.925:.87);c.fillRect(0,0,f.W,f.H);
   c.globalCompositeOperation='screen';
   const last=ramp(final?8.75:4.7,final?10.3:5.76,age);
   for(let t=0;t<2;t++){
    const d=t?-1:1;
    const u=d*27*cos(age*.81),v=d*23*sin(age*.81);
    pool(f,u,v,26,colors[t],fade*.74,1);
    pool(f,-v,u,14,'rgba(63,143,249,',fade*.6,1)
   }
   pool(f,0,0,24,final?'rgba(246,152,45,':'rgba(72,201,245,',fade*(.26+.2*last),1);
   c.strokeStyle=final?'#ffcd72':'#9afaff';c.lineWidth=max(1,f.k*.09);
   if(!Rink.quality.economy)for(let j=0;j<24;j++){
    const angle=j*PI/12+age*.13,r=9.4+((age*.89+j%3/3)%1)*22;
    const a=scene.project(...world(r*cos(angle),r*sin(angle),f.sideCam));
    const b=scene.project(...world((r+4)*cos(angle),(r+4)*sin(angle),f.sideCam));
    c.globalAlpha=fade*.35*sin(PI*(r-9.4)/22);
    c.beginPath();c.moveTo(a.sx,a.sy);c.lineTo(b.sx,b.sy);c.stroke()
   }
   if(final){
    // Два расходящихся кольца к общему приветствию трибун.
    for(const cue of [9.5,10.48]){
     const phase=(age-cue)/1.76;
     if(phase<=0||phase>=1)continue;
     c.globalAlpha=fade*(1-phase)*.75;
     scene.drawIceCircle(0,100,8+phase*31,null,'#ffde87',.13,64)
    }
    trophy(f)
   }
   for(const m of squad){
    if(age<=m.entry)continue;
    pool(f,m.u,m.v,4.42,'rgba(201,238,255,',fade*.86*m.arrival);
    if(!Rink.quality.economy)pool(f,m.u,m.v,9,colors[m.t],fade*.56*m.arrival,1)
   }
  }
  c.restore();
  for(const m of squad){
   if(age<=m.entry)continue;
   if(fade&&(m.slot===0||m.slot===3))beam(f,m.u,m.v,(m.t?3:0)+Number(m.slot===3),m.arrival);
   if(m.drive>.04&&!Rink.quality.economy){
    c.save();c.lineWidth=max(.74,.055*f.k);c.strokeStyle=fade?'#d7faff73':'#4678ae44';
    for(const d of [-1,1]){
     c.beginPath();
     for(let i=0;i<9;i++){
      const [x,y,t]=route(m,age-.041*i,f.sideCam);if(!t||abs(x)>42.5)break;
      const p=scene.project(x,y+d*.37);c.lineTo(p.sx,p.sy)
     }
     c.stroke()
    }
    c.restore()
   }
   scene.drawIceCircle(m.x/FT,m.y/FT,1.42,'#071c424d',null,.1,18)
  }
 }
 return {create,set,floor,trophy}
})();
