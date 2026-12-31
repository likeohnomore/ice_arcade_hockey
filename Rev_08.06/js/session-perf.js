// Длинная сессия Rev 08.06. Отчёт живёт только на этой странице.
// Не включаем #perf, чтобы сохранить повторы, шоу и штатное управление.
'use strict';
(()=>{
 const explicit=globalThis.location?.hash==='#session';
 const installed=['standalone','fullscreen','minimal-ui'].some(x=>globalThis.matchMedia?.('(display-mode: '+x+')').matches)||!!globalThis.navigator?.standalone;
 if(!explicit&&(!installed||globalThis.location?.hash))return;
 const {state:s,view:v,profiles,quality:q,crowd}=Rink;
 const checkpoints=[5,15,30,60],marks=[],groups=[],phases=new Map(),situations=new Map();
 const round=x=>Math.round(x*100)/100;
 const memory=()=>({jsHeapBytes:performance.memory?.usedJSHeapSize??null,replayBytes:Rink.tape.bytes});
 // Шаг 0,1 мс до 200 мс. Переполнение отмечается отдельно, максимум точный.
 const hist=()=>({bins:new Uint32Array(2002),n:0,sum:0,max:0,over25:0,over50:0});
 function add(h,t){
  h.bins[Math.min(2001,Math.round(t*10))]++;h.n++;h.sum+=t;
  h.max=Math.max(h.max,t);if(t>25)h.over25++;if(t>50)h.over50++
 }
 function summary(h){
  function pct(f){
   let need=Math.ceil(h.n*f);if(!need)return null;
   for(let i=0;i<2001;i++)if((need-=h.bins[i])<=0)return i/10;
   return '>200'
  }
  return {n:h.n,meanMs:h.n?round(h.sum/h.n):null,p95Ms:pct(.95),p99Ms:pct(.99),
   maxMs:h.n?round(h.max):null,over25:h.over25,over25Pct:h.n?round(100*h.over25/h.n):null,over50:h.over50}
 }
 const stats=()=>({raf:hist(),draw:hist(),handler:hist(),input:hist(),steps:0,draws:0,zero:0});
 function report(t){
  const hz=n=>t.raf.sum?round(n*1000/t.raf.sum):null;
  return {durationMs:round(t.raf.sum),callbacksHz:hz(t.raf.n),canvasFps:hz(t.draws),stepsHz:hz(t.steps),
   draws:t.draws,steps:t.steps,drawsWithoutStep:t.zero,callbacks:summary(t.raf),drawIntervals:summary(t.draw),
   handler:summary(t.handler),inputToDrawEnd:summary(t.input)}
 }
 const bucket=(map,id)=>{if(!map.has(id))map.set(id,stats());return map.get(id)};
 const results=map=>Object.fromEntries(Array.from(map,([id,t])=>[id,report(t)]));
 let active=false,started,initialMemory,prior,previousTime,lastDraw,drawn,steps,stepsSinceDraw=0,inputAt=null;
 let game,matchNumber=0,current,dirty=true,limited=false;
 let interval=stats();
 const live=bucket(phases,'live');
 function interrupt(){
  prior=null;lastDraw=null;stepsSinceDraw=0;inputAt=null;dirty=true
 }
 function start(){
  if(active)return;
  started=new Date().toISOString();initialMemory=memory();active=true;
  const badge=document.querySelector('.revision');if(badge)badge.textContent='ЗАМЕР   /   REV 08.06';
  document.addEventListener('visibilitychange',interrupt);
  for(const name of ['pagehide','resize','orientationchange','blur'])window.addEventListener(name,interrupt);
  const event=e=>{
   if(!e.repeat&&prior==='live'&&v.screen==='play'&&inputAt===null)inputAt=performance.now()
  };
  window.addEventListener('pointerdown',event,true);window.addEventListener('keydown',event,true)
 }
 function phase(){
  if(document.hidden||s.mode!=='match'||s.lesson||s.ruleDrill||s.draw?.practice||v.demonstrating||
   s.aiOnly||s.benchPractice||s.penaltyPractice||s.contactLab)return null;
  const show=Rink.broadcast.current;
  if(show)return show.preview||show.paused?null:'scene-'+show.kind;
  if(Rink.replay.active)return Rink.replay.paused?null:'replay';
  if(v.screen!=='play')return null;
  return Rink.replay.transitioning?'transition':s.phase
 }
 function settings(){
  const c=profiles.current(),m=crowd.mode();
  if(game!==s.events){game=s.events;matchNumber++;dirty=true}
  const a=current?.info;
  if(!dirty&&a&&a.iceFinish===Rink.scene.finish&&a.graphics===q.active&&a.limit===q.frameLimit&&a.crowd===m&&a.control===v.device&&
   a.renderer===Rink.renderer.label&&a.muted===v.muted&&a.audioRunning===Rink.audio?.isPlaying()&&a.speed===v.playRate&&a.camera===profiles.key()&&
   a.zoom===c.zoom&&a.tilt===c.tilt&&a.persp===c.persp&&a.diag===c.diag&&
   a.replay===Rink.tape.enabled&&a.canvas[0]===v.can.width&&a.canvas[1]===v.can.height&&
   a.qualityChoice===q.choice&&a.crowdChoice===crowd.choice&&a.broadcast===Rink.broadcast.mode)return;
  const info={match:matchNumber,iceFinish:Rink.scene.finish,stageRenderer:Rink.stadium?.label,skaters:s.skaterCount,clubs:s.clubs?.map(x=>x.id),difficulty:s.difficulty,
   periodLength:s.rules?.length,stage:s.rules?.stage,rules:s.rules?.rulesetId,control:v.device,
   speed:v.playRate,qualityChoice:q.choice,graphics:q.active,limit:q.frameLimit,crowdChoice:crowd.choice,
   crowd:m,replay:Rink.tape.enabled,broadcast:Rink.broadcast.mode,muted:v.muted,audioRunning:Rink.audio?.isPlaying(),
   camera:profiles.key(),preset:c.mode,zoom:c.zoom,tilt:c.tilt,persp:c.persp,diag:c.diag,
   css:[v.w,v.h],canvas:[v.can.width,v.can.height],pixelRatio:devicePixelRatio,renderer:Rink.renderer.label};
  const key=JSON.stringify(info);
  if(current?.key!==key){
   prior=null;lastDraw=null;stepsSinceDraw=0;inputAt=null;
   current=groups.find(g=>g.key===key);
   if(!current){
    current={key,info,counts:stats()};
    if(groups.length<96)groups.push(current);else limited=true
   }
  }
  dirty=false
 }
 function snapshot(){
  return {revision:'08.06',schema:1,started,exported:new Date().toISOString(),installed,
   screen:[screen.width,screen.height],matches:matchNumber,initialMemory,memory:memory(),marks,afterLastMark:report(interval),
   phases:results(phases),overlappingLiveSituations:results(situations),profilesTruncated:limited,
   liveByProfile:groups.filter(g=>g.counts.raf.n).map(g=>({info:g.info,...report(g.counts)}))}
 }
 function save(){
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));
  link.download='Led_08.06_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  link.href=url;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 function note(){
  if(!active)return '';
  const t=report(live),secs=Math.floor(t.durationMs/1000);
  return '<div class="frameNote"><b>За всю игру · '+Math.floor(secs/60)+' мин '+secs%60+' с'+
   (t.canvasFps!==null?' · '+Math.round(t.canvasFps)+' кадр/с':'')+'</b>'+
   '<small>Паузы, повторы и шоу исключены из среднего. Сохрани отчёт до перезагрузки страницы.</small></div>'
 }
 function options(refresh){
  if(!active)return [['Начать замер',()=>{start();refresh()},'sessionStart']];
  return [['Сохранить замер JSON',save,'sessionSave']]
 }
 function wrap(run){
  return function measure(now){
   if(!active)return run(now);
   const id=phase();
   if(!id){if(prior)interrupt();return run(now)}
   settings();
   if(id!==prior||now<=previousTime){lastDraw=null;stepsSinceDraw=0;inputAt=null;prior=null}
   drawn=false;steps=0;
   const begin=performance.now();
   run(now);
   const end=performance.now();
   stepsSinceDraw+=steps;
   if(prior===id){
    const dt=now-previousTime;
    function record(t){
     add(t.raf,dt);add(t.handler,end-begin);t.steps+=steps;
     if(!drawn)return;
     t.draws++;if(!stepsSinceDraw)t.zero++;
     if(lastDraw!==null)add(t.draw,now-lastDraw);
     if(inputAt!==null)add(t.input,end-inputAt)
    }
    record(bucket(phases,id));
    if(id==='live'){
     record(current.counts);record(interval);
     if(s.keepers.length<2)record(bucket(situations,'emptyNet'));
     if(Rink.penalties.short(0))record(bucket(situations,'shortHanded'));
     if(Rink.penalties.short(1))record(bucket(situations,'powerPlay'));
     if(s.bench?.[0]?.route||s.bench?.[1]?.route||s.bench?.[0]?.queue?.length||s.bench?.[1]?.queue?.length)record(bucket(situations,'lineChange'));
     if(live.raf.sum+.001>=checkpoints[marks.length]*60000){
      marks.push({minute:checkpoints[marks.length],live:report(live),interval:report(interval),memory:memory()});
      interval=stats()
     }
    }
   }
   if(drawn){lastDraw=now;stepsSinceDraw=0;inputAt=null}
   prior=id;previousTime=now
  }
 }
 Rink.main.session={wrap,draw(){drawn=true},step(){steps++},options,note,snapshot,interrupt};
 if(explicit)start()
})();
