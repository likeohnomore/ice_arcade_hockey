// Восстанавливаем матч с вбрасывания. В памяти браузера нет ссылок на объекты полевых.
'use strict';
Rink.checkpoint=(()=>{
 const {state:s,penalties:b,ui,official:o}=Rink,key='led.match.save.0501';
 const pair=x=>Array.isArray(x)&&x.length===2&&x.every(n=>Number.isSafeInteger(n)&&n>=0);
 function read(){
  try{
   const v=JSON.parse(localStorage.getItem(key)??localStorage.getItem('led.match.save.0405')??localStorage.getItem('led.match.save.0404')??localStorage.getItem('led.match.save.0403')??localStorage.getItem('led.match.save.0402')),r=o.config(v.cfg),box=v.box;
   if(v.clubs!=null&&!Rink.rosters?.valid(v.clubs))return;
   if(![3,5].includes(v.n)||v.n===3&&r.rulesetId!=='simple'||!Number.isFinite(v.time)||
    v.time<0||v.time>r.length*60||typeof v.ot!=='boolean'||(!v.ot&&!v.time)||
    !Number.isInteger(v.period)||v.period<1||v.period>r.periods||!Number.isInteger(v.index)||!Rink.faceoff.spots[v.index]||
    ![v.score,v.shots,v.saves,box.count,box.minutes,box.pp,box.shots].every(pair)||
    !Array.isArray(v.goals)||!v.goals.every(pair)||v.goals.length>3||!Array.isArray(box.calls)||
    !Number.isSafeInteger(box.serial)||box.serial<0||!Array.isArray(v.history))return;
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
 function save(){
  const r=s.rules,index=s.phase==='ready'?s.draw.index:0;
  const data={clubs:s.clubs?.map(c=>c.id)??null,n:s.skaterCount,bench:Rink.bench.save(),reactions:Rink.reactions.save(),index,time:s.time,score:s.score,shots:s.shots,saves:s.saves,stats:s.stats,
   ot:s.ot,cfg:o.config(r),box:{...r.box,calls:r.box.calls.filter(q=>!q.wait)},period:r.period,
   goals:r.goals,history:r.history.map(({team,reason})=>({team,reason}))};
  try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}
 }
 function restore(v){
  ui.startGame('match',false,v.n,null,{...v.cfg,clubs:v.clubs??null});
  for(const name of ['score','time','ot','shots','saves'])s[name]=v[name];
  for(const name of Object.keys(s.stats))if(pair(v.stats?.[name]))s.stats[name]=v.stats[name];
  Object.assign(s.rules,{period:v.period,box:v.box,goals:v.goals,history:v.history.filter(q=>q&&Object.hasOwn(o.reasons,q.reason))});
  s.rules.sequence=s.rules.history.length;
  Rink.reactions.restore(v.reactions);Rink.bench.restore(v.bench);Rink.match.resetRound(v.index,'load');Rink.camera.updateCam(1);ui.showHUD()
 }
 function saveOption(){
  if(!s.rules||s.contactLab||s.penaltyPractice||s.penaltyShot||s.rules.box.pending.length||!['live','ready'].includes(s.phase))return [];
  return [[read()?'Обновить сохранение':'Сохранить матч',function(){
   this.textContent=save()?'Сохранено · загрузка в «Правила и время»':'Браузер запретил сохранение'
  },'saveMatch','Один слот на этом устройстве. После загрузки начнём с вбрасывания'+(s.phase==='live'?' в центре.':'.')]]
 }
 function loadOption(){
  const v=read();if(!v)return [];
  return [['Загрузить матч · '+v.score.join(' — '),()=>restore(v),'loadMatch',
   (v.clubs?Rink.rosters.pair(v.clubs).map(c=>c.abbr).join(' — ')+' · ':'')+o.profiles[v.cfg.rulesetId]+' · '+v.n+'×'+v.n+' · '+(v.ot?'ОТ':v.period+'-й период')+' · штрафы сохраняются']]
 }
 return {saveOption,loadOption}
})();
