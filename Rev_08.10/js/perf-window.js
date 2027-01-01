// Регистрируем только интервалы игрового цикла. Без отправки данных и записи в профиль.
'use strict';
(()=>{
 if(globalThis.location?.hash!=='#perf')return;
 const {state:s,view:v,profiles}=Rink;
 const warm=10000,target=60000,limit=150000;
 let match,run,last,wasLive,progress;
 let player,disc,x,y,px,py,pz;
 let samples,sequence=0,stepsSinceDraw=0;
 // Фиксируем именно вызовы выделения хранилища. Во время прогрева ещё нет
 // строки интервала. У проверяемой строки задержка может проявиться позже.
 let recordingRow=-1;
 function bufferEvent(kind,oldSize,newSize,width,height){
  if(!run||!(run.status==='warming'||run.status==='running'||(run.status==='complete'&&recordingRow>=0)))return;
  const b=run.buffers;
  const row=recordingRow;
  if(row<0)b.warmAllocations++;
  else if(oldSize){b.reallocations++;if(run.rows[row][2])b.liveReallocations++}
  b.events.push({row,phase:s.phase,kind,oldSize,newSize,width,height})
 }
 // Только признак контакта с экраном. Координаты и номера пальцев в JSON не входят.
 const fingers=new Set();
 const contact=e=>{if(e.pointerType==='touch')fingers.add(e.pointerId)};
 const lift=e=>fingers.delete(e.pointerId);
 const passive={capture:true,passive:true};
 window.addEventListener('pointerdown',contact,passive);
 window.addEventListener('pointerup',lift,passive);
 window.addEventListener('pointercancel',lift,passive);
 window.addEventListener('blur',()=>fingers.clear());
 function touchSample(active,ms){
  const m=run.touch,down=fingers.size>0;
  if(m.segments.at(-1)?.down!==down)m.segments.push({fromRow:run.rows.length,down});
  if(active&&down){m.liveFrames++;m.liveMs+=ms}
 }
 // Время GPU — только для отправленного пакета моделей и контуров.
 // Один запрос в полёте. Запрашиваем результат на последующих выборках, без ожидания.
 let timer=null;
 function dropTimer(){
  if(timer?.query)try{timer.gl.deleteQuery(timer.query)}catch{}
  timer=null
 }
 function gpuLost(){
  timer=null;
  if(run&&['warming','running'].includes(run.status))run.gpu.status='context-lost'
 }
 function beginGpu(gl){
  if(!run||!['warming','running'].includes(run.status))return false;
  const gpu=run.gpu;
  try{
   if(timer?.gl!==gl){
    dropTimer();
    timer={gl,ext:gl.getExtension?.('EXT_disjoint_timer_query_webgl2')};
    gpu.status=timer.ext?'available':'unsupported'
   }
   if(!timer.ext||!Rink.main.perf.measuring)return false;
   const ext=timer.ext;
   if(timer.query){
    if(!gl.getQueryParameter(timer.query,gl.QUERY_RESULT_AVAILABLE))return false;
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))gpu.disjoint++;
    else{
     const ns=gl.getQueryParameter(timer.query,gl.QUERY_RESULT);
     if(Number.isFinite(ns)&&ns>0)gpu.samples.push([timer.row,ns/1e6]);
     else gpu.invalid++
    }
    gl.deleteQuery(timer.query);timer.query=null
   }
   if(sequence%55!==0)return false;
   // Сбрасываем признак смены частоты до начала нового интервала.
   if(gl.getParameter(ext.GPU_DISJOINT_EXT)){gpu.disjoint++;return false}
   timer.query=gl.createQuery();
   if(!timer.query)throw Error('query');
   timer.row=run.rows.length-1;
   gl.beginQuery(ext.TIME_ELAPSED_EXT,timer.query);
   return true
  }catch{dropTimer();timer={gl};gpu.status='error';return false}
 }
 function endGpu(){
  try{timer.gl.endQuery(timer.ext.TIME_ELAPSED_EXT)}
  catch{const gl=timer?.gl;dropTimer();timer={gl};run.gpu.status='error'}
 }
 function reset(){
  dropTimer();run=null;recordingRow=-1;markReady(false)
 }
 function graphicsChanged(){
  if(run&&(run.quality.choice!==Rink.quality.choice||run.quality.crowd!==Rink.crowd.choice||
    run.renderer.requested!==(Rink.renderer.enabled?Rink.renderer.id:'cpu')))reset()
 }
 // Отдельные выборки времени кода. Ожидание дисплея и завершение GPU сюда не входят.
 function probe(){
  return run?.status==='running'&&wasLive&&++sequence%11===0
 }
 const columns=['beforeRenderMs','renderMs','modelsMs','visibleModels','geometryMs','submitMs',
  'compositeMs','arenaMs','callbackLagMs','drawCalls','atlasPixels','uploadBytes','transferMs','viewportPixels','simulationMs','hudMs','cpuTotalMs',
  'standsMs','iceMs','surfaceMs','depthQueueMs','boardsMs','netsMs','puckMs','overlayMs'];
 function cost(start,paint,end,models,visible,stamp,simulationMs,hudMs){
  if(!samples)return;
  const test=Rink.main.deviceTest?.current;
  const d=test&&!test.models?{path:test.id==='B'?'simulation':'arena'}:Rink.renderer.stats,probe=Rink.main.perf;
  samples.push([paint-start,end-paint,models,visible,d.geometryMs||0,d.submitMs||0,
   probe.composite,probe.arena,Math.max(0,start-stamp),d.drawCalls||0,d.atlasPixels||0,d.uploadBytes||0,d.transferMs||0,d.viewportPixels||0,
   simulationMs,hudMs,end-start,probe.stands,probe.ice,probe.surface,probe.sort,probe.board,probe.net,probe.puck,probe.overlay,
   run.rows.length-1,d.path])
 }
 function costs(){
  const stats={samples:samples.length};
  if(!samples.length)return stats;
  for(const [i,name] of columns.entries()){
   const a=samples.map(r=>r[i]).sort((a,b)=>a-b);
   stats[name]={mean:a.reduce((x,y)=>x+y,0)/a.length,p95:a[Math.ceil(.95*a.length)-1]}
  }
  return stats
 }
 function profile(active){
  if(Rink.main.deviceTest?.current?.sim===false)return;
  if(run.phases.at(-1)?.phase!==s.phase)run.phases.push({fromRow:run.rows.length,phase:s.phase});
  const q=run.quality,l=q.segments.at(-1),id=Rink.quality.active;
  const scale=Rink.quality.scale(Rink.camera.display()),crowd=Rink.crowd.mode();
  if(!l||l.id!==id||l.scale!==scale||l.crowd!==crowd){
   q.segments.push({from:run.rows.length,id,scale,crowd,limitHz:Rink.quality.frameLimit||null,canvas:[v.can.width,v.can.height],dpr:v.dpr,live:0})
  }
  if(active)q.segments.at(-1).live++
 }
 // Считаем изменения координат на льду. Один лишь поворот камеры не даёт прироста.
 function track(active,steps){
  const u=Rink.motion.at(s.user),p=Rink.motion.at(s.p),q=run.motion;
  if(active){
   if(Rink.motion.active)q.interpolated++;
   if(steps===0){
    q.zero++;
    if(player===s.user&&disc===s.p){
     q.comparable++;
     const skater=Math.abs(x-u.x)>1e-8||Math.abs(y-u.y)>1e-8;
     const puck=Math.abs(px-p.x)>1e-8||Math.abs(py-p.y)>1e-8||Math.abs(pz-p.z)>1e-8;
     if(skater)q.playerMoved++;
     if(puck)q.puckMoved++;
     if(skater||puck)q.eitherMoved++
    }
   }
  }
  player=s.user;disc=s.p;x=u.x;y=u.y;px=p.x;py=p.y;pz=p.z
 }
 // Отметка видна только по ссылке #perf и только после полного окна.
 function markReady(value){
  const button=document.getElementById('pause');
  button?.classList?.toggle('perfReady',value);
  button?.setAttribute?.('aria-label',value?'Пауза, замер готов':'Пауза')
 }
 function start(){
  reset();
  match=s.events;samples=[];sequence=0;stepsSinceDraw=0;
  const p=profiles.current();
  run={version:document.querySelector('.revision').textContent,source:'requestAnimationFrame',iceFinish:Rink.scene.finish,stageRenderer:Rink.stadium?.label,
   rate:v.playRate,players:s.skaterCount,clubs:s.clubs?.map(c=>c.id),rules:s.rules.rulesetId,
   camera:[profiles.key(),p.mode,p.zoom,p.tilt,p.persp,p.diag],device:v.device,
   canvas:[v.can.width,v.can.height],dpr:v.dpr,muted:v.muted,
   phases:[],gpu:{status:'unavailable',columns:['row','modelsGpuMs'],disjoint:0,invalid:0,samples:[]},
   buffers:{units:{atlas:'pixels',vertices:'bytes',indices:'bytes'},warmAllocations:0,reallocations:0,liveReallocations:0,events:[]},
   touch:{liveFrames:0,liveMs:0,segments:[]},
   renderer:{requestedTransfer:Rink.renderer.preferBitmap?'bitmap':'direct',transfers:{},groupedFrames:0,
    requested:Rink.renderer.enabled?Rink.renderer.id:'cpu',frames:0,paths:{},models:0,
    sprites:0,bakes:0,webglModels:0,cpuModels:0,compactModels:0,triangles:0,reason:null,peakSpriteBytes:0,
    drawCalls:0,uploadBytes:0,atlasPixels:0,viewportPixels:0,fullPixels:0,rectPixels:0},
   quality:{choice:Rink.quality.choice,crowd:Rink.crowd.choice,label:Rink.quality.names[Rink.quality.choice],segments:[]},
   screen:{css:[v.w,v.h],deviceDpr:devicePixelRatio,canvasPixels:v.can.width*v.can.height},
   difficulty:s.difficulty,periodMinutes:s.rules.length,periods:s.rules.periods,
   motion:{interpolated:0,zero:0,comparable:0,playerMoved:0,puckMoved:0,eitherMoved:0},
   warmMs:0,activeMs:0,elapsedMs:0,status:'warming',columns:['intervalMs','steps','live','drawn'],rows:[]};
  const test=Rink.main.deviceTest?.current;
  if(test){
   run.renderer.requestedTransfer=test.transfer;
   if(!test.models){run.renderer.requested='none';run.gpu.status='not-requested'}
  }
  last=null;wasLive=false;progress=''
 }
 function stop(reason){
  if(run&&['warming','running'].includes(run.status))run.status=reason
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('hidden')});
 window.addEventListener('resize',()=>stop('resize'));
 function frame(now,steps,live,drawn=true){
  recordingRow=-1;
  if(v.screen!=='play'||!s.rules||s.mode!=='match'||s.aiOnly||s.lesson||s.ruleDrill||s.draw?.practice||v.demonstrating){
   stop('interrupted');return
  }
  if(!run||match!==s.events)start();
  if(document.hidden)return stop('hidden');
  if(run.quality.choice!==Rink.quality.choice||run.rate!==v.playRate||run.device!==v.device||run.muted!==v.muted||
   profiles.key()!==run.camera[0]||profiles.current().mode!==run.camera[1])return stop('settings');
  if(!['warming','running'].includes(run.status))return;
  const ms=last===null?0:now-last,active=live&&wasLive;
  last=now;wasLive=live;
  if(ms<=0)return;
  stepsSinceDraw+=steps;
  if(drawn){
   if(Rink.main.deviceTest?.current?.sim!==false)track(active&&run.status==='running',stepsSinceDraw);
   stepsSinceDraw=0
  }
  if(run.status==='warming'){
   run.warmMs+=ms;
   if(run.warmMs>=warm)run.status='running';
   return
  }
  if(!run.rows.length){run.canvas=[v.can.width,v.can.height];run.dpr=v.dpr}
  recordingRow=run.rows.length;
  profile(active);touchSample(active,ms);
  run.rows.push([ms,steps,+active,+drawn]);run.elapsedMs+=ms;
  if(active)run.activeMs+=ms;
  if(run.activeMs>=target){stop('complete');markReady(true)}
  else if(run.elapsedMs>=limit)stop('timeout');
  return active
 }
 // Считаем фактически выведенные модели только для активных интервалов.
 function rendered(){
  const r=run.renderer,d=Rink.renderer.stats;
  if(Rink.main.deviceTest?.current?.models===false){
   r.frames++;r.paths.arena=r.frames;r.transfers.none=r.frames;return
  }
  const accelerated=d.path==='webgl2'||d.path==='webgpu';
  const transfer=accelerated?d.transfer:'cpu';
  r.transfers[transfer]=(r.transfers[transfer]||0)+1;
  if(accelerated&&d.grouped)r.groupedFrames++;
  r.frames++;r.paths[d.path]=(r.paths[d.path]||0)+1;
  for(const name of ['models','sprites','bakes','webglModels','compactModels','triangles',
   'drawCalls','uploadBytes','atlasPixels','viewportPixels','fullPixels','rectPixels'])r[name]+=d[name]||0;
  r.cpuModels+=d.models-d.webglModels-d.sprites;
  r.peakSpriteBytes=Math.max(r.peakSpriteBytes,d.bytes);
  if(d.reason)r.reason=d.reason
 }
 function summary(live){
  const times=[],late={};
  let zero=0,total=0;
  for(const hz of [60,120,144]){
   let n=0,streak=0,longest=0;
   for(const [ms,steps,active] of run.rows){
    if(live&&!active){streak=0;continue}
    if(hz===60){times.push(ms);total+=ms;if(!steps)zero++}
    if(ms>1500/hz){n++;longest=Math.max(longest,++streak)}else streak=0
   }
   late[hz]={pct:100*n/times.length,longest}
  }
  if(!times.length)return null;
  times.sort((a,b)=>a-b);
  const q=f=>times[Math.ceil(f*times.length)-1];
  return {frames:times.length,ms:total,rafHz:1000*times.length/total,p95:q(.95),p99:q(.99),
   zeroPct:100*zero/times.length,over50ms:times.filter(x=>x>50).length,late}
 }
 // Связываем работу в кадре i с последующим интервалом i+1.
 // Остановки и границы записи не объединяем в серию.
 function cadence(){
  let at=0,start=0,n=0,duration=0;
  const runs=[];
  for(let i=0;i<=run.rows.length;i++){
   const row=run.rows[i];
   if(row&&row[2]&&row[0]>=15.5&&row[0]<=17.8){
    if(!n)start=at;
    duration+=row[0];n++
   }else if(n){
    if(n>=12)runs.push({firstRow:i-n,frames:n,fromActiveMs:start,durationMs:duration});
    duration=n=0
   }
   if(row?.[2])at+=row[0]
  }
  // При сохранении сравниваем по секунде вокруг каждой смены фазы матча.
  function windowAt(i,dir){
   let ms=0,frames=0,near60=0;
   while(ms<1000&&run.rows[i]){
    const dt=run.rows[i][0];ms+=dt;frames++;
    if(dt>=15.5&&dt<=17.8)near60++;
    i+=dir
   }
   return {ms,frames,near60,rafHz:ms?1000*frames/ms:null}
  }
  const transitions=run.phases.slice(1).map(({fromRow,phase},i)=>({
   row:fromRow,from:run.phases[i].phase,to:phase,
   before:windowAt(fromRow-1,-1),after:windowAt(fromRow,1)
  }));
  return {runsNear60:runs,transitions,columns:[...columns,'row','path','nextLiveIntervalMs'],
   samples:samples.map(a=>{
    const next=run.rows[a[columns.length]+1];
    return [...a.map(x=>typeof x==='number'?Math.round(x*1000)/1000:x),next?.[2]?next[0]:null]
   })}
 }
 // Интервалы rAF остаются в live. В render учитываем только отрисовки
 // игрового холста. Остановки матча и границы записи не склеиваем.
 function output(live){
  if(!live||!run.renderer.frames)return null;
  let previous=false,gap=0;
  const times=[];
  for(const [ms,,active,drawn] of run.rows){
   if(!active){previous=false;gap=0;continue}
   gap+=ms;
   if(!drawn)continue;
   if(previous)times.push(gap);
   gap=0;previous=true
  }
  times.sort((a,b)=>a-b);
  const q=p=>times[Math.ceil(times.length*p)-1]??null;
  const frames=run.renderer.frames;
  return {frames,hz:1000*frames/live.ms,skipped:live.frames-frames,
   intervals:times.length,p95:q(.95),p99:q(.99),over25ms:times.filter(t=>t>25).length,
   over50ms:times.filter(t=>t>50).length}
 }
 function exportRun(){
  if(!run||match!==s.events)return null;
  const events=run.buffers.events.map(e=>({...e,
   nextIntervalMs:e.row<0?null:run.rows[e.row+1]?.[0]??null}));
  const live=summary(true);
  const target60=live?{hz:60,over25ms:run.rows.filter(([ms,,active])=>active&&ms>25).length,
   passesRafWindow:run.status==='complete'&&live.rafHz>=59.4&&live.p95<=1100/60&&live.p99<=25&&
    live.late[60].pct<=1&&live.late[60].longest<=2&&live.over50ms===0}:null;
  return {...run,models0801:Rink.renderer.label,rigError:Rink.renderer.rigError||null,buffers:{...run.buffers,events},costs:costs(),cadence:cadence(),all:summary(false),live,render:output(live),target60}
 }
 function download(data,filename){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.download=filename+'_'+Date.now()+'.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 function save(){
  if(!run?.rows.length||match!==s.events)return;
  const paths=Object.keys(run.renderer.transfers).filter(k=>k!=='none');
  const route=paths.length===1?paths[0]:paths.length?'mixed':'none';
  download(exportRun(),'Led_08.10_'+run.quality.choice+'_'+route)
 }
 function options(){
  const again=['Новый замер',()=>{reset();Rink.ui.resumeGame()},'perfStart',
   'После возобновления · 10 с прогрева и 60 с чистой игры. Пауза прерывает запись.'];
  if(!run||match!==s.events)return s.mode==='match'?[again]:[];
  stop('pause');
  const ok=run.status==='complete',q=summary(true);
  progress=(ok?'Готово':'Неполное окно')+' · '+Math.floor(run.activeMs/1000)+' из 60 с игры';
  const out=output(q);
  if(out)progress+=' · '+out.hz.toFixed(1)+' кадр/с · '+q.rafHz.toFixed(1)+' выз./с';
  else if(q)progress+=' · '+q.rafHz.toFixed(1)+' выз./с';
  return [...(run.rows.length?[['Сохранить замер JSON',save,'perfSave',progress+' · '+Rink.quality.names[run.quality.choice]+' · '+Rink.renderer.label]]:[]),
   again]
 }
 Rink.main.perf={reset,exportRun,download,get current(){return run},bufferEvent,graphicsChanged,beginGpu,endGpu,gpuLost,frame,rendered,stop,options,probe,cost,measuring:false,models:0,visible:0,arena:0,composite:0}
})();
