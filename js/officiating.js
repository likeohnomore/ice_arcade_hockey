// Судейство читает события физики. Часы считают секунды чистой игры,
// множитель переводит их в минуты на табло, не меняя шаг катания.
'use strict';
Rink.official=(()=>{
 const {state:s,geo:{FT,puckR,modelUnit:u},M,G,H,B,N,dir,opp,dist,clamp,record}=Rink;
 const minutes=[1,2,3,5,10,20],profiles={khl:'КХЛ',nhl:'NHL',simple:'Упрощённые'};
 const hints=['Минимум','Краткие','Обучение'];
 const penalties=Rink.penalties;
 const reasons={injury:'Травма',penalty:'Удаление',penaltyShot:'Штрафной бросок',miss:'Без гола',offside:'Вне игры',icing:'Проброс',cover:'Вратарь прижал шайбу',out:'Шайба вне площадки',high:'Высокая клюшка',highGoal:'Гол отменён',period:'Конец периода'};
 function config(v={}){
  const rulesetId=typeof v.rulesetId==='string'&&Object.hasOwn(profiles,v.rulesetId)?v.rulesetId:'khl';
  const discipline=Rink.discipline.normalize(v.discipline);
  const simple=rulesetId==='simple',length=minutes.includes(v.length)?v.length:2;
  const helpLevel=[0,1,2].includes(v.helpLevel)?v.helpLevel:1;
  return {rulesetId,discipline,reactions:v.reactions===1?1:0,length,periods:simple&&v.periods!==3?1:3,helpLevel,clockScale:20/length,
   season:'2026/27',revision:'05.06',stage:v.stage==='cup'?'cup':'match',hybrid:!simple,enabledFeatures:['offside','icing','cover','height','out','high','penalties','penaltyShot','substitutions',...(v.reactions===1?['reactions']:[])]}
 }
 function init(settings){
  s.rules=null;
  if(!settings)return;
  const cfg=config(s.skaterCount===3?{...settings,rulesetId:'simple'}:settings);
  s.time=cfg.length*60;
  s.rules={...cfg,period:1,otNumber:0,history:[],last:null,sequence:0,box:penalties.init(),goals:[],side:-1}
 }
 function clear(){
  const r=s.rules;if(!r)return;
  r.box.advanced=0;
  Object.assign(r,{delay:null,blocked:null,high:null,zone:null,ice:null,source:null,fraction:0,control:null,side:-1,
   note:null,noticeUntil:0,coverSide:null});
 }
 const line=t=>M+dir(t)*25*FT;
 const depth=(t,y)=>(y-line(t))*dir(t);
 const flank=x=>Math.abs(x)>.01?Math.sign(x):s.rules.side;
 const pair=(first,side)=>first+(side>0?1:0);
 const endSpot=(team,side)=>pair(team?1:7,side);
 function tag(r,type,team,info={}){
  record(type,{team,step:s.tick,fraction:r.fraction,period:r.period,profile:r.rulesetId,
   x:s.p.x,y:s.p.y,...info});
 }
 function tell(text){
  const r=s.rules;r.note=text;r.lastNote=text;r.noticeUntil=s.age+1.1
 }
 function blow(reason,t,index,detail='',number=null){
  const r=s.rules;
  if(!r||s.phase!=='live'||r.last?.tick===s.tick||!Rink.faceoff.spots[index])return false;
  const decision=penalties.stop(reason,t,index,detail,number);
  ({reason,team:t,index,number,detail}=decision);
  const stop={id:++r.sequence,reason,team:t,index,tick:s.tick,number,detail,kind:decision.kind,period:r.period,
   ot:r.otNumber,time:s.time,side:flank(s.p.x),x:s.p.x,y:s.p.y,source:r.rulesetId,fraction:r.fraction};
  r.last=stop;r.lastNote=null;r.history.push(stop);
  Rink.bench.stop(reason,t);
  Rink.reactions.clear();
  r.delay=r.ice=r.blocked=null;
  tag(r,'whistle',t,{decision:stop.id,reason,index,number,detail});
  s.phase='whistle';s.stageTime=reason==='period'?1.9:reason==='penalty'||reason==='penaltyShot'?2.15:r.helpLevel===2?2.05:1.35;
  s.noticeT=0;s.eventUntil=0;s.afterPlan=null;
  Rink.boards.finish('whistle');Rink.clearKeys();Rink.hooks.resetInput();
  for(const m of s.men){m.intent=m.challenge=null;m.wind=0}
  Rink.scrum.onWhistle(stop);Rink.post.start('whistle');
  Rink.playSound('whistle');return true
 }
 // В быстром матче ОТ по-прежнему бессрочный. Кубковые ОТ идут с часами.
 const timed=()=>!s.ot||s.rules.stage==='cup';
 function restart(){
  if(s.contactLab?.duel||s.medical?.choice)return;
  const r=s.rules,q=r.last;
  if(r.award){Rink.penaltyShot.start(r.award);return}
  if(q.reason==='period'){
   if(!s.ot&&r.period===r.periods)return overtime(r);
   if(s.ot)r.otNumber++;else r.period++;
   s.time=r.length*60
  }
  else if(timed()&&s.time<1e-8){s.penaltyShot=null;s.tick++;horn();return}
  Rink.hooks.resetInput();Rink.match.resetRound(q.index,q.reason)
 }
 function horn(){
  const r=s.rules;
  if(!r||!timed())return;
  s.time=0;
  s.phase='live';
  if(s.ot){blow('period',null,0);return}
  r.goals.push(s.score.slice());
  if(r.period<r.periods){blow('period',null,0);return}
  Rink.boards.finish('end');Rink.clearKeys();Rink.hooks.resetInput();
  if(s.score[0]!==s.score[1]){
   s.phase='end';Rink.playSound('whistle');Rink.hooks.finish();return
  }
  // При ничьей игроки тоже уходят на перерыв. Отдых начисляется в resetRound один раз.
  if(Rink.post.enabled()&&blow('period',null,0))return;
  penalties.stop('period',null,0,'',null);
  overtime(r)
 }
 function overtime(r){
  Rink.hooks.resetInput();
  s.ot=true;r.otNumber=1;
  if(r.stage==='cup')s.time=r.length*60;
  Rink.match.resetRound(0,'overtime');
 }
 // Две опоры соответствуют контактам коньков. Берём край заднего лезвия.
 function blade(m,t){
  const a=m.course+(m.back?Math.PI:0),d=dir(t),w=(8.9+5*m.braking)*u;
  let y=Infinity;
  for(const k of [-1,1]){
   const b=Math.sin(a+k*(.21+.24*m.braking))*u*d;
   y=Math.min(y,depth(t,m.y)+Math.cos(a)*k*w*d+Math.min(-3.1*b,5*b))
  }
  return y
 }
 function early(t,m,f=1){
  const y=blade(m,t);
  const old=m.ruleTick===s.tick?m.ruleY:y;
  return old+(y-old)*f>FT/2+1e-6
 }
 function before(){
  const r=s.rules;
  r.fraction=0;r.box.advanced=0;
  r.control=s.p.holder;
  if(Math.abs(s.p.x)>.01)r.side=Math.sign(s.p.x);
  for(const m of s.men){m.ruleTick=s.tick;m.ruleY=blade(m,m.t)}
  if(timed()&&s.time<1e-8){horn();return false}
  Rink.hooks.possessionStart?.()
  return true
 }
 function after(){
  const r=s.rules;
  penalties.sync(s.phase==='live'?1:r.fraction,s.phase==='live');
  const f=s.phase==='live'?1:r.fraction;
  Rink.hooks.possessionStep?.(timed()?Math.min(s.time,s.clockStep*f):s.clockStep*f);
  if(timed()){
   s.time=Math.max(0,s.time-s.clockStep*f);
   if(s.phase==='whistle')r.last.time=s.time;
   if(s.time<1e-8&&s.phase==='live'){horn();return}
  }
  if(s.medical?.choice&&r.stage==='cup')Rink.cupPanel?.checkpoint();
  if(s.phase!=='live')return;
  r.fraction=1;
  if(r.delay){
   refresh(r,1);
   const h=s.p.holder;
   if(r.delay&&h&&h.t!==r.delay.team){
    const m=s.men.find(m=>m.t!==h.t&&dist(m,h)<29&&(m.poke>0||m.rush>0||s.pin?.d===m));
    if(m)offside(r.delay,m.number,'Помеха выходу из зоны')
   }
  }
  if(r.ice&&(s.p.vy*dir(r.ice.team)<0||Rink.speed(s.p)<26))cancelIce('Шайба остановилась или сменила направление')
 }
 function cancelIce(note){
  const r=s.rules;if(!r.ice)return;
  tag(r,'icingCancelled',r.ice.team,{detail:note});
  if(r.ice.visible)tell('Играем · '+note);
  r.ice=null
 }
 function directed(m,kind){
  const r=s.rules;if(!r||s.phase!=='live'||s.penaltyShot)return;
  penalties.sync(r.fraction,true);
  const p=s.p,t=m.t,d=dir(t);
  r.ice=null;r.blocked=null;
  const exempt=!!(r.hybrid&&penalties.short(t)),strength=s.lines.map(q=>q.all.length);
  r.source={team:t,number:m.number||1,kind,x:p.x,y:p.y,exempt,strength};
  tag(r,'releaseRule',t,{kind,number:m.number||1,exempt,strength});
  if(exempt)return;
  if((p.y-M)*d+puckR>=0||p.vy*d<=0)return;
  r.ice={...r.source,side:flank(p.x),race:null,visible:false,teamCount:s.skaterCount}
 }
 function offside(q,number,why){
  const t=q.team;
  let index=pair(t?5:3,q.side);
  if(s.rules.hybrid&&q.from&&depth(t,q.from.y)<-50*FT)index=endSpot(t,flank(q.from.x));
  else if(s.rules.hybrid&&q.from&&(q.from.y-M)*dir(t)<0)index=pair(t?3:5,flank(q.from.x));
  return blow('offside',t,index,why,number)
 }
 function refresh(r,f){
  const q=r.delay;if(!q)return;
  q.numbers=s.men.filter(m=>m.t===q.team&&early(q.team,m,f)).map(m=>m.number);
  if(q.numbers.length)q.number=q.numbers[0];
  else{
   tag(r,'onside',q.team,{reason:'clear'});r.delay=null;tell('Играем · все вышли из зоны')
  }
 }
 // Игра высокой клюшкой по шайбе отдельно от опасного контакта с игроком.
 function airStop(reason,t,why,number){
  const side=flank(s.p.x),y=s.p.y;
  const index=reason!=='out'&&depth(t,y)>0?pair(t?5:3,side):
   y<line(0)?pair(1,side):y>line(1)?pair(7,side):pair(y<M?3:5,side);
  return blow(reason,t,index,why,number)
 }
 function raised(m,z,shoulders){
  const r=s.rules;
  if(!r||s.phase!=='live'||z<=Math.min(shoulders,Rink.geo.goalH))return;
  r.high={team:m.t,number:m.number,above:z>shoulders,bar:z>Rink.geo.goalH};
  tag(r,'highContact',m.t,{z,shoulders,number:m.number});
  if(r.high.above)tell('Клюшка выше плеч · ждём касания')
 }
 function touch(m,kind){
  const r=s.rules;if(!r||s.phase!=='live')return false;
  if(penalties.controlled(m,kind))return true;
  if(r.delay){
   refresh(r,r.fraction);
   if(r.delay?.team===m.t)return offside(r.delay,r.delay.number,kind==='pressure'?'Помеха выходу из зоны':'Касание до выхода из зоны')
  }
  const h=r.high;
  if(h&&kind!=='pressure'){
   if(h.team===m.t&&h.above)return airStop('high',h.team,'Свои сыграли после касания выше плеч',h.number);
   if(m.t===h.team||kind==='control'||kind==='cover')r.high=null
  }
  cancelIce(m.keeper?'вратарь сыграл шайбой':'касание игрока');
  if(kind==='control'||kind==='cover'){r.source=null;r.blocked=null}
  tag(r,'ruleTouch',m.t,{number:m.number||1,kind});
  if(kind==='cover')r.coverSide=flank(s.p.x);
  return false
 }
 function enter(r,t,f,x){
  const p=s.p,owner=p.holder,src=r.source;
  if(owner&&owner.t!==t||!owner&&src&&src.team!==t)return;
  const list=s.men.filter(m=>m.t===t&&!(m===owner&&m===r.control)&&early(t,m,f));
  tag(r,'blueEntry',t,{fraction:f,x,numbers:list.map(m=>m.number)});
  if(!list.length)return;
  const q={team:t,side:flank(x),number:list[0].number,numbers:list.map(m=>m.number),from:src};
  if(owner)return offside(q,q.number,'Вход раньше шайбы');
  r.delay=q;r.blocked=q;
  tag(r,'delayedOffside',t,{numbers:q.numbers});
  return false
 }
 // Прогноз замораживаем один раз на уровне точек. При отскоке от
 // длинного борта отражаем поперечную скорость и ограничиваем длину погони.
 function race(q){
  const p=s.p,d=dir(q.team),t=clamp((opp(q.team)-p.y)/p.vy,.01,.9);
  let x=p.x+p.vx*t;
  if(Math.abs(x)>B)x=Math.sign(x)*(2*B-Math.abs(x));
  x=clamp(x,-B+20,B-20);
  const y=opp(q.team)+d*4;
  // Считаем по той же модели разгона, поворота и обхода сетки, что и при подборе.
  // Действующие короткие ограничения только задерживают старт.
  const eta=m=>{
   const lag=Math.max(m.drawLock||0,m.stun,m.down,m.rush,m.block);
   const runner=lag?{...m,drawLock:0,stun:0,down:0,rush:0,block:0}:m;
   return lag+Rink.systems.eta(runner,{x,y})
  };
  const time=t=>Math.min(...s.men.filter(m=>m.t===t).map(eta));
  const attack=time(q.team),defense=time(1-q.team);
  q.race={attack,defense,x,y};tag(s.rules,'icingRace',q.team,{...q.race});
  return attack+.015<defense
 }
 function icing(r,p){
  const q=r.ice;if(!q)return;
  const t=q.team,d=dir(t);
  if(p.vy*d<=0){cancelIce('обратный отскок');return}
  if((p.y-M)*d<=0)return;
  if(!q.visible&&!p.target&&!p.chip&&depth(t,p.y)>0&&p.vy*d>205){
   q.visible=true;tag(r,'possibleIcing',t)
  }
  if(depth(t,p.y)<0)return;
  const g=s.keepers.find(g=>g.t!==t);
  if(g&&dist(g,p)<115&&((g.y-opp(t))*dir(g.t)>44&&g.vy*dir(g.t)>22||
     g.mode==='poke'&&g.poke>0&&Math.abs(p.x)>N)){
   cancelIce('вратарь вышел за шайбой');return
  }
  if(p.z<=Rink.flight.bladeTop&&s.men.some(m=>m.t!==t&&!m.down&&!m.stun&&!m.block&&dist(m.stick,p)<13&&
   Math.hypot(m.vx-p.vx,m.vy-p.vy)<285&&p.lock<=0)){
   cancelIce('соперник мог сыграть');return
  }
  if(r.hybrid&&!q.race&&(p.y-opp(t))*d>=-20*FT&&race(q)){
   cancelIce('атака первой успевает к шайбе');return
  }
  if((p.y-opp(t))*d>=Rink.geo.goalEdge&&(Math.abs(p.x)>N||p.z>=Rink.geo.goalH))
   return blow('icing',t,endSpot(t,q.side),r.hybrid?'Защита успела к шайбе':'Вынос со своей половины',q.number)
 }
 // Вызывается после каждого перемещения, до приёма шайбы, в обеих ветках физики.
 function segment(x,y,start=0,end=1,z=s.p.z){
  const r=s.rules,p=s.p;
  if(!r||s.phase!=='live')return false;
  if(s.penaltyShot)return Rink.flight.crossed(p,x,y,z);
  const dy=p.y-y,dx=p.x-x;
  const frac=a=>start+(end-start)*clamp(a,0,1);
  if(Math.abs(p.x)>.01)r.side=Math.sign(p.x);
  if(dy){
   const t=dy<0?0:1,d=dir(t),bound=FT/2+puckR;
   // Пока шайба лежит на краске, синяя принадлежит прежней зоне.
   if(r.zone===null&&depth(1-t,y)>bound)r.zone=1-t;
   if(r.zone!==null&&depth(r.zone,p.y)<-bound)r.zone=null;
   if(r.zone!==t&&depth(t,y)<=bound&&depth(t,p.y)>bound){
    const a=(line(t)+bound*d-y)/dy;
    r.fraction=frac(a);
    if(timed()&&r.fraction*s.clockStep>=s.time-1e-10)return true;
    r.zone=t;
    if(enter(r,t,r.fraction,x+dx*a))return true
   }
   const q=r.delay||r.blocked;
   if(q&&depth(q.team,p.y)<-bound){
    if(r.delay){tag(r,'onside',q.team,{reason:'exit'});tell('Играем · шайба вышла')}
    r.delay=r.blocked=null
   }
   const edge=Rink.geo.goalEdge;
   if((y-opp(t))*d<edge&&(p.y-opp(t))*d>=edge){
    const a=(opp(t)+edge*d-y)/dy;
    r.fraction=frac(a);
    if(timed()&&r.fraction*s.clockStep>=s.time-1e-10)return true;
    if(Rink.flight.inside(x+dx*a,z+(p.z-z)*a)){
     Rink.physics.goalFor(t,x+dx*a,z+(p.z-z)*a);return true
    }
    if(icing(r,p))return true
   }
  }
  r.fraction=end;
  if(timed()&&end*s.clockStep>=s.time-1e-10)return true;
  if(r.delay)refresh(r,end);
  if(r.ice&&icing(r,p))return true;
  return false
 }
 function allowGoal(t){
  const r=s.rules;if(!r)return true;
  if(s.penaltyShot)return s.phase==='live'&&t===s.penaltyShot.t;
  if(s.phase!=='live'||timed()&&r.fraction*s.clockStep>=s.time-1e-10)return false;
  const q=r.delay||r.blocked;
  if(q?.team===t){
   offside(q,q.number,'Заброс из положения вне игры');return false
  }
  if(r.high?.team===t&&r.high.bar){
   airStop('highGoal',t,'Касание клюшкой выше перекладины',r.high.number);return false
  }
  if(r.box.pending.some(e=>e.t===t)){penalties.controlled({t},'control');return false}
  penalties.goal(t);
  r.ice=r.delay=r.blocked=r.high=null;return true
 }
 function cover(g,best){
  const r=s.rules;if(!r)return false;
  const danger=s.men.some(m=>m.t!==g.t&&!m.down&&dist(m,g)<88);
  if(!danger&&best&&best.space>=52&&best.lane>=12&&best.score>=43)return false;
  if(!danger&&g.hold>0)return false;
  return blow('cover',g.t,endSpot(g.t,r.coverSide||flank(s.p.x)),danger?'Давление на пятаке':'Нет безопасного паса')
 }
 // Помощники ждут шайбу перед синей. При сигнале выходят, включая автоприём.
 function support(m){
  const r=s.rules,p=s.p,d=dir(m.t),z=depth(m.t,m.y);
  if(!r||p.holder===m)return null;
  if(r.delay?.team===m.t){
   const dx=Math.abs(m.x)<42&&(m.y-opp(m.t))*d>0?(m.x<0?-1:1)*.8:0;
   return [dx,z>-12?-d:0,z>22,null,z<=-12||m.vy*d>38]
  }
  // При потере на синей за шайбой идёт ближайший, остальные не забегают вперёд.
  // До решения судьи оба ближайших продолжают гонку, остальные сохраняют роли.
  if(r.ice?.visible&&!p.holder&&!p.target&&!p.frozen&&m.role==='chase'){
   const t=clamp(dist(m,p)/530,.04,.27);
   let x=p.x+p.vx*t;
   if(Math.abs(x)>B)x=Math.sign(x)*(2*B-Math.abs(x));
   const y=clamp(p.y+p.vy*t,G,H-G);
   if(Math.abs(x)<N+9&&Math.abs(m.x)>N&&Math.abs(y-m.y)<44)x=Math.sign(m.x)*(N+10);
   const l=Math.max(15,Math.hypot(x-m.x,y-m.y));
   return [(x-m.x)/l,(y-m.y)/l,true,null,false]
  }
  if(r.zone===m.t)return null;
  const loose=!p.holder&&!p.frozen&&p.last?.t===m.t&&!p.shot&&m.role!=='chase';
  if((p.holder?.t===m.t||!p.holder&&r.source?.team===m.t||loose)&&depth(m.t,p.y)<FT/2+puckR&&
     z>-75&&depth(m.t,p.y)>-380){
   const v=Math.max(0,m.vy*d);
   // При быстрой передаче отпускаем партнёра, если шайба точно пройдёт линию раньше него.
   const eta=(FT/2+puckR-depth(m.t,p.y))/Math.max(1,p.vy*d);
   const cfg=Rink.discipline.current();
   const beatsPuck=p.vy*d<370||z+v*eta>-cfg.buffer*.6;
   if(beatsPuck&&z+v*v/cfg.stop>-cfg.brake)
    return [0,z>-cfg.buffer?-d:0,false,p,z<=-cfg.buffer||v>38]
  }
  return null
 }
 return {config,minutes,profiles,hints,reasons,init,clear,before,after,blow,restart,horn,touch,segment,directed,allowGoal,
  cover,support,line,depth,blade,endSpot,cancelIce,airStop,raised}
})();
