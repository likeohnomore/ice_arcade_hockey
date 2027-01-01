// Плеер работает по времени экрана, вне симуляции матча.
'use strict';
Rink.replay=(()=>{
 const {view:v,state:s,tape,dt,geo:{FT},mix,clamp,dir,opp}=Rink;
 const {$,c}=v,root=$('replay'),seek=$('rpSeek'),track=$('rpTrack');
 const names={tv:'ТВ',net:'За воротами',eye:'Вратарь',star:'Автор гола',main:'Основная'};
 const speeds=[0,1,.5,.25];
 let clip=null,angles=[],index=0,speed=0,at=0,paused=false,dirty=false;
 let size='',lastDevice='',scrub=false,series=false;
 const hasNext=()=>series&&index+1<angles.length;
 const done=()=>at===clip.end&&!hasNext();
 const progress=t=>100*(t-clip.start)/(clip.end-clip.start);
 const ramp=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const remaining=()=>(clip.tick-at)*dt;
 function rate(){
  if(speeds[speed])return speeds[speed];
  const t=remaining();
  // Общий план показывает атаку, затем короткие повторы самого броска.
  if(series&&index>0)return t>.32?1:t>.11||t<-.10?.5:.25;
  return t>.56?1:t>.19?.5:.25
 }
 const label=x=>x.toString().replace('.',',')+'×';
 function open(){
  const q=tape.clip;
  if(!q||q.played||cut||!Rink.post.active||s.phase!=='goal'||v.screen!=='play')return false;
  clip=q;clip.played=true;angles=['tv','net'];
  if(!clip.empty)angles.push('eye');
  if(clip.author!=null)angles.push('star');
  angles.push('main');index=speed=0;paused=scrub=false;series=Rink.broadcast.series;
  at=startTick();resetPad();
  Rink.ui.clearInput();Rink.motion.reset();
  $('pad').hidden=$('skipStop').hidden=true;
  const team=clip.clubs?.[clip.team]||(clip.team?'ГОСТИ':'ДОМА');
  $('rpTeam').textContent=team;
  $('rpScore').textContent=clip.score.join('∶');
  const sec=clip.clock;
  const clock=sec==null?'':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  $('rpCredit').textContent=(clip.author!=null?'№'+clip.author+' '+(clip.name||team):'Гол · '+team)+'  ·  '+clip.period+'  '+clock;
  seek.min=clip.start;seek.max=clip.end;
  const pct=progress(clip.tick);
  track.style.setProperty('--rp-goal','calc('+pct+'% + '+(6.5-13*pct/100)+'px)');
  dirty=true;size=lastDevice='';transition(false);return true
 }
 const wipe=$('rpWipe'),sheet=$('rpSheet'),stamp=$('rpStamp');
 let cut=null;
 const startTick=()=>Math.max(clip.start,clip.tick-(series&&index>0?1.15:2.6)/dt);
 function show(){
  $('hud').hidden=$('pad').hidden=true;root.hidden=false;
  buttons();paint()
 }
 function close(){
  resetPad();clip=null;scrub=paused=series=false;root.hidden=true;
  $('hud').hidden=false;
  Rink.ui.clearInput();Rink.pad.resetMenu?.();
  v.redraw=true
 }
 // Синхронизация с игровым кадром. Заставка не расходует время повтора
 // и не зависит от событий animationend при сворачивании приложения.
 function transition(out){
  if(v.reduce){out?close():show();return}
  cut={out,elapsed:0,covered:false,duration:out?.46:.64};
  $('rpStampText').textContent=out?'В МАТЧ':'ПОВТОР';
  wipe.hidden=false;advance(0)
 }
 // Общий переход для повтора, перерыва и открытия матча.
 function wipeAt(t,out){
  const x=ramp(t/.4)+ramp((t-.60)/.4)-1;
  sheet.style.transform='translate3d('+(out?-x:x)*115+'%,0,0) skewX(-15deg)';
  const weight=ramp((t-.24)/.14)*(1-ramp((t-.62)/.14));
  stamp.style.opacity=weight;
  stamp.style.transform='translate3d(0,'+(1-weight)*6+'%,0) scale('+(1.14-.21*t)+')'
 }
 function advance(elapsed){
  const w=cut;
  w.elapsed+=elapsed;
  const t=Math.min(1,w.elapsed/w.duration);
  wipeAt(t,w.out);
  if(!w.covered&&t>=.48){
   // Обязательно показываем хотя бы один полностью закрытый кадр.
   w.covered=true;w.elapsed=w.duration*.5;
   sheet.style.transform='skewX(-15deg)';
   // При выходе раскрываем уже вбрасывание или итоги. Последние
   // такты празднования идут в обычном цикле под закрытой заставкой.
   if(w.out)close();else show();
   return
  }
  if(t>=1){wipe.hidden=true;cut=null}
 }
 function reveal(elapsed){
  if(cut?.out&&cut.covered&&(s.phase!=='goal'||v.screen!=='play'))advance(elapsed)
 }
 function finish(){
  if(clip&&!cut)transition(true)
 }
 function buttons(){
  const ended=done(),name=names[angles[index]];
  root.classList.toggle('done',ended);
  $('rpName').textContent=name;
  $('rpCount').textContent=series?'Серия '+(index+1)+'/'+angles.length:'Вручную';
  $('rpCamera').setAttribute('aria-label',name+' · '+(series?'Серия, '+(index+1)+' из '+angles.length:'Вручную')+' · Сменить ракурс');
  $('rpGlyph').setAttribute('d',paused?'M7 5l11 7-11 7Z':'M8 5v14m8-14v14');
  $('rpPause').setAttribute('aria-label',ended?(series?'Повторить серию':'Ещё раз'):paused?'Продолжить повтор':'Пауза повтора');
  const pad=v.device==='pad',glyph=i=>Rink.bind.label(i,'pad');
  const action=ended?'Ещё раз':paused?'Смотреть':'Пауза';
  root.classList.toggle('padReplay',pad);
  $('rpExitKey').textContent=pad?glyph(1):'';
  $('rpPlayKey').textContent=pad?glyph(0):'';
  $('rpFirstKey').textContent=pad?glyph(3):'';
  $('rpRateKey').textContent=pad?glyph(2):'';
  $('rpSpeedText').textContent=speed?label(speeds[speed]):'Авто';
  $('rpPrev').textContent=pad?glyph(4):'‹';
  $('rpNext').textContent=pad?glyph(5):'›';
  $('rpKeys').textContent=v.touch?'':pad?
   glyph(0)+'  '+action+'   ·   Левый стик — ракурс   ·   Правый или '+glyph(6)+' / '+glyph(7)+' — перемотка   ·   ↓  Гол':
   '← →  Ракурс     ·     P  Пауза     ·     R  Сначала     ·     Пробел  В матч';
  lastDevice=v.device
 }
 function suspend(){
  if(!clip)return;
  // Если уход совпал с переходом на лёд, оставляем открытым плеер.
  if(cut?.out){cut=null;wipe.hidden=true}
  scrub=false;resetPad();pause(true)
 }
 function pause(value=!paused){
  if(!clip)return;
  if(!value&&done()){
   if(series)index=0;
   at=startTick()
  }
  paused=value;dirty=true;buttons()
 }
 function change(step){
  if(!clip)return;
  series=false;
  if(at===clip.end)paused=true;
  index=(index+step+angles.length)%angles.length;
  // Смена камеры сохраняет позицию даже в последние мгновения броска.
  dirty=true;buttons()
 }
 function jump(t,stop=true){
  if(!clip)return;
  const refresh=series||paused!==stop||at===clip.end;
  series=false;
  at=clamp(t,clip.start,clip.end);
  if(refresh||at===clip.end)pause(stop);else dirty=true
 }
 function cycle(){
  if(!clip)return;
  speed=(speed+1)%speeds.length;dirty=true;buttons()
 }
 function key(code){
  if(cut||!clip)return;
  if(code==='Escape'||code==='Space')finish();
  else if(code==='KeyP'||code==='Enter')pause();
  else if(code==='KeyR'||code==='Home')jump(clip.start,false);
  else if(code==='End'||code==='KeyG')jump(clip.tick);
  else if(code==='ArrowLeft'||code==='ArrowRight')change(code==='ArrowRight'?1:-1);
  else if(code==='ArrowDown'||code==='ArrowUp')cycle();
  else if(code==='Comma'||code==='Period')jump(at+(code==='Period'?1:-1))
 }
 // Управление повтором не меняет назначения кнопок на льду. Стики
 // после гола, переключения устройства и переподключения ждут нейтрали.
 let cameraReady=false,seekReady=false,holdDir=0,heldSince=0,lastPoll=0;
 function resetPad(){
  cameraReady=seekReady=false;holdDir=0
 }
 function pad(press,lx=0,ly=0,rx=0,lt=0,rt=0,now=0){
  if(!clip)return;
  // Не переносим наклон или нажатия с игры через заставку.
  if(cut||v.device!=='pad'){
   cameraReady=Math.abs(lx)<.31;
   seekReady=Math.max(Math.abs(rx),lt,rt)<.12;holdDir=0;return
  }
  const amount=rt>.16||lt>.16?rt-lt:rx;
  if(Math.abs(lx)<.31)cameraReady=true;
  const step=cameraReady&&Math.abs(lx)>.57&&Math.abs(lx)>Math.abs(ly)?Math.sign(lx):0;
  if(step)cameraReady=false;
  if(Math.max(Math.abs(rx),lt,rt)<.12){holdDir=0;seekReady=true}
  if(press(1))finish();
  else if(press(0)||press(9))pause();
  else if(press(3))jump(clip.start,false);
  else if(press(4)||press(14))change(-1);
  else if(press(5)||press(15))change(1);
  else if(press(2)||press(12))cycle();
  else if(press(13))jump(clip.tick);
  else if(step)change(step);
  else if(seekReady&&Math.abs(amount)>.16){
   // Лёгкое нажатие даёт один такт. При удержании дальность зависит
   // от отклонения и времени, а не от частоты обновления экрана.
   const dir=Math.sign(amount);
   if(dir!==holdDir){
    holdDir=dir;heldSince=lastPoll=now;jump(Math.round(at)+dir)
   }else if(now-heldSince>155){
    const ms=clamp(now-Math.max(lastPoll,heldSince+155),0,80);
    lastPoll=now;
    const rate=(.12+2.55*amount*amount)*(.32+.68*ramp((now-heldSince-180)/480));
    const t=clamp(at+dir*rate*ms/(1000*dt),clip.start,clip.end);
    if(t!==at)jump(t)
   }
  }else return;
  if(holdDir&&(press(0)||press(3)||press(9)||press(13)))resetPad()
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
  if(cut){advance(elapsed);return}
  if(v.device!==lastDevice){buttons();dirty=true}
  if(!paused&&!scrub){
   if(at===clip.end&&hasNext()){
    // Склейка только после последнего кадра предыдущего плана.
    index++;at=startTick();buttons();dirty=true
   }else{
    const next=at+elapsed*rate()/dt;
    // Даже при редких кадрах показать саму точку пересечения.
    if(at<clip.tick&&next>=clip.tick){at=clip.tick;dirty=true}
    else at=Math.min(clip.end,next);
    if(done()){
     if(Rink.main.autoPlay){paint();finish();return}
     pause(true)
    }
    if(paintGame||at===clip.end)dirty=true
   }
  }
  if(dirty||size!==v.w+'x'+v.h)paint()
 }
 function paint(){
  if(angles[index]==='eye')eyePlan();
  const q=tape.sample(at);
  if(!q){pause(true);return}
  const lens=camera(q,angles[index]);
  root.classList.toggle('throughMask',lens.mask);
  if(lens.mask)q.keepers.splice(q.keepers.indexOf(q.goalie),1);
  Rink.camera.replayFrame(lens,q);
  const t=remaining();
  if(!scrub)seek.value=at;
  track.style.setProperty('--rp-fill',progress(at)+'%');
  $('rpMoment').textContent=done()?'Конец повтора':(at===clip.tick?'ГОЛ':(t>0?'−':'+')+Math.abs(t).toFixed(2).replace('.',',')+' с')+'  ·  '+(paused?'Пауза':label(rate()));
  $('rpLine').classList.toggle('on',at===clip.tick);
  seek.setAttribute('aria-valuetext',$('rpMoment').textContent);
  size=v.w+'x'+v.h;dirty=false
 }

 // Одна мировая система координат. Ракурсы не трогают профили камеры
 // или матрицу, по которой в следующем розыгрыше пересчитывается ввод.
 // Составляем монтаж один раз при первом выборе. Считываем из записи только
 // шайбу и вратаря. План не зависит от того, в какую сторону идёт перемотка.
 function eyePlan(){
  if(clip.overhead)return;
  const d=dir(clip.team),spans=clip.overhead=[];
  // Оставляем время на сам бросок, но не смотрим сквозь собственные щитки.
  // Соседние добивания склеиваем, чтобы камера не мигала при каждом касании.
  const add=(start,end)=>{
   const last=spans.at(-1);
   if(last&&start-last[1]<.55/dt)last[1]=Math.max(last[1],end);
   else spans.push([start,end])
  };
  for(let t=clip.start;t<clip.tick;t+=3){
   const q=tape.sample(t,true),g=q.goalie;
   if(!g){add(t-3,t+3);continue}
   const along=(g.y-q.p.y)*d/FT,across=(g.x-q.p.x)/FT;
   if(along<2.8||Math.hypot(along,across)<4.4){
    add(t-3,t+23)
   }
  }
  add(clip.tick-4,clip.end);
  // Стык на последнем подлёте подбираем с точностью до такта.
  const last=spans.at(-1);
  if(last[0]>clip.tick-21){
   let t=clip.tick;
   for(;t>Math.max(clip.start,clip.tick-21);t--){
    const q=tape.sample(t,true),g=q.goalie;
    if(g&&(g.y-q.p.y)*d>FT*3.9)break
   }
   last[0]=Math.min(clip.tick-4,t+1)
  }
 }
 // Ракурс следует за головой вратаря. Поворот к шайбе сохраняет фокусное расстояние.
 function helmet(q,W,H,center,room,d){
  const g=q.goalie,u=Rink.geo.keeperUnit/FT;
  const ex=g.x/FT+(g.lean*7+g.slide*g.drop*4+11*Math.cos(g.body))*u;
  const ey=g.y/FT+11*Math.sin(g.body)*u;
  const eye=(52-13.4*g.drop)*u;
  const x=(ex-q.focusX/FT)*d,y=(ey-q.focusY/FT)*d;
  const pan=Math.atan2(x,Math.max(5.5,y));
  const yaw=(d<0?Math.PI:0)+pan;
  const sinY=Math.sin(yaw),cosY=Math.cos(yaw);
  const tilt=Math.atan2(eye,clamp(Math.hypot(x,y),5.5,18));
  const Y=Math.sin(tilt),Z=Math.cos(tilt),radius=eye/Y;
  const focal=Math.min(W*.82,room*.98);
  return {W,H,k:focal/radius,Y,Z,sinY,cosY,worldX:ex-sinY*radius*Z,worldY:ey-cosY*radius*Z,
   cx:W*.5,cy:center+room*.085,invD:1/radius,D_clip:radius*.8,camX:ex,camY:ey,
   sideCam:Math.abs(sinY)>.72,wide:false,markerMode:'off',replay:true,mask:true,age:q.age,cheering:-1}
 }
 const aboveGoal=()=>clip.overhead.some(([a,b])=>at>=a&&at<=b);
 function camera(q,id){
  const W=1080*v.w/v.h,H=1080,short=v.h<=500;
  const top=(short?49:62)*H/v.h,bottom=(short?100:v.touch?135:158)*H/v.h;
  const room=Math.max(150,H-top-bottom),center=(top+H-bottom)/2;
  const d=dir(clip.team),gy=opp(clip.team)/FT,px=q.p.x/FT,py=q.p.y/FT;
  const fx=px+clamp(q.focusX/FT-px,-8,8),fy=py+clamp(q.focusY/FT-py,-8,8);
  const distance=Math.hypot(fx,fy-gy);
  const close=1-ramp((distance-4)/31);
  let worldX=px,worldY=py,cx=W/2,cy=center+room*.075;
  let yaw=0,tilt=31,invD=1/95,k=Math.min(W/45,room/29),wide=false;
  if(id==='main'){
   yaw=q.yaw;tilt=Math.asin(clamp(q.Y,0,1))*180/Math.PI;invD=clip.persp||0;
   worldX=q.worldX;worldY=q.worldY;cx=q.cx*W;cy=q.cy*H;
   k=q.k*Math.min(1,W/clip.width);wide=clip.wide
  }else if(id==='tv'){
   yaw=Math.PI/2-d*.25;tilt=31;invD=1/90;
   // Не дёргаем объектив за шайбой у ближней штанги.
   const pull=close*(W<H?.46:.58);
   worldX=fx*(1-pull);worldY=mix(fy,gy-d*(W<H?6:9),pull);
   k=mix(Math.min(W/49,room/32),Math.min(W/23,room/17),close);
  }else if(id==='net'){
   yaw=d<0?Math.PI-.14:.14;tilt=33+8*close;invD=1/56;
   worldX=fx*(1-.65*close);worldY=mix(fy,gy-d*4,close*.8);
   k=mix(Math.min(W/38,room/29),Math.min(W/20,room/17),close)
  }else if(id==='eye'){
   // Монтажная склейка на отдельную камеру над линией. Оставляем
   // в кадре и вратаря, и створ. Без вращения на последних кадрах.
   if(q.goalie&&!aboveGoal())return helmet(q,W,H,center,room,d);
   yaw=d<0?Math.PI:0;tilt=78;invD=1/42;
   worldX=0;worldY=gy-d*2.35;cy=center;
   k=Math.min(W/10.5,room/13.5)
  }else if(id==='star'){
   const m=q.author;
   yaw=Math.PI/2+.49*d;tilt=22+close*9;invD=1/72;
   if(m){
    // Сохраняем крупный план у крюка, затем переводим камеру
    // на полёт. При дальнем броске начинаем перевод раньше.
    const gap=Math.hypot(m.x/FT-fx,m.y/FT-fy);
    const t=Math.max(ramp((.55-remaining())/.43),ramp((gap-4)/18)*ramp((1.3-remaining())/.8));
    worldX=mix(m.x/FT,fx,t);worldY=mix(m.y/FT,fy,t);
    k=mix(Math.min(W/15,room/12),Math.min(W/20,room/15),t)
   }
  }
  const sinY=Math.sin(yaw),cosY=Math.cos(yaw),angle=tilt*Math.PI/180;
  const Y=Math.sin(angle),Z=Math.cos(angle),dist=invD?Z/invD:0;
  const f={W,H,k,Y,Z,sinY,cosY,worldX,worldY,cx,cy,invD,D_clip:invD?.8/invD:1e9,
   sideCam:id==='main'?clip.side:Math.abs(sinY)>.72,wide,markerMode:'off',camX:worldX+dist*sinY,camY:worldY+dist*cosY,
   replay:true,mask:false,age:q.age,cheering:at>=clip.tick?clip.team:-1};
  // В финале броска оставляем между панелями весь створ и шайбу.
  // Все точки считаются в той же проекции, что лёд и модели.
  let lo=Infinity,hi=-Infinity,up=Infinity,down=-Infinity;
  function include(x,y,z){
   const dx=x-worldX,dy=y-worldY,u=dx*cosY-dy*sinY,h=dx*sinY+dy*cosY;
   const scale=1/Math.max(.16,1-(h*Z+z*Y)*invD);
   const a=u*scale,b=(h*Y-z*Z)*scale;
   lo=Math.min(lo,a);hi=Math.max(hi,a);up=Math.min(up,b);down=Math.max(down,b)
  }
  include(px,py,q.p.z/FT);
  const nose=lo,height=up;
  const final=id==='eye'?1:1-ramp((remaining()-.015)/.14);
  if(final>0){
   if(id==='eye'&&q.goalie)include(q.goalie.x/FT,q.goalie.y/FT,5);
   const a=Rink.N/FT,h=Rink.flight.barZ/FT;
   for(const x of [-a,a]){
    include(x,gy,0);include(x,gy,h);
    include(x*.88,gy+d*Rink.geo.netDepth/FT,0)
   }
  }
  const padX=W*.075,padY=room*.105;
  const fit=Math.min(k,(W-2*padX)/Math.max(.01,hi-lo),(room-2*padY)/Math.max(.01,down-up));
  f.k=mix(k,fit,final);
  const focus=id==='star'&&q.author?1-ramp((remaining()-.12)/.12):1;
  const limitX=clamp(cx,W*.125-nose*f.k,W*.875-nose*f.k);
  const limitY=clamp(cy,top+room*.15-height*f.k,top+room*.85-height*f.k);
  f.cx=mix(cx,limitX,focus);f.cy=mix(cy,limitY,focus);
  if(final>0){
   const targetX=clamp(limitX,padX-lo*fit,W-padX-hi*fit);
   const targetY=clamp(limitY,top+padY-up*fit,top+room-padY-down*fit);
   f.cx=mix(f.cx,targetX,final);f.cy=mix(f.cy,targetY,final)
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
 return {open,finish,frame,reveal,wipeAt,pause,suspend,change,jump,key,pad,highlight,
  resetPad,get seconds(){return clip?remaining():0},get exiting(){return !!cut?.out},get transitioning(){return !!cut},
  get active(){return !!clip},get paused(){return paused},get angle(){return angles[index]},get tick(){return at}}
})();
