// Память конкретной пары по номерам сохраняется при смене звеньев.
// Время — секунды чистой игры. Остановка, пауза и меню ничего не прибавляют.
'use strict';
Rink.reactions=(()=>{
 const {state:s,dir,own,dist,clamp,record}=Rink;
 const names={press:'Прессинг',body:'Игра в корпус',hold:'Держит позицию'};
 const causes={board:'Толчок у борта',cross:'Толчок клюшкой',interference:'Блокировка',
  late:'Поздний силовой',offPuck:'Атака без шайбы',high:'Высокая клюшка',slash:'Удар по рукам'};
 function init(){
  s.reactions={pairs:[],time:0,next:[0,0],active:[null,null],last:null,changes:[null,null]};
  s.contactLab=null
 }
 // Полосы отражают контактную игру и при отключённых ответах ИИ.
 const tracking=()=>!!s.rules&&(!!s.clubs||!!s.rules.reactions)&&!s.lesson&&!s.ruleDrill&&!s.penaltyShot&&!s.draw?.practice&&
  !s.benchPractice&&!s.penaltyPractice;
 const enabled=()=>!!s.contactLab&&!!s.rules?.reactions&&tracking();
 function peak(t){
  let top=null;
  for(const q of s.reactions.pairs)if(q.t===t&&q.value>0&&(!top||q.value>top.value||q.value===top.value&&q.at>top.at))top=q;
  return top
 }
 const tension=t=>Math.ceil(peak(t)?.value||0);
 function change(a,b,kind,before){
  const delta=tension(b.t)-before;
  if(delta)s.reactions.changes[b.t]={kind,delta,target:a.number,victim:b.number}
 }
 const pair=(a,b)=>s.reactions.pairs.find(q=>q.t===b.t&&q.target===a.number&&q.victim===b.number);
 function contact(a,b,kind){
  if(!tracking()||s.phase!=='live'||!a||!b||a.t===b.t||a.keeper||b.keeper||a.changing||b.changing)return;
  const r=s.reactions,old=pair(a,b),before=tension(b.t);
  if(kind==='clean'){
   // Удар с зафиксированным нарушением не считается чистым вторым контактом.
   if(s.rules.box?.pending.some(q=>q.t===a.t&&q.number===a.number&&q.victim===b.number))return;
   for(const q of r.pairs)if(r.time-q.at>.35&&q.t===b.t)
    q.value=Math.max(0,q.value-(q===old?24:q.target===a.number?7:3));
   change(a,b,kind,before);
   return
  }
  if(!Object.hasOwn(causes,kind)||old&&r.time-old.at<.5)return;
  // Не запускаем цепь ответов, если при попытке отыграться случился ещё один фол.
  if(a.replyUntil>r.time&&a.replyTarget===b.number)return;
  const q=old||{t:b.t,victim:b.number,target:a.number,value:0};
  if(!old)r.pairs.push(q);
  const gain=kind==='board'?60:kind==='late'?34:kind==='offPuck'||kind==='interference'?48:39;
  q.value=clamp(q.value+gain,0,100);q.at=r.time;q.kind=kind;
  change(a,b,kind,before);r.last=q;record('provocation',{team:q.t,number:q.victim,target:q.target,kind,level:Math.round(q.value)});
  const lab=s.contactLab;
  if(lab?.mode==='match'&&lab.count<2&&lab.next<=r.time&&q.value>=42)lab.pending={...q}
 }
 function tick(){
  if(!tracking()||s.phase!=='live')return;
  const r=s.reactions;
  r.time+=s.clockStep;
  for(let i=r.pairs.length-1;i>=0;i--){
   const q=r.pairs[i];
   q.value-=s.clockStep*(r.time-q.at>8?1.15:.5);
   if(q.value<=0)r.pairs.splice(i,1)
  }
  for(const t of [0,1]){
   const x=r.active[t];
   if(x&&(r.time>=x.until||s.p.holder!==x.h||s.lines[t].pressure!==x.m||x.m.changing||
      !s.aiOnly&&x.m===s.user||s.pin||s.rules.delay||x.m.down||x.m.stun))r.active[t]=null
  }
 }
 function level(m,h){
  if(!enabled()||!h||h.t===m.t||!s.aiOnly&&m===s.user||m.changing||h.changing)return 0;
  let v=0;
  for(const q of s.reactions.pairs)if(q.t===m.t&&q.target===h.number)
   v=Math.max(v,q.value*(q.victim===m.number?1:.55));
  return v
 }
 function risk(m,h){
  const t=m.t,r=s.rules,late=r.period===r.periods&&s.time*r.clockScale<=120;
  if(s.ot||r.box.pending.length||Rink.penalties.short(t)||s.keepers.length<2||
   s.keepers.some(g=>g.transit)||late&&s.score[t]>=s.score[1-t]||
   (h.y-own(t))*dir(t)<150||!Rink.discipline.supported(m,h))return 'hold';
  if(r.discipline==='careful'||late||Rink.penalties.short(1-t)||h.deke||Rink.boards.edge(h).gap<26||
    Math.abs(Rink.diff(h.face,Rink.angle(m,h)))<.68||Rink.visibleWind(h)>.14)return 'press';
  return 'body'
 }
 function bias(m,h){
  if(!enabled()||s.reactions.time<s.reactions.next[m.t]||dist(m,h)>154)return 0;
  const v=level(m,h);
  return v>=20&&risk(m,h)!=='hold'?v*.0016:0
 }
 function response(m,h){
  if(!enabled()||!h||s.phase!=='live'||s.p.holder!==h||s.lines[m.t].pressure!==m||
   m.changing||h.changing||m.drawLock>0||s.pin||s.rules.delay||m.stun||m.down||m.rush||
   m.block||m.challenge||!s.aiOnly&&m===s.user)return null;
  const r=s.reactions,t=m.t,active=r.active[t];
  if(active&&active.m===m&&active.h===h&&active.until>r.time){
   if(active.kind!=='hold'&&risk(m,h)==='hold')active.kind='hold';
   return active
  }
  if(r.next[t]>r.time||dist(m,h)>157||dist(m,h)<29)return null;
  const v=level(m,h);if(v<20)return null;
  let kind=risk(m,h);
  const calm=m.skill?.calm??0;
  if(calm>.3&&v<46+calm*28)kind='hold';
  if(kind==='body'&&v<(s.rules.discipline==='rough'?40:61)+calm*17-(m.skill?.attack??0)*11)kind='press';
  const x={kind,m,h,until:r.time+1.25};
  r.active[t]=x;r.next[t]=r.time+5;
  m.replyUntil=r.time+1.8;m.replyTarget=h.number;
  if(s.contactLab?.mode==='repeat'&&s.age<4.2)s.contactLab.note='№'+m.number+' · '+names[kind]+' в ответ';
  s.stats.responses[t]++;
  record('response',{team:t,number:m.number,target:h.number,kind,level:Math.round(v)});
  return x
 }
 function label(){
  if(!enabled()||s.phase!=='live'||!s.rules.helpLevel)return '';
  if(s.contactLab?.note&&s.age<4.3)return s.contactLab.note;
  const x=s.reactions.active.find(q=>q&&q.h===s.p.holder);
  return x?(s.clubs?Rink.kits.label(x.m.t):x.m.t?'Синие':'Красные')+' №'+x.m.number+' · '+names[x.kind]+' против №'+x.h.number:''
 }
 function report(){
  if(s.clubs&&s.rules)return Rink.interface.heatReport();
  if(!enabled())return '';
  const q=s.reactions.pairs.filter(x=>x.value>0).sort((a,b)=>b.value-a.value)[0];
  return '<div class="ruleCard"><b>Реакции ИИ · '+s.stats.responses.join(' — ')+'</b>'+
   (q?causes[q.kind]+' · '+(s.clubs?Rink.kits.label(q.t):q.t?'синий':'красный')+' №'+q.victim+' против №'+q.target+
   '<br>Напряжение '+Math.ceil(q.value)+' из 100':'Сейчас на льду спокойно')+'</div>'
 }
 function clear(forget=false){
  const r=s.reactions;
  if(forget){
   r.pairs=[];r.changes=[null,null];r.last=null;r.next=[0,0];
   if(s.contactLab)s.contactLab.pending=null;
   for(const m of s.men)m.replyUntil=0
  }
  r.active=[null,null];
  for(const m of s.men)if(m.challenge?.response)m.challenge=null
 }
 function save(){
  const r=s.reactions;
  return {changes:r.changes.map(q=>q&&{...q}),pairs:r.pairs.map(q=>({...q,at:r.time-q.at})),next:r.next.map(v=>Math.max(0,v-r.time))}
 }
 function restore(v){
  if(!Array.isArray(v?.pairs)||!Array.isArray(v.next))return;
  const r=s.reactions;
  // Запасной мог выйти после травмы участника контакта.
  const known=(t,n)=>s.clubs?Rink.squad.pool(s.clubs[t]).get(n)?.pos<3:Rink.penalties.roster(t).includes(n);
  for(const t of [0,1]){
   const q=v.changes?.[t];
   if(q&&known(t,q.victim)&&known(1-t,q.target)&&Number.isInteger(q.delta)&&Math.abs(q.delta)<=100&&
      typeof q.kind==='string'&&(q.kind==='clean'||Object.hasOwn(causes,q.kind)))
    r.changes[t]={kind:q.kind,delta:q.delta,target:q.target,victim:q.victim}
  }
  for(const {t,victim,target,value,at,kind} of v.pairs.slice(0,450).filter(q=>q&&typeof q==='object')){
   if(![0,1].includes(t)||!known(t,victim)||!known(1-t,target)||
     !Number.isFinite(value)||!Number.isFinite(at)||typeof kind!=='string'||!Object.hasOwn(causes,kind))continue;
   r.pairs.push({t,victim,target,value:clamp(value,0,100),at:-clamp(at,0,300),kind})
  }
  r.next=[0,1].map(t=>Number.isFinite(v.next[t])?clamp(v.next[t],0,5):0)
 }
 return {init,enabled,tension,peak,causes,contact,tick,level,risk,bias,response,label,report,clear,save,restore}
})();
