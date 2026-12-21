// Борта, контакт игроков, свободная шайба, штанги, ворота и отскоки.
'use strict';
(() => {
const { B, G, H, M, N, R, abs, accent, actions, angle, clamp, clearKeys, cos, diff, dir, dist, dt, feedback, gap, hyp, impact, keys, match, mix, playSound, posts, say, sin, skating, speed, state, tune } = Rink;

const {bodyR,puckR,postR,netDepth}=Rink.geo;
const open=N-postR-puckR;
function wall(s,r,e){
 const u=clamp(s.x,-B+R,B-R),v=clamp(s.y,R,H-R);
 let x=s.x-u,y=s.y-v,l=hyp(x,y);
 if(l<=R-r)return;
 x/=l;y/=l;s.x=u+x*(R-r);s.y=v+y*(R-r);
 if(!('vx'in s))return;
 const k=s.vx*x+s.vy*y;
 if(k>0){s.vx-=x*k*(1+e);s.vy-=y*k*(1+e);if(k>150&&s===state.p){playSound('wall');state.p.target=null;if(k>480)impact(.38)}
  if(k>210&&s.stick){s.impactTime=.17;skating.spray(s,6);playSound('boards');if(s===state.user)impact(.85)}}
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
  const m=Math.min(N+r-abs(s.x),r-y,netDepth+r+y);
  if(m===r-y){s.y=line+r*sign;s.vy=sign*abs(s.vy)*.39}
  else if(m===netDepth+r+y){s.y=line-(netDepth+r)*sign;s.vy=-sign*abs(s.vy)*.4}
  else{s.x=(N+r)*Math.sign(s.x||1);s.vx*=-.48}
  if(s===state.p)playSound('wall')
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
   const share=a.t!==b.t||priority(a)===priority(b)?1:priority(a)?.12:1.88;
   a.x-=nx*delta*share;a.y-=ny*delta*share;b.x+=nx*delta*(2-share);b.y+=ny*delta*(2-share);
   const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
   if(closing<=0)continue;
   let jolt=closing*.54;
   a.vx-=nx*jolt*share;a.vy-=ny*jolt*share;b.vx+=nx*jolt*(2-share);b.vy+=ny*jolt*(2-share);
   if(a.t===b.t||a.down>0||b.down>0)continue;
   const hit=a.rush>0?a:b.rush>0?b:null;
   if(hit&&closing>tune.hitClosing){
    const v=hit===a?b:a;v.down=closing>240?.72:0;v.stun=closing>240?.72:.26;
    hit.rush=0;v.impactTime=.3;impact(1.65);v.intent=null;v.poke=0;v.challenge=null;state.stats.hits[hit.t]++;skating.spray(v,11);playSound('hit');
    if(hit===state.user&&!state.aiOnly)accent('СИЛОВОЙ',.56);
    if(state.p.holder===v)actions.release(v,v.vx*1.1,v.vy*1.1,.42)
   }else if(closing>180){skating.spray(a,4);playSound('nudge')}
  }
  for(const g of state.keepers)separate(a,g.x,g.y,bodyR+8);
  wall(a,bodyR,.07);netSolid(a,bodyR);skating.stickPos(a)
 }
}

function battle(){
 if(state.p.holder){
  let h=state.p.holder,k=h.stick,oldY=state.p.y;
  const factor=1-Math.exp(-dt*62);
  state.p.x=mix(state.p.x,k.x,factor);state.p.y=mix(state.p.y,k.y,factor);state.p.vx=h.vx;state.p.vy=h.vy;
  wall(state.p,puckR,.17);
  for(const s of state.men){
   if(s.t===h.t||s.down>0||s.stun>0||s.cool>.01&&s.poke<=0)continue;
   let reach=dist(s.stick,state.p),body=dist(s,state.p);
   if(s.poke>0&&reach<9&&abs(diff(s.face,angle(s,state.p)))<.9&&gap(s,state.p,h)>7){
    state.stats.steals[s.t]++;actions.release(h,cos(s.face)*181+h.vx*.32,sin(s.face)*181+h.vy*.32,.38);
    if(s===state.user&&!state.aiOnly){accent('ОТБОР',.5);impact(.34)}
    s.poke=0;s.cool=1.08;s.lock=.062;playSound('pass');return
   }
   if(body<6.9&&hyp(s.vx-h.vx,s.vy-h.vy)>79){
    actions.release(h,(state.p.x-s.x)*8+s.vx*.5,(state.p.y-s.y)*8+s.vy*.5,.21);playSound('nudge');return
   }
  }
  for(const g of state.keepers){
   const part=Rink.goalies.touch(g,state.p);
   if(part){Rink.goalies.stop(g,part);return}
  }
  if(abs(state.p.x)<open&&((oldY>=G&&state.p.y<G)||(oldY<=H-G&&state.p.y>H-G))){
   feedback('Завёз шайбу за линию');goalFor(state.p.y<M?0:1);return
  }
  if(h.intent&&(h.intent.left-=dt)<=0){state.p.x=k.x;state.p.y=k.y;
   if(oldY>=G&&oldY<=H-G)state.p.y=clamp(state.p.y,G,H-G);
   actions.fire(h)}
  return
 }
 puckStep()
}

