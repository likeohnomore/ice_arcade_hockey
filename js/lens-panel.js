// Настройка вида на остановленном матче, без смены игровых координат.
'use strict';
Rink.lensPanel=(()=>{
 const {view,profiles:P,camera:cam,ui}=Rink,{$}=view;
 const panel=$('lensPanel');
 const presets=['Обзор','Баланс','Крупно','Весь лёд'];
 const marks={off:'Выкл',loose:'Свободная и в полёте',always:'Всегда'};
 let origin='pause';
 const sliders=[['zoom','Приближение',25,150,'%'],['tilt','Наклон',0,90,'°'],['persp','Перспектива',0,100,'%'],['diag','Диагональ ТВ',0,24,'°']];
 const options=(arr,key)=>arr.map((label,i)=>'<button data-'+key+'="'+i+'">'+label+'</button>').join('');
 const slidersMarkup=list=>list.map(([id,text,min,max])=>'<label class="lens-slider" id="row-'+id+'">'+text+'<output id="out-'+id+'"></output><input type="range" id="cam-'+id+'" min="'+min+'" max="'+max+'" step="1"></label>').join('');
 panel.innerHTML='<div class="lens-top"><div><small>ЛЁД &nbsp; / &nbsp; ИЗОБРАЖЕНИЕ</small><h2>Камера</h2></div><button id="camClose" aria-label="Закрыть">×</button></div>'+
 '<div class="lens-tabs">'+options(['За воротами','С трибуны · ТВ'],'view')+'</div>'+
 '<div class="lens-presets">'+options(presets,'preset')+'</div>'+
 '<div class="lens-sliders">'+slidersMarkup(sliders.slice(0,1))+'</div>'+
 '<button id="camMarker"><span>Метка шайбы</span><strong></strong></button>'+
 '<button id="camFine" aria-controls="camAdvanced" aria-expanded="false">Точная настройка ⌄</button>'+
 '<div class="lens-sliders" id="camAdvanced">'+slidersMarkup(sliders.slice(1))+'</div>'+
 '<button id="camFlight"  aria-pressed="false">Проба полёта · 1,2 фута</button>'+
 '<div id="camNote"></div><div class="lens-bottom"><button id="camReset">Сбросить ракурс</button><button id="camDone">‹　Назад</button></div>';
 let fine=false;
 $('camFine').onclick=()=>{fine=!fine;refresh();if(!fine)view.previewFlight=false;$(fine?'camAdvanced':'camFine').scrollIntoView?.({block:'nearest'})};
 function refresh(){
  $('camFine').setAttribute('aria-expanded',String(fine));
  $('camFine').textContent=fine?'Скрыть точные настройки ⌃':'Точная настройка ⌄';
  $('camAdvanced').hidden=!fine;
  $('row-tilt').hidden=$('row-persp').hidden=!fine;

  const p=P.current();
  for(const b of panel.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',+b.dataset.view===+P.side);
  for(const b of panel.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed',+b.dataset.preset===p.mode);
  $('row-diag').hidden=!fine||!P.side;
  for(const [id,,, ,suffix] of sliders){
   const el=$('cam-'+id),v=id==='zoom'&&p.mode===3?Math.round(view.optics.fitted||40):p[id];
   el.value=v;$('out-'+id).textContent=id==='zoom'&&p.mode===3?'Авто':v+suffix;
   el.style.setProperty('--pos',(el.value-el.min)/(el.max-el.min)*100+'%')
  }
  $('camMarker').lastChild.textContent=marks[p.marker||'always'];
  $('camFlight').hidden=!fine||Rink.state.mode==='free'||!!Rink.state.p.frozen;
  $('camFlight').setAttribute('aria-pressed',!!view.previewFlight);
  $('camFlight').textContent=view.previewFlight?'Вернуть шайбу на лёд':'Проба полёта · 1,2 фута';
  $('camNote').textContent=p.tilt<1?'На уровне льда прицел мышью отключён.':p.tilt<15?'Низкий ракурс для просмотра. Приподними камеру для игры.':p.mode===3?'Нажми «Весь лёд» ещё раз, чтобы вернуться.':(p.mode===-1?'Свой ракурс. ':'')+(view.touch?'Настройки сохраняются отдельно для каждой камеры.':'V — ракурс · 1–4 — пресеты · R — сброс');
  view.redraw=true
 }
 function open(){
  fine=false;origin=view.screen;if(!view.demonstrating)ui.clearInput();view.screen='lens';$('shade').hidden=$('home').hidden=$('hud').hidden=$('pad').hidden=true;
  panel.hidden=false;document.body.classList.add('lens-on');refresh();cam.updateCam(1);refresh();panel.scrollTop=0;
  panel.querySelector('[data-view][aria-pressed=true]').focus({preventScroll:true})
 }
 function close(){
  view.previewFlight=false;
  if(!view.demonstrating)ui.clearInput();document.body.classList.remove('lens-on');panel.hidden=true;
  if(origin==='home'){ui.refreshMenu();view.screen='home';$('home').hidden=false}
  else{$('hud').hidden=false;ui.pauseGame()}
  cam.updateCam(1)
 }
 function run(fn){fn();if(view.screen==='lens'){refresh();cam.updateCam(1)}}
 function shortcut(e){
  if(e.ctrlKey||e.altKey||e.metaKey||!['lens','play','pause'].includes(view.screen))return false;
  const code=e.code;
  if(view.screen==='play'&&Rink.bind.assigned('pc',code))return false;
  if(view.screen==='lens'&&code==='Escape')close();
  else if(code==='KeyV')run(()=>P.switchTo(!P.side));
  else if(/^Digit[1-4]$/.test(code))run(()=>P.preset(+code.at(-1)-1));
  else if(code==='KeyR'&&view.screen==='lens')$('camReset').click();
  else return false;
  if(view.screen==='pause'&&code!=='Escape')ui.pauseGame();
  return true
 }
 for(const b of panel.querySelectorAll('[data-view]'))b.onclick=()=>run(()=>P.switchTo(!!+b.dataset.view));
 for(const b of panel.querySelectorAll('[data-preset]'))b.onclick=()=>run(()=>P.preset(+b.dataset.preset));
 for(const [id]of sliders)$('cam-'+id).oninput=e=>run(()=>P.adjust(id,e.target.value));
 $('camMarker').onclick=()=>run(()=>P.marker(P.markers[(P.markers.indexOf(P.current().marker||'always')+1)%3]));
 $('camFlight').onclick=()=>{view.previewFlight=!view.previewFlight;refresh()};
 $('camReset').onclick=()=>{view.previewFlight=false;run(P.reset)};
 $('camClose').onclick=$('camDone').onclick=close;
 $('cameraButton').onclick=open;
 return {open,close,shortcut,refresh}
})();
