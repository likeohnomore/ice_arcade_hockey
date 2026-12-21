// Действия полевых игроков с шайбой и без неё.
'use strict';
(() => {
const { B, G, H, N, abs, actions, angle, approach, clamp, diff, dir, dist, dt, gap, goal, hyp, mix, opp, own, skating, speed, state, turn } = Rink;

function ai(s){
 let t=s.t,d=dir(t),k=opp(t),h=state.p.holder,distGoal=(k-s.y)*d,tx=0,ty=0,focus=null,fast=false;
 const line=Rink.state.lines[t],mates=line.all,others=line.rivals.filter(f=>f.down<=0);
 const rookie=t===1&&!state.aiOnly&&state.difficulty==='rookie';
 // Перед силовым защитник опускает плечо. Пас или уход в сторону срывает замысел.
 if(s.challenge){
  const plan=s.challenge;
  if(plan.carrier!==h||s.stun>0||s.down>0||s.cool>0)s.challenge=null;
  else if(state.age>=plan.at){
   s.challenge=null;
   if(dist(s,h)<79&&abs(diff(plan.angle,angle(s,h)))<.52)actions.check(s,plan.angle);
   else s.cool=.24;
  }
 }
 if(h===s){
  let lane=Math.sign(s.x||s.side),g=state.keepers.find(g=>g.t!==s.t);
  let threat=others.sort((a,b)=>dist(a,s)-dist(b,s))[0],pressure=threat&&dist(threat,s)<105;
  tx=lane*clamp((distGoal-95)*.32,14,86);ty=k-d*89;
  if(pressure&&distGoal>222){
   if(!s.escape||state.age>s.escape.until)s.escape={x:clamp(s.x+(threat.x+threat.vx*.12>s.x?-116:116),-178,178),until:state.age+.33};
   tx=s.escape.x
  }
  fast=distGoal>310&&!pressure;
  if(distGoal<75){tx=s.x*.45;ty=k-d*150}
  if(distGoal<5||abs(s.x)>169&&distGoal<186){tx=119*lane;ty=k-d*201}
  if(s.think<=0&&s.aiDelay<=0&&!s.intent){
   s.think=.118;
   const laneOpen=!others.some(o=>gap(s,goal(t),o)<10);
   let candidate=null,best=-1e9;
   for(const f of mates){
    if(f===s||f.down>0||f.stun>0||f.rush>0||dist(s,f)<65||dist(s,f)>345||dist(f,goal(t))<48)continue;
    const gain=dist(s,goal(t))-dist(f,goal(t));
    const blocked=!actions.laneClear(s,f);
    if(blocked)continue;
    const space=Math.min(100,...others.map(o=>dist(o,f)));
    const run=state.run?.runner===f&&f.vy*d>63&&gain>5;
    const cross=Math.sign(f.x)!==lane&&distGoal<245&&g&&abs(g.x-f.x)>66;
    const val=gain+(pressure?51:0)+(cross?73:0)+(run?45:0)+
     clamp(space-48,-45,35)*.86-(space<39?95:0);
    if(val>best){best=val;candidate=f}
   }
   if(s.secondChance>state.age&&distGoal>15&&hyp(s.x,distGoal)<193&&g){
    // Из-под защитника и в развороте сложнее попасть под штангу.
    const turnCost=clamp(abs(diff(angle(s,goal(t)),s.face))/1.6,0,1);
    const crowded=threat?clamp((58-dist(threat,s))/36,0,1):0;
    const corner=14-1.6*turnCost-3.2*crowded;
    const x=(g.x>0?-1:1)*corner;
    const covered=others.some(o=>gap(state.p,{x,y:k},o)<Rink.geo.bodyR);
    if(covered&&candidate&&best>30)actions.arm(s,'pass',0,candidate);
    else actions.arm(s,'shot',.48-.14*turnCost,null,false,x)
   }
   // Не отказываемся от открытого броска с пятака ради очередной стенки.
   else if(candidate&&best>30&&!(laneOpen&&distGoal>36&&distGoal<127&&abs(s.x)<71)&&
    (pressure||!laneOpen||distGoal>245||abs(s.x)>99||best>93)&&
    state.age-state.p.lastPass>((candidate===state.run?.runner) ? .32 : .47))actions.arm(s,'pass',0,candidate);
   else if(g&&distGoal>36&&hyp(s.x,distGoal)<209&&(laneOpen||distGoal<145)&&abs(s.x)<143){
    let target=(g.x>0?-1:1)*(13+2.4*Math.sin(s.number+state.age*7));
    actions.arm(s,'shot',clamp(distGoal/300,.22,.85),null,false,target)
   }
  }
 }else if(state.p.target===s&&state.p.flight>0){
  // Направление пасующего само по себе не уводит партнёра с траектории шайбы.
  const goal=state.p.route;
  if(goal){
   tx=goal.x;ty=goal.y;
   if(goal.input&&s===state.user&&steerReceiver(s,goal.input)){
    // Сдвигаем только точку катания, максимум на два фута. Полёт шайбы независим.
    tx+=12*Rink.keys.x;ty+=12*Rink.keys.y
   }
  }
  else {tx=s.x;ty=s.y}
  focus=state.p;
 }else if(state.p.frozen){
  if(state.p.frozen.t===t){
   tx=s.outletSide*163;
   ty=own(t)+d*(s.outletSide?166:333);fast=true
  }else{
   tx=(s.i-1)*126*d;ty=k-d*(s.i===1?305:224)
  }
  focus=state.p
 }else if(line.owner&&line.owner.t===t){
  ({x:tx,y:ty,fast}=Rink.tactics.support(s,line));focus=state.p
 }else{
  const open=!h,main=s===line.pressure;
  if(s.role==='rebound'&&open){
   tx=state.p.x>0?-49:49;ty=k-d*78;fast=true;focus=state.p
  }else if(main){
   if(open){
    const eta=clamp(dist(s,state.p)/450,.02,state.p.rebound>0?.19:.33);
    tx=state.p.x+state.p.vx*eta;ty=state.p.y+state.p.vy*eta;fast=state.p.rebound>0||dist(s,state.p)>75
   }else{
    const deep=(state.p.y-own(t))*d;
    tx=state.p.x+state.p.vx*.094;ty=state.p.y+state.p.vy*.094-d*clamp(deep*.12,13,39);
    if(deep<0){
     const behind=(s.y-own(t))*d<0;
     tx=behind?state.p.x:Math.sign(state.p.x||s.x||1)*94;
     ty=own(t)+d*(behind?-32:-23)
    }
    if(state.mode==='pair'&&deep>160){tx=mix(tx*.65,h.x*.72,clamp((338-deep)/108,0,1));ty=own(t)+d*clamp(deep*.62,62,186)}
    // У новичка защитник сначала отступает к воротам и держит дистанцию.
    // На пятаке, при свободной шайбе и у вратаря правила остаются общими.
    const regroup=rookie&&deep>115&&state.age-(state.p.controlAt??-1)<.51;
    if(regroup){
     const position=(s.y-own(t))*d;
     tx=state.p.x*.52;
     ty=own(t)+d*clamp(deep-113,76,Math.max(76,position))
    }
    if(!regroup&&s.think<=0&&s.cool<=0&&s.poke<=0){
     s.think=(rookie ? .37 : .252)+s.i*.03;
     const facing=abs(diff(s.face,angle(s,state.p))),l=dist(s,state.p),lane=gap(s,state.p,h);
     if(l<34&&l>12&&lane>10&&facing<1.16)actions.jab(s);
     else if(state.mode==='match'&&speed(s)>(rookie?135:107)&&dist(s,h)>54&&dist(s,h)<(rookie?88:107)&&
       abs(diff(s.face,angle(s,h)))<(rookie ? .47 : .72)&&(lane<21||abs(h.x)>112)&&!h.intent){
      s.challenge={carrier:h,at:state.age+(rookie ? .19 : .125),angle:angle(s,h)}
     }
    }
   }
   focus=state.p
  }else{
   ({x:tx,y:ty,fast}=Rink.tactics.defend(s,line));
   focus=state.p
  }
 }
 tx=clamp(tx,-B+20,B-20);ty=clamp(ty,22,H-22);
 // Обход сетки и свободное место между партнёрами
 for(const y of [G,H-G]){
  if((s.y-y)*(ty-y)<0&&abs(s.x)<42&&abs(tx)<50)tx=(s.x<0?-1:1)*52;
 }
 let dx=tx-s.x,dy=ty-s.y;
 if(h!==s&&state.p.target!==s)[dx,dy]=Rink.tactics.yieldLane(s,line,dx,dy);
 const mag=hyp(dx,dy),receiving=state.p.target===s;
 const scale=mag<6?0:(fast?.96:.95)/Math.max(receiving?57:47,mag);
 skating.move(s,dx*scale,dy*scale,fast,focus,mag<12&&speed(s)>36&&s!==h);
 if(receiving&&state.p.route?.input?.active&&state.events){
  Rink.record('receiverPath',{number:s.number,x:s.x,y:s.y})
 }
}

function steerReceiver(s,input){
 // Сравниваем экранный ввод, чтобы поворот ТВ-камеры не считался командой.
 const k=Rink.keys,x=k.screenX??k.x,y=k.screenY??k.y,m=hyp(x,y);
 if(m<.13){input.released=true;return false}
 if(m<.26)return false;
 const old=hyp(input.x,input.y);
 if(!input.active){
  if(!input.released&&old>=.26&&x*input.x+y*input.y>=.9063*m*old)return false;
  input.active=true;
  Rink.record('receiverInput',{number:s.number,x,y})
 }
 return true
}

Object.assign(Rink.teams,{ai});
})();
