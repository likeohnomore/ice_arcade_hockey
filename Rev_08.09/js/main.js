// Цикл экрана с фиксированным шагом моделирования.
'use strict';
(() => {
const { camera: lens, controls, dt, match, motion, state, ui, view } = Rink;

let acc=0,last=null;
const {perf,deviceTest}=Rink.main;
let lastScreen='',clockMatch;
Rink.main.resetClock=()=>{last=null;live=false;nextDraw=null};
// Период ограничивает только вывод. При 90/144 Гц переносим дробный
// остаток между кадрами. После зависания не отрабатываем пропущенные кадры.
let nextDraw=null,drawMatch,drawScreen,drawLimit;
function due(now,limit){
 if(!limit){nextDraw=null;return true}
 const interval=1000/limit;
 if(nextDraw===null||drawMatch!==state.events||drawScreen!==view.screen||drawLimit!==limit||
    now>=nextDraw+interval-.25||now<nextDraw-interval-1){
  drawScreen=view.screen;drawMatch=state.events;drawLimit=limit;
  nextDraw=now+interval;return true
 }
 // Отметки rAF с точностью 0,1 мс могут приходить чуть раньше срока.
 if(now+.25<nextDraw)return false;
 nextDraw+=interval;
 return true
}
let prevCrowd,prevCap, sampleTime=null,sampleSteps=0,prevQuality,prevMode,prevActive;

// Небольшой локальный буфер. Сортируем только при открытии меню в паузе.
// Интервалы между отрисовками. Все такты на пропущенных обновлениях учитываются.
const capacity=1440,intervals=new Float64Array(capacity),idle=new Uint8Array(capacity);
let count=0,head=0,prevMatch=null,prevRate=0,live=false;
function sample(now,steps,pace,paint){
 if(prevMatch!==state.events||prevRate!==pace||prevCrowd!==Rink.crowd.choice||prevQuality!==Rink.quality.choice||prevCap!==Rink.quality.capped||
    prevMode!==Rink.crowd.mode()||prevActive!==Rink.quality.active){
  prevMode=Rink.crowd.mode();prevActive=Rink.quality.active;
  count=head=0;prevMatch=state.events;prevRate=pace;prevQuality=Rink.quality.choice;prevCrowd=Rink.crowd.choice;prevCap=Rink.quality.capped;live=false
 }
 if(!live){sampleTime=null;sampleSteps=0}
 live=true;sampleSteps+=steps;
 if(!paint)return;
 const ms=sampleTime===null?0:now-sampleTime;
 if(ms>0){
  intervals[head]=ms;idle[head]=sampleSteps===0?1:0;
  count=Math.min(count+1,capacity);head=(head+1)%capacity
 }
 sampleTime=now;sampleSteps=0
}
Rink.main.clearFrameStats=()=>{count=head=sampleSteps=0;sampleTime=null;live=false};
Rink.main.frameStats=()=>{
 if(!count||prevMode!==Rink.crowd.mode()||prevActive!==Rink.quality.active||prevCrowd!==Rink.crowd.choice||prevQuality!==Rink.quality.choice||prevCap!==Rink.quality.capped||prevMatch!==state.events||prevRate!==view.playRate)return null;
 const times=[];
 let ms=0,zero=0;
 for(let j=1;j<=count&&ms<5000-1e-6;j++){
  const i=(head+capacity-j)%capacity;
  times.push(intervals[i]);ms+=intervals[i];zero+=idle[i]
 }
 times.sort((a,b)=>a-b);
 const frames=times.length,percentile=q=>times[Math.ceil(q*frames)-1];
 return {ms,frames,zero,fps:frames*1000/ms,p95:percentile(.95),p99:percentile(.99),slow:times.filter(x=>x>25).length,max:times[frames-1]}
};
function runFrame(now){
 const test=deviceTest?.current;
 if(deviceTest){
  if(!test){requestAnimationFrame(loop);return}
  if(!perf.current){acc=0;last=now;live=false}
  if(!test.sim){
   perf.frame(now,0,true,false);
   deviceTest.afterRender(now);requestAnimationFrame(loop);return
  }
 }
 const scene=!test||test.arena||test.models;
 let trackRender=false,simStart=0,simMs=0,hudStart=0,hudMs=0;
 Rink.mouseLock.sync();
 if(!test)Rink.audio.sync();
 const ms=now-(last??now),elapsed=Math.max(0,Math.min(.08,ms/1000));last=now;
 if(Rink.broadcast.active){
  Rink.pad.poll(now);
  if(Rink.broadcast.active)Rink.broadcast.frame(elapsed);
  requestAnimationFrame(loop);return
 }
 if(Rink.replay.active){
  Rink.pad.poll(now);
  if(Rink.replay.active)Rink.replay.frame(elapsed,due(now,Rink.quality.frameLimit));
  requestAnimationFrame(loop);return
 }
 // Открываем следующий игровой кадр с остановленным таймером точки.
 // Кнопки считываем, чтобы удержание не попало во вбрасывание.
 if(Rink.replay.transitioning&&state.phase!=='goal'){
  Rink.pad.poll(now);
  if(view.redraw&&view.screen==='play'){ui.showHUD();lens.render();view.redraw=false}
  Rink.replay.reveal(elapsed);requestAnimationFrame(loop);return
 }
 const measuring=view.screen==='play'&&state.mode==='match'&&state.phase==='live'&&
  !state.lesson&&!state.ruleDrill&&!state.draw?.practice&&!view.demonstrating;
 Rink.quality.observe(ms,measuring&&live,state.events);
 if(measuring&&live&&Rink.crowd.choice==='auto')Rink.crowd.observe(ms,state.events);
 if(!measuring)live=false;
 if(view.screen==='home')prevMatch=null;
 if(!test)Rink.pad.poll(now);
 // Запуск кубкового матча с геймпада мог открыть церемонию прямо в poll.
 if(Rink.broadcast.active){requestAnimationFrame(loop);return}
 // Начало матча не наследует остаток такта заставки или предыдущей игры.
 if(clockMatch!==state.events){clockMatch=state.events;acc=0;live=false;motion.reset()}
 const running=view.screen==='play'||view.screen==='home';
 const paintGame=scene&&(due(now,running?Rink.quality.frameLimit:0)||Rink.replay.transitioning);
 const sampleCost=(paintGame||!scene)&&perf?.probe();
 const beginCost=sampleCost?performance.now():0;
 if(running){
  if(!test&&view.screen==='play'&&view.stickID===null&&!view.demonstrating&&view.device!=='pad'&&state.phase!=='goal')controls.dirKeys();
  if(view.stickID!==null)controls.stickMove();
  const slowContact=(state.checkDrill?.kind||state.boardDrill&&state.pin)&&!view.reduce;
  const drill=state.dekeDrill;
  const rate=drill?.demo ? .29 : drill&&!drill.challenge&&!drill.duel ? (drill.id==='reach' ? .32 : .55) : 1;
  // Ввод, время и камера обновляются на каждом вызове браузера. Выполняем
  // только полные шаги физики. У учебных повторов отдельная скорость.
  const pace=view.screen==='play'&&!view.demonstrating&&!drill?.demo?view.playRate:1;
  const scale=pace*(view.screen==='home' ? .7 : view.demonstrating ? .275 : drill ? rate :
   state.contactLab&&['clean','repeat'].includes(state.contactLab.mode)&&state.age<4.2 ? .4 :
   state.airDrill ? .21 : state.creaseDrill&&!view.reduce ? .29 : slowContact ? .48 : 1);
  acc+=elapsed*scale;
  let steps=0;
  // При 60 Гц два полных шага иногда отличаются от dt*2 на машинный эпсилон.
  if(sampleCost)simStart=performance.now();
  while(acc+1e-10>=dt){
   if(steps&&!test&&!view.demonstrating&&view.screen==='play'){
    if(view.stickID!==null)controls.stickMove();
    else if(view.device==='pad')Rink.pad.projectAxes();
    else if(state.phase!=='goal')controls.dirKeys()
   }
   if(view.demonstrating){ui.teachPass();if(view.screen==='example'){acc=0;break}}
   acc=Math.max(0,acc-dt);steps++;
   // В одном кадре бывает несколько тактов. Для каждого берём момент
   // его окончания, чтобы не включить прессинг раньше порога.
   if(scene&&acc+1e-10<dt)motion.before(scale);
   if(Rink.main.autoPlay&&view.screen==='play')Rink.main.matchTest.drive(now-acc*1000/scale);
   match.tick(dt/pace,dt/scale,now-acc*1000/scale);
   Rink.main.session?.step();
   if(scene)lens.stepInput(dt/scale);
   if(test)deviceTest.checkpoint();
   if(view.screen==='end'||view.screen==='cup'||view.screen==='injury'||state.contactLab?.duel){acc=0;break}
  }
  if(sampleCost)simMs=performance.now()-simStart;
  // Подсказки и шкала замаха обновляются даже на кадре без такта.
  state.inputStamp=now;
  // При точно синхронном ритме выводим текущий такт без дополнительной задержки.
  // После первого дробного шага не переключаем режим на каждом совпадении фаз.
  const aligned=!motion.active&&steps>0&&acc<dt*1e-8&&Math.abs(elapsed*scale/dt-steps)<1e-8;
  if(scene){
   if(ms>80||ms<0||aligned)motion.reset();else motion.prepare(acc/dt,scale)
  }
  if(measuring&&view.screen==='play'&&state.phase==='live')sample(now,steps,pace,paintGame);
  else live=false;
  if(scene)lens.updateCam(elapsed);
  if(perf){
   const active=perf.frame(now,steps,measuring&&state.phase==='live',paintGame);
   trackRender=!!active;perf.measuring=sampleCost&&active
  }
  if(sampleCost)hudStart=performance.now();
  if((!test||test.hud)&&(paintGame||state.mode!=='match'||state.lesson||state.ruleDrill||state.draw?.practice))ui.showHUD();
  if(sampleCost&&(!test||test.hud))hudMs=performance.now()-hudStart;
  if(view.screen==='play'&&state.contactLab?.duel)Rink.scrumPanel.show()
 }
 if(view.screen!=='play')motion.reset();
 if(perf&&view.screen!=='play')perf.stop('interrupted');
 if(perf?.measuring){
  perf.models=perf.visible=perf.arena=perf.composite=0;
  perf.stands=perf.ice=perf.surface=perf.sort=perf.board=perf.net=perf.puck=perf.overlay=0;
  const paint=performance.now();
  if(paintGame)lens.render();
  perf.cost(beginCost,paint,paintGame?performance.now():paint,perf.models,perf.visible,now,simMs,hudMs);
  perf.measuring=false
 }else if(paintGame&&(view.screen==='play'||view.screen==='home'||lastScreen!==view.screen||view.redraw))lens.render();
 if(trackRender&&paintGame)perf.rendered();
 if(test)deviceTest.afterRender(now);
 if(view.screen==='scrum')Rink.scrumPanel.frame(elapsed);
 // Повтор начинается между полными кадрами, никогда внутри серии тактов.
 if(Rink.post.active&&!Rink.replay.transitioning&&view.screen==='play'&&!test)Rink.broadcast.stop();
 if(!Rink.broadcast.active&&state.phase==='goal'&&state.stageTime<=.085)Rink.replay.open();
 if(Rink.replay.transitioning)Rink.replay.reveal(elapsed);
 lastScreen=view.screen;view.redraw=false;requestAnimationFrame(loop)
}
const loop=Rink.main.compare?.wrap(runFrame)||Rink.main.session?.wrap(runFrame)||runFrame;
ui.lobby();lens.resize();deviceTest?.menu();
if(!deviceTest&&!Rink.storage.offer()){
 if(globalThis.location?.hash==='#cup')Rink.cupPanel.preview();
 if(globalThis.location?.hash==='#kits')Rink.rosterPanel.studio();
}
if(!deviceTest){
 const hash=globalThis.location?.hash;
 if(hash==='#champions'||hash==='#award')Rink.broadcast.celebrate(2,hash==='#award');
 if(hash==='#show')Rink.broadcast.preview();
 if(hash==='#entrance'||hash==='#final')Rink.broadcast.preview(hash==='#final'?2:8)
}
requestAnimationFrame(loop)

})();
