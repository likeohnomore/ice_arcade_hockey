// Матрица измерений доступна только по ссылке Honor 10. Устройство не определяется автоматически.
'use strict';
(()=>{
 const {perf}=Rink.main;
 if(!perf||globalThis.location.search!=='?test=honor10')return;
 const {ui,profiles,quality,view:v,state:s}=Rink,{$}=v;
 const cases=[
  {id:'A',players:5,quality:'120',hint:'Базовая нагрузка'},
  {id:'B',players:3,quality:'120',hint:'Меньше игроков при той же чёткости'},
  {id:'C',players:5,quality:'60',hint:'Полные составы при меньшем разрешении'}
 ];
 const title=c=>c.id+' · '+c.players+'×'+c.players+' · '+quality.names[c.quality];
 const results=new Map();
 let current=null,partial=null,progress='';
 const num=x=>x.toFixed(1).replace('.',',');
 const report=r=>num(r.live.rafHz)+' кадр/с · p95 '+num(r.live.p95)+' мс · '+r.target60.over25ms+' дольше 25 мс';
 function start(c){
  current=c;partial=null;progress='';perf.reset();
  profiles.testView();quality.set(c.quality);
  ui.testMatch(c.players);
  $('pause').dataset.meter='10'
 }
 function save(){
  const runs=Array.from(results.values());
  perf.download({version:document.querySelector('.revision').textContent,series:'honor10',targetHz:60,
   complete:runs.length===cases.length,runs,partial},'Led_05.06e_Honor10_'+runs.map(r=>r.caseId).join('')+(partial?'_partial':''))
 }
 function menu(reason=''){
  v.screen='deviceTest';$('home').hidden=$('hud').hidden=$('pad').hidden=true;
  const next=cases.find(c=>!results.has(c.id));
  const buttons=cases.map(c=>{
   const r=results.get(c.id);
   return [(r?'✓ ':'')+title(c),()=>start(c),c===next?'hot':'',
    r?report(r)+'<br>Повторить замер':c.hint]
  });
  const done=results.size;
  if(done||partial){
   const download=['Сохранить JSON',save,next?'':'hot',done+' из 3 полностью'+(partial?' · есть прерванный замер':'')];
   if(next)buttons.push(download);else buttons.unshift(download)
  }
  const note=next?'Играй как обычно. Каждый матч начнётся с 10 с прогрева. После 60 с чистой игры появятся результаты. Оставь вкладку открытой до сохранения JSON.':
   'Три замера готовы. Сохрани их в одном файле до закрытия страницы.';
  const alert=reason?'<div class="frameNote"><b>Запись прервана</b><br>'+reason+' Выбери тест заново.</div>':'';
  ui.panels(next?'Цель — 60 кадров/с':'Итоги серии',note+alert,buttons,
   'Лёд · Honor 10 · '+done+' / 3');
  $('panel').querySelector?.('.hot')?.focus?.({preventScroll:true})
 }
 function pause(){
  if(!current){menu();return}
  delete $('pause').dataset.meter;
  perf.stop('pause');
  const data=perf.exportRun();
  let reason='';
  if(data)data.caseId=current.id;
  if(data?.status==='complete'){
   results.set(current.id,data)
  }else{
   if(data?.rows.length)partial=data;
   reason=({timeout:'Время вышло.',resize:'Изменился размер экрана.',settings:'Изменились условия.',hidden:'Вкладка скрыта.'})[data?.status]||'Пауза до конца замера.'
  }
  current=null;perf.reset();menu(reason)
 }
 function afterRender(){
  const run=perf.current;
  if(!current||!run)return;
  if(run.status!=='warming'&&run.status!=='running'){
   if(!s.medical?.choice)ui.pauseGame();
   return
  }
  // Меняем одну короткую подпись раз в секунду, без обновления всего меню.
  const remaining=run.status==='warming'?Math.ceil((10000-run.warmMs)/1000):Math.ceil((60000-run.activeMs)/1000);
  const label=run.status==='warming'?'+'+remaining:String(remaining);
  if(label!==progress){progress=label;$('pause').dataset.meter=label}
 }
 Rink.main.deviceTest={menu,pause,afterRender}
})();
