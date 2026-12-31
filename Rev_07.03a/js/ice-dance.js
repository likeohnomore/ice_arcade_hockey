// Отдельный состав для перерыва. Позиции не попадают в физику, судейство и ленту голов.
'use strict';
Rink.iceShow={};
(()=>{
 const {sin,cos,PI,abs,atan2,hypot}=Math,{iceShow:show,geo:{FT},mix,clamp}=Rink;
 const tau=PI*2,unit=n=>clamp(n,0,1);
 const smooth=t=>(t=unit(t),t*t*(3-2*t)),ramp=(a,b,t)=>smooth((t-a)/(b-a));
 const windowed=(t,a,b,d=.48)=>ramp(a,a+d,t)*(1-ramp(b-d,b,t));
 const curve=(a,b,c,d,t)=>a*(1-t)**3+3*b*t*(1-t)**2+3*c*t*t*(1-t)+d*t**3;
 const troupe=Array.from({length:5},(_,i)=>({performer:i,t:0,slot:i-2}));
 // Плоскость номера в футах. u поперёк экрана, v в сторону выбранной трибуны.
 function world(u,v,side){return side?[v,100-u]:[u,100+v]}
 const spacing=6.55;
 function path(slot,b,side){
  const n=abs(slot),sign=Math.sign(slot)||-1;
  const u=spacing*slot,v=5-3.85*n;
  const enter=b<8,exit=b>40;
  if(enter||exit){
   const lane=side?(n===0?-1:sign)*9:n===0?9:-9;
   const start=side?n===2?2.12:n===1?1.05:.04:n===2?1.2:n===1?.06:.12;
   const t=unit(((enter?b:48-b)-start)/(8-start));
   const phase=1-(1-t)**1.56;
   const g=side?curve(lane,lane,u*.95,u,phase):curve(46*sign,34*sign,u+4*sign,u,phase);
   const z=side?curve(-46,-32,v-5,v,phase):curve(lane,lane,v-3,v,phase);
   return [g,z,t>0]
  }
  // Две дуги, перестроение из клина в линию и обратная волна.
  const roll=ramp(8,16,b),reverse=ramp(16,23,b),open=ramp(23,28,b),back=ramp(31,39,b);
  const reach=windowed(b,8,16,1.3),swirl=windowed(b,15.75,23.5,2);
  const steps=windowed(b,23,32,1);
  const uNow=u+1.6*reach*sin((b-8)*PI/2)+swirl*(1.9*sin((b-16)*PI/3)+slot*.34)
    +steps*1.52*sin((b-23)*PI/2)+windowed(b,32,38,1.5)*sin((b-32)*PI/3)*1.6;
  const vNow=v*(1-2*reverse+open+back)+roll*2.7*(1-back)+reach*.58*sin(PI*b/2)
     +steps*1.18*cos((b-23)*PI/2)+swirl*1.2*sin(PI*(b-16)/2);
  return [uNow,vNow,true]
 }
 // Ключевые позы заданы в долях. Между соседними командами плавно меняется угол руки.
 const poses=[
  [7,.08,.08],[8,1.02,1.02],[8.65,1.08,1.08],[9,-.05,-.05],[10,1.32,-.87],[11,.95,.95],[12,-.87,1.32],
  [13,.08,.08],[14,-1.07,-1.07],[14.65,-1.2,-1.2],[15.2,1.05,1.05],[16,1.16,1.16],
  [17,.09,.09],[18,.09,.09],[19,-1.03,1.13],[20,-.94,1.05],[21,1.1,-.95],[22,.22,.22],
  [23,1.27,1.27],[24,-.05,-.05],[25,1.28,-.43],[26,.18,.18],[27,-.43,1.28],[28,.15,.15],
  [29,1.2,1.2],[30,-.85,-.85],[31,1.26,1.26],[32,.1,.1],[33,.03,.03],[34,.8,.8],
  [35,.66,.66],[36,-.37,-.37],[37,-1.12,-1.12],[38,1.07,1.07],[40,1.07,1.07]
 ];
 function arms(t){
  let j=0;while(j<poses.length-2&&poses[j+1][0]<t)j++;
  const a=poses[j],b=poses[j+1],u=ramp(a[0],b[0],t);
  return [mix(a[1],b[1],u),mix(a[2],b[2],u)]
 }
 function position(m,b,side){
  const slot=m.slot,n=abs(slot),sign=Math.sign(slot)||1;
  const [u,v,on]=path(slot,b,side);if(!on)return false;
  const [x,y]=world(u,v,side);
  m.arrival=ramp(46,42.85,abs(x));
  const [u0,v0]=path(slot,b-.026,side),[u1,v1]=path(slot,b+.026,side);
  const vx=(u1-u0)/.026,vy=(v1-v0)/.026,speed=hypot(vx,vy);
  const turnIn=1-ramp(5.2,7.87,b),turnOut=ramp(40.07,42.22,b);
  const ride=turnIn+turnOut;
  const t=b-n*.20,pt=b+n*.15;
  const stagger=mix(t,b,windowed(b,16,32,1.9));
  const sweep=windowed(b,8,15.7,1),step=windowed(b,23,32,1);
  const spin=ramp(17,19.65,t),twirl=ramp(32.4,35.6,t);
  const pirouette=windowed(t,16.9,19.85,.94)+windowed(t,32.2,35.85,1.1);
  const flight=unit((t-14.84)/.88);
  const jump=4*flight*(1-flight);
  const hit=sin(PI*(b-.18)),drive=sin(PI*pt*1.28);
  const leg=sin((b-23)*PI/2),kick=step*Math.pow(abs(leg),4);
  const final=ramp(36.8,38.2,t)*(1-ramp(39.9,41,b));
  const dip=windowed(t,13.2,15.12,.66)+windowed(t,36,37.88,.69);
  const tilt=.105*slot+.31*sin((b-8)*PI/2)*sweep-.23*step*leg+.14*sin(t*PI/2)+final*slot*.074;
  let heading=tilt*(1-ride);
  if(turnIn)heading+=turnIn*atan2(vx,vy);
  if(turnOut){
   const angle=atan2(vx,vy);
   const target=side?angle+(angle<0?tau:0):angle;
   heading+=turnOut*target
  }
  const theta=heading+sign*tau*(spin-twirl);
  const spinWidth=pirouette*(.5+.5*cos(tau*spin));
  const [aa,ab]=arms(stagger);
  const motif=n===2?[.05,1.28]:n===1?[1.23,-.56]:[1.02,1.02];
  const smile=m.performer*.39;
  const lead=sweep*cos(PI*(b-8)/2);
  const pushOff=sweep*.83*sin(PI*(b-8)/2)+.72*windowed(b,20,23,1)*sin(PI*(b-20)/1.5);
  const free=pirouette*sign+final*sign+pushOff;
  const sway=(1-ride)*(1.55*lead+2.42*leg*step+1.1*hit*(1-final)-2.15*free)+ride*drive*2.0;
  Object.assign(m,{x:x*FT,y:y*FT,face:(side?0:PI/2)-theta,b,ride,speed,u,v,sign,
   sway,drive,jump,kick,leg,dip,final,free,pirouette,
   angleL:mix(mix(aa,sign<0?motif[1]:motif[0],final),-.63+.26*drive,ride),
   angleR:mix(mix(ab,sign<0?motif[0]:motif[1],final),-.63-.26*drive,ride),
   reach:1-.34*spinWidth-.22*dip,
   bend:1.55+4.4*ride+5.25*dip+1.45*hit*(1-ride)*(1-final)+1.2*step-1.6*jump,
   tilt:1.2*hit*(1-final)+.7*lead-3.5*free-2.7*leg*step+drive*ride*1.3,
   twist:.14*cos(PI*t/2)+.32*lead+.25*step*leg+.11*pushOff,
   gaze:.095*sin(PI*b/2+smile)-.16*heading*(1-ride),
   hairWind:sin(PI*b*.92+smile)*2.3+drive*ride*2+sign*pirouette*8.6,
   beat:cos(tau*b),twirl:spinWidth});
  return true
 }
 const cast={men:[],keepers:[],p:{x:0,y:100*FT,frozen:true}};
 function set(b,side){
  cast.men.length=0;
  for(const m of troupe)if(position(m,b,side))cast.men.push(m);
  return cast
 }
 Object.assign(show,{set,path,world,cast,windowed,ramp,smooth,unit});
})();
