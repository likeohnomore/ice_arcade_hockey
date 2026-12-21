// Решение вратаря, перемещение и контакт — три независимых этапа.
'use strict';
(() => {
const {state,keys,dir,own,angle,diff,turn,clamp,mix,approach,dt,N,PI,dist,abs,hyp,speed,
       playSound,accent,feedback,impact,actions,tune}=Rink;
function create(t){
 const y=own(t)+dir(t)*14;
 const g={keeper:true,t,x:0,y,vx:0,vy:0,tx:0,ty:y,read:0,dive:0,glove:0,slide:0,
  drop:0,secondReach:0,reach:0,lean:0,glance:dir(t)*PI/2,mode:'set',poke:0,readyAt:0,
  cover:0,shot:null,plant:0,lunge:0,recover:0,hold:0,lastTouch:-1};
 return state.mode==='match'?Rink.goaliePlay.init(g):g
}
function forecast(g,p){
 const d=dir(g.t),net=own(g.t),depth=(p.y-net)*d;
 if(p.holder||p.frozen||depth<=0||p.vy*d>=-12)return null;
 const time=(net-p.y)/p.vy,x=p.x+p.vx*time;
 if(time>.64||abs(x)>N+1)return null;
 const intercept=clamp((g.y-p.y)/p.vy,0,time);
 return {time,x,block:p.x+p.vx*intercept}
}
function decide(g){
 const p=state.p,d=dir(g.t),net=own(g.t),depth=(p.y-net)*d;
 const crossing=forecast(g,p);
 const heldByRival=p.holder&&p.holder.t!==g.t;
 // После сейва опора появляется не сразу. Толчок к дальней штанге
 // ориентирован на видимую шайбу, направление нового броска известно с выпуска.
 const follow=state.age-g.lastTouch<.61&&g.lastTouch>=0&&depth>0&&depth<156&&
  (p.rebound>0&&p.attackSide===1-g.t||heldByRival&&p.holder.secondChance>state.age||p.shot&&p.putBack&&p.last?.t!==g.t);
 if(follow&&state.age-g.lastTouch>=.061&&g.poke<=0&&!p.frozen){
  const px=p.x+clamp(p.vx*.052,-11,11);
  const x=crossing?crossing.block:px*Math.min(1,(abs(net-g.y)+3)/depth);
  g.tx=clamp(x,-N+4,N-4);g.ty=g.y;
  if(abs(g.tx-g.x)>1.8)g.slide=Math.sign(g.tx-g.x);
  g.mode='push';g.plant=0;g.dive=Math.max(g.dive,.14);
  if(crossing){g.shot=p.origin;g.cover=.12}
  return
 }
 if(g.mode==='push'&&g.recover<=0&&g.cover<=0)g.mode='set';
 if(g.recover>0){
  if(g.mode==='recovery'&&state.age-g.lastTouch>=.11&&depth>0){
   g.tx=clamp(p.x*Math.min(1,abs(net-g.y)/depth),-N+4,N-4)
  }
  return
 }
 if(g.poke>0||g.lunge>0||p.frozen===g)return;
 if(g.cover>0&&(!p.shot||g.shot===p.origin))return;
 if(crossing&&crossing.time<.31&&(!p.shot||g.shot!==p.origin)){
  // Один выбор направления на бросок. Вторая попытка требует восстановления стойки.
  g.shot=p.origin;g.cover=.26;g.plant=.058;
  const dx=crossing.block-g.x;
  g.slide=Math.sign(dx);g.dive=abs(dx)>7?.29:.21;
  g.mode=abs(dx)>12?'slide':abs(dx)>5?'pad':'block';
  g.tx=clamp(mix(g.x,crossing.block,.81),-N+4,N-4);g.ty=g.y;
  g.vx*=.52;g.vy*=.48;
  return
 }
 const lead=p.holder?.092:(Rink.systems.enabled()?!p.shot&&speed(p)>285:p.target)?.058:.046;
 const px=p.x+clamp(p.vx*lead,-37,37),py=Math.max(0,depth+p.vy*d*lead);
 const range=hyp(px,py)||1;
 const come=clamp((355-py)/236,0,1);
 const height=10+come*12;
 const post=depth<15&&abs(p.x)>16||depth<0;
 g.mode=post?'post':depth<171?'angle':'set';
 g.tx=post?Math.sign(p.x)*(N-5):clamp(px/range*(height+4),-N+4,N-4);
 g.ty=net+d*(post?7:clamp(py/range*height,11,Math.max(14,py-16)));
 if(depth<7||depth>116||g.readyAt>state.age)return;
 const r=dist(g,p);
 if(heldByRival&&r<28&&r>10&&abs(p.x)<N-1&&p.vy*d<-32){
  g.poke=.29;g.mode='poke';g.readyAt=state.age+4;
  g.pokeAngle=angle(g,p);g.tx=g.x;g.ty=g.y
 }else if(!p.holder&&!p.shot&&!p.frozen&&r<41&&speed(p)<145&&
  state.lines[g.t].rivals.some(m=>dist(m,p)<60&&m.down<=0)){
  g.lunge=.28;g.mode='lunge';g.readyAt=state.age+6;g.dive=.36;
  g.slide=Math.sign(p.x-g.x);g.tx=clamp(p.x,-N+10,N-10);
  g.ty=net+d*clamp(depth,9,47)
 }
}
function guard(g){
 if(state.mode==='match')return Rink.goaliePlay.guard(g);
 const p=state.p,d=dir(g.t),net=own(g.t);
 for(const key of ['dive','glove','poke','cover','lunge','recover','plant'])g[key]=Math.max(0,g[key]-dt);
 g.read-=dt;
 if(g.read<=0){
  g.read+=5/60;
  decide(g)
 }
 const fixed=p.frozen===g;
 const cap=fixed?34:g.mode==='push'?97:g.recover>0?44:g.mode==='slide'?180:156;
 const dx=g.plant>0?0:g.tx-g.x,dy=g.ty-g.y;
 g.vx=approach(g.vx,clamp(dx*(g.cover>0?14:10),-cap,cap),dt*(g.recover>0?790:1460));
 g.vy=approach(g.vy,clamp(dy*10,-103,103),dt*975);
 g.x=clamp(g.x+g.vx*dt,-N+4,N-4);
 g.y=net+d*clamp((g.y+g.vy*dt-net)*d,7,30);
 g.secondReach=approach(g.secondReach,g.mode==='push'&&g.dive>0?1:0,dt*9);
 g.drop=mix(g.drop,g.dive>0||g.glove>0||fixed?1:0,dt*(g.dive>0?25:10));
 g.lean=mix(g.lean,clamp(g.vx/170,-1,1),dt*14);
 g.reach=approach(g.reach,fixed||g.glove>0||g.mode==='slide'&&g.cover>0?1:0,dt*11);
 const face=angle(g,{x:p.x,y:net+d*Math.max(15,(p.y-net)*d)});
 g.glance=turn(g.glance,fixed?d*PI/2:face,dt*10)
}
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
 if(g.poke>0&&dist(blade(g),p)<5)return 'poke';
 const side=Math.sign(dx),stretch=side===g.slide?g.reach*1.3+g.secondReach*2.35:0;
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
 const match=state.mode==='match',relative=hyp(p.vx-g.vx,p.vy-g.vy);
 const square=clamp(1-abs(diff(g.body??d*PI/2,Math.atan2(g.vy-p.vy,g.vx-p.vx)))/1.57,0,1);
 const cushion=g.drop*clamp(1-abs(offset)*.88,0,1)*clamp(1-abs(g.vx)/200,0,1);
 const pocket=threshold+240*cushion-35*(1-square)-(g.vision==='screen'?44:0);
 const catchable=!carrier&&part!=='poke'&&(g.recover<=0||match&&g.lunge>0&&relative<154)&&
  (match?relative<=pocket:abs(p.vx)<=threshold&&abs(p.vy)<=threshold)&&(abs(offset)<.66||v<285);
 if(carrier)actions.release(carrier,0,0,.32);
 Rink.record('keeper',{team:g.t,part,attempt:p.attempt,shot,catchable,vision:g.vision,move:g.move});
 const attempt=p.attempt;
 const repeat=shot&&p.putBack&&p.last?.t!==g.t&&p.savedAttempt!==attempt;
 if(repeat){state.stats.secondSaves[g.t]++;Rink.record('secondSave',{team:g.t,attempt})}
 const onGoal=shot||attempt!=null&&p.last?.t!==g.t&&p.savedAttempt!==attempt&&p.vy*d<0;
 if(onGoal&&(!attempt||p.savedAttempt!==attempt)){state.saves[g.t]++;p.savedAttempt=attempt;impact(.52)}
 if(match){
  g.sideLoad=Math.sign(g.vx*.025+offset);g.shooting=false;g.coolPush=0;g.plant=0;
  g.outletAt=null;g.transfer=null;g.choice=catchable?'hold':'save'
 }
 g.secondReach=0;g.lastTouch=state.age;g.cover=0;g.lunge=0;
 p.chip=null;p.shot=false;p.target=null;p.route=null;p.flight=0;p.trail.length=0;
 p.rebound=0;keys.queue=0;keys.followUp=0;keys.queuedAim=null;
 g.glove=.25;g.dive=.32;g.slide=Math.sign(offset);g.tx=g.x;g.ty=g.y;
 playSound('save');
 if(catchable){
  keys.crease=null;g.mode='hold';g.poke=0;g.hold=state.mode==='match'?.68:.85;
  state.stats.catches[g.t]++;p.frozen=g;
  p.contacts.clear();p.deflected=false;p.putBack=false;
  p.vx=p.vy=p.loose=0;p.last=null;p.attempt=null;p.bounce=null;p.lastShot='';p.origin=null;
  keys.held=false;g.vx*=.3;g.vy*=.3;
  feedback('Вратарь поймал шайбу');accent(repeat?'ВТОРОЙ СЕЙВ':g.t?'ВРАТАРЬ ПОЙМАЛ':'НАШ ВРАТАРЬ · ПАС',g.hold);
  return
 }
 // Нормаль к щитку отклоняется к краю. Скользящий бросок сохраняет
 // часть поперечной скорости. Щиток при смещении вратаря толкает шайбу.
 // При подготовленном контакте направляем шайбу в менее опасную
 // сторону за счёт разворота поверхности. Скорость по-прежнему даёт reflect.
 let dx=part==='poke'?Math.cos(g.pokeAngle??d*PI/2):offset*(part==='body'?.42:.76);
 if(match&&part!=='poke'&&!carrier&&p.vy*d<0){
  const control=g.vision==='screen'||g.recover>0||!g.seen?0:clamp(g.drop+.12,0,1)*(.5+.5*square);
  const rotate=(part==='body'?.33:.19)*control;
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
 Rink.contacts.note(part,v,g);
 p.lock=.047;p.loose=0;p.contacts.clear();p.deflected=true;
 g.recover=part==='poke'?.15:.255;g.mode=part==='poke'?'poke':'recovery';
 if(!onGoal)return;
 p.rebound=tune.reboundTime;p.attackSide=1-g.t;
 if(keys.crease?.id===attempt)keys.crease.until=state.age+.52;
 if(p.last)p.last.lock=Math.min(.058,p.last.lock);
 feedback('Отскок от щитка');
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
  if(m.down||m.stun||m.rush||m.block||(m.y-g.y)*d<31||dist(m,p)<49||dist(m,p)>490)continue;
  const route=Rink.passing.route(g,m,p);
  const q={x:route.tipX,y:route.tipY};
  if(Rink.passing.netBetween(p,q))continue;
  const {lane,space}=Rink.passing.corridor(g.t,p,q,dist(p,q)/route.speed);
  if(lane<=2||space<28)continue;
  const score=Math.min(70,space)+Math.min(40,lane)+.21*abs(m.x)-.14*dist(m,p);
  options.push({m,lane,space,score})
 }
 const best=options.sort((a,b)=>b.score-a.score||a.m.i-b.m.i)[0];
 // Быстро отдаём только при чистом приёме, иначе ждём до конца фиксации.
 if(g.hold>0&&(!best||best.space<52||best.lane<12||best.score<43))return;
 if(best){
  Rink.record('outlet',{team:g.t,number:best.m.number,quick:g.hold>0});
  actions.sendPass(g,best.m)
 }else{
  const room=sign=>Math.min(115,...rivals.filter(m=>!m.down).map(m=>Rink.gap(p,{x:p.x+sign*210,y:p.y+d*205},m)));
  const side=room(-d)>room(d)?-d:d;
  Object.assign(p,{frozen:null,vx:side*374,vy:d*358,lock:.09,last:g,loose:0});
  Rink.record('outlet',{team:g.t,number:null,quick:false});
  playSound('pass')
 }
 g.hold=0;g.outletAt=state.age;g.choice='outlet';
 // Пока шайба выходит из ловушки, она ещё пересекает границу щитка.
 g.lastTouch=state.age;g.recover=.11;g.mode='set';g.tx=0;g.ty=own(g.t)+d*15
}
Object.assign(Rink.goalies,{create,guard,forecast,blade,touch,stop,outlet});
})();
