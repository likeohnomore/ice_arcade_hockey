// Профиль выбирает графику и частоту отрисовки. Шаг симуляции остаётся фиксированным.
'use strict';
Rink.quality=(()=>{
 const {view:v}=Rink;
 const names={auto:'Авто','120':'Высокие','60':'Экономный · 60',full:'Максимум'};
 let cap=false,choice='auto',active='120',elapsed=0,count=0,streak=0,hold=0,retried=false,match;
 function reset(){elapsed=count=streak=0}
 function apply(id){
  if(id===active)return;
  active=id;
  // Не возвращаем старые штрихи при выходе из экономного режима, включая «Авто».
  if(id==='60')Rink.state.marks.length=0;
  // Не вызываем resize и updateCam. Ввод и интерполяция сохраняют историю.
  if(v.w)Rink.camera.sizeBuffer();
  v.redraw=true
 }
 function set(id){
  if(!Object.hasOwn(names,id))id='auto';
  choice=id;retried=false;hold=0;reset();
  apply(id==='auto'?'120':id);
  Rink.main.perf?.graphicsChanged()
 }
 function observe(ms,live,events){
  if(choice!=='auto')return;
  if(match!==events){match=events;reset();hold=0;retried=false;apply('120')}
  if(!live||!(ms>0))return;
  ms=Math.min(ms,250);
  if(hold>0){hold-=ms;return}
  // Два окна по 2 с активной игры. Для восстановления нужен запас.
  elapsed+=ms;count++;
  if(elapsed<2000)return;
  const hz=count*1000/elapsed;
  elapsed=count=0;
  const change=active==='120'?hz<56:!retried&&hz>72;
  streak=change?streak+1:0;
  if(streak<2)return;
  if(active==='60')retried=true;
  apply(active==='120'?'60':'120');
  hold=12000;reset()
 }
 function dpr(ratio){return Math.min(active==='60'?1.5:2,ratio||1)}
 // Экранная высота модели в центре кадра, без колебаний из-за движения игрока.
 // Выбор сетки для каждой модели выполняется отдельно в players.js.
 function scale(f){
  if(active==='full'||!f.W||!f.k||!f.H)return 3;
  const px=6.1*f.k*v.can.height/f.H;
  if(active==='60')return px<=106?1.5:px<=154?2:2.5;
  return px<=65?1.5:px<=118?2:px<=153?2.5:3
 }
 return {names,set,observe,dpr,scale,get capped(){return cap},setCap(value){cap=!!value},get frameLimit(){return cap||active==='60'?60:0},get economy(){return active==='60'}, get choice(){return choice},get active(){return active},
  get label(){return choice==='auto'?'Авто · '+names[active]:names[choice]}}
})();
