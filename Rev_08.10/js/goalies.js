// Решение вратаря, перемещение и контакт — три независимых этапа.
'use strict';
(() => {
const {state,keys,dir,own,diff,clamp,dt,N,PI,dist,abs,hyp,speed,
       playSound,accent,feedback,impact,actions,tune}=Rink;
function create(t){
 const y=own(t)+dir(t)*14;
 const g={keeper:true,t,x:0,y,vx:0,vy:0,tx:0,ty:y,read:0,dive:0,glove:0,slide:0,
  drop:0,secondReach:0,reach:0,lean:0,glance:dir(t)*PI/2,mode:'set',poke:0,readyAt:0,
  cover:0,shot:null,plant:0,lunge:0,recover:0,hold:0,lastTouch:-1};
 return Rink.goaliePlay.init(g)
}
function forecast(g,p){
 const d=dir(g.t),net=own(g.t),depth=(p.y-net)*d;
 if(p.holder||p.frozen||depth<=0||p.vy*d>=-12)return null;
 const time=(net-p.y)/p.vy,x=p.x+p.vx*time;
 if(time>.64||abs(x)>N+1)return null;
 const intercept=clamp((g.y-p.y)/p.vy,0,time);
 const z=Rink.flight.height(p,intercept),lineZ=Rink.flight.height(p,time);
 if(lineZ>Rink.flight.barZ+Rink.geo.postR&&z>32)return null;
 return {time,x,block:p.x+p.vx*intercept,z,lineZ}
}
function guard(g){Rink.goaliePlay.guard(g)}
function blade(g){
 const extension=clamp(Math.sin(g.poke/.29*PI),0,1);
 const a=g.pokeAngle??dir(g.t)*PI/2;
 return {x:g.x+Math.cos(a)*(12+13*extension),y:g.y+Math.sin(a)*(12+13*extension)}
}
function touch(g,p){
 // Не блокируем новый бросок во время защиты от двойного касания.
 if(p.frozen||!p.shot&&state.age-g.lastTouch<.14)return null;
 const dx=p.x-g.x,dy=(p.y-g.y)*dir(g.t);
 if(dy<-14||abs(dx)>51||dy>53)return null;
 const z=p.z||0;
 if(z<=Rink.flight.bladeTop&&g.poke>0&&dist(blade(g),p)<5)return 'poke';
 const side=Math.sign(dx),stretch=side===g.slide?g.reach*1.3+g.secondReach*2.35:0;
 // Щитки складываются в «бабочку». Над ними остаются корпус, ловушка и блин.
 const padTop=10.6-4.1*g.drop;
 if(z>padTop){
  const reach=side===g.highSide?g.handReach:0;
  const handZ=18-6*g.drop+(g.handZ-18+6*g.drop)*reach;
  const handX=side*(9.4+3.45*reach)+g.lean*1.6;
  if(side&&hyp((dx-handX)/4.3,(dy-4)/4.6,(z-handZ)/4.85)<=1)
   return side===dir(g.t)?'glove':'blocker';
  const chestX=2.4*g.lean+1.6*g.slide*g.drop;
  const head=z>23-6*g.drop;
  if(z>32-7*g.drop||hyp((dx-chestX)/(head?4.7:7.55),dy/(head?6:8))>1)return null;
  return head?'mask':'body'
 }
 const width=7.3+g.drop*5+stretch;
 if(hyp(dx/width,dy/(g.lunge>0?14:8))>1)return null;
 return abs(dx)<5?'body':'pad'
}
function stop(g,part){
 const p=state.p,d=dir(g.t),shot=p.shot,carrier=p.holder;
 const offset=clamp((p.x-g.x)/12.5,-1,1),v=speed(p);
 const threshold=516+clamp(1-abs(g.vx)/150,0,1)*70-36*abs(offset);
 // Скорость относительно вратаря и положение контакта. Диагональ
 // сама по себе больше не позволяет поймать сильный бросок.
 const relative=hyp(p.vx-g.vx,p.vy-g.vy);
 const square=clamp(1-abs(diff(g.body??d*PI/2,Math.atan2(g.vy-p.vy,g.vx-p.vx)))/1.57,0,1);
 const cushion=g.drop*clamp(1-abs(offset)*.88,0,1)*clamp(1-abs(g.vx)/200,0,1);
 const pocket=(g.skill?.soft??1)*threshold+240*cushion-35*(1-square)-(g.vision==='screen'?44:0);
 const glove=part==='glove',high=(p.z||0)>Rink.flight.bladeTop;
 const catchable=!g.transit&&!carrier&&part!=='poke'&&part!=='mask'&&part!=='blocker'&&(g.recover<=0||g.lunge>0&&relative<154)&&
  relative<=(glove?pocket+154*g.handReach:pocket)&&(glove||abs(offset)<.66||v<285);
 if(state.rules&&Rink.official.touch(g,catchable?'cover':'save'))return;
 if(carrier)actions.release(carrier,0,0,.32);
 // Касание щитка вне створа само по себе не даёт зачёт за точность.
 const trace=(state.lesson||state.dekeDrill)&&shot&&forecast(g,p);
 const onTarget=!!trace&&Rink.flight.inside(trace.x,trace.lineZ);
 Rink.record('keeper',{team:g.t,part,z:p.z,attempt:p.attempt,shot,catchable,vision:g.vision,move:g.move,...(state.lesson||state.dekeDrill?{onTarget}:{})});
 const attempt=p.attempt;
 const repeat=shot&&p.putBack&&p.last?.t!==g.t&&p.savedAttempt!==attempt;
 if(repeat){state.stats.secondSaves[g.t]++;Rink.record('secondSave',{team:g.t,attempt})}
 const onGoal=shot||attempt!=null&&p.last?.t!==g.t&&p.savedAttempt!==attempt&&p.vy*d<0;
 if(onGoal&&(!attempt||p.savedAttempt!==attempt)){state.saves[g.t]++;p.savedAttempt=attempt;Rink.hooks.saveAttempt?.(attempt);impact(.52)}
 g.sideLoad=Math.sign(g.vx*.025+offset);g.shooting=false;g.coolPush=0;g.plant=0;
 g.outletAt=null;g.transfer=null;g.choice=catchable?'hold':'save';
 g.secondReach=0;g.lastTouch=state.age;g.cover=0;g.lunge=0;
 p.chip=null;p.shot=false;p.target=null;p.route=null;p.flight=0;p.trail.length=0;
 p.rebound=0;keys.queue=0;keys.followUp=0;keys.queuedAim=null;
 g.glove=.25;g.dive=high?.09:.32;g.slide=Math.sign(offset);g.tx=g.x;g.ty=g.y;
 playSound(catchable?'glove':'save');
 if(catchable){
  keys.crease=null;g.mode='hold';g.poke=0;g.hold=state.mode==='match'?.68:.85;
  state.stats.catches[g.t]++;p.frozen=g;g.coveredShot=!!onGoal;
  Rink.flight.floor(p);p.touchedBy=null;
  p.contacts.clear();p.deflected=false;p.putBack=false;
  p.vx=p.vy=p.loose=0;p.last=null;p.attempt=null;p.bounce=null;p.lastShot='';p.origin=null;
  keys.held=false;g.vx*=.3;g.vy*=.3;
  feedback('Вратарь поймал шайбу');accent(repeat?'ВТОРОЙ СЕЙВ':g.t?'ВРАТАРЬ ПОЙМАЛ':state.rules?'ШАЙБА У ВРАТАРЯ':'НАШ ВРАТАРЬ · ПАС',g.hold);
  return
 }
 // Нормаль к щитку отклоняется к краю. Скользящий бросок сохраняет
 // часть поперечной скорости. Щиток при смещении вратаря толкает шайбу.
 // При подготовленном контакте направляем шайбу в менее опасную
 // сторону за счёт разворота поверхности. Скорость по-прежнему даёт reflect.
 let dx=part==='poke'?Math.cos(g.pokeAngle??d*PI/2):offset*(part==='body'?.42:.76);
 if(part!=='poke'&&!carrier&&p.vy*d<0){
  const control=g.vision==='screen'||g.recover>0||!g.seen?0:clamp(g.drop+.12,0,1)*(.5+.5*square);
  const rotate=(g.skill?.soft??1)*(part==='body'?.33:.19)*control;
  const rivals=state.lines[g.t].rivals.filter(m=>!m.down&&dist(m,p)<171);
  let cost=Infinity,pick=dx;
  // Пробуем три достижимых наклона. Выбираем нормаль до единственного
  // физического отражения. Оцениваем только текущий ход и видимые крюки.
  for(const delta of [0,d*rotate,-d*rotate]){
   let x=clamp(dx+delta,-.49,.49);
   const across=(p.vx-g.vx*.4)*Math.sign(x);
   if(across>100)x*=clamp(1-(across-100)/Math.max(140,abs(p.vy))*.98,.24,1);
   const trial={vx:p.vx,vy:p.vy},y=d*Math.sqrt(1-x*x);
   Rink.contacts.reflect(trial,part,x,y,g.vx,g.vy);
   const at={x:p.x+.21*trial.vx,y:p.y+.21*trial.vy};
   const danger=Math.max(0,49-abs(at.x))*.75+Math.max(0,70-trial.vy*d)*1.6;
   const near=Math.min(70,...rivals.map(m=>Math.min(
    hyp(at.x-m.stick.x-.16*m.vx,at.y-m.stick.y-.16*m.vy),
    Rink.gap(p,at,m.stick)+12)));
   const score=danger+Math.max(0,58-near)*1.62+abs(delta)*15;
   if(score<cost){cost=score;pick=x}
  }
  dx=pick
 }
 const dy=part==='poke'?Math.sin(g.pokeAngle??d*PI/2):d*Math.sqrt(1-dx*dx);
 const front=(p.y-g.y)*d>=-1;
 const ny=front?dy:-dy;
 const vx=part==='poke'?g.vx+dx*110:g.vx,vy=part==='poke'?g.vy+ny*110:g.vy;
 Rink.contacts.reflect(p,part,dx,ny,vx,vy);
 if(part==='poke'||carrier){
  // Вынос крюком и выбивание при проходе дают отдельный толчок.
  const push=Math.max(0,133-p.vx*dx-p.vy*ny);
  p.vx+=dx*push;p.vy+=ny*push
 }
 if(part!=='poke'){
  p.x+=dx*1.25;
  p.y=g.y+(front?d:-d)*Math.max(9,abs(p.y-g.y)+1)
 }
 p.touchedBy=g;
 if(high)p.vz=-Math.max(31,abs(p.vz)*.5);
 else if(p.z>0)p.vz=abs(p.vz)*.32;
 Rink.contacts.note(part,v,g);
 p.lock=.047;p.loose=0;p.contacts.clear();p.deflected=true;
 g.recover=part==='poke'?.15:.255*(g.skill?.reset??1);g.mode=part==='poke'?'poke':'recovery';
 if(!onGoal)return;
 p.rebound=tune.reboundTime;p.attackSide=1-g.t;
 if(keys.crease?.id===attempt)keys.crease.until=state.age+.52;
 if(p.last)p.last.lock=Math.min(.058,p.last.lock);
 feedback(part==='blocker'?'Отскок от блина':glove?'Отскок от ловушки':part==='mask'?'Отскок от маски':part==='body'?'Вратарь отбил корпусом':'Отскок от щитка');
 if(!state.aiOnly&&dist(state.user,p)<220){
  if(repeat)accent('ВТОРОЙ СЕЙВ',.56);
  else if(!keys.crease)accent(p.attackSide?'ВЫНЕСИ ШАЙБУ':'ДОБИВАЙ!',.5)
 }
}
function outlet(g){
 const p=state.p,d=dir(g.t);
 p.x=g.x+8*d;p.y=g.y+d*11;
 g.hold-=dt;
 if(state.mode!=='match'){
  if(g.hold>0)return;
  Rink.match.resetRound();feedback('Шайба в ловушке · новая атака');return
 }
 // Проверяем коридор от точки фактического выпуска шайбы.
 if(g.hold>.31)return;
 const {all,rivals}=state.lines[g.t];
 const options=[];
 for(const m of all){
  if(m.changing||m.down||m.stun||m.rush||m.block||(m.y-g.y)*d<31||dist(m,p)<49||dist(m,p)>490)continue;
  const route=Rink.passing.route(g,m,p);
  const q={x:route.tipX,y:route.tipY};
  if(Rink.passing.netBetween(p,q))continue;
  const {lane,space}=Rink.passing.corridor(g.t,p,q,dist(p,q)/route.speed);
  if(lane<=2||space<28)continue;
  const score=Math.min(70,space)+Math.min(40,lane)+.21*abs(m.x)-.14*dist(m,p);
  options.push({m,lane,space,score})
 }
 const best=options.sort((a,b)=>b.score-a.score||a.m.i-b.m.i)[0];
 if(state.rules&&Rink.official.cover(g,best))return;
 // Быстро отдаём только при чистом приёме, иначе ждём до конца фиксации.
 if(g.hold>0&&(!best||best.space<52||best.lane<12||best.score<43))return;
 if(best){
  Rink.record('outlet',{team:g.t,number:best.m.number,quick:g.hold>0});
  actions.sendPass(g,best.m)
 }else{
  const room=sign=>Math.min(115,...rivals.filter(m=>!m.down).map(m=>Rink.gap(p,{x:p.x+sign*210,y:p.y+d*205},m)));
  const side=room(-d)>room(d)?-d:d;
  Object.assign(p,{frozen:null,vx:side*374,vy:d*358,lock:.09,last:g,loose:0});
  if(state.rules)Rink.official.directed(g,'clear');
  Rink.record('outlet',{team:g.t,number:null,quick:false});
  playSound('pass')
 }
 g.hold=0;g.outletAt=state.age;g.choice='outlet';
 // Пока шайба выходит из ловушки, она ещё пересекает границу щитка.
 g.lastTouch=state.age;g.recover=.11;g.mode='set';g.tx=0;g.ty=own(g.t)+d*15
}
Object.assign(Rink.goalies,{create,guard,forecast,blade,touch,stop,outlet});
})();
