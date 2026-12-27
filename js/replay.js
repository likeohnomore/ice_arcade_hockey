// Плеер работает по времени экрана, вне симуляции матча.
'use strict';
Rink.replay=(()=>{
 const {view:v,state:s,tape,dt,geo:{FT},mix,clamp,dir,opp}=Rink;
 const {$,c}=v,root=$('replay'),seek=$('rpSeek'),track=$('rpTrack');
 const names={tv:'ТВ',net:'За воротами',eye:'Вратарь',star:'Автор гола',main:'Основная'};
 const speeds=[0,1,.5,.25];
 let clip=null,angles=[],index=0,speed=0,at=0,paused=false,hold=0,dirty=false;
 let size='',lastDevice='',scrub=false;
 const progress=t=>100*(t-clip.start)/(clip.end-clip.start);
 const ramp=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const remaining=()=>(clip.tick-at)*dt;
 const rate=()=>speeds[speed]||(remaining()>.56?1:remaining()>.19?.5:.25);
 const label=x=>x.toString().replace('.',',')+'×';
 function open(){
  const q=tape.clip;
  if(!q||q.played||!Rink.post.active||s.phase!=='goal'||v.screen!=='play')return false;
  clip=q;clip.played=true;angles=['tv','net'];
  if(!clip.empty)angles.push('eye');
  if(clip.author!=null)angles.push('star');
  angles.push('main');index=speed=hold=0;paused=scrub=false;
  at=Math.max(clip.start,clip.tick-2.6/dt);
  Rink.ui.clearInput();Rink.motion.reset();
  $('hud').hidden=$('pad').hidden=true;root.hidden=false;
  const team=clip.clubs?.[clip.team]||(clip.team?'ГОСТИ':'ДОМА');
  $('rpTeam').textContent=team;
  $('rpScore').textContent=clip.score.join('∶');
  const sec=clip.clock;
  const clock=sec==null?'':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  $('rpCredit').textContent=(clip.author!=null?'№'+clip.author+' '+(clip.name||team):'Гол · '+team)+'  ·  '+clip.period+'  '+clock;
  seek.min=clip.start;seek.max=clip.end;
  const pct=progress(clip.tick);
  track.style.setProperty('--rp-goal','calc('+pct+'% + '+(6.5-13*pct/100)+'px)');
  dirty=true;size=lastDevice='';buttons();paint();return true
 }
 function finish(){
  if(!clip)return;
  clip=null;scrub=paused=false;root.hidden=true;
  $('hud').hidden=false;
  Rink.ui.clearInput();Rink.pad.resetMenu?.();
  // Оставшиеся такты остановки обработает обычный цикл, без перемотки
  // симуляции или повторного вызова судейства.
  v.redraw=true
 }
 function buttons(){
  $('rpCamera').textContent=names[angles[index]];
  $('rpCamera').setAttribute('aria-label','Ракурс · '+names[angles[index]]+' · '+(index+1)+' из '+angles.length);
  $('rpGlyph').setAttribute('d',paused?'M7 5l11 7-11 7Z':'M8 5v14m8-14v14');
  $('rpPause').setAttribute('aria-label',paused?'Продолжить повтор':'Пауза повтора');
  $('rpSpeed').textContent=speed?label(speeds[speed]):'Авто';
  $('rpKeys').textContent=v.touch?'':v.device==='pad'?
   '← →  Ракурс     ·     '+Rink.bind.label(2,'pad')+'  Пауза     ·     '+Rink.bind.label(3,'pad')+'  Сначала     ·     '+Rink.bind.label(0,'pad')+'  Пропуск':
   '← →  Ракурс     ·     P  Пауза     ·     R  Сначала     ·     Пробел  Пропуск';
  lastDevice=v.device
 }
 function pause(value=!paused){
  if(!clip)return;
  paused=value;dirty=true;buttons()
 }
 function change(step){
  if(!clip)return;
  index=(index+step+angles.length)%angles.length;
  // На паузе можно сравнить один момент без сдвига на соседний такт.
  if(!paused&&remaining()<.7)at=Math.max(clip.start,clip.tick-1.6/dt);
  hold=0;dirty=true;buttons()
 }
 function jump(t,stop=true){
  if(!clip)return;
  at=clamp(t,clip.start,clip.end);hold=0;pause(stop)
 }
 function cycle(){
  if(!clip)return;
  speed=(speed+1)%speeds.length;dirty=true;buttons()
 }
 function key(code){
  if(code==='Escape'||code==='Space')finish();
  else if(code==='KeyP'||code==='Enter')pause();
  else if(code==='KeyR'||code==='Home')jump(clip.start,false);
  else if(code==='End'||code==='KeyG')jump(clip.tick);
  else if(code==='ArrowLeft'||code==='ArrowRight')change(code==='ArrowRight'?1:-1);
  else if(code==='ArrowDown'||code==='ArrowUp')cycle();
  else if(code==='Comma'||code==='Period')jump(at+(code==='Period'?1:-1))
 }
 function pad(press){
  if(press(0)||press(1))finish();
  else if(press(2)||press(9))pause();
  else if(press(3))jump(clip.start,false);
  else if(press(14))change(-1);else if(press(15))change(1);
  else if(press(4)||press(5))jump(at+(press(5)?1:-1)*(paused?1:30));
  else if(press(12))cycle();else if(press(13))jump(clip.tick)
 }
 $('rpExit').onclick=finish;
 $('rpPause').onclick=()=>pause();
 $('rpAgain').onclick=()=>jump(clip.start,false);
 $('rpSpeed').onclick=cycle;
 $('rpPrev').onclick=()=>change(-1);
 $('rpNext').onclick=$('rpCamera').onclick=()=>change(1);
 $('rpLine').onclick=()=>jump(clip.tick);
 seek.onpointerdown=()=>{scrub=true;pause(true)};
 seek.oninput=()=>jump(Number(seek.value));
 seek.onpointerup=seek.onpointercancel=seek.onlostpointercapture=()=>{scrub=false;dirty=true};
 function frame(elapsed,paintGame){
  if(!clip)return;
  if(v.device!==lastDevice){buttons();dirty=true}
  if(!paused&&!scrub){
   if(at>=clip.end){
    hold+=elapsed;
    if(hold>=.48)return finish()
   }else{
    const next=at+elapsed*rate()/dt;
    // Даже при редких кадрах показать саму точку пересечения.
    if(at<clip.tick&&next>=clip.tick){at=clip.tick;dirty=true}
    else at=Math.min(clip.end,next);
    if(paintGame)dirty=true
   }
  }
  if(dirty||size!==v.w+'x'+v.h)paint()
 }
 function paint(){
  const q=tape.sample(at);
  if(!q)return finish();
  const lens=camera(q,angles[index]);
  if(angles[index]==='eye'&&q.goalie)q.keepers.splice(q.keepers.indexOf(q.goalie),1);
  Rink.camera.replayFrame(lens,q);
  const t=remaining();
  if(!scrub)seek.value=at;
  track.style.setProperty('--rp-fill',progress(at)+'%');
  $('rpMoment').textContent=(at===clip.tick?'ГОЛ':(t>0?'−':'+')+Math.abs(t).toFixed(2).replace('.',',')+' с')+'  ·  '+(paused?'Пауза':label(rate()));
  $('rpLine').classList.toggle('on',at===clip.tick);
  seek.setAttribute('aria-valuetext',$('rpMoment').textContent);
  size=v.w+'x'+v.h;dirty=false
 }

 // Одна мировая система координат. Ракурсы не трогают профили камеры
 // или матрицу, по которой в следующем розыгрыше пересчитывается ввод.
 function camera(q,id){
  const W=1080*v.w/v.h,H=1080,phone=W/H<1,short=v.h<=500;
  const top=(short?49:62)*H/v.h,bottom=(short?100:v.touch?135:158)*H/v.h;
  const room=Math.max(360,H-top-bottom),center=(top+H-bottom)/2;
  const d=dir(clip.team),gy=opp(clip.team)/FT,px=q.p.x/FT,py=q.p.y/FT;
  const fx=px+clamp(q.focusX/FT-px,-8,8),fy=py+clamp(q.focusY/FT-py,-8,8);
  const distance=Math.hypot(fx,fy-gy);
  const close=1-ramp((distance-4)/31);
  const kMax=Math.min(W/13,room/11);
  let worldX=px,worldY=py,cx=W/2,cy=center+room*.075;
  let yaw=0,tilt=31,invD=1/95,k=Math.min(W/45,room/29),wide=false;
  if(id==='main'){
   yaw=q.yaw;tilt=Math.asin(clamp(q.Y,0,1))*180/Math.PI;invD=clip.persp||0;
   worldX=q.worldX;worldY=q.worldY;cx=q.cx*W;cy=q.cy*H;
   k=q.k;wide=clip.wide
  }else if(id==='tv'){
   yaw=Math.PI/2-d*.25;tilt=31;invD=1/90;
   // Не дёргаем объектив за шайбой у ближней штанги.
   const pull=close*.54;
   worldX=fx*(1-pull);worldY=mix(fy,gy-d*9,pull);
   k=mix(Math.min(W/49,room/32),Math.min(W/23,room/17),close);
  }else if(id==='net'){
   yaw=d<0?Math.PI-.14:.14;tilt=33+8*close;invD=1/56;
   worldX=fx*(1-.65*close);worldY=mix(fy,gy-d*4,close*.8);
   k=mix(Math.min(W/38,room/29),Math.min(W/20,room/17),close)
  }else if(id==='eye'){
   // Точка у маски. При пролёте за спину взгляд опускается на линию ворот.
   const g=q.goalie,ex=(g?.x??0)/FT,maskY=(g?.y??gy*FT)/FT;
   // Вратарь мог далеко выкатиться навстречу. Когда шайба минует
   // маску, отводим объектив к створу, иначе шайба уйдёт за камеру.
   const trail=1-ramp(((maskY-fy)*d-1)/7);
   const ey=mix(maskY,gy+d*1.1,trail);
   const dist=Math.hypot(fx-ex,fy-ey);
   const last=Math.max(trail,1-ramp((dist-3)/6));
   const eye=5.45-1.6*(g?.drop||0)+last*2.7;
   const across=(ex-fx)*d,along=(ey-fy)*d;
   yaw=(d<0?Math.PI:0)+Math.atan2(across,Math.max(4,along))*(1-last);
   const ground=Math.max(1.8,dist);
   tilt=Math.atan2(eye,ground)*180/Math.PI;
   const radius=Math.hypot(ground,eye);
   invD=1/radius;
   worldX=ex-Math.sin(yaw)*ground;worldY=ey-Math.cos(yaw)*ground;
   k=Math.min(kMax,Math.min(W*.78,room*.92)/radius);
   cy=center+room*.15
  }else if(id==='star'){
   const m=q.author;
   yaw=Math.PI/2+.49*d;tilt=22+close*9;invD=1/72;
   if(m){
    const t=ramp((.59-remaining())/.53);
    worldX=mix(m.x/FT,fx,t);worldY=mix(m.y/FT,fy,t);
    k=mix(Math.min(W/15,room/12),Math.min(W/20,room/15),t)
   }
  }
  const sinY=Math.sin(yaw),cosY=Math.cos(yaw),angle=tilt*Math.PI/180;
  const Y=Math.sin(angle),Z=Math.cos(angle),dist=invD?Z/invD:0;
  const f={W,H,k,Y,Z,sinY,cosY,worldX,worldY,cx,cy,invD,D_clip:invD?.8/invD:1e9,
   sideCam:sinY>.72,wide,markerMode:'off',camX:worldX+dist*sinY,camY:worldY+dist*cosY,
   replay:true,mask:id==='eye',age:q.age,cheering:at>=clip.tick?clip.team:-1};
  // Поправка кадрирования для вертикального экрана, поворота телефона
  // и панели управления. Во время броска оставляем всю высоту ворот.
  if(id!=='star'||remaining()<.16){
   const dx=px-worldX,dy=py-worldY,u=dx*cosY-dy*sinY,y=dx*sinY+dy*cosY;
   const z=q.p.z/FT,p=k/Math.max(.16,1-(y*Z+z*Y)*invD);
   const sx=cx+u*p,sy=cy+(y*Y-z*Z)*p;
   f.cx+=clamp(sx,W*.14,W*.86)-sx;
   f.cy+=clamp(sy,top+room*.17,top+room*.83)-sy
  }
  return f
 }
 function highlight(f,pk){
  const p=Rink.scene.project(pk.x,pk.y,pk.z);
  if(p.clipped||p.sx<0||p.sx>f.W||p.sy<0||p.sy>f.H)return;
  const scale=f.H/v.h,r=Math.max(5.2*scale,f.k*p.sp*.18+2.6*scale);
  c.save();c.beginPath();c.arc(p.sx,p.sy,r,0,Math.PI*2);
  c.lineWidth=3.1*scale;c.strokeStyle='#04192cb0';c.stroke();
  c.lineWidth=1.55*scale;c.strokeStyle=at>=clip.tick?'#52ffd3':'#ffb432';c.stroke();
  c.restore()
 }
 return {open,finish,frame,pause,change,jump,key,pad,highlight,
  get active(){return !!clip},get paused(){return paused},get angle(){return angles[index]},get tick(){return at}}
})();
