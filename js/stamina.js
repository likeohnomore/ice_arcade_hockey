// Карточка постоянна. Запас относится к номеру в заявке одной команды одного матча.
// Меняем его только на шагах катания, независимо от ускорения табло и частоты экрана.
'use strict';
Rink.stamina=(()=>{
 const {state:s,dt,speed,clamp,tune}=Rink;
 const pref='led.lines.auto.0503';
 function admit(t,n){
  const trait=(s.clubs[t].byNo.get(n).endurance-80)/16;
  s.stamina[t][n]={value:100,cost:1-.18*trait,rest:2.15+.35*trait,on:false}
 }
 function init(){
  s.stamina=s.rules&&s.clubs?[[],[]]:null;
  if(s.stamina)for(let t=0;t<2;t++)for(const n of s.clubs[t].numbers)admit(t,n)
 }
 function preference(){
  try{return localStorage.getItem(pref)!=='off'}catch{return true}
 }
 function remember(on){
  try{localStorage.setItem(pref,on?'on':'off')}catch{}
 }
 const value=(t,n)=>s.stamina?.[t][n]?.value??100;
 // Одинаковый источник для обводки, доступного текста и скамейки.
 function active(m){
  return !!(s.stamina&&m===s.user&&m?.card?.pos<3&&m.t===0&&!s.aiOnly&&!s.penaltyShot&&
   !s.penaltyPractice&&!s.contactLab&&!s.ruleDrill&&(!s.benchPractice||s.benchPractice==='injury')&&
   (s.phase==='live'||s.phase==='ready'))
 }
 const percent=(t,n)=>Math.round(value(t,n));
 const mean=(t,list)=>list.length?list.reduce((sum,n)=>sum+value(t,n),0)/list.length:0;
 const save=()=>s.stamina?s.clubs.map((club,t)=>Object.fromEntries(club.numbers.map(n=>[n,value(t,n)]))):null;
 function restore(data){
  if(!s.stamina||!Array.isArray(data))return;
  for(let t=0;t<2;t++)for(const n of s.clubs[t].numbers){
   const x=data[t]?.[n];
   if(Number.isFinite(x))s.stamina[t][n].value=clamp(x,0,100)
  }
 }
 function interval(){
  if(!s.stamina)return;
  for(let t=0;t<2;t++)for(const n of s.clubs[t].numbers){
   const a=s.stamina[t][n];a.value=Math.min(100,a.value+12*a.rest)
  }
 }
 function tick(){
  if(!s.stamina||s.phase!=='live'||s.penaltyShot||(s.benchPractice&&s.benchPractice!=='injury')||s.penaltyPractice||s.ruleDrill||s.contactLab)return;
  for(const m of s.men){
   const a=s.stamina[m.t][m.number];
   if(!a||a.on)continue;
   a.on=true;
   const pace=Math.min(1,speed(m)/tune.sprint);
   const hard=m.rush>0||m.deke>0||s.pin?.h===m||s.pin?.d===m;
   const load=.64+1.36*pace+1.1*m.sprint*pace+(hard?1.6:0)+(m.startBurst>0?.6:0);
   // На уставших ногах меньше работы за тот же отрезок. Оставляем время до смены.
   const effort=.55+.45*Math.min(1,a.value/40);
   a.value=Math.max(0,a.value-dt*load*a.cost*effort)
  }
  for(let t=0;t<2;t++)for(const n of s.clubs[t].numbers){
   const a=s.stamina[t][n];
   if(!a.on&&a.value<100){
    const box=s.rules.box.calls.some(q=>q.t===t&&q.number===n);
    a.value=Math.min(100,a.value+dt*a.rest*(box?.5:1))
   }
   a.on=false
  }
 }
 // Плавное снижение тяги. Стик, тормоз, разворот и распознавание финтов не меняются.
 function fatigue(m){
  if(!s.stamina||s.penaltyShot)return 0;
  return Math.max(0,1-value(m.t,m.number)/60)
 }
 return {init,admit,preference,remember,active,value,percent,mean,save,restore,interval,tick,fatigue}
})();
