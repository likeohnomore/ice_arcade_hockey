// Цикл экрана с фиксированным шагом моделирования.
'use strict';
(() => {
const { camera: lens, controls, dt, match, motion, state, ui, view } = Rink;

let acc=0,last=null;
const {perf,deviceTest}=Rink.main;
let lastScreen='';
// Небольшой локальный буфер. Сортируем только при открытии меню в паузе.
// Считаем интервалы браузера до ограничения elapsed при долгом кадре.
const capacity=1440,intervals=new Float64Array(capacity),idle=new Uint8Array(capacity);
let count=0,head=0,prevMatch=null,prevRate=0,live=false;
function sample(ms,steps,pace){
 if(prevMatch!==state.events||prevRate!==pace){
  count=head=0;prevMatch=state.events;prevRate=pace;live=false
 }
 if(live&&ms>0){
  intervals[head]=ms;idle[head]=steps===0?1:0;
  count=Math.min(count+1,capacity);head=(head+1)%capacity
 }
 live=true
}
Rink.main.frameStats=()=>{
 if(!count||prevMatch!==state.events||prevRate!==view.playRate)return null;
 const times=[];
 let ms=0,zero=0;
 for(let j=1;j<=count&&ms<5000-1e-6;j++){
  const i=(head+capacity-j)%capacity;
  times.push(intervals[i]);ms+=intervals[i];zero+=idle[i]
 }
 times.sort((a,b)=>a-b);
 const frames=times.length,percentile=q=>times[Math.ceil(q*frames)-1];
 return {ms,frames,zero,fps:frames*1000/ms,p95:percentile(.95),p99:percentile(.99)}
};
function loop(now){
 const test=deviceTest?.current;
 if(deviceTest){
  if(!test){requestAnimationFrame(loop);return}
  if(!perf.current){acc=0;last=now;live=false}
  if(!test.sim){
   perf.frame(now,0,true);
   deviceTest.afterRender(now);requestAnimationFrame(loop);return
  }
 }
 const paintGame=!test||test.arena||test.models;
 let trackRender=false,simStart=0,simMs=0,hudStart=0,hudMs=0;
 const sampleCost=perf?.probe();
 const beginCost=sampleCost?performance.now():0;
 const ms=now-(last??now),elapsed=Math.min(.08,ms/1000);last=now;
 const measuring=view.screen==='play'&&state.mode==='match'&&state.phase==='live'&&
  !state.lesson&&!state.ruleDrill&&!state.draw?.practice&&!view.demonstrating;
 Rink.quality.observe(ms,measuring&&live,state.events);
 if(!measuring)live=false;
 if(view.screen==='home')prevMatch=null;
 if(!test)Rink.pad.poll(now);
 if(view.screen==='play'||view.screen==='home'){
  if(!test&&view.screen==='play'&&view.stickID===null&&!view.demonstrating&&view.device!=='pad'&&state.phase!=='goal')controls.dirKeys();
  if(view.stickID!==null)controls.stickMove();
  const slowContact=(state.checkDrill?.kind||state.boardDrill&&state.pin)&&!view.reduce;
  const drill=state.dekeDrill;
  const rate=drill?.demo ? .29 : drill&&!drill.challenge&&!drill.duel ? (drill.id==='reach' ? .32 : .55) : 1;
  // Отрисовка и опрос ввода идут с частотой экрана. Реже выполняем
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
   if(view.demonstrating){ui.teachPass();if(view.screen==='example'){acc=0;break}}
   acc=Math.max(0,acc-dt);steps++;
   // В одном кадре бывает несколько тактов. Для каждого берём момент
   // его окончания, чтобы не включить прессинг раньше порога.
   if(paintGame&&acc+1e-10<dt)motion.before(scale);
   match.tick(dt/pace,dt/scale,now-acc*1000/scale);
   if(test)deviceTest.checkpoint();
   if(view.screen==='end'||view.screen==='cup'||view.screen==='injury'||state.contactLab?.duel){acc=0;break}
  }
  if(sampleCost)simMs=performance.now()-simStart;
  // Подсказки и шкала замаха обновляются даже на кадре без такта.
  state.inputStamp=now;
  // При точно синхронном ритме выводим текущий такт без дополнительной задержки.
  // После первого дробного шага не переключаем режим на каждом совпадении фаз.
  const aligned=!motion.active&&steps>0&&acc<dt*1e-8&&Math.abs(elapsed*scale/dt-steps)<1e-8;
  if(paintGame){
   if(ms>80||ms<0||aligned)motion.reset();else motion.prepare(acc/dt,scale)
  }
  if(measuring&&view.screen==='play'&&state.phase==='live')sample(ms,steps,pace);
  else live=false;
  if(paintGame)lens.updateCam(elapsed);
  if(perf){
   const active=perf.frame(now,steps,measuring&&state.phase==='live');
   trackRender=!!active;perf.measuring=sampleCost&&active
  }
  if(sampleCost)hudStart=performance.now();
  if(!test||test.hud)ui.showHUD();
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
 lastScreen=view.screen;view.redraw=false;requestAnimationFrame(loop)
}
ui.lobby();lens.resize();deviceTest?.menu();
if(globalThis.location?.hash==='#kits')Rink.rosterPanel.studio();
requestAnimationFrame(loop)

})();
