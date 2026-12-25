// Снимки для разбора. Счётчики живут отдельно от симуляции и короткого журнала.
'use strict';
Rink.matchLog=(()=>{
 const {state:s,view,geo:{FT,goalEdge},hooks}=Rink;
 const round=x=>Math.round(x*1000)/1000;
 const ft=x=>round(x/FT);
 const point=m=>({x:ft(m.x),y:ft(m.y)});
 const mine=(t,n)=>t===0&&s.user?.t===0&&s.user.number===n;
 const finite=x=>Number.isFinite(x)&&x>=0;
 const side=t=>t===0||t===1;
 const counters=()=>({shots:0,goals:0,one:0,highShots:0,followShots:0,pass:0,complete:0,pokes:0,steals:0,
  checks:0,hits:0,dislodged:0,penalties:0,minutes:0});
 let log=null,owner,userHadPuck,passer,lastShot,goalState,checks,pokes;
 function init(){
  log=null;
  hooks.saveAttempt=hooks.matchEvent=hooks.possessionStart=hooks.possessionStep=hooks.checkStart=hooks.goalStrength=hooks.logGoal=null;
  if(!s.rules||!s.clubs||s.aiOnly||s.mode!=='match'||view.demonstrating)return;
  log={schema:1,partial:false,segments:1,seconds:[0,0,0],held:0,controlled:counters(),shots:[],goals:[],fouls:[],draws:[]};
  checks=new Map();pokes=new Map();passer=lastShot=goalState=null;
  Object.assign(hooks,{saveAttempt:saved,matchEvent,checkStart,goalStrength,logGoal,possessionStart,possessionStep})
 }
 // Замер в начале шага. Считаем только отрезок, который засчитывают часы матча.
 function possessionStart(){
  const m=s.p.holder||s.p.frozen;
  owner=m?.t??2;userHadPuck=owner===0&&s.p.holder===s.user
 }
 function possessionStep(seconds){
  if(s.penaltyShot||!(seconds>0))return;
  log.seconds[owner]+=seconds;
  if(userHadPuck)log.held+=seconds
 }
 function stamp(){
  const r=s.rules;
  const left=s.ot&&r.stage!=='cup'?null:Math.max(0,Math.ceil((s.time-(s.penaltyShot?0:r.fraction*s.clockStep))*r.clockScale-1e-8));
  return {period:r.period,ot:r.otNumber,clockSeconds:left,segment:log.segments,round:s.serial}
 }
 function situation(){
  const skaters=[0,0];
  for(const a of s.men)skaters[a.t]++;
  return {skaters,goalies:[0,1].map(t=>!!Rink.bench.goalie(t)),strength:Rink.penalties.sizes()}
 }
 function keeper(t){
  const g=Rink.bench.goalie(1-t);
  return g?{...point(g),number:g.number,move:g.move,vision:g.vision}:null
 }
 function shot(e){
  const p=s.p,t=e.team,byUser=mine(t,e.number),high=p.air==='high';
  const type=e.one?'oneTimer':p.putBack?'rebound':e.power>.55?'slap':'wrist';
  const a={id:log.shots.length+1,attempt:e.id,...stamp(),team:t,number:e.number,controlled:byUser,
   ...point(p),shooter:point(e),distance:ft(Math.hypot(p.x,p.y-Rink.opp(t))),
   type,flight:p.air||'low',power:round(e.power),one:!!e.one,rebound:!!p.putBack,
   speed:ft(Math.hypot(p.vx,p.vy,p.vz)),aimX:ft(e.aim),penaltyShot:!!s.penaltyShot,
   ...situation(),keeper:keeper(t),goalId:null,saved:false,blocked:false,post:false,bar:false,
   input:view.touch?'touch':view.device,pace:view.playRate};
  log.shots.push(a);lastShot=a;
  if(byUser){
   const c=log.controlled;c.shots++;
   if(e.one)c.one++;if(high)c.highShots++;if(p.putBack)c.followShots++
  }
 }
 // Номер попытки движка начинается заново при загрузке. id в отчёте сквозной.
 function linked(attempt){
  return attempt!=null&&lastShot?.attempt===attempt&&lastShot.round===s.serial?lastShot:null
 }
 function goalStrength(powerPlay){
  // В этот момент срок штрафа уже проверен, а удалённый игрок ещё не вернулся.
  goalState={...situation(),powerPlay,delayed:s.rules.box.pending.length>0}
 }
 function logGoal(team,empty,x,z){
  const p=s.p,a=linked(p.attempt),ownShot=a?.team===team?a:null;
  const scorer=p.last?.t===team?p.last.number:null;
  const controlled=team===0&&(ownShot?ownShot.controlled:scorer!=null&&mine(team,scorer));
  const score=s.score.slice();score[team]++;
  const g={id:log.goals.length+1,...stamp(),team,number:scorer,score,controlled,
   shotId:ownShot?.id??null,attempt:p.attempt??null,type:ownShot?.type??(p.holder?(p.holder.t===team?'carry':'ownGoal'):'unlinked'),
   empty,deflected:!!p.deflected,rebound:scorer!=null&&!p.holder&&!!p.putBack,penaltyShot:!!s.penaltyShot,
   crossing:{x:ft(x),y:ft(Rink.opp(team)+Rink.dir(team)*goalEdge),z:ft(z)},keeper:keeper(team),
   ...(!s.penaltyShot&&goalState||{...situation(),powerPlay:false,delayed:false})};
  if(ownShot)ownShot.goalId=g.id;
  if(controlled)log.controlled.goals++;
  log.goals.push(g);goalState=null
 }
 function checkStart(m){
  if(m.t!==0)return;
  checks.set(m.number,m===s.user);
  if(m===s.user)log.controlled.checks++
 }
 function foul(e){
  const stick=['trip','hook','slash','high'].includes(e.kind);
  const started=stick?pokes:checks;
  const controlled=e.team===0&&(e.kind==='glass'?mine(0,e.number):started.get(e.number)??mine(0,e.number));
  log.fouls.push({...stamp(),team:e.team,number:e.number,kind:e.kind,controlled,
   victim:e.victim??null,...point(e),proposed:e.award?0:e.minutes,verdict:e.award?'penaltyShot':'pending',minutes:0})
 }
 function verdict(e,issued){
  const f=log.fouls.findLast(a=>a.verdict==='pending'&&a.team===e.team&&a.number===e.number&&a.kind===e.kind);
  if(!f)return;
  if(!issued&&f.proposed===4){f.reduced=true;return}
  f.verdict=issued?'penalty':'cancelled';f.minutes=issued?e.minutes:0;
  if(f.controlled&&issued){log.controlled.penalties++;log.controlled.minutes+=e.minutes}
 }
 function matchEvent(type,e){
  const t=e.team,n=e.number,c=log.controlled;
  switch(type){
   case 'lineup':case 'faceoff':
    lastShot=passer=null;pokes.clear();checks.clear();break;
   case 'drawResult':
    log.draws.push({...stamp(),spot:e.spot,move:e.kind,winner:t,number:n??null,
     first:s.draw.first,side:s.draw.side,scramble:!!s.draw.scramble,countered:!!s.draw.countered,
     pickupDelay:round(e.delay),command:s.draw.accepted?.kind??null,
     remaining:s.draw.accepted?round(s.draw.accepted.remaining):null,early:!!s.draw.early,late:!!s.draw.late});break;
   case 'shot':shot(e);break;
   case 'bar':case 'post':case 'block':{
    const a=linked(e.attempt);if(a)a[type==='block'?'blocked':type]=true;break
   }
   case 'keeper':{
    const a=linked(e.attempt);
    if(a&&t!==a.team)a.contact={part:e.part,caught:!!e.catchable,...point(s.p),z:ft(e.z)};
    break
   }
   case 'pass':
    passer=!s.p.last?.keeper&&mine(t,e.from)?s.p.last:null;
    if(passer)c.pass++;break;
   case 'control':case 'receive':
    if(passer&&s.p.last===passer&&s.p.target&&t===0&&n!==passer.number)c.complete++;
    passer=null;break;
   case 'pokeStart':
    if(t===0){const active=mine(t,n);pokes.set(n,active);if(active)c.pokes++}break;
   case 'pokeSteal':
    if(t===0&&pokes.get(n))c.steals++;break;
   case 'shoulder':
    if(t===0&&checks.get(n)&&e.kind!=='brush'){
     c.hits++;if(e.kind==='fall'||e.kind==='knock')c.dislodged++
    }break;
   case 'penaltySignal':foul(e);break;
   case 'penalty':case 'penaltyCancelled':verdict(e,type==='penalty');break
  }
 }
 function saved(attempt){const a=linked(attempt);if(a)a.saved=true}
 function snapshot(){return log?JSON.parse(JSON.stringify(log)):undefined}
 function restore(value){
  if(!log)return;
  // Старый слот остаётся играбельным. Недостающие действия не реконструируем.
  log.partial=true;
  const ok=a=>a&&side(a.team)&&Number.isSafeInteger(a.id)&&Number.isSafeInteger(a.period)&&
    Number.isSafeInteger(a.ot)&&(a.clockSeconds===null||finite(a.clockSeconds))&&
    (a.number===null||Number.isSafeInteger(a.number));
  if(!value||value.schema!==1||typeof value.partial!=='boolean'||!Number.isSafeInteger(value.segments)||value.segments<1||!value.controlled||
    !Object.keys(counters()).every(k=>Number.isSafeInteger(value.controlled[k])&&finite(value.controlled[k])&&
     value.controlled[k]<=(k==='goals'?s.score:k==='shots'?s.shots:k==='penalties'?s.rules.box.count:k==='minutes'?s.rules.box.minutes:s.stats[k])[0])||
    !Array.isArray(value.seconds)||value.seconds.length!==3||!value.seconds.every(finite)||!finite(value.held)||
    !Array.isArray(value.shots)||!value.shots.every((a,i)=>ok(a)&&a.id===i+1&&Number.isFinite(a.x)&&Number.isFinite(a.y))||
    !Array.isArray(value.goals)||!value.goals.every((a,i)=>ok(a)&&a.id===i+1&&Array.isArray(a.score)&&a.score.length===2&&a.score.every(finite))||
    !value.partial&&(value.shots.length!==s.shots[0]+s.shots[1]||value.goals.length!==s.score[0]+s.score[1])||
    !Array.isArray(value.draws)||!Array.isArray(value.fouls)||!value.fouls.every(a=>a&&side(a.team)))return;
  log=JSON.parse(JSON.stringify(value));log.segments++
 }
 function report(){
  if(!log)return {};
  const {seconds,held,partial,segments,shots,goals,controlled,fouls,draws}=snapshot();
  const live=seconds[0]+seconds[1]+seconds[2],owned=seconds[0]+seconds[1];
  return {tracking:{schema:1,partial,segments,units:'ft',origin:'x=0 at centre, y=0 at end boards behind team 1, z=0 on ice',
    rink:{width:85,length:200,attackingGoalY:[11,189]},speedUnit:'ft per simulation second',
    attribution:'Selected skater at action start, shooter at release. Automatic assists included.',
    time:'Unscaled live clock seconds. Team includes goalie holds. Percent excludes loose time. Event clock is scoreboard seconds remaining.'},
   possession:{liveSeconds:round(live),teamSeconds:seconds.slice(0,2).map(round),looseSeconds:round(seconds[2]),
    controlledSeconds:round(held),percent:owned?seconds.slice(0,2).map(n=>round(100*n/owned)):[null,null]},
   controlled,shots,goals,fouls,faceoffs:draws}
 }
 hooks.resetLog=init;
 return {snapshot,restore,report}
})();
