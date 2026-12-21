// Решение вратаря, перемещение и контакт — три независимых этапа.
'use strict';
(() => {
const {state,keys,dir,own,angle,turn,clamp,mix,approach,dt,N,PI,dist,abs,hyp,speed,
       playSound,accent,feedback,impact,actions,tune}=Rink;
function create(t){
 const y=own(t)+dir(t)*14;
 return {keeper:true,t,x:0,y,vx:0,vy:0,tx:0,ty:y,read:0,dive:0,glove:0,slide:0,
  drop:0,secondReach:0,reach:0,lean:0,glance:dir(t)*PI/2,mode:'set',poke:0,readyAt:0,
  cover:0,shot:null,plant:0,lunge:0,recover:0,hold:0,lastTouch:-1}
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
 const catchable=!carrier&&part!=='poke'&&g.recover<=0&&
  abs(p.vx)<=threshold&&abs(p.vy)<=threshold&&(abs(offset)<.66||v<285);
 if(carrier)actions.release(carrier,0,0,.32);
 Rink.record('keeper',{team:g.t,part,attempt:p.attempt,shot,catchable});
 const attempt=p.attempt;
 const repeat=shot&&p.putBack&&p.last?.t!==g.t&&p.savedAttempt!==attempt;
 if(repeat){state.stats.secondSaves[g.t]++;Rink.record('secondSave',{team:g.t,attempt})}
 const onGoal=shot||attempt!=null&&p.last?.t!==g.t&&p.savedAttempt!==attempt&&p.vy*d<0;
 if(onGoal&&(!attempt||p.savedAttempt!==attempt)){state.saves[g.t]++;p.savedAttempt=attempt;impact(.52)}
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
 const dx=part==='poke'?Math.cos(g.pokeAngle??d*PI/2):offset*(part==='body'?.42:.76);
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
 if(g.hold>0)return;
 if(state.mode!=='match'){
  Rink.match.resetRound();feedback('Шайба в ловушке · новая атака');return
 }
 const mates=state.lines[g.t].all.filter(m=>m.down<=0&&m.stun<=0&&(m.y-g.y)*d>30&&dist(m,g)>50);
 const rating=m=>{
  const nearest=Math.min(110,...state.lines[g.t].rivals.map(o=>dist(o,m)));
  return (actions.laneClear(g,m)?200:0)+nearest+.36*abs(m.x)-.24*dist(m,g)
 };
 const best=mates.sort((a,b)=>rating(b)-rating(a))[0];
 if(best&&actions.laneClear(g,best))actions.sendPass(g,best);
 else{
  // Под давлением безопаснее направить шайбу вдоль свободного борта.
  const side=best?Math.sign(best.x||d):d;
  Object.assign(p,{frozen:null,vx:side*374,vy:d*358,lock:.09,last:g,loose:0});
  playSound('pass')
 }
 // Пока шайба выходит из ловушки, она ещё пересекает границу щитка.
 g.lastTouch=state.age;g.recover=.11;g.mode='set';g.tx=0;g.ty=own(g.t)+d*15
}
Object.assign(Rink.goalies,{create,guard,forecast,blade,touch,stop,outlet});
})();
