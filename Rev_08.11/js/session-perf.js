// Rev 08.11. Независимый наблюдатель обычной игры, без подмены ввода и настроек.
'use strict';
(()=>{
 const loc=globalThis.location,explicit=loc?.hash==='#session';
 if(!loc||Rink.main.comparing||Rink.main.perf||Rink.main.deviceTest||
    (!explicit&&(loc.hash||!globalThis.document?.documentElement)))return;
 const installed=['standalone','fullscreen','minimal-ui'].some(x=>globalThis.matchMedia?.('(display-mode: '+x+')').matches)||!!globalThis.navigator?.standalone;
 const {state:s,view:v,profiles,quality:q,crowd}=Rink;
 const checkpoints=[5,15,30,60],round=x=>Math.round(x*100)/100;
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
 const stats=()=>({raf:hist(),draw:hist(),handler:hist(),paint:hist(),input:hist(),steps:0,draws:0,zero:0,streak:0,longest:0});
 function report(t){
  const hz=n=>t.raf.sum?round(n*1000/t.raf.sum):null;
  return {durationMs:round(t.raf.sum),callbacksHz:hz(t.raf.n),canvasFps:hz(t.draws),stepsHz:hz(t.steps),
   draws:t.draws,steps:t.steps,drawsWithoutStep:t.zero,callbacks:summary(t.raf),drawIntervals:summary(t.draw),
   maxConsecutiveOver25:t.longest,handler:summary(t.handler),renderCode:summary(t.paint),inputToDrawEnd:summary(t.input)}
 }
 const bucket=(map,id)=>{if(!map.has(id))map.set(id,stats());return map.get(id)};
 const results=map=>Object.fromEntries(Array.from(map,([id,t])=>[id,report(t)]));
 const compact=t=>{const r=report(t);return {durationMs:r.durationMs,canvasFps:r.canvasFps,draws:r.draws,
  drawIntervals:r.drawIntervals,maxConsecutiveOver25:r.maxConsecutiveOver25,codeMs:r.handler.meanMs,renderMs:r.renderCode.meanMs}};
 let active=false,started,initialMemory,prior,previousTime,lastDraw,drawn,paint,steps,stepsSinceDraw=0,inputAt=null;
 let game,matchNumber,current,dirty,limited,live,interval,minute,minuteNumber,match,period,periodId,paused;
 let previousCode=null,previousPaint=null,drawIndex=0;
 let marks,groups,phases,situations,minutes,matches,worst,paths,interruptions;
 function interrupt(){
  previousCode=previousPaint=null;prior=null;lastDraw=null;stepsSinceDraw=0;inputAt=null;dirty=true
 }
 function start(){
  if(active)return;
  started=new Date().toISOString();initialMemory=memory();
  marks=[];groups=[];minutes=[];matches=[];worst=[];paths={};interruptions={};
  phases=new Map();situations=new Map();live=bucket(phases,'live');
  interval=stats();minute=stats();minuteNumber=1;
  game=current=match=period=periodId=null;matchNumber=0;limited=paused=false;
  interrupt();active=true;
  Rink.main.matchTest?.refresh()
 }
 function checkpoint(reason){
  if(!active)return;
  interrupt();
  if(!match||match.complete||game!==s.events||paused)return;
  paused=true;
  interruptions[reason]=(interruptions[reason]||0)+1;
  Rink.main.matchTest?.store(reason)
 }
 function stop(){
  if(!active)return;
  interrupt();Rink.main.matchTest?.store('stopped');active=false;
  Rink.main.matchTest?.refresh()
 }
 function eligible(){
  return s.mode==='match'&&!s.aiOnly&&!s.lesson&&!s.ruleDrill&&!s.draw?.practice&&!v.demonstrating&&
    !s.benchPractice&&!s.penaltyPractice&&!s.contactLab
 }
 function phase(){
  if(document.hidden||!eligible())return null;
  const show=Rink.broadcast.current;
  if(show)return show.preview||show.paused?null:'scene-'+show.kind;
  if(Rink.replay.active)return Rink.replay.paused?null:'replay';
  if(v.screen!=='play')return null;
  return Rink.replay.transitioning?'transition':s.phase
 }
 function matchInfo(){
  const periods=match.periods.slice();
  if(period?.raf.n)periods.push({period:periodId,...compact(period)});
  return {match:matchNumber,skaters:match.skaters,stage:match.stage,complete:match.complete,score:match.score,
   live:compact(match.counts),periods,commands:match.commands}
 }
 function finish(){
  if(!active||!match||game!==s.events||match.complete||!eligible())return;
  interrupt();match.complete=true;match.score=s.score.slice();
  Rink.main.matchTest?.keepAwake(false);
  Rink.main.matchTest?.store('final')
 }
 function prepare(){
  if(game!==s.events){
   if(match){matches.push(matchInfo());if(matches.length>31)matches.shift()}
   interrupt();game=s.events;matchNumber++;current=period=periodId=null;
   match={counts:stats(),skaters:s.skaterCount,stage:s.rules?.stage,periods:[],complete:false,score:null,commands:{}}
  }
  const id=s.ot?'OT':s.rules?.period||1;
  if(periodId!==id){
   if(period?.raf.n)match.periods.push({period:periodId,...compact(period)});
   interrupt();periodId=id;period=stats()
  }
 }
 function settings(){
  const c=profiles.current(),m=crowd.mode(),a=current?.info;
  const scene=Rink.stadium,actual=scene?.active?.method||'canvas',r=Rink.renderer.stats;
  const finish=q.economy?'clean':Rink.scene?.finish;
  if(!dirty&&a&&a.iceFinish===finish&&a.graphics===q.active&&a.limit===q.frameLimit&&a.crowd===m&&a.control===v.device&&
   a.renderer===Rink.renderer.label&&a.muted===v.muted&&a.audioRunning===Rink.audio?.isPlaying()&&a.speed===v.playRate&&a.camera===profiles.key()&&
   a.zoom===c.zoom&&a.tilt===c.tilt&&a.persp===c.persp&&a.diag===c.diag&&
   a.replay===Rink.tape.enabled&&a.canvas[0]===v.can.width&&a.canvas[1]===v.can.height&&
   a.qualityChoice===q.choice&&a.crowdChoice===crowd.choice&&a.broadcast===Rink.broadcast.mode&&
   a.actualScene===actual&&a.sceneChoice===scene?.mode&&a.transfer===r?.transfer&&a.models===r?.path&&
   a.sceneError===scene?.error&&a.difficulty===s.difficulty)return;
  const info={match:matchNumber,iceFinish:finish,stageRenderer:scene?.label,sceneChoice:scene?.mode,actualScene:actual,
   sceneError:scene?.error,transfer:r?.transfer,models:r?.path,modelError:r?.reason,skaters:s.skaterCount,
   clubs:s.clubs?.map(x=>x.id),difficulty:s.difficulty,periodLength:s.rules?.length,stage:s.rules?.stage,rules:s.rules?.rulesetId,control:v.device,
   speed:v.playRate,qualityChoice:q.choice,graphics:q.active,limit:q.frameLimit,crowdChoice:crowd.choice,
   crowd:m,replay:Rink.tape.enabled,broadcast:Rink.broadcast.mode,muted:v.muted,audioRunning:Rink.audio?.isPlaying(),
   camera:profiles.key(),preset:c.mode,zoom:c.zoom,tilt:c.tilt,persp:c.persp,diag:c.diag,
   css:[v.w,v.h],canvas:[v.can.width,v.can.height],pixelRatio:devicePixelRatio,renderer:Rink.renderer.label};
  const key=JSON.stringify(info);
  if(current?.key!==key){
   current=groups.find(g=>g.key===key);
   if(!current){
    current={key,info,counts:stats(),id:groups.length+1};
    if(groups.length<96)groups.push(current);else{limited=true;current.id=null}
   }
  }
  dirty=false
 }
 function snapshot(){
  if(!live)return null;
  return {revision:'08.11',schema:2,test:'real-match',inputMode:Rink.main.autoPlay?'scripted':'player',started,exported:new Date().toISOString(),installed,
   screen:[screen.width,screen.height],matches:matchNumber,initialMemory,memory:memory(),marks,afterLastMark:report(interval),
   phases:results(phases),overlappingLiveSituations:results(situations),profilesTruncated:limited,
   liveByProfile:groups.filter(g=>g.counts.raf.n).map(g=>({id:g.id,info:g.info,...report(g.counts)})),
   liveByMatch:match?[...matches,matchInfo()]:[],matchesTruncated:matchNumber>32,
   liveByMinute:minute.raf.n?[...minutes,{minute:minuteNumber,partial:true,...compact(minute)}]:minutes,
   minutesTruncated:minuteNumber>121,liveDrawsByScene:{...paths},worstLiveGaps:worst.slice(),interruptions:{...interruptions}}
 }
 function rememberGap(gap,elapsed){
  if(gap<=25||worst.length===16&&gap<=worst[15].ms)return;
  worst.push({ms:round(gap),liveMs:round(live.raf.sum),match:matchNumber,period:periodId,tick:s.tick,profile:current.id,
   precedingHandlerMs:previousCode===null?null:round(previousCode),precedingRenderMs:previousPaint===null?null:round(previousPaint),
   handlerMs:round(elapsed),renderMs:round(paint),steps:stepsSinceDraw,tracks:Rink.stadium?.stats?.tracks});
  worst.sort((a,b)=>b.ms-a.ms);worst.length=Math.min(16,worst.length)
 }
 function wrap(run){
  return function measure(now){
   if(!active)return run(now);
   const id=phase();
   if(Rink.main.autoPlay)Rink.main.matchTest.keepAwake(!!id&&(!match?.complete||game!==s.events));
   if(!id){if(prior)interrupt();return run(now)}
   prepare();paused=false;
   if(id!==prior||now<=previousTime)interrupt();
   drawn=false;steps=paint=0;
   const begin=performance.now();
   run(now);
   const end=performance.now();
   // Не склеиваем кадры из разных фаз, матчей и пауз.
   if(!active||game!==s.events||phase()!==id||match.complete){interrupt();return}
   stepsSinceDraw+=steps;
   if(id==='live')settings();
   if(drawn)drawIndex++;
   if(prior===id){
    const dt=now-previousTime,gap=drawn&&lastDraw!==null?now-lastDraw:null;
    function record(t){
     add(t.raf,dt);add(t.handler,end-begin);t.steps+=steps;
     if(!drawn)return;
     t.draws++;if(!stepsSinceDraw)t.zero++;
     add(t.paint,paint);
     if(gap!==null)add(t.draw,gap);
     t.streak=gap>25?(t.lastIndex===drawIndex-1?t.streak+1:1):0;
     t.lastIndex=drawIndex;t.longest=Math.max(t.longest,t.streak);
     if(inputAt!==null)add(t.input,end-inputAt)
    }
    record(bucket(phases,id));
    if(id==='live'){
     record(current.counts);record(interval);record(minute);record(match.counts);record(period);
     if(drawn){
      const path=current.info.actualScene;paths[path]=(paths[path]||0)+1;
      rememberGap(gap,end-begin)
     }
     if(s.keepers.length<2)record(bucket(situations,'emptyNet'));
     if(Rink.penalties.short(0))record(bucket(situations,'shortHanded'));
     if(Rink.penalties.short(1))record(bucket(situations,'powerPlay'));
     if(s.bench?.[0]?.route||s.bench?.[1]?.route||s.bench?.[0]?.queue?.length||s.bench?.[1]?.queue?.length)record(bucket(situations,'lineChange'));
     if(live.raf.sum+.001>=minuteNumber*60000){
      minutes.push({minute:minuteNumber++,...compact(minute)});if(minutes.length>120)minutes.shift();
      minute=stats()
     }
     if(live.raf.sum+.001>=checkpoints[marks.length]*60000){
      marks.push({minute:checkpoints[marks.length],live:report(live),interval:report(interval),memory:memory()});
      interval=stats()
     }
    }
   }
   if(drawn){previousCode=end-begin;previousPaint=paint;lastDraw=now;stepsSinceDraw=0;inputAt=null}
   prior=id;previousTime=now
  }
 }
 const event=e=>{
  if(active&&!e.repeat&&prior==='live'&&v.screen==='play'&&inputAt===null)inputAt=performance.now()
 };
 window.addEventListener('pointerdown',event,true);window.addEventListener('keydown',event,true);
 document.addEventListener('visibilitychange',()=>document.hidden?checkpoint('hidden'):interrupt());
 for(const name of ['pagehide','blur'])window.addEventListener(name,()=>checkpoint(name));
 for(const name of ['resize','orientationchange'])window.addEventListener(name,interrupt);
 const legacy=explicit||installed;
 Rink.main.session={wrap,draw(ms=0){drawn=true;paint+=ms},step(){if(active)steps++},snapshot,interrupt,checkpoint,finish,
  command(name){if(match)match.commands[name]=(match.commands[name]||0)+1},
  legacy,eligible,start,stop,get active(){return active},
  get live(){return live?.raf.n?compact(live):null},
  get match(){return match&&game===s.events?matchInfo():null},
  note:()=>legacy?Rink.main.matchTest?.result()||'':'',
  options(refresh){
   if(!legacy)return [];
   if(!active)return [['Начать замер',()=>{start();refresh()},'sessionStart']];
   return [['Сохранить замер JSON',()=>Rink.main.matchTest.save(),'sessionSave']]
  }};
 if(explicit||Rink.main.autoPlay||new URLSearchParams(loc.search).get('autotest')==='1')start()
})();
