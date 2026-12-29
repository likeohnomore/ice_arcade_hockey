// Захват доступен только на льду. В меню браузер управляет указателем сам.
'use strict';
Rink.mouseLock=(()=>{
 const {view:v,ui,bind,state:s}=Rink,{can,$}=v;
 const marker=$('aimD'),hint=$('mouseHintD');
 const supported=typeof can.requestPointerLock==='function'&&typeof document.exitPointerLock==='function';
 let locked=false,pending=false,cancelled=false,leaving=false,declined=false,escapeUntil=0;
 let x=0,y=0,shown=false,timer;
 const owns=()=>document.pointerLockElement===can;
 const playable=()=>bind.mouseLock&&v.screen==='play'&&!v.touch&&v.device==='keyboard'&&
   !v.demonstrating&&!s.dekeDrill?.demo&&!document.hidden&&!Rink.main.deviceTest&&
   !Rink.replay?.active&&!Rink.replay?.transitioning&&!Rink.broadcast?.active&&!s.medical?.choice;
 function notice(text){
  hint.textContent=text;hint.hidden=false;clearTimeout(timer);
  timer=setTimeout(()=>{hint.hidden=true},2400)
 }
 function position(a,b){
  x=Rink.clamp(a,0,Math.max(0,v.w-1));y=Rink.clamp(b,0,Math.max(0,v.h-1));
  marker.style.transform='translate3d('+x+'px,'+y+'px,0)';
  return {x,y}
 }
 function release(){
  declined=false;
  if(pending)cancelled=true;
  locked=false;marker.hidden=hint.hidden=true;
  if(!leaving&&owns()){
   leaving=true;
   document.exitPointerLock()
  }
 }
 function sync(){
  if((locked||pending)&&!playable())release()
 }
 function fail(){
  if(!pending)return;
  pending=false;
  if(cancelled||!playable())return;
  // Не запрашиваем захват при каждом броске. Пауза или смена устройства сбросит отказ.
  declined=true;
  notice('Курсор свободен · захват недоступен. Повторить можно после паузы.')
 }
 document.addEventListener('pointerlockerror',fail);
 document.addEventListener('pointerlockchange',()=>{
  if(owns()){
   if(leaving)return;
   const accept=pending&&!cancelled&&playable();
   pending=false;
   if(!accept){release();return}
   locked=true;marker.hidden=false;
   if(!shown){notice('Мышь в игре · Esc — пауза и выход из захвата');shown=true}
   return
  }
  const escaped=locked&&!leaving;
  locked=leaving=false;marker.hidden=hint.hidden=true;
  if(escaped&&playable()){
   escapeUntil=performance.now()+240;
   ui.pauseGame()
  }
 });
 function down(e){
  if(locked)return {x,y};
  const point={x:e.clientX,y:e.clientY};
  if(!supported||!playable()||e.isTrusted===false||pending||leaving||document.pointerLockElement||
    (e.button===1&&!bind.assigned('pc','Mouse1'))||declined||Rink.post.active||s.phase==='goal'||s.phase==='whistle')return point;
  position(point.x,point.y);pending=true;cancelled=false;
  try{can.requestPointerLock()?.catch(fail)}catch{fail()}
  return point
 }
 function move(e){
  if(!locked||!owns()||!playable())return;
  const scale=(bind.mouseSpeed??100)/100;
  return position(x+(e.movementX||0)*scale,y+(e.movementY||0)*scale)
 }
 // В режиме захвата браузер адресует нажатия холсту даже над кнопкой паузы.
 function hud(e){
  if(!locked||e.button!==0)return false;
  const b=document.elementFromPoint(x,y)?.closest?.('#hud button');
  if(!b||b.disabled)return false;
  b.click();sync();return true
 }
 function consumeEscape(e){
  if(performance.now()<escapeUntil&&v.screen==='pause'){e.preventDefault();return true}
  if(!locked||v.screen!=='play')return false;
  e.preventDefault();ui.pauseGame();return true
 }
 function resize(){if(locked)v.mouse=position(x,y)}
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
 return {supported,down,move,hud,sync,resize,release,consumeEscape,get active(){return locked||owns()}}
})();
