'use strict';
const $=id=>document.getElementById(id);
const cv=$('scene'),movie=$('movie'),stage=$('stage'),seek=$('seek'),pick=$('club'),cam=$('camera'),note=$('status');
const params=new URLSearchParams(location.search);
const D=Dance.duration,icon=$('play').querySelector('path');
let video=false,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,t=0,last=0,ready=false,focus=false,armed=false,resume=false,loading=false;
let kit,paintAt=-1,dirty=true;
const render=params.has('render');
window.ready=Dance.load();
function message(text){note.hidden=!text;note.textContent=text}
function team(){
 kit=Rink.kits.get({id:pick.value});$('crest').innerHTML=Rink.crests.badge(kit);
 dirty=true
}
function size(){
 const a=stage.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2,1600/Math.max(a.width,a.height));
 cv.width=Math.max(1,Math.round(a.width*k));cv.height=Math.max(1,Math.round(a.height*k));dirty=true
}
function clock(){
 seek.value=t;
 const text=t.toFixed(1).replace('.',',')+' / 6,4 с';if($('clock').textContent!==text)$('clock').textContent=text
}
function redraw(){
 if(video||!ready||!dirty||cv.width<2||cv.height<2)return;
 Dance.paint(cv,t,kit,cam.value);dirty=false
}
function playback(){
 const label=paused?'Смотреть':'Пауза';
 for(const b of [$('play'),$('hit')]){b.setAttribute('aria-label',label);b.title=label}
 icon.setAttribute('d',paused?'M6 3L21 12L6 21Z':'M5 4H10V20H5ZM14 4H19V20H14Z');
 if(!video||paused)movie.pause();
 else movie.play().catch(e=>{
  if(!video||paused||e.name==='AbortError')return;
  paused=true;playback();message('Нажми ▶ для запуска видео')
 })
}
function switchTo(next){
 if(next===video)return;
 video=next;cv.hidden=next;movie.hidden=!next;
 $('pick').hidden=$('angle').hidden=next;$('fileInfo').hidden=!next;
 $('anim').setAttribute('aria-pressed',String(!next));$('mp4').setAttribute('aria-pressed',String(next));
 $('format').textContent=next?'ВИДЕО  /  MP4':'АНИМАЦИЯ';
 if(video){
  if(!movie.getAttribute('src')){
   loading=true;message('Загружаем видео…');movie.src='intermission.mp4';movie.load()
  }else if(movie.error){message('Видео недоступно. Выбери анимацию.');return}
  if(!loading)movie.currentTime=Math.min(t,D-.015)
 }else{message('');size();redraw()}
 playback()
}
function run(now){
 const delta=Math.min(.09,(now-(last||now))/1000);last=now;
 if(!armed&&video&&!loading)t=movie.currentTime;
 if(!armed&&!paused&&!video){t=(t+delta)%D;dirty=true}
 if(dirty&&(paused||armed||now-paintAt>=1000/60-1)){redraw();paintAt=now}
 if(!armed&&!paused)clock();
 requestAnimationFrame(run)
}
function jump(value){
 t=Math.max(0,Math.min(value,D-.002));
 if(video&&!loading)movie.currentTime=t;
 dirty=true;redraw();clock()
}
function play(){paused=!paused;playback()}
function expand(){
 if(document.fullscreenElement){document.exitFullscreen();return}
 focus=!focus;document.querySelector('main').classList.toggle('full',focus);
 if(focus)document.querySelector('main').requestFullscreen?.().catch(()=>{});
 $('expand').setAttribute('aria-label',focus?'Выйти из полноэкранного режима':'На весь экран')
}
if(!render){
 for(const [id,title] of clubs)pick.add(new Option(title,id));
 team();pick.onchange=team;cam.onchange=()=>{dirty=true};
 new ResizeObserver(size).observe(stage);size();
 movie.onloadedmetadata=()=>{loading=false;if(video)movie.currentTime=Math.min(t,D-.015)};
 movie.oncanplay=movie.onplaying=()=>{if(video)message('')};
 movie.onerror=()=>{if(video){message('Видео недоступно. Выбери анимацию.');paused=true;playback()}};
 $('play').onclick=$('hit').onclick=play;$('again').onclick=()=>jump(0);
 $('anim').onclick=()=>switchTo(false);$('mp4').onclick=()=>switchTo(true);
 $('expand').onclick=expand;
 seek.onpointerdown=()=>{armed=true;resume=!paused;paused=true;playback()};
 seek.oninput=()=>jump(+seek.value);
 const release=()=>{if(!armed)return;armed=false;paused=!resume;playback()};
 seek.onpointerup=seek.onpointercancel=seek.onlostpointercapture=release;
 window.addEventListener('pointerup',release);
 document.addEventListener('fullscreenchange',()=>{
  focus=!!document.fullscreenElement;
  document.querySelector('main').classList.toggle('full',focus);
  $('expand').setAttribute('aria-label',focus?'Выйти из полноэкранного режима':'На весь экран')
 });
 document.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&focus&&!document.fullscreenElement)expand();
  if(e.target.matches('select,button,input')||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)play()}
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();jump(t+(e.code==='ArrowRight'?1:-1)*.1)}
 });
 window.ready.then(()=>{
  ready=true;message('');redraw();playback();
  if(location.hash==='#video')switchTo(true);
  requestAnimationFrame(run)
 }).catch(()=>{message('Не удалось открыть арену. Обнови страницу.')})
}
