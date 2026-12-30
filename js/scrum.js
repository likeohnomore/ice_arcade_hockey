// Отдельный эксперимент. Судья уже назначил точку, часы игры и штрафов стоят.
// В обычном матче contactLab всегда null.
'use strict';
Rink.scrum=(()=>{
 const {state:s,record,penalties,official,bench,reactions}=Rink;
 const moves=['Удар','Блок','Захват'];
 const clues=['Отвёл плечо','Закрылся','Тянется к свитеру'];
 const beats=[2,0,1];
 const sides=['Красные','Синие'];
 let attempt=0;
 const current=()=>s.contactLab?.duel;
 function init(mode){
  s.contactLab={mode,count:0,next:0,pending:null,duel:null}
 }
 function onWhistle(stop){
  const lab=s.contactLab;
  if(!lab||!lab.pending||lab.duel||!reactions.enabled())return;
  const q=lab.pending;lab.pending=null;
  const r=s.reactions;
  if(s.skaterCount!==5||lab.next>r.time||lab.count>=2||r.time-q.at>8||s.time<.1||s.ot||
   s.rules.award||!['out','cover','penalty','offside','high'].includes(stop.reason))return;
  const ids=q.t?[q.target,q.victim]:[q.victim,q.target];
  if(ids.some((n,t)=>!s.men.some(m=>m.number===n&&m.t===t&&!m.changing)))return;
  const late=s.rules.period===s.rules.periods&&s.time*s.rules.clockScale<120;
  const agreed=q.value>=58&&s.rules.discipline!=='careful'&&!penalties.short(1)&&
   !(late&&s.score[1]>=s.score[0])&&s.keepers.length===2;
  const sequence=(stop.id+lab.count+ids[0]+ids[1]+(lab.mode==='offer'?attempt++:0))%3;
  lab.duel={ids,agreed,sequence,stop,phase:'offer',score:[0,0],round:0,log:[],t:0,accepted:false};
  lab.count++;lab.next=r.time+35;
  record('scrum',{numbers:ids,decision:stop.id,index:stop.index,agreed})
 }
 function end(reason){
  const d=current();if(!d||d.phase==='result')return false;
  d.phase='result';d.reason=reason;
  for(const q of s.reactions.pairs)if(q.victim===d.ids[q.t]&&q.target===d.ids[1-q.t])q.value*=.26;
  record('scrumEnd',{reason,numbers:d.ids,decision:d.stop.id,score:d.score.slice(),fight:d.accepted});
  return true
 }
 function choose(action){
  const d=current();
  if(!d||d.phase!=='offer'||s.phase!=='whistle'||s.rules.last!==d.stop)return false;
  if(['leave','mate','ref'].includes(action))return end(action);
  if(action!=='accept')return false;
  if(!d.agreed)return end('declined');
  if(!penalties.fighting(d))return end('ref');
  d.phase='play';d.accepted=true;
  record('fight',{numbers:d.ids,decision:d.stop.id});return true
 }
 function intention(){
  const d=current();
  if(!d)return -1;
  return (d.sequence+[0,2,1][Math.min(2,d.round)])%3
 }
 function play(move){
  const d=current();
  if(!d||d.phase!=='play'||!Number.isInteger(move)||move<0||move>2)return false;
  const rival=intention(),winner=move===rival?-1:beats[move]===rival?0:1;
  d.phase='motion';d.t=0;
  d.log.push({move,rival,winner});
  record('exchange',{move,rival,winner,round:d.round+1});
  if(winner>=0)d.score[winner]++;
  Rink.playSound(move===0||rival===0?'shoulder':'nudge');
  return true
 }
 function advance(dt){
  const d=current();if(!d||d.phase!=='motion')return false;
  d.t=Math.min(1,d.t+dt/.82);
  if(d.t<1)return false;
  d.round++;
  if(d.round===3||Math.max(...d.score)===2)return end('finished');
  d.phase='play';return true
 }
 function back(){
  const d=current();if(!d)return false;
  return d.phase==='offer'?choose('leave'):end('ref')
 }
 function resume(){
  const d=current();
  if(!d||d.phase!=='result'||s.rules.last!==d.stop||s.phase!=='whistle')return false;
  s.contactLab.duel=null;official.restart();
  return true
 }
 // Упражнения начинаются с живого матча и используют тот же протокол остановки.
 function practice(mode){
  Rink.ui.startGame('match',false,5,null,{clubs:null,length:5,
   discipline:mode==='refusal'?'careful':'medium'});
  init(mode);
  // Ответы включаются только при явном запуске упражнения.
  s.rules.reactions=1;
  s.rules.enabledFeatures.push('reactions');
  if(mode==='match')return;
  s.phase='live';s.draw.done=true;s.tick++;official.before();
  const a=s.user,b=s.lines[1].all[0];
  if(mode==='clean'||mode==='repeat'){
   const spot=(m,x,y)=>{Object.assign(m,{x,y,lock:0,drawLock:0,think:0,aiDelay:0});
    Rink.skating.stickPos(m)};
   for(const t of [0,1])for(const u of s.lines[t].all){
    if(!u.i)continue;
    spot(u,(u.i%2?1:-1)*(u.i>2?93:185),600-Rink.dir(t)*(u.i>2?253:126))
   }
   spot(a,0,655);spot(b,0,538);
   b.vy=111;a.vy=-75;s.age=3;
   Rink.actions.take(a);Rink.skating.stickPos(a);Object.assign(s.p,a.stick,{controlAt:1});
   if(mode==='repeat'){
    reactions.contact(a,b,'offPuck');s.reactions.time+=1;reactions.contact(a,b,'late')
   }else reactions.contact(a,b,'clean');
   Rink.tactics.reset();Rink.tactics.plan();
   s.contactLab.note=mode==='repeat'?'После двух грубых приёмов':'Чистая борьба · следи за №97';
   return
  }
  reactions.contact(a,b,'offPuck');s.reactions.time+=1;reactions.contact(a,b,'late');
  s.contactLab.pending={...s.reactions.last};
  official.blow('cover',1,2,'Давление на пятаке')
 }
 return {moves,clues,beats,sides,current,init,onWhistle,choose,intention,play,advance,back,resume,practice}
})();
