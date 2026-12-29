'use strict';
// В сохранении лежат идентификаторы клубов, начальный посев и сыгранные раунды.
// Следующие пары всегда выводятся из победителей соседних встреч.
Rink.cup=(()=>{
 const clubs=new Map(Rink.rosters.clubs.map(c=>[c.id,c]));
 const Q=Rink.squad;
 const title=n=>({32:'1/16 финала',16:'1/8 финала',8:'Четвертьфинал',4:'Полуфинал',2:'Финал'})[n];
 const club=id=>clubs.get(id);
 function random(seed){
  let x=seed>>>0;
  return ()=>{
   x=(x+0x6d2b79f5)>>>0;
   let y=Math.imul(x^(x>>>15),1|x);
   y^=y+Math.imul(y^(y>>>7),61|y);
   return ((y^(y>>>14))>>>0)/4294967296
  }
 }
 function create(size,user,settings,seed){
  const rand=random(seed),field=Rink.rosters.cupField(size,user,seed).map(c=>c.id);
  for(let i=size-1;i>0;i--){
   const j=Math.floor(rand()*(i+1));
   [field[i],field[j]]=[field[j],field[i]]
  }
  return {version:1,seed:seed>>>0,user,field,rounds:[],cfg:Rink.official.config({...settings,stage:'cup'}),
   difficulty:settings.difficulty||'normal',checkpoint:null}
 }
 function entrants(c,k=c.rounds.length){
  let pool=c.field;
  for(let n=0;n<k;n++)pool=c.rounds[n].map(({score},i)=>pool[2*i+Number(score[1]>score[0])]);
  return pool
 }
 const champion=c=>c.rounds.length===Math.log2(c.field.length)?entrants(c)[0]:null;
 // Нечётный индекс в паре сетки означает, что пользователь в гостях.
 const host=c=>entrants(c).indexOf(c.user)%2===1?1:0;
 function pair(c){
  const ids=entrants(c),ix=ids.indexOf(c.user);
  return ids.length>1&&ix>=0?[c.user,ids[ix^1]]:null
 }
 function run(c){
  const path=[];
  for(const [k,games] of c.rounds.entries()){
   const ids=entrants(c,k),i=ids.indexOf(c.user);
   if(i<0)break;
   const {score,ot}=games[i>>1];
   path.push({round:k,rival:ids[i^1],goals:[score[i%2],score[1-i%2]],ot})
  }
  return path
 }
 // Остальные встречи считаем без запуска тридцати матчей в фоне на телефоне.
 // Сила нападения против защиты и вратарей. У ничьей один решающий гол.
 function simulate(a,b,rand,periods){
  function rate(x,y){
   const delta=.65*(x.units[0]-.58*y.units[1]-.42*y.units[2])+.35*(x.average-y.average);
   return (periods===1?1.35:2.65)*Math.exp(Rink.clamp(delta*.042,-.98,.98))
  }
  function goals(rate){
   let p=rand(),n=0;
   const limit=Math.exp(-rate);
   while(p>limit){p*=rand();n++}
   return n
  }
  const x=rate(a,b),y=rate(b,a),score=[goals(x),goals(y)];
  const ot=Number(score[0]===score[1]);
  if(ot)score[Number(rand()>=x/(x+y))]++;
  return {score,ot}
 }
 function validResult(v){
  return Array.isArray(v?.score)&&v.score.length===2&&v.score.every(n=>Number.isSafeInteger(n)&&n>=0)&&
   v.score[0]!==v.score[1]&&Number.isSafeInteger(v.ot)&&v.ot>=0&&(!v.ot||Math.abs(v.score[0]-v.score[1])===1)
 }
 function plan(c,id){
  const a=c.squads?.[id],base=club(id);
  return Q.valid(base,a)?Q.copy(a):Q.fresh(base)
 }
 const team=(c,id)=>Q.team(club(id),plan(c,id));
 // У параллельных пар своя выборка. Травма победителя влияет только на следующие матчи.
 function simulatedPlan(c,id,k){
  const a=plan(c,id),rand=random(c.seed+Math.imul(k+1,0x1b873593)+Math.imul(c.field.indexOf(id)+1,0x85ebca6b));
  if(rand()<(c.cfg.periods===1?.12:.29)){
   const n=a.numbers[Math.floor(rand()*15)],left=rand()<.22?2:1;
   if(Q.replace(club(id),a,n,left))return Q.next(a,[{n}],club(id)).plan
  }
  return Q.next(a,[],club(id)).plan
 }
 function advance(c,ids,score,ot=0,medical=null){
  const next=pair(c);
  if(!next||next.some((id,i)=>id!==ids[i])||!validResult({score,ot}))throw Error('Неверный результат Кубка');
  const out={...c,rounds:c.rounds.slice(),checkpoint:null,squads:{},back:[]};
  do{
   const prev=out.rounds.length===c.rounds.length?c:out;
   const winners={};
   const pool=entrants(out),games=[],rand=random(c.seed+Math.imul(out.rounds.length+1,0x9e3779b9));
   for(let i=0;i<pool.length;i+=2){
    const a=pool[i],b=pool[i+1];
    if(a===c.user||b===c.user)games.push({score:a===c.user?score.slice():[score[1],score[0]],ot});
    else games.push(simulate(team(prev,a),team(prev,b),rand,c.cfg.periods));
    const goals=games.at(-1).score,win=goals[0]>goals[1]?a:b;
    if(a===c.user||b===c.user){
     const t=ids.indexOf(win);
     const current=medical?.plans[t]||plan(prev,win);
     const ended=Q.next(current,medical?.log.filter(e=>e.t===t)||[],t?club(win):null);
     winners[win]=ended.plan;
     if(!t)out.back=ended.back
    }else winners[win]=simulatedPlan(prev,win,out.rounds.length)
   }
   out.squads=winners;out.rounds.push(games)
  }while(!champion(out)&&!pair(out));
  return out
 }
 function valid(c){
  if(!c||c.version!==1||!Number.isInteger(c.seed)||c.seed<0||c.seed>0xffffffff||
   !Array.isArray(c.field)||![16,32].includes(c.field.length)||!c.field.includes(c.user)||
   new Set(c.field).size!==c.field.length||!c.field.every(id=>clubs.has(id))||
   !['rookie','normal','pro'].includes(c.difficulty)||!Array.isArray(c.rounds)||c.rounds.length>Math.log2(c.field.length)||
   c.cfg?.stage!=='cup'||!['standard','khl','nhl','simple'].includes(c.cfg.rulesetId)||
   !Rink.official.minutes.includes(c.cfg.length)||![1,3].includes(c.cfg.periods)||
   c.cfg.periods===1&&!['simple','standard'].includes(c.cfg.rulesetId))return false;
  if(!c.rounds.every((round,k)=>Array.isArray(round)&&round.length===c.field.length/2**(k+1)&&round.every(validResult)))return false;
  return !!(champion(c)||pair(c))
 }
 return {random,plan,team,title,club,create,entrants,host,champion,pair,run,advance,valid}
})();
