// Отдельный адрес ?compare=1. Никаких внешних запросов и правок сохранений.
'use strict';
if(Rink.main.comparing)Rink.main.compare=(()=>{
 const g=Rink,{view:v,state:s,renderer:r}=g;
 const layer=document.createElement('section'),board=document.createElement('div'),chip=document.createElement('div');
 const style=document.createElement('style');
 style.textContent=`
 #compare0804{position:fixed;inset:0;z-index:500;display:grid;place-items:safe center;padding:14px;overflow:auto;background:#05152ce8;font:15px/1.45 system-ui;color:#ecf6ff;touch-action:pan-y;user-select:text}
 #compare0804>div{max-width:530px;width:100%;margin:auto}
 #compare0804 h2{font:700 clamp(25px,6vw,36px)/1.2 Ice,sans-serif;margin:12px 0;color:#fff;text-align:left}
 #compare0804 p{margin:12px 0;color:#c3d9ee;font-size:15px}
 #compare0804 a,#compare0804 b{color:#71f5de}
 #compare0804 button,#cmpChip{background:#75f5db;color:#05152c;padding:12px 15px;border:0;border-radius:8px;font:700 15px/1.3 system-ui;cursor:pointer;min-height:44px;width:auto;box-shadow:none}
 #compare0804 button{display:inline-block;margin:5px 8px 8px 0}
 #compare0804 table{width:100%;font-size:clamp(12px,3.5vw,15px);border-collapse:collapse;font-variant-numeric:tabular-nums}
 #compare0804 .dim{color:#ffdc91}
 #compare0804 .summary{font-size:13px;margin:6px 0}
 #compare0804 td,#compare0804 th{border-bottom:1px solid #37526c;padding:8px 2px;text-align:right}
 #compare0804 td:first-child,#compare0804 th:first-child{text-align:left}
 #compare0804 td:nth-child(2){color:#72f6de;font-weight:700}
 #cmpChip{position:fixed;bottom:env(safe-area-inset-bottom,5px);left:50%;transform:translateX(-50%);z-index:501;white-space:nowrap;min-height:0;padding:5px 9px;font-size:12px}
 #compare0804[hidden],#cmpChip[hidden]{display:none}
 `;
 document.head.append(style);layer.id='compare0804';chip.id='cmpChip';chip.hidden=true;
 document.body.append(layer,chip);layer.append(board);
 const laps=[0,1,1,0],data=[],probe={measuring:false};
 const options={
  stages:['08.04','08.05','08.06','08.07'],duel:['08.04','08.07'],
  finish:['08.03','Царапины','Чистый','Следы','Быстрый'],
  rink:['08.02','Борта','Лёд','08.03','Чистый'],quick:['08.03','Быстрый'],
  phone:['WebGL 2','WebGPU','Direct','Без арены','Без фигур'],
  api:['WebGL 2','WebGPU'],transfer:['Bitmap','Direct'],
  arena:['Матч','Без арены'],models:['JS','GPU']
 };
 const choice=new URLSearchParams(location.search).get('pair');
 const requested=Object.hasOwn(options,choice)?choice:'stages';
 const stages=requested==='stages',sceneTest=stages||requested==='duel';
 const route={'08.04':'classic','08.05':'arena','08.06':'unified','08.07':'effects'};
 const rink=requested==='rink',ice=requested==='finish',mobile=requested==='phone'||rink||ice||stages;
 const detail={'08.03':'full','Царапины':'scratches','Чистый':'clean','Следы':'tracks','Быстрый':'fast'};
 const arenas={'08.02':'classic','Борта':'boards','Лёд':'ice','08.03':'batch','Чистый':'plain'};
 const warm=mobile?1800:2500,target=mobile?4500:7500;
 let pair=requested,mode=5,active=false,index=0,loop,prev,start,warmed,elapsed,cost,upload,times,lock,buffer,transfer,calls;
 let count=0,sums,ticks,protocol,drawMs;
 const f=t=>t.toFixed(1),kind=()=>options[pair][laps[index]];
 const progress=()=>String(index+1)+'/'+laps.length+'  ·  '+kind()+'  ·  ';
 const link='<p><a href="./">Открыть игру</a> · <a href="?compare=1&pair=duel&lang=ru">Только 08.04 и 08.07</a></p>';
 let sceneCalls=0,atlasFrames=0,markBytes=0,markCount=0,snowCount=0,ringDraws=0;
 const report={wrap,probe,sceneTest,hideArena:false,hideModels:false};
 let note='';
 const explanations={
  stages:'Сравним обычный матч 08.04, новую арену 08.05, общую сцену 08.06 и эффекты на GPU 08.07. Девять отрезков. Контроль 08.04 повторяется в начале, середине и конце.',
  duel:'Два прохода с обычной графикой 08.04 и два с полной новой сценой 08.07.',
  finish:'Сравним фоновые царапины, свежие следы коньков, чистый лёд и быстрый способ рисовать следы. Обычный лёд 08.03 проверим в начале, середине и конце.',

  rink:'В каждом матче на льду остаются обе пятёрки, вратари и судья. Проверим прежнюю арену, новые борта, обновлённый лёд и оба изменения вместе. В пробе «Чистый» временно уберём царапины и следы. Каждый вариант повторится дважды.',
  quick:'Сравним обычные и быстрые следы на одном старте матча. По два прохода на вариант.',
  phone:'Проверим WebGL 2, доступность WebGPU и способ вывода. Затем временно скроем арену и игроков по очереди. Во второй половине тест повторится в обратном порядке.',
  api:'Сравним WebGL 2 и WebGPU на одинаковых моделях. Если WebGPU недоступен, сравним два способа вывода WebGL 2.',
  transfer:'Сравним передачу через ImageBitmap с прямым выводом в Canvas 2D. Оба режима используют WebGL 2.',
  arena:'Сравним полный матч с тем же эпизодом без трибун, поля и бортов. Игроки, шайба и управление останутся.',
  models:'Сравним подготовку моделей на процессоре и на видеокарте. Оба режима используют WebGL 2.'
 };
 function buttons(){
  for(const n of [5,3]){
   const btn=document.createElement('button');btn.textContent='Старт '+n+'×'+n;btn.onclick=()=>begin(n);board.append(btn)
  }
  board.insertAdjacentHTML('beforeend',link)
 }
 board.innerHTML='<b>ЛЁД　/　REV 08.11</b><h2>Проверка на телефоне</h2><p>'+explanations[pair]+'</p><p>'+(mobile?'Около 1,5 минут.':'Около минуты.')+' Камера с трибуны, высокое качество, статичные трибуны, звук выключен. Держи телефон вертикально и не сворачивай окно. Сохранения игры не затрагиваются.</p><p id="probeNote"></p>';
 function lap(){
  sceneCalls=atlasFrames=markBytes=markCount=snowCount=ringDraws=0;
  g.stadium.set(sceneTest?route[kind()]:'classic');
  g.scene.setArena(rink?arenas[kind()]:'batch');
  g.scene.setFinish(ice||pair==='quick'?detail[kind()]:'full');
  g.main.resetClock();g.quality.set('120');g.quality.setCap(false);g.crowd.set('static');g.tape.set(true);
  report.hideArena=kind()==='Без арены';
  report.hideModels=kind()==='Без фигур';
  r.setRig(pair!=='models'||!!laps[index]);
  protocol=kind()==='WebGPU'?'webgpu':'webgl2';
  transfer=kind()==='Direct'||!r.canBitmap?'direct':'bitmap';
  if(sceneTest&&kind()!=='08.04')transfer=kind()==='08.05'?'atlas':'shared';
  if(!r.select(protocol,transfer))return done('Выбранный способ вывода стал недоступен.');
  g.controls.device('touch');v.muted=true;
  g.profiles.switchTo(true);g.profiles.reset();g.profiles.preset(1);
  g.ui.testMatch(mode);v.playRate=.75;
  prev=null;start=performance.now();warmed=elapsed=cost=upload=calls=ticks=drawMs=count=0;times=[];
  sums={geometry:0,submit:0,transfer:0,stands:0,ice:0,surface:0,board:0,net:0,models:0};
  chip.textContent=progress()+'Прогрев'
 }
 async function begin(n){
  if(active)return;
  mode=n;index=0;data.length=0;active=true;
  board.querySelectorAll('button').forEach(b=>b.disabled=true);
  if(stages)laps.splice(0,laps.length,0,1,2,3,0,3,2,1,0);
  if(ice)laps.splice(0,laps.length,0,1,2,3,4,0,4,3,2,1,0);
  if(rink)laps.splice(0,laps.length,0,1,2,3,4,4,3,2,1,0);
  if(pair==='api'||pair==='phone'){
   board.querySelector('#probeNote').textContent='Проверяем доступность WebGPU…';
   const ok=await Promise.race([r.requestGPU(),new Promise(resolve=>setTimeout(()=>resolve(false),10000))]);
   if(!active)return;
   if(mobile){
    const order=[0,...(ok?[1]:[]),...(r.canBitmap?[2]:[]),3,4];
    laps.splice(0,laps.length,...order,...order.slice().reverse());
    if(!ok)note='WebGPU недоступен в этом браузере.';
    if(!r.canBitmap)note+=' WebGL 2 работает напрямую.';
   }else if(!ok){pair='transfer';note='WebGPU недоступен. Сравнение WebGL 2.'}
  }
  if((rink||ice)&&!r.canBitmap)note='Этот браузер использует прямой вывод.';
  if(pair==='transfer'&&!r.canBitmap)return done('Этот браузер поддерживает только прямой вывод.');
  layer.hidden=true;chip.hidden=false;buffer=v.can.width+'×'+v.can.height;
  navigator.wakeLock?.request('screen').then(l=>{if(active)lock=l;else l.release()}).catch(()=>{});
  lap();requestAnimationFrame(loop)
 }
 function done(reason){
  if(!active)return;
  active=false;lock?.release().catch(()=>{});lock=null;chip.hidden=true;
  layer.hidden=false;
  board.innerHTML='<b>ЛЁД　/　08.11　/　'+mode+'×'+mode+'</b><h2>'+(reason?'Проверка прервана':'Результат')+'</h2>';
  if(reason||note){
   const text=document.createElement('p');text.textContent=reason||note;board.append(text)
  }
  if(data.length){
   if(mobile){
    const rows=[...new Set(data.map(d=>d.engine))].map(name=>{
     const series=data.filter(d=>d.engine===name);
     const a=series[0],b=series.length>1?series.at(-1):null;
     return '<tr><td>'+name+'</td><td>'+f(a.fps)+'</td><td>'+(b?f(b.fps):'—')+'</td><td>'+f(Math.max(...series.map(d=>d.p95)))+'</td><td>'+f(series.reduce((s,d)=>s+d.code,0)/series.length)+'</td></tr>'
    }).join('');
    const gl=data.find(d=>d.api==='webgl2');
    board.insertAdjacentHTML('beforeend','<p class="summary">'+buffer+' · ТВ 100% · Высокие · '+(gl?.multi?'Multi':'без Multi')+'</p>'+
     '<table><tr><th>Тест</th><th>FPS 1</th><th>FPS 2</th><th>p95</th><th>Код</th></tr>'+rows+'</table>'+
     (stages&&data.length>=5?'<p class="summary">08.04 в середине · '+f(data[4].fps)+' FPS</p>':'')+
     (ice&&data.length>=6?'<p class="summary">08.03 в середине · '+f(data[5].fps)+' FPS</p>':'')+
     '<p class="summary">FPS двух проходов, худший p95 и среднее время кода в мс. '+(stages?'Для 08.04 показаны первый и последний проходы, p95 и код учитывают все три.':ice?'Для 08.03 в таблице первый и последний замеры, p95 и код учитывают все три.':rink?'08.03 — новые борта и лёд со следами. Чистый — без следов и царапин.':'Direct — вывод WebGL 2 без Bitmap.')+'</p>'+
     '<p class="dim">Сделай снимок таблицы или сохрани JSON.</p>')
   }else board.insertAdjacentHTML('beforeend','<p>'+buffer+' · ТВ 100% · Высокие</p><table><tr><th>Тест</th><th>FPS</th><th>p95</th><th>p99</th><th>Код</th><th>Кадр 3D+2D</th></tr>'+
    data.map(d=>'<tr><td>'+d.engine+'</td><td>'+f(d.fps)+'</td><td>'+f(d.p95)+'</td><td>'+f(d.p99)+'</td><td>'+d.code.toFixed(2)+'</td><td>'+d.draw.toFixed(2)+'</td></tr>').join('')+
    '</table><p>p95 и p99 — интервалы между кадрами в мс. «Код» — время игрового цикла, «Кадр 3D+2D» — время отрисовки внутри него на основном потоке. Сохрани результат или сделай снимок таблицы.</p>');
   const save=document.createElement('button');save.textContent='Сохранить JSON';
   save.onclick=()=>{
    const a=document.createElement('a');
    const result={revision:'08.11',requested,pair,skaters:mode,camera:'side',zoom:100,quality:'120',crowd:'static',buffer,webgpu:r.gpuLevel||null,error:g.stadium.error||r.gpuError||null,aborted:reason||null,rows:data};
    a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));
    a.download='Led_08.11_'+pair+'_'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   };board.append(save)
  }
  const restart=document.createElement('button');restart.textContent='Ещё раз';restart.onclick=()=>location.reload();board.append(restart);
  board.insertAdjacentHTML('beforeend',link+(sceneTest?'<p><a href="?scene=classic&lang=ru">Играть с графикой 08.04</a></p>':'<p><a href="?ice=clean&quality=120&camera=tv&lang=ru">Играть на чистом льду</a></p>'))
 }
 function wrap(run){
  buttons();g.replay.open=()=>false;
  g.quality.set('120');
  const paint=g.camera.render;
  g.camera.render=()=>{const t=performance.now();paint();drawMs=performance.now()-t};
  loop=stamp=>{
   if(!active)return;
   if(document.hidden||v.screen!=='play'||performance.now()-start>45000)return done('Проверка прервалась. Повтори в активной вкладке.');
   const was=s.phase==='live';
   probe.measuring=++ticks%11===0;
   if(probe.measuring)probe.models=probe.composite=probe.visible=probe.stands=probe.ice=probe.surface=probe.board=probe.net=0;
   drawMs=0;
   const a=performance.now();run(stamp);
   const ms=performance.now()-a,t=report.hideModels?{transfer:'none',uploadBytes:0,drawCalls:0,geometryMs:0,submitMs:0,transferMs:0}:r.stats;
   if(sceneTest&&g.stadium.error)return done('Арена недоступна на этапе '+kind()+'. '+g.stadium.error.slice(0,100));
   if(!report.hideModels&&(r.rigError||t.path!==protocol||(r.preferRig&&!t.parts)))return done('Выбранный режим недоступен. '+r.label);
   if(buffer!==v.can.width+'×'+v.can.height)return done('Размер окна изменился.');
   if(was&&s.phase==='live'&&v.screen==='play'){
    if(prev!==null&&stamp>prev){
     const dt=stamp-prev;
     if(warmed<warm)warmed+=dt;
     else{
      if(!report.hideModels&&transfer!==t.transfer)return done('Сменился способ вывода. Повтори проверку в обычной вкладке.');
      elapsed+=dt;cost+=ms;upload+=t.uploadBytes;calls+=t.drawCalls;times.push([dt,drawMs]);
      if(sceneTest&&g.stadium.active){
       const info=g.stadium.stats;
       if(info.mode!==route[kind()])return done('Сменился режим арены.');
       sceneCalls+=info.calls;atlasFrames+=+(t.transfer==='atlas');markBytes+=info.trackBytes;
       markCount+=info.added;snowCount+=info.dust;ringDraws+=+(info.mode==='effects'&&info.tracks>0)
      }
      if(probe.measuring){
       count++;sums.geometry+=t.geometryMs;sums.submit+=t.submitMs;sums.transfer+=t.transferMs;
       for(const k of ['stands','ice','surface','board','net','models'])sums[k]+=probe[k]
      }
     }
    }
    prev=stamp
   }else prev=null;
   const label=progress()+Math.ceil(Math.max(0,warm-warmed+target-elapsed)/1000)+' с';
   if(chip.textContent!==label)chip.textContent=label;
   if(elapsed<target)return;
   const gaps=times.map(a=>a[0]).sort((a,b)=>a-b),n=gaps.length;
   for(const k of Object.keys(sums))sums[k]=count?sums[k]/count:null;
   data.push({engine:kind(),iceFinish:g.scene.finish,arena:g.scene.arenaMode,api:report.hideModels?'none':protocol,transfer:t.transfer,multi:protocol==='webgl2'&&t.rigCalls===1,frames:n,ms:elapsed,fps:n*1000/elapsed,p95:gaps[Math.ceil(.95*n)-1],
    p99:gaps[Math.ceil(.99*n)-1],over25:gaps.filter(t=>t>25).length,code:cost/n,draw:times.reduce((x,a)=>x+a[1],0)/n,
    intervalsMs:times.map(a=>Math.round(a[0]*100)/100),bytes:upload/n,calls:calls/n,samples:count,breakdownMs:sums,
    scene:sceneTest?{method:route[kind()],calls:sceneCalls/n,atlasFrames,markBytes,added:markCount,ringDraws,dust:snowCount}:null});
   if(++index===laps.length)done();else lap()
  };
  return loop
 }
 addEventListener('visibilitychange',()=>{if(document.hidden)done('Вкладка была скрыта.')});
 return report
})();
