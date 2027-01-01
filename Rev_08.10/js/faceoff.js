// Все точки берём из геометрии площадки. X поперёк льда, красные атакуют к Y=0.
'use strict';
Rink.faceoff=(()=>{
 const {state:s,keys:k,geo:{FT},tune,dir,clamp,dt,record}=Rink;
 const spots=[{x:0,y:100*FT,label:'Центр',side:0}];
 for(const [y,label] of [[31,'Атака'],[80,'Средняя · к атаке'],[120,'Средняя · к защите'],[169,'Защита']]){
  for(const side of [-1,1])spots.push({x:side*22*FT,y:y*FT,label,side})
 }
 const moves={back:'Назад',wing:'На фланг',tie:'Борьба'};
 const open=()=>s.phase==='ready'&&s.stageTime<=tune.faceoffWindow;
 let opening=0;
 function setup(index=0,reason='start',practice=false,rebuild=false){
  const spot=spots[index],{x,y}=spot;
  Object.assign(s.p,{x,y});
  for(let t=0;t<2;t++){
   const list=Rink.penalties.lineup(t),five=list.length>=4;
   const d=dir(t),deep=(y-Rink.own(t))*d<200;
   const place=(i,dx,behind)=>{
    if(i>=list.length)return;
    const m=Rink.match.player(t,i,x+dx,y-d*behind);m.number=list[i];Rink.rosters?.bind(m);
    if(i>0)m.face=m.glance=m.course=Rink.angle(m,spot);
    s.men.push(m)
   };
   // У борта центр оставляет коридор для оттяжки в глубину зоны.
   place(0,10*d*(spot.side===1?-1:1),21);
   for(const side of [d,-d]){
    const outer=side===spot.side;
    place(side===d?1:2,side*(outer?94:spot.side?100:134),five?51:72)
   }
   if(five)for(const side of [d,-d]){
    place(side===d?3:4,list.length===4?0:side*(side===spot.side?58:deep?72:91),deep?103:136)
   }
   if(!Rink.bench.lineupGoalie(t,spot)){
    const g=Rink.match.goalie(t);g.number=Rink.bench.goalName(t);Rink.rosters?.bind(g);s.keepers.push(g)
   }
  }
  s.user=s.men[0];s.phase='ready';
  if(rebuild)return;
  s.stageTime=s.aiOnly?.06:practice?2.45:1.55;
  // Решение соперника известно до ввода пользователя. При повторе тренировки
  // с той же точки оно сохраняется, в матчах чередуется.
  if(!s.aiOnly&&!practice&&reason==='start')opening=Rink.main.comparing?1:Rink.main.deviceTest?.opening??(opening+1)%12;
  const seed=practice?index+s.skaterCount:opening+3*s.serial+Math.floor(s.age*1.72);
  const side=seed%2?1:-1;
  const rival={kind:['back','wing','tie','wing','back','tie','back'][seed%7],side,
   timing:(seed*7%13)/12};
  s.draw={index,spot,reason,practice,rival,duration:s.stageTime,accepted:null,early:false,
   released:false,done:false,until:0,tied:0,team:null};
  if(reason!=='start')record('lineup',{reason,spot:index,count:s.skaterCount})
 }
 function restart(index,reason='whistle'){
  if(!Number.isInteger(index)||!spots[index]||s.mode!=='match'||s.lesson||s.draw?.practice||s.phase==='end')return false;
  Rink.match.resetRound(index,reason);
  return true
 }
 function choice(tie=false){
  const q=s.draw,axis=k.across??k.x;
  const wing=Math.abs(axis)>=.42,side=wing?Math.sign(axis):-q.spot.side||1;
  return {kind:tie?'tie':wing?'wing':'back',side}
 }
 function pick(t,cmd){
  const q=s.draw,{spot}=q;
  const back=cmd.kind==='back',d=dir(t),deep=(spot.y-Rink.own(t))*d<200;
  const n=s.lines[t].all.length;
  const index=back&&n===4?3:(back&&n>=5?3:1)+(cmd.side===d?0:1);
  const man=s.lines[t].all[index];
  // В тройке выбранный крайний смещается под оттяжку вместо отсутствующего защитника.
  if(back&&n===3)return {man,x:spot.x+cmd.side*68,y:spot.y-d*(deep?87:124)};
  return {man,x:man.x,y:man.y}
 }
 // На вбрасывании принимаем только первое точное нажатие. Отпускание
 // и смена направления после подтверждения не меняют первоначальный выбор.
 function press(tie=false){
  const q=s.draw;
  if(!q||s.aiOnly)return false;
  if(q.practice&&q.done)return true;
  if(s.phase!=='ready'){
   if(!q.released||q.done||s.age-q.at>.19)return false;
   if(!q.accepted)q.late=true;
   return true
  }
  if(q.accepted)return true;
  const cmd=choice(tie);
  if(!open()){
   q.early=true;k.earlyUntil=s.age+.48;
   record('drawInput',{...cmd,remaining:s.stageTime,result:'early'});
   return true
  }
  q.accepted={...cmd,remaining:s.stageTime};
  k.earlyUntil=0;
  record('drawInput',{...q.accepted,result:'accepted'});
  return true
 }
 // Для подготовки есть читаемая стойка соперника. Он заранее давит на одну
 // из линий, поэтому при равном времени можно выиграть выбором другого приёма.
 function readRival(q){
  const r=q.rival;
  if(s.difficulty==='rookie'||s.aiOnly)return null;
  if(r.kind==='tie')return {kind:'back',side:0};
  return {kind:r.kind==='wing'?'wing':'tie',side:r.side}
 }
 function drop(){
  const q=s.draw,p=s.p;
  s.phase='live';q.released=true;q.at=s.age;
  Rink.playSound('drop');
  const bot=s.aiOnly;
  const cmd=bot?q.rival:q.accepted;
  const team=bot?(s.serial+Math.floor(s.age*1.72))%2:cmd?0:1;
  const plan=cmd||q.rival;
  const {kind,side}=plan;
  // Точнее всего передача при нажатии примерно за 0,16 с до касания льда.
  const precision=bot||!cmd ? q.rival.timing:clamp(1-Math.abs(cmd.remaining-.16)/.31,0,1);
  const rival=({rookie:.12,normal:.34,pro:.58}[s.difficulty]??.34)+q.rival.timing*.32;
  const pressure=!bot&&team===0?q.rival.kind==='tie'?.18:q.rival.side===side?.08:0:0;
  const stance=readRival(q);
  const met=stance&&cmd&&stance.kind===kind&&(!stance.side||stance.side===side);
  const counter=met?(s.difficulty==='pro'?.89:.36+q.rival.timing*.56):0;
  const edge=clamp((s.lines[0].all[0].skill?.draw??0)-(s.lines[1].all[0].skill?.draw??0),-.085,.085);
  const margin=bot||!cmd ? 0 : precision+.32-rival-pressure-counter+edge;
  q.countered=!!met&&margin<.1;
  const tie=kind==='tie',scramble=tie||margin<-.09;
  const aim=pick(team,plan);
  q.move=kind;q.side=side;q.first=team;q.scramble=scramble;
  q.to=scramble?null:aim.man.number;
  for(const m of s.men)if(!m.i){
   m.lock=scramble?.42:.41;
   m.drawLock=scramble?.36:.16;
   m.face=dir(m.t)*Math.PI/2;
   if(!scramble&&m.t===team)m.follow=.15
  }
  if(scramble){
   // Обе клюшки заняты. Шайба остаётся свободной до реального подбора.
   q.tied=.36;
   const bias=bot?.22+(team?-edge:edge):team===0?clamp(margin-.16,-.6,.52):.38;
   p.vx=side*(122+precision*24);
   p.vy=-dir(team)*(bias*104);
   // Крайние начинают движение на подбор, центры не могут выиграть его первыми.
   for(const t of [0,1]){
    const f=s.lines[t].all[side===dir(t)?1:2];
    f.course=Rink.angle(f,q.spot);
    const v=clamp(43+(t===team?1:-1)*bias*97,0,100);
    f.vx=Math.cos(f.course)*v;f.vy=Math.sin(f.course)*v
   }
   p.lock=.105;Rink.playSound('stick')
  }else{
   const dx=aim.x-p.x,dy=aim.y-p.y;
   const time=kind==='wing'?.39:.49;
   const error=team===0?Math.max(0,.27-margin):0;
   p.vx=(dx+side*error*31)/time;p.vy=(dy+dir(team)*error*64)/time;
   p.target=aim.man;p.flight=time+.26;p.lock=.082;
   if(kind==='back'&&s.lines[team].all.length===3)p.route={x:aim.x,y:aim.y};
   if(team===0&&!bot){
    s.user=aim.man;s.handOff=aim.man;
    record('marker',{number:aim.man.number,reason:'faceoff'})
   }
   Rink.playSound('pass')
  }
  k.queue=0;k.held=false;k.returnPass=null;k.queuedAim=null;
  record('faceoff',{spot:q.index,reason:q.reason,team,kind,side,number:q.to,scramble})
 }
 function judge(q){
  if(!q.released||q.done)return;
  q.tied=Math.max(0,q.tied-dt);
  const h=s.p.holder||s.p.frozen;
  if(!h&&s.phase==='live'&&s.age-q.at<3.5)return;
  q.done=true;q.tied=0;q.wait=.68;q.team=h?.t??null;q.number=h?.number;q.until=s.age+1.23;
  if(h)s.stats.draws[h.t]++;
  record('drawResult',{spot:q.index,kind:q.move,team:q.team,number:q.number,delay:s.age-q.at})
 }
 function feedback(q){
  if(!q.accepted){
   if(q.early&&!q.late)return 'Рано · в следующий раз жди «Сейчас!»';
   return q.late?'Поздно · нажми по сигналу «Сейчас!»':'Нет нажатия · жди «Сейчас!» и нажми один раз'
  }
  if(!q.done)return q.scramble?(q.move==='tie'?'Клюшки связаны · шайба свободна':'Соперник помешал · идёт подбор'):'Шайба в пути к №'+q.to;
  if(q.team===null)return 'Шайба осталась свободной';
  if(q.team===1&&q.countered)return q.move==='back'?'Центр связал клюшку · сыграй на фланг':'Соперник закрыл край · смени сторону';
  if(q.team===1)return q.scramble?'Подбор выиграл соперник · попробуй другой край':'Перехват соперника · смени направление';
  return q.scramble?'Наши выиграли подбор · №'+q.number:moves[q.move]+' · шайба у №'+q.number
 }
 return {spots,moves,open,readRival,setup,restart,choice,pick,press,drop,judge,feedback}
})();