function goalFor(t){
 if(state.mode!=='match'&&t===1){match.resetRound();return}
 Rink.record('goal',{team:t,attempt:state.p.attempt,last:state.p.last?.number||null,x:state.p.x,y:state.p.y});
 state.score[t]++;state.phase='goal';state.stageTime=tune.goalPause;state.goalTeam=t;
 state.scorer=state.p.last?.t===t?state.p.last:null;
 if(state.scorer&&!state.p.holder&&state.p.lastShot==='ДОБИВАНИЕ')state.stats.followGoals[t]++;
 state.goalLabel=state.scorer?.number?'№ '+state.scorer.number+'   ·   '+(state.p.holder?'ПРОХОД':state.p.lastShot||'ГОЛ'):
  state.p.holder&&state.p.holder.t!==t?'АВТОГОЛ':'ШАЙБА В ВОРОТАХ';
 state.flash=.48;impact(1.4);
 state.p.vx=state.p.vy=0;state.p.holder=null;state.p.target=null;state.p.shot=false;state.p.trail.length=0;
 for(const s of state.men){s.intent=null;s.challenge=null;s.poke=s.rush=0}
 state.eventUntil=0;
 say(t===0?'ГОЛ!':'ГОЛ СОПЕРНИКА',state.mode==='match'?state.goalLabel:'Ещё одна попытка',tune.goalPause-.15);
 clearKeys();playSound('goal')
}

function puckStep(){
 state.p.lock-=dt;state.p.hit-=dt;state.p.loose+=dt;state.p.flight-=dt;
 if(state.p.flight<=0||state.p.target?.down>0||state.p.target?.stun>0)state.p.target=null;
 if((state.p.shot||state.p.target)&&state.age-(state.p.trail.at(-1)?.time??-1)>.014){state.p.trail.push({x:state.p.x,y:state.p.y,time:state.age});if(state.p.trail.length>8)state.p.trail.shift()}
 // Не более радиуса шайбы за одно смещение шайбы.
 const steps=Math.max(1,Math.ceil(speed(state.p)*dt/puckR));
 for(let step=0;step<steps;step++){
  let old=state.p.y;state.p.x+=state.p.vx*dt/steps;state.p.y+=state.p.vy*dt/steps;
  for(let pt of posts)if(separate(state.p,pt.x,pt.y,postR+puckR,.76)){
   Rink.record('post',{attempt:state.p.attempt,x:pt.x,y:pt.y});
   state.p.target=null;feedback('Штанга');impact(1.28);accent('ШТАНГА',.55);playSound('post')
  }
  for(const g of state.keepers){
   const part=Rink.goalies.touch(g,state.p);
   if(part){Rink.goalies.stop(g,part);return}
  }
  if(abs(state.p.x)<open&&((old>=G&&state.p.y<G)||(old<=H-G&&state.p.y>H-G))){goalFor(state.p.y<M?0:1);return}
  if(abs(state.p.x)>open||old<G||old>H-G)netSolid(state.p,puckR);
  wall(state.p,puckR,.82);
  if(state.p.lock>0)continue;
  const v=speed(state.p);let closest=null,best=1e5;
  for(const s of state.men){
   if(s.down>0||s.stun>0||s.lock>0)continue;
   let tip=dist(s.stick,state.p),body=dist(s,state.p);
   if(state.p.shot&&v>335){
    if(body<bodyR+puckR||tip<5){
     const x=body<bodyR+puckR?s:s.stick;
     separate(state.p,x.x,x.y,body<bodyR+puckR?bodyR+puckR+.2:5.2,.36);
     state.p.vx*=.55;state.p.vy*=.55;state.p.shot=false;state.p.lock=.055;state.p.trail.length=0;Rink.record('block',{attempt:state.p.attempt,team:s.t,number:s.number});if(state.p.last?.t!==s.t)state.stats.blocks[s.t]++;feedback('Бросок заблокирован');playSound('nudge');return
    }
   }else{
    const follow=state.p.rebound>0&&s.t===state.p.attackSide;
    const reach=s===state.p.target?12:follow&&s===state.user&&keys.followUp>0?16:follow?13:11;
    const fastInterception=state.p.target&&state.p.target.t!==s.t&&v>382&&s.poke<=0;
    if(tip<(fastInterception?9:reach)||body<9&&v<153){
     if(state.p.target&&s.t===state.p.target.t&&s!==state.p.target&&v>240)continue;
     const value=Math.min(tip,body+5);if(value<best){best=value;closest=s}
    }else if(body<bodyR+puckR&&state.p.hit<=0&&state.p.target?.t!==s.t){
     Rink.record('touch',{attempt:state.p.attempt,team:s.t,number:s.number});
     separate(state.p,s.x,s.y,bodyR+puckR,.36);state.p.hit=.064;state.p.target=null;playSound('nudge')
    }
   }
  }
  if(closest){actions.take(closest);return}
 }
 const v=speed(state.p),f=v?Math.max(0,1-(37+.28*v)*dt/v):0;
 state.p.vx*=f;state.p.vy*=f;if(speed(state.p)<335)state.p.shot=false;
}

Object.assign(Rink.physics, { wall, separate, netSolid, collide, battle, goalFor, puckStep });
})();
