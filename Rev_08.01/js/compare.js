// Отдельный адрес ?compare=1. Никаких внешних запросов и правок сохранений.
'use strict';
if(Rink.main.comparing)Rink.main.compare=(()=>{
 const g=Rink,{view:v,state:s,renderer:r}=g;
 const layer=document.createElement('section'),board=document.createElement('div'),chip=document.createElement('div');
 const style=document.createElement('style');
 style.textContent=`
 #compare0801{position:fixed;inset:0;z-index:500;display:grid;place-items:safe center;padding:14px;overflow:auto;background:#05152ce8;font:15px/1.45 system-ui;color:#ecf6ff;touch-action:pan-y;user-select:text}
 #compare0801>div{max-width:530px;width:100%;margin:auto}
 #compare0801 h2{font:700 clamp(25px,6vw,36px)/1.2 Ice,sans-serif;margin:12px 0;color:#fff;text-align:left}
 #compare0801 p{margin:12px 0;color:#c3d9ee;font-size:15px}
 #compare0801 a,#compare0801 b{color:#71f5de}
 #compare0801 button,#cmpChip{background:#75f5db;color:#05152c;padding:12px 15px;border:0;border-radius:8px;font:700 15px/1.3 system-ui;cursor:pointer;min-height:44px;width:auto;box-shadow:none}
 #compare0801 button{display:inline-block;margin:5px 8px 8px 0}
 #compare0801 table{width:100%;font-size:clamp(12px,3.2vw,15px);border-collapse:collapse;font-variant-numeric:tabular-nums}
 #compare0801 td,#compare0801 th{border-bottom:1px solid #37526c;padding:8px 2px;text-align:right}
 #compare0801 td:first-child,#compare0801 th:first-child{text-align:left}
 #compare0801 td:nth-child(2){color:#72f6de;font-weight:700}
 #cmpChip{position:fixed;bottom:env(safe-area-inset-bottom,5px);left:50%;transform:translateX(-50%);z-index:501;white-space:nowrap;min-height:0;padding:5px 9px;font-size:12px}
 #compare0801[hidden],#cmpChip[hidden]{display:none}
 `;
 document.head.append(style);layer.id='compare0801';chip.id='cmpChip';chip.hidden=true;
 document.body.append(layer,chip);layer.append(board);
 const laps=[false,true,true,false],data=[];
 const warm=2500,target=7500;
 let index=0,mode=5,active=false,loop,prev,start,warmed,elapsed,cost,upload,times,lock,buffer,transfer,calls;
 const f=t=>t.toFixed(1),kind=()=>laps[index]?'GPU':'JS';
 const link='<p><a href="./">Открыть обычную игру</a></p>';
 function buttons(){
  for(const n of [5,3]){
   const btn=document.createElement('button');btn.textContent='Старт '+n+'×'+n;btn.onclick=()=>begin(n);board.append(btn)
  }
  board.insertAdjacentHTML('beforeend',link)
 }
 board.innerHTML='<b>ЛЁД　/　REV 08.01</b><h2>Проверка 3D на телефоне</h2><p>Четыре отрезка одного матча в порядке JS → GPU → GPU → JS. Игра сама повторит начало розыгрыша. Высокое качество, статичные трибуны, камера за воротами. Звук выключен.</p><p>Потребуется около минуты. Держи телефон вертикально, не касайся экрана и не сворачивай окно. В конце сделай снимок таблицы. Сохранения игры не затрагиваются.</p>';
 function lap(){
  g.main.resetClock();g.quality.set('120');g.quality.setCap(false);g.crowd.set('static');g.tape.set(true);
  r.setRig(laps[index]);g.controls.device('touch');v.muted=true;
  g.profiles.switchTo(false);g.profiles.reset();g.profiles.preset(1);
  g.ui.testMatch(mode);v.playRate=.75;
  prev=null;start=performance.now();warmed=elapsed=cost=upload=calls=0;times=[];
  chip.textContent=(index+1)+'/4  ·  '+kind()+'  ·  Прогрев'
 }
 function begin(n){
  mode=n;index=0;data.length=0;active=true;layer.hidden=true;chip.hidden=false;
  buffer=v.can.width+'×'+v.can.height;transfer=null;
  navigator.wakeLock?.request('screen').then(l=>{if(active)lock=l;else l.release()}).catch(()=>{});
  lap();requestAnimationFrame(loop)
 }
 function done(reason){
  if(!active)return;
  active=false;lock?.release().catch(()=>{});lock=null;chip.hidden=true;
  layer.hidden=false;
  board.innerHTML='<b>ЛЁД　/　08.01　/　'+mode+'×'+mode+'</b><h2>'+(reason?'Проверка прервана':'Результат 3D')+'</h2>';
  if(reason){
   const note=document.createElement('p');note.textContent=reason;board.append(note)
  }
  if(data.length){
   board.insertAdjacentHTML('beforeend','<p>'+buffer+' · WebGL 2 · '+transfer+' · Высокие</p><table><tr><th>3D</th><th>FPS</th><th>p95</th><th>p99</th><th>Код</th><th>кБ</th></tr>'+
    data.map(d=>'<tr><td>'+d.engine+'</td><td>'+f(d.fps)+'</td><td>'+f(d.p95)+'</td><td>'+f(d.p99)+'</td><td>'+d.code.toFixed(2)+'</td><td>'+Math.round(d.bytes/1000)+'</td></tr>').join('')+
    '</table><p>p95 и p99 — интервалы между кадрами в мс. «Код» — среднее время игрового кода в мс, «кБ» — обновление буферов и текстуры поз за кадр. Меньше — лучше. FPS может упираться в частоту экрана.</p>');
   const save=document.createElement('button');save.textContent='Сохранить JSON';
   save.onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify({revision:'08.01',skaters:mode,buffer,transfer,rows:data},null,2)],{type:'application/json'}));
    a.download='Led_08.01_3D_'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   };board.append(save)
  }
  const restart=document.createElement('button');restart.textContent='Ещё раз';restart.onclick=()=>location.reload();board.append(restart);board.insertAdjacentHTML('beforeend',link)
 }
 function wrap(run){
  buttons();
  // Продолжаем вести ленту голов. Плеер повтора ждёт ручного выхода,
  // поэтому его открытие заблокировано только в этой тестовой вкладке.
  g.replay.open=()=>false;
  g.quality.set('120');
  loop=stamp=>{
   if(!active)return;
   if(document.hidden||v.screen!=='play'||performance.now()-start>45000)return done('Проверка прервалась. Повтори в активной вкладке.');
   const was=s.phase==='live',a=performance.now();run(stamp);
   const ms=performance.now()-a,t=r.stats;
   if(r.rigError||t.path!=='webgl2'||(laps[index]&&!t.parts))return done('Недоступен выбранный режим. '+r.label);
   if(buffer!==v.can.width+'×'+v.can.height)return done('Размер окна изменился.');
   if(was&&s.phase==='live'&&v.screen==='play'){
    if(prev!==null&&stamp>prev){
     const dt=stamp-prev;
     if(warmed<warm)warmed+=dt;
     else{
      if(!transfer)transfer=t.transfer;
      if(transfer!==t.transfer)return done('Сменился способ вывода.');
      elapsed+=dt;cost+=ms;upload+=t.uploadBytes;calls+=t.drawCalls;times.push(dt)
     }
    }
    prev=stamp
   }else prev=null;
   const label=(index+1)+'/4  ·  '+kind()+'  ·  '+Math.ceil(Math.max(0,warm-warmed+target-elapsed)/1000)+' с';
   if(chip.textContent!==label)chip.textContent=label;
   if(elapsed<target)return;
   times.sort((a,b)=>a-b);
   const n=times.length;
   data.push({engine:kind(),frames:n,ms:elapsed,fps:n*1000/elapsed,p95:times[Math.ceil(.95*n)-1],
    p99:times[Math.ceil(.99*n)-1],over25:times.filter(x=>x>25).length,code:cost/n,bytes:upload/n,calls:calls/n});
   if(++index===laps.length)done();else lap()
  };
  return loop
 }
 addEventListener('visibilitychange',()=>{if(document.hidden)done('Вкладка была скрыта.')});
 return {wrap}
})();
