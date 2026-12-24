// Регистрируем только интервалы игрового цикла. Без отправки данных и записи в профиль.
'use strict';
(()=>{
 if(globalThis.location?.hash!=='#perf')return;
 const {state:s,view:v,profiles}=Rink;
 const warm=10000,target=60000,limit=150000;
 let match,run,last,wasLive,progress;
 let player,disc,x,y,px,py,pz;
 let samples,sequence=0;
 // Отдельные выборки времени кода. Ожидание дисплея и завершение GPU сюда не входят.
 function probe(){
  return run?.status==='running'&&wasLive&&++sequence%11===0
 }
 function cost(start,paint,end,models,visible){
  if(!samples)return;
  samples.push([paint-start,end-paint,models,visible])
 }
 function costs(){
  const stats={samples:samples.length};
  if(!samples.length)return stats;
  for(const [i,name] of ['beforeRenderMs','renderMs','modelsMs','visibleModels'].entries()){
   const a=samples.map(r=>r[i]).sort((a,b)=>a-b);
   stats[name]={mean:a.reduce((x,y)=>x+y,0)/a.length,p95:a[Math.ceil(.95*a.length)-1]}
  }
  return stats
 }
 function profile(active){
  const q=run.quality,l=q.segments.at(-1),id=Rink.quality.active;
  const scale=Rink.quality.scale(Rink.camera.display());
  if(!l||l.id!==id||l.scale!==scale){
   q.segments.push({from:run.rows.length,id,scale,canvas:[v.can.width,v.can.height],dpr:v.dpr,live:0})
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
 function start(){
  match=s.events;samples=[];sequence=0;
  const p=profiles.current();
  run={version:document.querySelector('.revision').textContent,source:'requestAnimationFrame',
   rate:v.playRate,players:s.skaterCount,clubs:s.clubs?.map(c=>c.id),rules:s.rules.rulesetId,
   camera:[profiles.key(),p.mode,p.zoom,p.tilt,p.persp,p.diag],device:v.device,
   canvas:[v.can.width,v.can.height],dpr:v.dpr,muted:v.muted,
   renderer:{requested:Rink.renderer.enabled?Rink.renderer.id:'cpu',frames:0,paths:{},models:0,
    sprites:0,bakes:0,webglModels:0,cpuModels:0,triangles:0,reason:null,peakSpriteBytes:0},
   quality:{choice:Rink.quality.choice,segments:[]},
   motion:{interpolated:0,zero:0,comparable:0,playerMoved:0,puckMoved:0,eitherMoved:0},
   warmMs:0,activeMs:0,elapsedMs:0,status:'warming',columns:['intervalMs','steps','live'],rows:[]};
  last=null;wasLive=false;progress=''
 }
 function stop(reason){
  if(run&&['warming','running'].includes(run.status))run.status=reason
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('hidden')});
 window.addEventListener('resize',()=>stop('resize'));
 function frame(now,steps,live){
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
  track(active&&run.status==='running',steps);
  if(run.status==='warming'){
   run.warmMs+=ms;
   if(run.warmMs>=warm)run.status='running';
   return
  }
  if(!run.rows.length){run.canvas=[v.can.width,v.can.height];run.dpr=v.dpr}
  profile(active);
  run.rows.push([ms,steps,+active]);run.elapsedMs+=ms;
  if(active)run.activeMs+=ms;
  if(run.activeMs>=target)stop('complete');
  else if(run.elapsedMs>=limit)stop('timeout');
  return active
 }
 // Считаем фактически выведенные модели только для активных интервалов.
 function rendered(){
  const r=run.renderer,d=Rink.renderer.stats;
  r.frames++;r.paths[d.path]=(r.paths[d.path]||0)+1;
  for(const name of ['models','sprites','bakes','webglModels','triangles'])r[name]+=d[name];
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
 function save(){
  const data={...run,costs:costs(),all:summary(false),live:summary(true)};
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.download='Led_05.06d.3_'+Date.now()+'.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 function options(){
  if(!run||match!==s.events)return [];
  stop('pause');
  const ok=run.status==='complete',q=summary(true);
  progress=(ok?'Готово':'Неполное окно')+' · '+Math.floor(run.activeMs/1000)+' из 60 с игры';
  if(q)progress+=' · '+q.rafHz.toFixed(1)+' выз./с · p95 '+q.p95.toFixed(1)+' мс';
  return [...(run.rows.length?[['Сохранить замер JSON',save,'perfSave',progress+' · '+Rink.renderer.label]]:[]),
   ['Новый замер',()=>{run=null;Rink.ui.resumeGame()},'perfStart',
    'С начала игры или после этой кнопки · 10 с прогрева и 60 с чистой игры. Пауза прерывает запись.']]
 }
 Rink.main.perf={frame,rendered,stop,options,probe,cost,measuring:false,models:0,visible:0}
})();
