// Защита шайбы и короткая борьба у борта. Координаты в системе площадки.
'use strict';
Rink.boards=(()=>{
 const {state,keys,geo:{bodyR},actions,skating,B,H,R,dt,cos,sin,abs,clamp,hyp,dist,approach,dir,turn}=Rink;
 const human=s=>s===state.user&&!state.aiOnly;
 const span=2*bodyR;
 // Та же дуга, что в physics.wall. Нормаль направлена из площадки.
 function edge(s){
  const x=s.x-clamp(s.x,-B+R,B-R),y=s.y-clamp(s.y,R,H-R),r=hyp(x,y);
  return {x:x/(r||1),y:y/(r||1),gap:R-r-bodyR}
 }
 // Определяем угрозу до движения обеих команд. Прямо перед соперником
 // прикрыться нельзя. На разворот крюка и перенос веса нужно время.
 function protect(){
  const h=state.p.holder;
  if(!h||h.keeper)return;
  let side=0,strength=0;
  // На приёме, на добивании и перед самым вратарём важнее сохранить
  // короткое ведение. Не перекладываем шайбу поперёк створа автоматически.
  const close=abs(h.x)<Rink.N+75&&abs(h.y-Rink.opp(h.t))<138;
  if(!close&&state.age-state.p.controlAt>.09&&h.secondChance<=state.age&&!h.intent&&!h.deke&&!h.stun&&!h.down&&!h.wind&&!(human(h)&&keys.held)){
   let closest=40;
   for(const s of state.men){
    if(s.t===h.t||s.stun||s.down)continue;
    const dx=h.x-s.x,dy=h.y-s.y,r=hyp(dx,dy);
    if(!r||r>=closest)continue;
    closest=r;
    const rear=(dx*cos(h.face)+dy*sin(h.face))/r;
    const lateral=(dy*cos(h.face)-dx*sin(h.face))/r;
    strength=clamp((40-r)/17,0,1)*clamp((rear+.32)*3.2,0,1);
    side=clamp(lateral*1.5,-1,1)*strength
   }
  }
  h.shield=approach(h.shield,strength,dt*7);
  h.shelter=approach(h.shelter,side,dt*8)
 }
 function resistance(h,s){
  if(!h.shield||h.intent||h.deke||h.wind)return 0;
  const dx=h.x-s.x,dy=h.y-s.y;
  // Бонус зависит от фактической позиции шайбы относительно этого защитника.
  const behind=dx*(state.p.x-h.x)+dy*(state.p.y-h.y);
  return h.shield*clamp(behind/110,0,1)
 }
 function engage(a,b,l,closing,force){
  const h=state.p.holder,d=h===a?b:h===b?a:null;
  if(!d||!l||l>span||state.pin||h.t===d.t||h.pinWait||d.pinWait||h.stun||d.stun||
     h.down||d.down||d.poke||h.rush||closing<14||force>=Rink.tune.fallForce)return false;
  const {x,y,gap}=edge(h);
  if(gap>9)return false;
  const square=((h.x-d.x)*x+(h.y-d.y)*y)/l;
  const press=d.vx*x+d.vy*y,slide=(h.vy-d.vy)*x-(h.vx-d.vx)*y;
  if(square<.68||press<48||abs(slide)>Math.min(210,press*1.6+27))return false;
  const along=h.vy*x-h.vx*y;
  const sign=Math.sign(abs(along)>42?along:(h.stick.y-h.y)*x-(h.stick.x-h.x)*y)||dir(h.t);
  const pin=state.pin={h,d,x,y,sign,at:state.age,effort:0,back:0,
   glide:clamp((along+d.vy*x-d.vx*y)*.28,-74,74),limit:clamp(.51+press*.00042,.54,.66)};
  // Прижать можно только при физическом контакте. Импульс к борту гасится,
  // общий прокат вдоль него затухает, координаты игроков не связываются.
  for(const s of [h,d]){
   s.vx=-y*pin.glide;s.vy=x*pin.glide;s.rush=0;s.challenge=null;s.edges=null;
   s.impactTime=.13;s.balance=Math.max(s.balance,.23)
  }
  d.cool=Math.max(d.cool,.52);
  if(human(d)){keys.defense=null;Rink.cancelContest();keys.mark=null}
  // Один партнёр с каждой стороны читает выход. Решение принимается в момент
  // контакта, чтобы игроки не менялись ролями на каждом шаге.
  pin.chase=[h,d].map(u=>state.men.filter(m=>m!==u&&m.t===u.t&&!m.stun&&!m.down&&
   !m.rush&&dist(m,h)<306).sort((a,b)=>dist(a,h)-dist(b,h))[0]);
  state.stats.pins[d.t]++;
  Rink.record('pin',{team:d.t,number:d.number,target:h.number,corner:abs(x*y)>.02});
  Rink.playSound('boards');skating.spray(h,6);
  if(human(h)||human(d))Rink.impact(.47);
  return true
 }
 function finish(kind){
  const p=state.pin;if(!p)return;
  const {h,d}=p;
  state.pin=null;
  h.pinWait=d.pinWait=.78;
  d.cool=Math.max(d.cool,.16);
  Rink.record('unpin',{team:d.t,kind,seconds:+(state.age-p.at).toFixed(3)});
  if(state.boardDrill)state.boardDrill.exit=kind;
  if(!state.aiOnly&&state.mode==='match'&&(human(h)||human(d))){
   if(kind==='loose')Rink.accent('ШАЙБА СВОБОДНА',.56);
   if(kind==='escape')Rink.accent(human(h)?'УШЁЛ ОТ БОРТА':'ВЫРВАЛСЯ',.4)
  }
 }
 // Освобождение обрабатывается один раз на пару, до общего шага катания.
 function step(){
  const p=state.pin;
  if(!p)return;
  const {h,d}=p,e=edge(h),age=state.age-p.at;
  if(h!==state.p.holder||h.down||d.down||h.stun||d.stun||dist(h,d)>span+3.6||e.gap>11){
   finish('break');return
  }
  const {x,y}=e;p.x=x;p.y=y;
  const rookie=Rink.tactics.rookie(h.t);
  const trainer=state.boardDrill?.defending;
  // Развернуться поперёк курса сложнее, если плечо защитника уже закрыло выход.
  const blocked=((d.y-h.y)*x-(d.x-h.x)*y)*p.sign>3.5;
  if(!human(h)&&!trainer&&age>(rookie?.32:.16)&&!h.intent&&!p.looked){
   p.looked=true;
   const f=actions.bestMate(h);
   if(f&&dist(h,f)<272&&actions.laneClear(h,f))actions.arm(h,'pass',0,f)
  }
  // Передача, бросок и ручное освобождение доступны с первого шага.
  const input=human(h)?keys.y*x-keys.x*y:!trainer&&age>(rookie?.42:blocked?.48:.24)?p.sign*.88:0;
  const along=clamp(input,-1,1);
  p.effort=approach(p.effort,abs(along)>.26?Math.sign(along):0,
   dt*(abs(along)>.26?(.53+.47*abs(along))*clamp((h.skill?.strength??1)/(d.skill?.strength??1),.70,1.40):1.6));
  const leave=human(d)&&((keys.x*x+keys.y*y)<-.3||abs(keys.y*x-keys.x*y)>.64);
  p.back=leave?p.back+dt:0;
  p.glide=approach(p.glide,along*23,dt*440);
  if(p.back>.05){finish('withdraw');return}
  if(abs(p.effort)>.217-.065*h.shield+(blocked&&Math.sign(p.effort)===p.sign?.065:0)){
   const push=Math.sign(p.effort)*(62+22*h.shield);
   h.vx=-y*push;h.vy=x*push;h.course=Math.atan2(h.vy,h.vx);
   finish('escape');return
  }
  if(age>=p.limit){
   const lane=p.sign*(202+abs(p.glide)*.55);
   finish('loose');
   // Короткое восстановление только у участников. Остальные сразу играют.
   actions.release(h,-y*lane-x*68,x*lane-y*68,.285);
   d.lock=Math.max(d.lock,.285);state.p.lock=0;
   state.stats.scrums[d.t]++;Rink.playSound('nudge')
  }
 }
 function glide(s){
  const p=state.pin;
  if(!p||s!==p.h&&s!==p.d)return false;
  const {x,y}=p,owner=s===p.h;
  const pressure=owner?0:26;
  s.vx=-y*p.glide+x*pressure;s.vy=x*p.glide+y*pressure;
  s.brake=true;s.skating=s.back=false;
  const look=owner?Math.atan2(x*p.sign,-y*p.sign):Math.atan2(y,x);
  s.face=turn(s.face,s.intent?Rink.angle(s,s.intent):look,dt*10);
  s.course=s.face;s.lean=approach(s.lean,0,dt*5);
  return true
 }
 // Ближний партнёр предлагает выход вдоль борта. Второй остаётся в своей роли.
 function support(s){
  const p=state.pin;
  if(!p||!p.chase.includes(s))return null;
  const offering=s.t===p.h.t,along=p.sign*(offering?83:64),inside=offering?24:29;
  return {x:p.h.x-p.y*along-p.x*inside,y:p.h.y+p.x*along-p.y*inside,fast:true}
 }
 // Упражнение использует обычные контакты, пас и подбор. Заданы расстановка
 // и первый заход. Когда шайба свободна, работают игровые роли звена.
 function drill(){
  const index=(state.serial-1)%3,defending=index===2,side=index===1?-1:1;
  const x=side*(B-bodyR-1),y=Rink.M;
  const h=Rink.match.player(+defending,0,x,y);
  const d=Rink.match.player(1-h.t,0,x-side*(defending?48:index===1?span-.25:32),y);
  const mate=Rink.match.player(0,2,x-side*(defending?16:75),y+(defending?35:-93));
  const a=side>0?0:Math.PI;
  h.side=side*-dir(h.t);
  Object.assign(d,{face:a,course:a,glance:a,vx:defending?0:side*167});
  state.user=defending?d:h;
  state.men.push(h,d,mate);
  return {index,defending,h,d,mate,side,started:false,exit:null,result:'',finished:false,
   title:['Вдоль борта','Пас из борьбы','В защите'][index]}
 }
 function train(s){
  const q=state.boardDrill;
  if(state.p.holder!==q.h||q.exit)return false;
  if(s===q.d)skating.move(s,q.side,0,false,q.h);
  else if(s===q.h||s===q.mate)skating.move(s,0,0,false,null);
  else return false;
  return true
 }
 function evaluate(q){
  const h=state.p.holder;
  if(!q.result){
   if(h===q.mate)q.result=state.p.lastPass>=0?'Пас дошёл':'Партнёр подобрал';
   else if(h===q.d)q.result=q.defending?'Отбор удался':'Потеря шайбы';
   else if(q.exit==='escape'&&h===q.h)q.result='Вышел из прижима';
   else if(q.exit==='withdraw'||q.exit==='switch')q.result='Отпустил соперника';
   else if(q.exit==='loose'&&h===q.h)q.result=q.defending?'Соперник вернул шайбу':'Вернул шайбу';
   else if(state.shots[0])q.result='Бросок по воротам';
   else if(state.age>2.65&&!state.pin)q.result=q.defending?'Соперник ушёл':h===q.h?'Сохранил шайбу':'Шайба ушла';
   if(q.result)q.at=state.age
  }
  if(q.result&&state.age-q.at>.24&&!state.pin){
   q.finished=true;Rink.hooks.resetInput()
  }
 }
 return {drill,train,evaluate,edge,protect,resistance,engage,step,glide,finish,support}
})();
