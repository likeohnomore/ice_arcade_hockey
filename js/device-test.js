// Последовательная диагностика в одной вкладке. В обычной игре модуль неактивен.
'use strict';
(()=>{
 const {perf}=Rink.main;
 if(!perf||new URLSearchParams(location.search).get('test')!=='honor10')return;
 const {ui,profiles,quality,view:v,state:s}=Rink,{$}=v;
 const suite=[
  {id:'A',label:'Ритм браузера',sim:false,arena:false,models:false,hud:false,transfer:'none'},
  {id:'B',label:'Физика и ИИ',sim:true,arena:false,models:false,hud:false,transfer:'none'},
  {id:'C',label:'Арена без игроков',sim:true,arena:true,models:false,hud:false,transfer:'none'},
  {id:'D',label:'Игроки без арены',sim:true,arena:false,models:true,hud:false,transfer:'bitmap'},
  {id:'E',label:'Матч напрямую',sim:true,arena:true,models:true,hud:true,transfer:'direct'},
  {id:'F',label:'Матч с ImageBitmap',sim:true,arena:true,models:true,hud:true,transfer:'bitmap'}
 ];
 // В контрольной паре меняется только сетка игроков. F сохраняет обычный путь.
 const pair=[{...suite[5],id:'F0',label:'Исходные модели',reference:true},
  {...suite[5],label:'Новые модели',reference:false}];
 let cases=suite;
 const runs=[],opening=1,stride=900;
 let current=null,partial=null,progress='',points=[],lock=null,attempt=0;
 const num=x=>x.toFixed(1).replace('.',',');
 const explanations={timeout:'Время вышло.',resize:'Изменился размер экрана.',settings:'Изменились условия.',
  hidden:'Вкладка скрыта.',pause:'Пауза.',interrupted:'Матч прерван.'};
 // В браузере без разрешения на блокировку сна серия по-прежнему доступна.
 async function keepScreen(){
  const id=++attempt;
  try{
   const acquired=await navigator.wakeLock?.request('screen');
   if(id!==attempt||!current)await acquired?.release();
   else lock=acquired
  }catch{}
 }
 function stopScreen(){
  attempt++;
  lock?.release().catch(()=>{});lock=null
 }
 function start(){
  current=cases[runs.length];partial=null;progress='';points=[];
  perf.reset();Rink.motion.reset();
  v.muted=true;Rink.controls.device('touch');profiles.testView();quality.set('60');
  // Одинаковая начальная расстановка. В A часы симуляции остаются на нуле.
  ui.testMatch(5);
  const idle=!current.arena&&!current.models;
  v.can.hidden=idle;$('benchIdle').hidden=!idle;
  $('benchTrack').hidden=!idle;
  $('benchTitle').textContent=current.label;
  $('benchNote').textContent=current.sim?'Матч идёт без отрисовки':'Игра остановлена. Движется только шайба.';
  $('hud').hidden=$('pad').hidden=!current.hud;
  $('benchStop').hidden=false;
  document.body.classList.add('benchActive');
  tickLabel('Прогрев · 10 с')
 }
 function begin(){
  if(current||runs.length===cases.length)return;
  start();keepScreen()
 }
 function tickLabel(label){
  if(progress===label)return;
  progress=label;
  $('benchClock').textContent=(runs.length+1)+'/'+cases.length+' · '+current.id+' · '+current.label+' · '+label
 }
 // Сверяем физические координаты до интерполяции, без привязки к частоте экрана.
 function checkpoint(){
  if(s.tick%stride)return;
  const xy=m=>[Math.round(m.x*100),Math.round(m.y*100)];
  points.push([s.tick,s.phase,...s.score,...xy(s.p),Math.round(s.p.z*100),
   ...s.men.flatMap(xy),...s.keepers.flatMap(xy)])
 }
 function save(){
  const complete=runs.length===cases.length;
  const game=runs.filter(r=>r.workload.sim);
  const sameViewport=runs.length>0&&runs.every(r=>r.screen.deviceDpr===runs[0].screen.deviceDpr&&
   r.screen.css.join()===runs[0].screen.css.join()&&r.canvas.join()===runs[0].canvas.join());
  const common=game.length?Math.min(...game.map(r=>r.checkpoints.length)):0;
  const sameEpisode=common>0&&game.length>1?game.every(r=>JSON.stringify(r.checkpoints.slice(0,common))===
   JSON.stringify(game[0].checkpoints.slice(0,common))):null;
  const paired=cases===pair;
  const comparable=complete&&sameViewport&&sameEpisode===true&&runs.slice(-2).every(r=>r.routeOK&&r.quality.choice==='60');
  const matched=paired&&comparable&&runs[0].renderer.compactModels===0&&runs[1].renderer.compactModels>0;
  perf.download({version:document.querySelector('.revision').textContent,series:'honor10',protocol:paired?'geometry-pair':'isolation-6',
   targetHz:60,complete,order:cases.map(c=>c.id),episode:{opening,input:'neutral',stride,
    fields:['tick','phase','score0','score1','puckXYZ','skatersXY','keepersXY'],coordinateScale:100},
   checks:{sameViewport,commonCheckpoints:common,sameEpisode,
    directVsBitmap:paired?null:comparable,geometryPair:paired?matched:null},
   runs,partial},'Led_07.03a.5_Honor10_low_'+(paired?'F0_F':'ABCDEF')+(complete?'':'_partial'))
 }
 function menu(reason=''){
  v.screen='deviceTest';v.can.hidden=true;
  $('benchIdle').hidden=$('benchStop').hidden=$('home').hidden=$('hud').hidden=$('pad').hidden=true;
  document.body.classList.remove('benchActive');
  const next=cases[runs.length],buttons=[],paired=cases===pair;
  if(!runs.length&&!partial&&!reason)buttons.push(['Сравнить модели',()=>{
   if(!current){cases=pair;begin()}
  },'hot','Один эпизод с прежними и новыми моделями · около 3 минут']);
  if(next)buttons.push([reason?'Продолжить с теста '+next.id:'Начать 6 тестов',begin,buttons.length?'':'hot',
   reason?'Прерванный тест начнётся заново':'Автоматически · около 9–10 минут']);
  if(runs.length||partial)buttons.push(['Сохранить JSON',save,next?'':'hot',next?'Неполная серия':paired?'Оба матча одним файлом':'Все 6 тестов одним файлом']);
  const rows=cases.map((c,i)=>{
   const r=runs[i];
   return '<div><b>'+c.id+'</b><span>'+c.label+'</span><strong>'+(r?num(r.render?.hz??r.live.rafHz)+(r.routeOK===false?' *':''):'')+'</strong></div>'
  }).join('');
  const warning=runs.some(r=>r.routeOK===false)?'<small>* Способ вывода изменился. Подробности в JSON.</small>':'';
  const note=next?(reason?reason+(runs.length?' Завершённые тесты сохранены во вкладке.':''):
   'Оставь телефон вертикально. Не сворачивай Chrome и не касайся экрана. В серии A–F первые два теста идут без поля.'):
   'Частота отрисовки в кадрах/с. В A и B — вызовы браузера в секунду. Сохрани файл до закрытия страницы.';
  ui.panels(next?'Диагностика 60 FPS':'Серия готова',note+'<div class="benchRows">'+rows+'</div>'+warning,buttons,
   'Лёд · 07.03a.5 · Honor 10 · Экономный · '+runs.length+' из '+cases.length);
  $('panel').querySelector?.('.hot')?.focus?.({preventScroll:true})
 }
 function pause(){
  if(!current)return;
  perf.stop('pause');
  const data=perf.exportRun();
  if(data){
   const r=data.renderer;
   data.caseId=current.id;data.workload=current;data.checkpoints=points;data.endTick=s.tick;
   data.routeOK=current.models?r.frames>0&&r.paths.webgl2===r.frames&&
    (r.transfers[current.transfer]||0)>0&&r.transfers[current.transfer]+(r.transfers.none||0)===r.frames:null;
   if(!current.sim){
    data.players=0;data.rate=data.rules=data.clubs=data.camera=data.motion=null;
    data.periodMinutes=data.periods=data.difficulty=null
   }
  }
  current=null;perf.reset();
  if(data?.status==='complete'){
   runs.push(data);
   if(runs.length<cases.length){start();return}
   stopScreen();menu()
  }else{
   partial=data;stopScreen();menu(explanations[data?.status]||'Тест прерван.')
  }
 }
 function afterRender(now){
  const run=perf.current;
  if(!current)return;
  if(!run||!['warming','running'].includes(run.status)||v.screen!=='play'){
   ui.pauseGame();return
  }
  if(!current.arena&&!current.models)$('benchPuck').style.transform='translate3d('+Math.round(Math.sin(now*.0025)*85)+'px,0,0)';
  const warming=run.status==='warming';
  const seconds=Math.ceil((warming?10000-run.warmMs:60000-run.activeMs)/1000);
  tickLabel((warming?'Прогрев · ':'')+seconds+' с')
 }
 $('benchStop').onclick=ui.pauseGame;
 Rink.main.deviceTest={menu,pause,afterRender,checkpoint,opening,get current(){return current}}
})();
