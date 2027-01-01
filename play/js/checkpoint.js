// Восстанавливаем матч с вбрасывания. В памяти браузера нет ссылок на объекты полевых.
'use strict';
Rink.checkpoint=(()=>{
 const {state:s,penalties:b,ui,official:o}=Rink,key='led.match.save.0501';
 const pair=x=>Array.isArray(x)&&x.length===2&&x.every(n=>Number.isSafeInteger(n)&&n>=0);
 function quick(raw){
  try{const v=decode(JSON.parse(raw));return v?.cfg.stage==='match'?v:null}catch{return null}
 }
 function slot(){
  try{const raw=Rink.storage.getItem(key)??null;return {raw,value:quick(raw)}}catch{return {unavailable:true}}
 }
 function read(){return slot().value??null}
 function recoverySlot(){
  try{const raw=Rink.storage.recover();return {raw,value:quick(raw)}}catch{return {unavailable:true}}
 }
 function interrupted(){return recoverySlot().value??null}
 function describe(v){
  const teams=v.clubs?Rink.rosters.pair(v.clubs).map(c=>c.abbr).join(' — ')+' · ':'';
  const t=Math.max(0,Math.ceil(v.time*v.cfg.clockScale-1e-8));
  const clock=v.ot?'ОТ':v.period+'-й период · '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  return teams+v.n+'×'+v.n+' · '+v.score.join(' : ')+' · '+clock
 }
 function decode(v){
  try{
   const r=o.config(v.cfg,true),box=v.box;
   if(r.stage==='cup'&&(!v.time||!Number.isSafeInteger(v.otNumber)||v.otNumber<0||
    v.ot!==(v.otNumber>0)||v.ot&&(v.period!==r.periods||v.score[0]!==v.score[1])))return;
   if(v.clubs!=null&&!Rink.rosters?.valid(v.clubs))return;
   if(v.medical&&(!Rink.squad.validSave(v.clubs,v.medical)||
      v.box.calls.some(q=>v.medical.plans[q.t].out.some(e=>e.n===q.number))))return;
   if(![3,5].includes(v.n)||!Number.isFinite(v.time)||
    v.time<0||v.time>r.length*60||typeof v.ot!=='boolean'||(!v.ot&&!v.time)||
    !Number.isInteger(v.period)||v.period<1||v.period>r.periods||!Number.isInteger(v.index)||!Rink.faceoff.spots[v.index]||
    ![v.score,v.shots,v.saves,box.count,box.minutes,box.pp,box.shots].every(pair)||
    !Array.isArray(v.goals)||!v.goals.every(pair)||v.goals.length>3||!Array.isArray(box.calls)||
    !Number.isSafeInteger(box.serial)||box.serial<0||!Array.isArray(v.history))return;
   if(v.medical?.choice){
    const q=v.history.at(-1);
    if(r.stage!=='cup'||!['injury','penalty'].includes(q?.reason)||![0,1].includes(q.team)||
       !Number.isInteger(q.number)||q.number<2||q.number>99||
       q.reason==='injury'&&(q.team!==0||q.number!==v.medical.choice.n))return
   }
   const seen=new Set(),active=[0,0],total=[0,0];
   for(const q of box.calls){
    if(![0,1].includes(q.t)||!Number.isInteger(q.number)||q.number<2||q.number>99||seen.has(q.t+'-'+q.number)||
     !Object.hasOwn(b.names,q.kind)||!Number.isFinite(q.left)||q.left<=0||q.left>300||![1,2].includes(q.parts)||
     !Number.isSafeInteger(q.id)||![q.queued,q.major,q.offset].every(f=>typeof f==='boolean')||q.wait||
     ++total[q.t]>93||!q.queued&&!q.offset&&++active[q.t]>2)return;
    seen.add(q.t+'-'+q.number)
   }
   for(const q of box.calls)if(q.queued&&(q.offset||active[q.t]!==2))return;
   return {...v,cfg:r,box:{...box,pending:[],advanced:0}}
  }catch{return null}
 }
 function snapshot(){
  const r=s.rules,index=s.medical?.choice?r.last.index:s.phase==='ready'?s.draw.index:0;
  return {uniform:Rink.kits.snapshot(s.uniform),clubs:s.clubs?.map(c=>c.id)??null,n:s.skaterCount,bench:Rink.bench.save(),medical:Rink.squad?.snapshot(),stamina:Rink.stamina?.save(),reactions:Rink.reactions.save(),index,time:s.time,score:s.score,shots:s.shots,saves:s.saves,stats:s.stats,
   showUsed:!!r.showUsed,ot:s.ot,otNumber:r.otNumber,cfg:o.config(r,true),box:{...r.box,calls:r.box.calls.filter(q=>!q.wait)},period:r.period,
   matchLog:Rink.matchLog?.snapshot(),goals:r.goals,history:r.history.map(q=>({team:q.team,reason:q.reason,
    period:q.period,ot:q.ot,time:q.time,index:q.index,kind:q.kind,number:q.number,detail:q.detail}))};
 }
 // Отдельная страховка на случай закрытия вкладки. Не трогаем чужую
 // запись, если с начала матча автокопию уже изменила другая вкладка.
 let game=null,prior=null,owns=false,protectedCopy=false;
 function begin(){
  game=s.events;owns=false;
  const slot=recoverySlot();
  prior=slot.raw;protectedCopy=!!slot.value||!!slot.unavailable
 }
 // Only a deliberate choice on the confirmation screen authorizes a different
 // match to replace the exact backup that was shown. Keep the existing copy
 // until a valid snapshot is ready, including if writing to storage fails.
 function allowReplacement(expected){
  if(game===s.events&&expected!==undefined&&expected===prior)protectedCopy=false
 }
 function regular(){
  return !s.aiOnly&&s.mode==='match'&&s.rules?.stage==='match'&&!s.contactLab&&
   !s.benchPractice&&!s.penaltyPractice&&!s.ruleDrill&&!s.lesson&&!s.dekeDrill&&!s.draw?.practice&&
   !Rink.main.deviceTest&&!Rink.main.autoPlay&&!Rink.view.demonstrating
 }
 function canSave(){
  return regular()&&!s.penaltyShot&&!s.rules.award&&!s.rules.box.pending.length&&
   (s.ot||s.time>0)&&['live','ready'].includes(s.phase)
 }
 function discard(){
  if(!owns||game!==s.events)return true;
  try{
   if(Rink.storage.updateRecovery(prior,null))prior=null;
   owns=false;return true
  }catch{return false}
 }
 function backup(){
  if(game!==s.events||!canSave())return '';
  try{
   const raw=JSON.stringify(snapshot());
   if(!quick(raw))return 'Доиграй эпизод до вбрасывания.';
   if(raw===Rink.storage.getItem(key)){discard();return 'Матч сохранён'}
   if(prior===undefined){
    prior=Rink.storage.recover();protectedCopy=!!quick(prior)
   }
   if(protectedCopy&&!owns)return 'Автокопия другого матча защищена. Сохрани матч вручную.';
   if(!Rink.storage.updateRecovery(prior,raw))return 'Автокопия изменена в другой вкладке. Сохрани матч вручную.';
   prior=raw;owns=true;return 'Автокопия создана'
  }catch{return 'Не удалось создать автокопию. Не закрывай игру.'}
 }
 function save(expected){
  if(!canSave())return false;
  try{
   const raw=JSON.stringify(snapshot());
   if(!quick(raw)||expected!==undefined&&(Rink.storage.getItem(key)??null)!==expected)return false;
   Rink.storage.setItem(key,raw);discard();return true
  }catch{return false}
 }
 function resumeBackup(){
  let raw;
  try{raw=Rink.storage.recover()}catch{return false}
  const v=quick(raw);
  if(!v)return false;
  restore(v);owns=raw===prior;protectedCopy=!owns;return true
 }
 function restore(v,host=0){
  ui.startGame('match',false,v.n,null,{...v.cfg,resumePeriod:true,clubs:v.clubs??null,medical:v.medical,host,uniform:v.uniform});
  for(const name of ['score','time','ot','shots','saves'])s[name]=v[name];
  for(const name of Object.keys(s.stats))if(pair(v.stats?.[name]))s.stats[name]=v.stats[name];
  Object.assign(s.rules,{showUsed:v.showUsed===true,otNumber:v.otNumber||Number(v.ot),period:v.period,box:v.box,goals:v.goals,history:v.history.filter(q=>q&&Object.hasOwn(o.reasons,q.reason))});
  s.rules.sequence=s.rules.history.length;
  Rink.matchLog?.restore(v.matchLog);
  Rink.reactions.restore(v.reactions);Rink.bench.restore(v.bench);Rink.stamina?.restore(v.stamina);Rink.match.resetRound(v.index,'load');Rink.camera.updateCam(1);ui.showHUD();
  if(v.medical?.choice){
   // Игра была закрыта после свистка. Решение судьи уже записано, повторно штраф не начисляем.
   const last=s.rules.history.at(-1),{n,left}=v.medical.choice;
   const penalty=v.box.calls.find(q=>q.t===last.team&&q.number===last.number);
   const detail=last.reason==='penalty'&&penalty?b.names[penalty.kind]:'';
   s.rules.last=Object.assign(last,{index:v.index,time:s.time,period:s.rules.period,detail});
   s.medical.choice={n,left};s.phase='whistle';
   Rink.hooks.chooseReserve()
  }
 }
 function saveOption(){
  if(!canSave())return [];
  return [[slot().raw!=null?'Обновить сохранение':'Сохранить матч',function(){
   Rink.design.saveMatch(this)
  },'saveMatch','После загрузки начнём с вбрасывания'+(s.phase==='live'?' в центре.':'.')]]
 }
 function loadOption(v=read()){
  if(!v||v.cfg.stage==='cup')return [];
  return [['Загрузить матч · '+v.score.join(' — '),()=>restore(v),'loadMatch',
   (v.clubs?Rink.rosters.pair(v.clubs).map(c=>c.abbr).join(' — ')+' · ':'')+o.profiles[v.cfg.rulesetId]+' · '+v.n+'×'+v.n+' · '+(v.ot?'ОТ':v.period+'-й период')+' · штрафы сохраняются']]
 }
 return {read,save,saveOption,loadOption,snapshot,decode,restore,begin,regular,canSave,
  backup,discard,recoverySlot,allowReplacement,hasBackup:()=>owns&&game===s.events,interrupted,resumeBackup,slot,describe}
})();
