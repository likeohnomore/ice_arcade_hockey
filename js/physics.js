// Борта, контакт игроков, свободная шайба, штанги, ворота и отскоки.
'use strict';
(() => {
const { B, G, H, M, N, R, abs, accent, actions, angle, clamp, clearKeys, cos, diff, dir, dist, dt, feedback, gap, hyp, impact, keys, match, mix, playSound, posts, say, sin, skating, speed, state, tune } = Rink;

const {bodyR,puckR,postR,netDepth,goalH,FT,goalEdge}=Rink.geo;
const air=Rink.flight;
const contacts=Rink.contacts;
function wall(s,r,e,quiet=false){
 const u=clamp(s.x,-B+R,B-R),v=clamp(s.y,R,H-R);
 let x=s.x-u,y=s.y-v,l=hyp(x,y);
 if(l<=R-r)return;
 x/=l;y/=l;s.x=u+x*(R-r);s.y=v+y*(R-r);
 if(!('vx'in s))return;
 const k=s.vx*x+s.vy*y;
 if(k>0&&s===state.p&&!s.holder){
  const before=speed(s);
  const glass=s.z>3.5*FT,top=(abs(s.y-M)>25*FT?11.5:8.5)*FT;
  if(s.z>top){
   const team=s.touchedBy?.t??s.last?.t??(s.y<M?0:1);
   const detail=s.deflected?'Вылет после рикошета':'Прямой вылет за стекло';
   Rink.record('out',{team,direct:!s.deflected,z:s.z,x:s.x,y:s.y});
   if(state.penaltyShot){Rink.penaltyShot.miss('Шайба за стеклом');return}
   if(state.rules){if(!Rink.penalties.out(team))Rink.official.airStop('out',team,detail);return}
   if(state.mode!=='match'){match.resetRound();feedback(detail);return}
  }
  contacts.reflect(s,'board',-x,-y);
  if(glass)s.vz*=.76;
  contacts.loose(s);s.deflected=true;s.shot=false;
  if(state.bank?.stage==='out')state.bank.stage='back';
  if(k>30)contacts.note(glass?'glass':'board',before);
  if(k>115)playSound(glass?'glass':'wall');
  if(k>480)impact(.38);
  return
 }
 if(k>0){if(s.rush>0)s.rush=0;
  s.vx-=x*k*(1+e);s.vy-=y*k*(1+e);
  if(!quiet&&k>210&&s.stick){s.impactTime=.17;skating.spray(s,6);playSound('boards');if(s===state.user)impact(.85)}}
}

function separate(s,x,y,d,e=.15){
 let dx=s.x-x,dy=s.y-y,l=hyp(dx,dy);
 if(l>=d)return false;
 if(l<.00001){dx=1;dy=0;l=1}
 let nx=dx/l,ny=dy/l;s.x=x+nx*d;s.y=y+ny*d;
 let k=nx*s.vx+ny*s.vy;
 if(k<0){s.vx-=(1+e)*nx*k;s.vy-=(1+e)*ny*k}return true
}

function netSolid(s,r){
 for(const sign of [1,-1]){
  const line=sign===1?G:H-G, y=(s.y-line)*sign;
  if(abs(s.x)>N+r||y>r||y< -netDepth-r)continue;
  if(s.rush>0)s.rush=0;
  const m=Math.min(N+r-abs(s.x),r-y,netDepth+r+y);
  if(m===r-y){s.y=line+r*sign;s.vy=sign*abs(s.vy)*.39}
  else if(m===netDepth+r+y){s.y=line-(netDepth+r)*sign;s.vy=-sign*abs(s.vy)*.4}
  else{s.x=(N+r)*Math.sign(s.x||1);s.vx*=-.48}
  if(s===state.p){contacts.loose(s);s.deflected=true;s.shot=false;playSound('wall')}
 }
}

function collide(){
 for(let i=0;i<state.men.length;i++){
  const a=state.men[i];
  for(let j=i+1;j<state.men.length;j++){
   const b=state.men[j];let l=dist(a,b);if(l>=bodyR*2)continue;
   const nx=l?(b.x-a.x)/l:1,ny=l?(b.y-a.y)/l:0,delta=(bodyR*2-l)*.501;
   // Свои уступают траекторию игроку с шайбой и управляемому хоккеисту.
   const priority=m=>m===state.p.holder||m===state.p.target||m===state.user&&!state.aiOnly;
   let share=a.t!==b.t||priority(a)===priority(b)?1:priority(a)?.12:1.88;
   if(a.t!==b.t){
    if(state.rules?.delay){
     const challenger=state.p.holder===b?a:state.p.holder===a?b:null;
     if(challenger&&(challenger.rush>0||challenger.poke>0)&&challenger.t===state.rules.delay.team&&
      Rink.official.touch(challenger,'pressure'))return
    }
    const inside=Rink.crease.box(a,b,l);
    if(inside)share=inside===a?.6:1.4;
    Rink.shoulder.resolve(a,b,l);
    if(state.phase==='whistle')return
   }
   a.x-=nx*delta*share;a.y-=ny*delta*share;b.x+=nx*delta*(2-share);b.y+=ny*delta*(2-share);
   if(a.t!==b.t)continue;
   const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
   if(closing<=0)continue;
   if(closing>tune.hitClosing)a.rush=b.rush=0;
   const jolt=closing*.54;
   a.vx-=nx*jolt*share;a.vy-=ny*jolt*share;b.vx+=nx*jolt*(2-share);b.vy+=ny*jolt*(2-share);
  }
  for(const g of state.keepers)if(separate(a,g.x,g.y,bodyR+8))a.rush=0;
  wall(a,bodyR,.07);netSolid(a,bodyR);skating.stickPos(a);contacts.lift(a)
 }
}

function battle(){
 if(state.p.holder){
  let h=state.p.holder,k=h.stick,oldX=state.p.x,oldY=state.p.y;
  const factor=1-Math.exp(-dt*62);
  state.p.x=mix(state.p.x,k.x,factor);state.p.y=mix(state.p.y,k.y,factor);state.p.vx=h.vx;state.p.vy=h.vy;
  wall(state.p,puckR,.17);
  if(state.rules&&Rink.official.segment(oldX,oldY))return;
  for(const s of state.men){
   if(s===state.pin?.d||s.t===h.t||s.down>0||s.stun>0||s.cool>.01&&s.poke<=0)continue;
   // Шайба на крюке. Само пересечение коньком не считается отбором.
   if(s.poke<=0)continue;
   const reach=Rink.dekes.sweep(s,state.p,oldX,oldY);
   const protection=1+((h.skill?.catch??1)-1)*(h.deke?.65:.35);
   if(reach<9*(s.skill?.poke??1)/protection&&abs(diff(s.pokeAngle??s.face,angle(s,state.p)))<.9&&gap(s,state.p,h)>7){
    if(state.rules&&Rink.official.touch(s,'poke'))return;
    Rink.record('pokeSteal',{team:s.t,number:s.number,target:h.number,x:state.p.x,y:state.p.y,move:h.movePuck?.id});
    state.stats.steals[s.t]++;actions.release(h,cos(s.pokeAngle??s.face)*181+h.vx*.32,sin(s.pokeAngle??s.face)*181+h.vy*.32,.38);
    if(s===state.user&&!state.aiOnly){accent('ОТБОР',.5);impact(.34)}
    s.poke=0;s.cool=1.08;s.lock=.062;playSound('pass');return
   }
  }
  for(const g of state.keepers){
   const part=Rink.goalies.touch(g,state.p);
   if(part){Rink.goalies.stop(g,part);return}
  }
  if(!state.rules&&air.crossed(state.p,oldX,oldY,0))return;
  if(h.intent&&(h.intent.left-=dt)<=0){
   const x=state.p.x,y=state.p.y;state.p.x=k.x;state.p.y=k.y;
   if(oldY>=G&&oldY<=H-G)state.p.y=clamp(state.p.y,G,H-G);
   if(state.rules?Rink.official.segment(x,y,1,1):air.crossed(state.p,x,y,0))return;
   actions.fire(h)}
  return
 }
 puckStep()
}

function goalFor(t,lineX=state.p.x,lineZ=state.p.z){
 if(state.rules&&!Rink.official.allowGoal(t))return;
 Rink.boards.finish('goal');
 if(state.p.holder)state.p.holder.shield=state.p.holder.shelter=0;
 if(state.mode!=='match'&&!state.creaseDrill&&!state.airDrill&&t===1){match.resetRound();return}
 const empty=!!(state.bench&&!state.penaltyShot&&!Rink.bench.goalie(1-t));
 if(empty)state.stats.emptyGoals[t]++;
 Rink.tape.score(t,lineX,lineZ);
 Rink.bench.stop('goal',null);
 Rink.hooks.logGoal?.(t,empty,lineX,lineZ);
 Rink.record('goal',{team:t,empty,z:state.p.z,attempt:state.p.attempt,last:state.p.last?.number||null,x:state.p.x,y:state.p.y});
 state.score[t]++;state.phase='goal';state.stageTime=tune.goalPause;state.goalTeam=t;
 state.scorer=state.p.last?.t===t?state.p.last:null;
 if(state.scorer&&!state.p.holder&&state.p.putBack)state.stats.followGoals[t]++;
 state.goalLabel=state.scorer?.number?'№ '+state.scorer.number+'   ·   '+(state.p.holder?'ПРОХОД':state.p.putBack?'ДОБИВАНИЕ':state.p.deflected?'РИКОШЕТ':state.p.lastShot||'ГОЛ'):
  state.p.holder&&state.p.holder.t!==t?'АВТОГОЛ':'ШАЙБА В ВОРОТАХ';
 if(empty)state.goalLabel+=' · В ПУСТЫЕ ВОРОТА';
 if(state.penaltyShot)state.goalLabel='ШТРАФНОЙ БРОСОК · №'+state.penaltyShot.u.number;
 state.flash=.48;impact(1.4);
 // Сетка гасит скорость даже после резкого рикошета вниз от планки.
 state.p.vz=clamp(state.p.vz,-62,0);state.p.vx=state.p.vy=0;state.p.holder=null;state.p.target=null;state.p.shot=false;
 if(!state.airDrill)state.p.trail.length=0;
 for(const s of state.men){s.intent=null;s.challenge=null;s.poke=s.rush=0}
 state.eventUntil=0;
 say(t===0?'ГОЛ!':'ГОЛ СОПЕРНИКА',state.mode==='match'?state.goalLabel:'Ещё одна попытка',tune.goalPause-.15);
 clearKeys();Rink.post.start('goal');playSound('goal')
}

// Для тонкой круглой стойки находим точное первое касание на отрезке.
// Проекция изнутри круга давала разные рикошеты при разных скоростях.
function frame(p,x0,y0,z0,part){
 if(Math.min(z0,p.z)>goalH+2*postR)return;
 const r=postR+puckR,dx=p.x-x0,dy=p.y-y0;
 if(abs(abs(p.x)-N)>r+abs(dx)||Math.min(abs(p.y-G),abs(p.y-H+G))>r+abs(dy))return;
 for(const pt of posts){
  const x=x0-pt.x,y=y0-pt.y,d2=dx*dx+dy*dy;
  const c=x*x+y*y-r*r,b=x*dx+y*dy,disc=b*b-d2*c;
  if(b>=0||disc<0||!d2)continue;
  const t=Math.max(0,(-b-Math.sqrt(disc))/d2);
  if(t>1||z0+(p.z-z0)*t>goalH+2*postR)continue;
  const len=hyp(x+dx*t,y+dy*t);
  if(!len)continue;
  const before=speed(p),nx=(x+dx*t)/len,ny=(y+dy*t)/len;
  if(!contacts.reflect(p,'post',nx,ny))continue;
  if(state.rules)Rink.official.cancelIce('штанга');
  p.x=pt.x+nx*(r+.001);p.y=pt.y+ny*(r+.001);
  contacts.loose(p);p.deflected=true;
  if(p.last&&p.vy*dir(p.last.t)<=0)p.shot=false;
  contacts.note('post',before);
  Rink.record('post',{attempt:p.attempt,x:pt.x,y:pt.y});
  feedback('Штанга');impact(1.28);accent('ШТАНГА',.55);playSound('post');
  p.x+=p.vx*part*(1-t);p.y+=p.vy*part*(1-t);return
 }
}
function puckStep(){
 const p=state.p;
 p.lock-=dt;p.loose+=dt;p.flight-=dt;
 if(p.target&&(p.flight<=0||p.target.down>0||p.target.stun>0))contacts.loose(p);
 if(p.bounce&&state.age-p.bounce.at>.155){p.bounce=null;if(!p.shot&&!p.target)p.trail.length=0}
 if((p.z||p.shot||p.target||p.bounce||p.chip||p.thread)&&state.age-(p.trail.at(-1)?.time??-1)>.014){
  p.trail.push({x:p.x,y:p.y,z:p.z,time:state.age});if(p.trail.length>8)p.trail.shift()
 }
 const near=state.penaltyShot?[]:contacts.nearby(p);
 // Даже при встречном движении за подшаг проходим не больше радиуса шайбы.
 const steps=Math.max(1,Math.ceil((Math.max(speed(p),2*abs(p.vz))+(near.length?tune.checkSpeed:0))*dt/puckR));
 const part=dt/steps;
 for(let step=0;step<steps;step++){
  const oldX=p.x,old=p.y,z=p.z;p.x+=p.vx*part;p.y+=p.vy*part;
  air.step(p,part);
  if(!air.bar(p,oldX,old,z,part))frame(p,oldX,old,z,part);
  if(state.rules?Rink.official.segment(oldX,old,step/steps,(step+1)/steps,z):air.crossed(p,oldX,old,z))return;
  for(const g of state.keepers){
   const which=Rink.goalies.touch(g,p);
   if(which){Rink.goalies.stop(g,which);return}
  }
  // Открытый створ до задней кромки линии. Над крышей можно пролететь.
  if((abs(p.x)>N||old<G-goalEdge||old>H-G+goalEdge)&&!air.overNet(p,z))netSolid(p,puckR);
  wall(p,puckR,.82);
  if(state.phase!=='live'||state.p!==p)return;
  if(!near.length)continue;
  const v=speed(p),remaining=(steps-1-step)*part;
  let closest=null,best=Infinity;
  for(const {s,shapes} of near){
   const tip=dist(s.stick,p),body=dist(s,p);
   // Для быстрой прокидки нет пассивного подбора через ноги.
   // У вытянутой клюшки остаются и перехват, и возможность рикошета.
   const threaded=p.thread&&!p.deflected&&s===p.thread.f&&v>153;
   const pending=p.thread&&!p.deflected&&s===p.thread.owner&&
    (p.x-p.thread.f.x)*cos(p.thread.a)+(p.y-p.thread.f.y)*sin(p.thread.a)<7;
   const mayTake=!s.changing&&!(s.bladeZ>.5)&&p.z<=air.bladeTop&&!(p.vz>0&&p.z>.05)&&!pending&&(!threaded||s.poke>0)&&s.block<=.08&&p.lock<=0&&s.down<=0&&s.stun<=0&&s.lock<=0&&!((p.shot||p.deflected&&p.attempt!=null)&&v>335);
   if(mayTake){
    const reach=s===p.target?12*(s.skill?.catch??1):11;
    const fast=p.target&&p.target.t!==s.t&&v>382&&s.poke<=0;
    const same=p.target&&s.t===p.target.t&&s!==p.target&&v>240;
    // Подготовленный приём и чистый перехват. Встречный быстрый пас
    // отскакивает от неподготовленного крюка, если шайбу не успели смягчить.
    const facing=cos(s.face)*(p.vx-s.vx)+sin(s.face)*(p.vy-s.vy);
    const ready=!fast||facing<-v*.45;
    if(!same&&((tip<(fast?7*(s.skill?.poke??1):reach)&&ready)||body<9&&v<153)){
     const value=Math.min(tip,body+5);if(value<best){best=value;closest=s}
     continue
    }
   }
   // Пауза приёма после выпуска не отключает блоки ближнего защитника.
   if(contacts.equipment(p,s,shapes,remaining)){closest=null;break}
  }
  if(state.phase==='whistle')return;
  if(closest){actions.take(closest);return}
 }
 if(p.z>0)return;
 const v=speed(p),f=v?Math.max(0,1-(37+.28*v)*dt/v):0;
 p.vx*=f;p.vy*=f;if(speed(p)<335)p.shot=false;
}

Object.assign(Rink.physics, { wall, separate, netSolid, collide, battle, goalFor, puckStep });
})();
