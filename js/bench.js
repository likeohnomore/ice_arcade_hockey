// Номера принадлежат игрокам. Индекс i означает место в текущей расстановке.
// До выхода у своей калитки сменщик не участвует ни в одном расчёте на льду.
'use strict';
Rink.bench=(()=>{
 const {state:s,dir,own,dt,dist,M,B,clamp,record,geo:{FT}}=Rink;
 const roster=t=>Rink.penalties.roster(t);
 const line=(t,k)=>roster(t).slice(5*k,5*k+5);
 const gate=t=>({x:B-10,y:M-dir(t)*84});
 const base=t=>s.men.filter(m=>m.t===t&&!m.extra).sort((a,b)=>a.i-b.i);
 const goalie=t=>s.keepers.find(g=>g.t===t);
 const extra=t=>s.men.find(m=>m.t===t&&m.extra);
 const entry=t=>s.bench?.[t];
 const eligible=()=>!!s.bench&&!s.penaltyShot&&!s.ruleDrill&&!s.draw?.practice&&!s.lesson;
 const open=()=>eligible()&&!s.medical?.pending&&!s.medical?.choice&&['ready','live','whistle','goal'].includes(s.phase)&&!s.rules.award;
 const stopped=()=>s.phase!=='live';
 const blocked=t=>!!s.rules?.hybrid&&entry(t)?.locked&&stopped();
 const reserved=(t,n)=>s.rules.box.calls.some(q=>q.t===t&&q.number===n);
 const automatic=t=>s.aiOnly||t===1;
 const goalName=t=>entry(t)?.goal||1;
 function init(){
  s.benchPractice=null;
  s.bench=s.rules?[0,1].map(t=>({
   index:0,order:line(t,0),auto:automatic(t)||!!s.stamina&&Rink.stamina.preference(),goal:s.medical?.plans[t].goal??1,pull:false,locked:false,
   age:0,reviewAt:0,queue:[],route:null,next:0,reason:'',note:'',until:0
  })):null
 }
 function announce(t,text){
  const c=entry(t);c.note=text;c.until=s.age+2.1
 }
 function lineup(t,n){
  const c=entry(t);
  return available(t,c?.fixed||c?.order||roster(t),n)
 }
 function available(t,preferred,n){
  const pool=roster(t);
  return [...new Set([...preferred,...pool])].filter(k=>!reserved(t,k)).slice(0,n)
 }
 function reserve(t){
  const used=new Set(s.men.filter(m=>m.t===t).map(m=>m.number));
  return roster(t).filter(n=>!used.has(n)&&!reserved(t,n))
 }
 function numberForExtra(t){
  const c=entry(t);
  const choices=reserve(t);
  if(s.stamina)choices.sort((a,b)=>Rink.stamina.value(t,b)-Rink.stamina.value(t,a));
  return choices.find(n=>!c.order.includes(n))||choices[0]
 }
 function restore(v){
  if(!s.bench||!Array.isArray(v))return;
  for(const t of [0,1]){
   const a=v[t],c=entry(t);
   if(!a||!Number.isInteger(a.index)||a.index<0||a.index>2||
     !Array.isArray(a.order)||a.order.length!==5||new Set(a.order).size!==5||
     !a.order.every(n=>roster(t).includes(n)))continue;
   c.index=a.index;c.order=a.order.slice();c.goal=a.goal===30?30:1;
   c.auto=automatic(t)||a.auto===true;
   c.pull=!!a.pull;c.extraNumber=a.extraNumber;c.age=Number.isFinite(a.age)?clamp(a.age,0,1200):0;
   if(a.locked===true&&Array.isArray(a.fixed)&&a.fixed.length<=5&&
     a.fixed.every(n=>roster(t).includes(n))){c.fixed=a.fixed.slice();c.locked=true}
  }
 }
 function save(){
  return s.bench?.map(({index,order,auto,goal,pull,age,locked,fixed},t)=>({
   index,order,auto,goal,pull,age,locked,fixed,extraNumber:extra(t)?.number
  }))
 }
 function stop(reason,team){
  if(!s.bench)return;
  for(const t of [0,1]){
   const c=entry(t);
   c.locked=reason==='icing'&&team===t&&s.rules.hybrid;
   c.fixed=c.locked?base(t).map(m=>m.number):null;
   if(c.locked){
    c.order=[...new Set([...c.fixed,...c.order,...roster(t)])].slice(0,5);
    c.index=[0,1,2].find(i=>line(t,i).includes(c.order[0]))??c.index
   }
   c.pendingChanges=!c.locked&&c.queue.length>0;
   c.pull=false;c.reason='';c.route=null;c.queue=[];c.until=0;
   for(const m of s.men)if(m.t===t)m.changing=false
  }
 }
 // Сравниваем именно тех, кто может выйти. При равенстве даём ход следующему звену.
 function fresh(t,live){
  const c=entry(t);
  if(!s.stamina)return c.age>=(live?42:30)?(c.index+1)%3:null;
  if(c.age<8)return null;
  const a=Rink.stamina,on=base(t).map(m=>m.number).filter(n=>!reserved(t,n));
  if(!on.length)return null;
  const avg=a.mean(t,on),low=Math.min(...on.map(n=>a.value(t,n)));
  if(avg>(live?55:62)&&low>(live?30:37))return null;
  const count=live?on.length:Rink.penalties.sizes()[t];
  let best=null,score=avg+(low<=24?5:12);
  for(let i=1;i<=3;i++){
   const k=(c.index+i)%3,ids=available(t,line(t,k),count),v=a.mean(t,ids);
   if(ids.length===count&&v>score&&ids.some(n=>!on.includes(n))){score=v;best=k}
  }
  return best
 }
 function reset(reason){
  if(!s.bench)return;
  for(const t of [0,1]){
   const c=entry(t);
   const queued=c.queue.length>0;
   c.queue=[];c.route=null;c.next=0;
   if(!['icing','load'].includes(reason)){c.locked=false;c.fixed=null}
   if(['period','overtime','attempt','goal','start'].includes(reason)){c.pull=false;c.reason=''}
   let changed=c.pendingChanges||(!c.locked&&queued);
   c.pendingChanges=false;
   if(!changed&&s.medical?.pending?.t!==t&&!['load','start','attempt'].includes(reason)&&c.auto&&!c.locked&&!c.pull&&
      !s.benchPractice&&!s.penaltyPractice&&!s.ruleDrill&&!s.contactLab){
    const k=fresh(t,false);
    if(k!==null){c.index=k;c.order=line(t,k);c.age=0;changed=true;c.autoOrder=true}
   }
   if(changed&&reason!=='load'&&reason!=='attempt'){
    const before=base(t).map(m=>m.number).filter(n=>!reserved(t,n));
    const after=lineup(t,Rink.penalties.sizes()[t]);
    const incoming=after.filter(n=>!before.includes(n));
    const outgoing=before.filter(n=>!after.includes(n));
    for(let i=0;i<Math.min(incoming.length,outgoing.length);i++)stats(t,outgoing[i],incoming[i],false)
    if(s.stamina&&c.autoOrder&&incoming.length>1)announce(t,'На льду звено '+(c.index+1))
   }
  }
  // Перед перерывом оцениваем сыгранную смену. Отдых начисляется один раз.
  if(reason==='period'||reason==='overtime')Rink.stamina?.interval()
 }
 function newSkater(t,i,n,spot){
  const m=Rink.match.player(t,i,spot.x,spot.y);m.number=n;Rink.rosters?.bind(m);
  m.face=m.course=m.glance=Math.PI;m.vx=-91;m.lock=.11;m.returnUntil=s.age+.62;
  Rink.skating.stickPos(m);return m
 }
 function lineupGoalie(t,spot){
  const c=entry(t);
  if(!c?.pull)return false;
  const n=reserve(t).includes(c.extraNumber)?c.extraNumber:numberForExtra(t);
  if(!n){c.pull=false;return false}
  const x=spot.x-spot.side*53+(spot.side?0:dir(t)*39);
  const m=Rink.match.player(t,5,x,spot.y-dir(t)*78);
  m.extra=true;m.number=n;Rink.rosters?.bind(m);c.extraNumber=n;s.men.push(m);return true
 }
 function ready(){
  // Смена перед вбрасыванием сохраняет точку, оставшееся время и ход соперника.
  if(s.phase!=='ready')return;
  const q=s.draw,time=s.stageTime;
  s.men=[];s.keepers=[];
  Rink.faceoff.setup(q.index,q.reason,q.practice,true);
  s.draw=q;s.stageTime=time;
  Rink.tactics.reset();
  for(const m of s.men)Rink.skating.stickPos(m)
 }
 function cancel(t){
  const c=entry(t);c.queue=[];c.route=null;
  for(const m of s.men)if(m.t===t)m.changing=false;
  s.lines[t].next=0
 }
 function keep(t){
  if(!open()||blocked(t)||!entry(t).queue.length)return false;
  const c=entry(t),on=base(t).map(m=>m.number);
  cancel(t);c.order=[...new Set([...on,...c.order,...roster(t)])].slice(0,5);
  c.age=0;c.autoOrder=false;announce(t,'Оставляем состав');return true
 }
 function setAuto(t,on){
  const c=entry(t);
  c.auto=on;
  if(!on&&c.autoOrder&&c.queue.length)keep(t);
  if(!t&&s.stamina)Rink.stamina.remember(on)
 }
 function stats(t,out,n,live){
  s.stats.changes[t]++;
  record('substitution',{team:t,out,number:n,live});
  announce(t,'№'+out+' → №'+n)
 }
 function order(t,next,index,auto=false){
  if(!open()||blocked(t))return false;
  const c=entry(t),old=base(t).map(m=>m.number);
  cancel(t);c.autoOrder=auto;c.order=next;c.index=index;c.age=0;
  const wanted=lineup(t,old.length);
  const plus=extra(t);
  if(!stopped()&&plus&&wanted.includes(plus.number)){
   // Игрок новой тройки мог уже выйти шестым. Оставляем его на льду.
   const leaving=base(t).find(m=>!wanted.includes(m.number));
   if(leaving){
    plus.i=leaving.i;leaving.i=5;leaving.extra=true;plus.extra=false;
    old.splice(old.indexOf(leaving.number),1,plus.number);
    Rink.tactics.regroup()
   }
  }
  const need=wanted.filter(n=>!old.includes(n));
  const outgoing=old.filter(n=>!wanted.includes(n));
  for(let i=0;i<need.length;i++){
   if(s.phase==='ready')stats(t,outgoing[i],need[i],false);
   else if(stopped())c.pendingChanges=true;
   else c.queue.push({from:outgoing[i],to:need[i]})
  }
  if(stopped())ready();
  else announce(t,'Смена · звено '+(index+1));
  return true
 }
 function choose(t,k,auto=false){
  if(!Number.isInteger(k)||k<0||k>2)return false;
  return order(t,line(t,k),k,auto)
 }
 function swap(t,from,to){
  if(!open()||blocked(t)||!base(t).some(m=>m.number===from)||!reserve(t).includes(to))return false;
  const c=entry(t),on=base(t).map(m=>m.number===from?to:m.number);
  const next=[...new Set([...on,...c.order.filter(n=>n!==from),...roster(t)])].slice(0,5);
  return order(t,next,c.index)
 }
 function toggle(t,want,reason='manual'){
  const c=entry(t);
  if(!open()||!c||!!want===c.pull||want&&(blocked(t)||s.phase==='goal'||s.phase==='whistle'||!numberForExtra(t)))return false;
  if(want&&s.p.frozen?.t===t)return false;
  if(want&&c.autoOrder&&c.queue.length)keep(t);
  if(c.route){c.route.m.changing=false;c.route=null;s.lines[t].next=0}
  c.pull=!!want;c.reason=reason;c.extraNumber=null;
  record('goalieOrder',{team:t,pull:c.pull,reason});
  announce(t,want?'Вратарь едет на смену':'Возвращаем вратаря');
  if(s.phase==='ready'){
   ready();
   if(want)s.stats.pulls[t]++;
   announce(t,want?'Пустые ворота':'Вратарь в игре')
  }
  return true
 }
 function replaceGoalie(t){
  if(!open()||!stopped()||entry(t).pull||blocked(t))return false;
  const c=entry(t),old=c.goal;c.goal=old===1?30:1;
  stats(t,old,c.goal,false);ready();return true
 }
 // По дороге к калитке вратарь остаётся физическим участником игры.
 function guard(g){
  const c=entry(g.t);
  if(!eligible()||s.p.frozen===g||!c.pull&&!g.transit)return false;
  const t=g.t,d=dir(t),target=c.pull?gate(t):{x:0,y:own(t)+d*14};
  const r=dist(g,target)||.01;
  if(c.pull&&r<17&&Math.abs(B-g.x)<5*FT){
   const n=numberForExtra(t);
   if(!n){c.pull=false;return false}
   const m=newSkater(t,5,n,target);m.extra=true;
   s.keepers.splice(s.keepers.indexOf(g),1);s.men.push(m);
   s.stats.pulls[t]++;Rink.tactics.regroup();
   record('pull',{team:t,number:n,x:g.x,y:g.y});
   announce(t,'На льду №'+n+' · ворота пусты');return true
  }
  if(!c.pull&&r<8){
   g.transit=false;g.vx=g.vy=0;g.mode='set';g.body=g.glance=d*Math.PI/2;
   record('goalieHome',{team:t});announce(t,'Вратарь в створе');return false
  }
  g.transit=true;g.mode='change';g.drop=Math.max(0,g.drop-dt*4);
  g.poke=g.dive=g.lunge=g.reach=g.secondReach=g.slide=g.glove=0;
  const v=Math.min(c.pull?210:236,r/dt);
  const a=Math.atan2(target.y-g.y,target.x-g.x);
  g.body=g.glance=Rink.turn(g.body,a,dt*9);
  g.vx=Rink.approach(g.vx,v*Math.cos(a),dt*820);
  g.vy=Rink.approach(g.vy,v*Math.sin(a),dt*820);
  g.x+=g.vx*dt;g.y+=g.vy*dt;
  Rink.physics.wall(g,10,0);Rink.physics.netSolid(g,9);
  return true
 }
 function free(m){
  const p=s.p;
  return m&&m!==p.holder&&m!==p.target&&m!==s.pin?.h&&m!==s.pin?.d&&
   !m.intent&&!m.down&&!m.stun&&!m.rush&&!m.block&&!m.poke&&!m.deke&&!(m.drawLock>0)&&
   !s.rules.box.pending.some(q=>q.t===m.t&&q.number===m.number)
 }
 function route(t){
  const c=entry(t),more=extra(t),gatePos=gate(t);
  const back=!!more&&!c.pull;
  const current=c.route;
  if(current){
   const m=current.m;
   if(!s.men.includes(m)||!free(m)||current.back!==back||
     (!s.aiOnly&&m===s.user)||s.age-current.at>6.5||current.auto&&!safe(t,true)){
    m.changing=false;c.route=null;s.lines[t].next=0;c.next=s.age+.17
   }else if(dist(m,gatePos)<=20&&B-m.x<=5*FT)exchange(t,current);
   return
  }
  if((!back&&!c.queue.length)||s.age<c.next)return;
  if(!back){
   if(goalie(t)?.transit||c.autoOrder&&!safe(t))return;
   c.queue=c.queue.filter(q=>base(t).some(m=>m.number===q.from)&&reserve(t).includes(q.to))
  }
  const who=s.men.filter(m=>m.t===t&&free(m)&&
   (back||c.queue.some(q=>q.from===m.number))&&(!c.autoOrder||back||s.aiOnly||m!==s.user));
  const price=m=>dist(m,gatePos)+(c.autoOrder&&!back&&s.stamina?4*Rink.stamina.value(t,m.number):0)+(m===s.user&&!s.aiOnly?950:0)+(back&&!m.extra?86:0);
  const m=who.sort((a,b)=>price(a)-price(b))[0];
  if(!m)return;
  if(!s.aiOnly&&m===s.user){
   if(Rink.keys.contest||Rink.keys.defense||m===s.p.target)return;
   Rink.actions.selectDefender();if(s.user===m)return
  }
  const job=back?null:c.queue.find(q=>q.from===m.number);
  m.changing=true;m.challenge=null;
  c.route={m,job,back,auto:c.autoOrder&&!back,at:s.age};s.lines[t].next=0
 }
 function exchange(t,{m,job,back}){
  const c=entry(t),out=s.men.indexOf(m),pos=gate(t);
  if(out<0||!free(m)||!s.aiOnly&&m===s.user)return;
  if(back){
   const plus=extra(t);
   if(!plus||goalie(t))return;
   if(m!==plus){
    plus.i=m.i;plus.extra=false;
    const job=c.queue.find(q=>q.from===m.number);
    if(job)job.from=plus.number;
    const i=c.order.indexOf(m.number);
    if(!job&&i>=0&&!c.order.includes(plus.number))c.order[i]=plus.number
   }
   s.men.splice(out,1);
   const g=Rink.match.goalie(t);
   Object.assign(g,{...pos,transit:true,mode:'change',body:Math.PI,glance:Math.PI,number:c.goal});Rink.rosters?.bind(g);
   s.keepers.push(g);s.keepers.sort((a,b)=>a.t-b.t);
   record('goalieReturn',{team:t,out:m.number,x:m.x,y:m.y});
   announce(t,'Вратарь на пути к воротам')
  }else if(reserve(t).includes(job.to)){
   s.men[out]=newSkater(t,m.i,job.to,pos);stats(t,m.number,job.to,true);
   c.queue.splice(c.queue.indexOf(job),1)
  }
  for(const key of ['offer','run']){
   const q=s[key];if(q&&[q.cover,q.runner,q.receiver].includes(m))s[key]=null
  }
  if(s.p.chip?.owner===m)s.p.chip=null;
  if(s.handOff===m)s.handOff=null;
  if(s.control.holder===m)s.control.holder=null;
  if(s.user===m)s.user=s.men.find(q=>q.t===t&&!q.changing);
  m.changing=false;c.route=null;c.next=s.age+.16;
  Rink.tactics.regroup()
 }
 function skate(m){
  if(!m.changing)return false;
  const target=gate(m.t),r=dist(m,target)||1;
  let x=target.x-m.x,y=target.y-m.y;
  // Если попали за сетку, объезд всегда со стороны своей калитки.
  if((m.y<Rink.G||m.y>Rink.H-Rink.G)&&m.x<42){x=1;y=0}
  const l=Math.hypot(x,y)||1;
  m.motion=[x/l,y/l,r>75,null,false];return true
 }
 function safe(t,underway=false){
  // Передача своей команде в атаке не должна срывать уже начатый выезд.
  const p=s.p,pass=underway&&!p.holder&&!p.shot&&p.last?.t===t&&p.target?.t===t&&p.flight>0;
  return !entry(t).pull&&!!goalie(t)&&!goalie(t).transit&&!extra(t)&&
   s.lines[t].all.length===s.lines[1-t].all.length&&(p.holder?.t===t||pass)&&(p.y-M)*dir(t)>(underway?0:40)&&!s.pin&&!s.rules.delay&&!s.rules.box.pending.length
 }
 function decide(t){
  const c=entry(t),r=s.rules,diff=s.score[1-t]-s.score[t],p=s.p;
  const delayed=r.box.pending.length&&r.box.pending.every(q=>q.t!==t);
  const late=!s.ot&&r.period===r.periods&&diff>=1&&diff<=3&&
   s.time<=Math.min(r.length*60*.42,Math.max(14,(diff===1?98:165)/r.clockScale));
  if(c.pull){
   if(c.reason==='delay'&&!delayed||c.reason==='late'&&(!late||
     (p.holder?.t===1-t&&(p.y-M)*dir(t)<120&&s.time>5)))toggle(t,false,'safe');
   return
  }
  if(goalie(t)?.transit||!goalie(t))return;
  if((late||delayed)&&p.holder?.t===t&&!s.pin&&!r.delay&&
    (p.y-M)*dir(t)>(delayed?0:80)&&s.age-p.controlAt>.18&&s.time>3.1)
   toggle(t,true,delayed?'delay':'late');
  return late||delayed
 }
 function rotate(t){
  const c=entry(t);
  if(!c.auto||c.pull||c.queue.length||c.route||c.age<8||s.age<c.reviewAt||
   (!(s.ot&&s.rules.stage!=='cup')&&s.time<=8)||!safe(t))return;
  c.reviewAt=s.age+.4;
  const k=fresh(t,true);
  if(k!==null)choose(t,k,true)
 }
 function tick(){
  if(!eligible()||s.phase!=='live')return;
  Rink.stamina?.tick();
  for(const t of [0,1]){
   const c=entry(t);c.locked=false;c.fixed=null;c.age+=s.clockStep;
   if(!s.benchPractice&&!s.penaltyPractice){
    const priority=automatic(t)&&decide(t);
    if(!priority&&!s.contactLab)rotate(t)
   }
   if(c.pull&&s.p.frozen?.t===t)toggle(t,false,'cover');
   route(t)
  }
 }
 function message(){
  if(!eligible())return '';
  const c=entry(0),text=[];
  const count=s.lines.map(l=>l.all.length).join('×');
  const absent=[0,1].filter(t=>!goalie(t)||goalie(t).transit);
  if(absent.length){
   const side=absent.length===2?'Оба':s.clubs?Rink.kits.label(absent[0]):absent[0]?'Син.':'Кр.';
   const g=goalie(absent[0]);
   text.push(side+' '+(absent.length===2?(s.keepers.length?'меняют ВР':'без вратарей'):g?(entry(g.t).pull?'снимают ВР':'возврат ВР'):'без вратаря'))
  }else if(c.pull)text.push('Снимаем вратаря');
  else if(c.locked&&stopped())text.push('Проброс · смена закрыта');
  else if(c.route||c.queue.length){
   const q=c.route?.job;
   if(q)text.push('№'+q.from+' → №'+q.to);
   else if(!c.autoOrder||!s.stamina)text.push('Смена · '+c.queue.length+' ост.');
   else if(s.age<c.until)text.push(c.note)
  }
  else if(s.age<c.until)text.push(c.note);
  if(!text.length)return '';
  const clocks=[0,1].map(t=>Rink.penalties.active(t).sort((a,b)=>a.left-b.left)[0]).filter(Boolean);
  for(const q of clocks)text.push((s.clubs?Rink.kits.label(q.t):q.t?'С':'К')+' '+Math.floor(Math.ceil(q.left)/60)+':'+String(Math.ceil(q.left)%60).padStart(2,'0'));
  return count+' · '+text.join(' · ')
 }
 return {init,reset,save,restore,open,eligible,blocked,base,extra,goalie,goalName,line,gate,entry,reserve,
  available,setAuto,lineup,lineupGoalie,choose,swap,toggle,replaceGoalie,keep,guard,tick,stop,skate,message}
})();
