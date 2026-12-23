// Действия полевых игроков с шайбой и без неё.
'use strict';
(() => {
const { B, G, H, N, sin, cos, abs, actions, angle, approach, clamp, diff, dir, dist, dt, gap, goal, hyp, mix, opp, own, skating, speed, state, turn } = Rink;

// Для обеих команд рассчитываем точку встречи до шага катания первого игрока.
// Иначе синие получают уже сдвинутые координаты красных.
function challenge(s){
 // Перед силовым защитник опускает плечо. Пас или уход в сторону срывает замысел.
 if(s.challenge){
  const h=state.p.holder,rookie=Rink.tactics.rookie(s.t);
  const plan=s.challenge;
  if(plan.carrier!==h||s.stun>0||s.down>0||s.cool>0)s.challenge=null;
  else if(state.age>=plan.at){
   s.challenge=null;
   // Оставляем видимый замах. Защитник может немного уточнить точку встречи
   // до толчка, но не развернуться за финтом и не броситься через партнёра.
   const intercept=Rink.discipline.finish(s,h,plan);
   if(intercept!==null){
    const limit=rookie?.12:.29;
    actions.check(s,plan.angle+clamp(diff(intercept,plan.angle),-limit,limit))
   }
   else s.cool=.24;
  }
 }
}

// Первый прессингующий видит остановку. Цель в открытой позиции — рабочая
// дистанция клюшки. Если шайбу закрыли спиной, заходим с боковой стороны.
function closeDown(s,h,rookie){
 const p=state.p,r=dist(s,p)||1,a=angle(h,s),u=angle(h,p);
 const lane=gap(s,p,h),edge=Rink.boards.edge(h);
 // На короткой дистанции не проталкиваем соперника по льду.
 // Только открытая шайба и явное движение крюком дают попытку отбора.
 if(r<27&&lane>7.5&&s.think<=0&&s.cool<=0&&!s.poke&&abs(diff(s.face,angle(s,p)))<.8&&Rink.discipline.safePoke(s,h)){
  actions.jab(s);s.think=rookie?.73:.51
 }
 const toWall=edge.gap<9&&!h.pinWait&&!s.pinWait;
 if(toWall){
  // Сначала заезжаем со льда. Погоня вдоль стенки толкает соперника
  // по касательной и не даёт прижать его к борту.
  const along=(s.y-h.y)*edge.x-(s.x-h.x)*edge.y;
  if(abs(along)>11)return {x:h.x-edge.x*23,y:h.y-edge.y*23};
  return {x:h.x+edge.x*7,y:h.y+edge.y*7}
 }
 for(const y of [G,H-G]){
  const rear=y+(y===G?-1:1)*Rink.geo.netDepth;
  const side=y===G?-1:1;
  if(abs(p.x)<32&&(h.y-rear)*side>0&&r>21){
   if((s.y-rear)*side<8)return {x:Math.sign(s.x||p.x||1)*40,y:rear+side*25};
   if((s.y-rear)*side<12&&abs(s.x)>23)return {x:p.x,y:rear+side*18}
  }
 }
 const delta=diff(u,a);
 if(lane<8.2&&abs(delta)>1.25&&dist(h,s)<49){
  const step=a+Math.sign(delta)*Math.min(abs(delta),1.04);
  return {x:h.x+23*Math.cos(step),y:h.y+23*Math.sin(step)}
 }
 if(lane<8.2){
  // Даже при дальнем заходе за спину сначала смещаемся на фланг.
  const entry=a+Math.sign(delta||1)*.86;
  return {x:h.x+35*Math.cos(entry),y:h.y+35*Math.sin(entry)}
 }
 const reach=15/r;
 return {x:p.x+(s.x-p.x)*reach,y:p.y+(s.y-p.y)*reach}
}

function ai(s){
 if(state.rules){
  if(state.p.holder===s&&Rink.discipline.waitForLine(s)){
   const stop=[0,0,false,null,true];
   if(state.collecting)s.motion=stop;else skating.move(s,...stop);
   return
  }
  if(state.p.holder!==s||Rink.official.depth(s.t,state.p.y)<-70)s.waitBlue=undefined;
  const motion=Rink.official.support(s);
  if(motion){if(state.collecting)s.motion=motion;else skating.move(s,...motion);return}
 }
 let t=s.t,d=dir(t),k=opp(t),h=state.p.holder,distGoal=(k-s.y)*d,tx=0,ty=0,focus=null,fast=false,alongBoards=false;
 if(s.plant&&(s.plant.owner!==h||state.age>=s.plant.reset))s.plant=null;
 const line=Rink.state.lines[t],mates=line.all,others=line.rivals.filter(f=>f.down<=0);
 const rookie=Rink.tactics.rookie(t);
 const systems=Rink.systems.enabled(),task=systems&&s.task;
 const skill=Rink.tactics.skill(t),pro=Rink.tactics.pro(t);
 const outlet=state.pin&&(!systems||task?.id==='relief')&&Rink.boards.support(s);
 // Простое столкновение может сдвинуть даже стоящего владельца. Если
 // защитник упёрся в него, переходим на обход, не ожидая полной остановки.
 const marking=h&&h.t!==t&&s===line.pressure;
 if(marking&&dist(s,h)<31&&speed(h)<155){
  s.closeTime=s.marking===h.number?s.closeTime+dt:dt;s.marking=h.number
 }else{s.closeTime=0;s.marking=null}
 const pressing=marking&&(state.p.still>=skill.stop||s.closeTime>=skill.stop*.5);
 const job=pressing?closeDown(s,h,rookie):!outlet&&Rink.crease.play(s,line);
 if(pressing)alongBoards=true;
 if(job){
  tx=job.x;ty=job.y;fast=job.fast;focus=state.p
 }else if(outlet){
  tx=outlet.x;ty=outlet.y;fast=true;focus=dist(s,outlet)<70?state.p:null
 }else if(h===s&&systems){
  const drive=Rink.systems.carry(s,line,rookie);
  tx=drive.x;ty=drive.y;fast=drive.fast;alongBoards=drive.rail
 }else if(h===s){
  let lane=Math.sign(s.x||s.side),g=state.keepers.find(g=>g.t!==s.t);
  let threat=others.sort((a,b)=>dist(a,s)-dist(b,s))[0],pressure=threat&&dist(threat,s)<105;
  if(pressure&&Rink.crease.canClear(s)&&state.age-state.p.controlAt>.08){
   const f=actions.bestMate(s);
   if(dist(threat,s)>48&&f&&(f.y-s.y)*d>64&&actions.laneClear(s,f))actions.arm(s,'pass',0,f);
   else Rink.crease.clear(s)
  }
  tx=lane*clamp((distGoal-95)*.32,14,86);ty=k-d*89;
  if(pressure&&distGoal>222&&(!rookie||dist(s,threat)<64)){
   if(!s.escape||state.age>s.escape.until)s.escape={x:clamp(s.x+(threat.x+threat.vx*.12>s.x?-116:116),-178,178),until:state.age+.33};
   tx=s.escape.x
  }
  // Когда центр перекрыт, оставляем шайбу у внешнего плеча и продвигаемся
  // по борту до следующего варианта для паса. Выезд из угла остаётся свободным.
  if(state.mode==='match'&&pressure&&abs(s.x)>164&&distGoal>226&&
     (s.x-threat.x)*lane>12&&abs(s.y-threat.y)<71&&!s.pinWait){
   tx=lane*(B-9);ty=s.y+d*75;alongBoards=true
  }
  fast=distGoal>310&&!pressure&&(!rookie||distGoal>600);
  if(distGoal<75){tx=s.x*.45;ty=k-d*150}
  if(distGoal<5||abs(s.x)>169&&distGoal<186){tx=119*lane;ty=k-d*201}
  if(s.think<=0&&s.aiDelay<=0&&!s.intent){
   s.think=rookie?.245:.15;
   const laneOpen=!others.some(o=>gap(s,goal(t),o)<10);
   const passGap=rookie ? .95 : distGoal<260 ? .32 : .63;
   let candidate=null,best=-1e9;
   for(const f of mates){
    if(f===s||f.down>0||f.stun>0||f.rush>0||dist(s,f)<65||dist(s,f)>345||dist(f,goal(t))<48)continue;
    const gain=dist(s,goal(t))-dist(f,goal(t));
    const blocked=!actions.laneClear(s,f);
    if(blocked)continue;
    const space=Math.min(100,...others.map(o=>dist(o,f)));
    const run=state.run?.runner===f&&f.vy*d>63&&gain>5;
    const cross=Math.sign(f.x)!==lane&&distGoal<245&&g&&abs(g.x-f.x)>66;
    const val=gain+19*(s.skill?.share??0)+(s.skill?.risk??0)*(cross?20:abs(f.x)<65?11:-5)+(pressure?51:0)+(cross?73:0)+(run?45:0)+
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
   else if(candidate&&best>(rookie?70:30)&&!(laneOpen&&distGoal>36&&distGoal<127&&abs(s.x)<71)&&
    (pressure||!laneOpen||distGoal>245||abs(s.x)>99||best>93)&&
    state.age-state.p.lastPass>(!rookie&&candidate===state.run?.runner?Math.min(passGap,.39):passGap))actions.arm(s,'pass',0,candidate);
   else if(g&&distGoal>36&&hyp(s.x,distGoal)<209&&(laneOpen||distGoal<145)&&abs(s.x)<143){
    const target=(g.x>0?-1:1)*(13+2.4*Math.sin(Rink.tactics.aimPhase(s)+state.age*7));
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
 }else if(task&&s.role!=='press'){
  ({x:tx,y:ty,fast}=task);
  focus=state.p;
  if(fast&&((ty-s.y)*d< -62||line.rush&&(ty-s.y)*d>26))focus=null;
  if(s.role==='chase'&&!state.p.holder){
   const b=state.p.chip;
   if(b?.owner===s&&state.age<b.until){tx=b.target.x;ty=b.target.y}
   else{
    const eta=state.draw?.tied>0?clamp(dist(s,state.p)/640,.014,.135):clamp(dist(s,state.p)/450,.018,.29);
    ({x:tx,y:ty}=Rink.flight.chase(state.p,eta))
   }
  }
 }else if(state.p.frozen){
  if(state.p.frozen.t===t){
   tx=s.outletSide*163;
   ty=own(t)+d*(Math.abs(s.outletSide)===.5?250:s.outletSide?166:333);fast=true
  }else if(s.i>=3){
   tx=s.i===3?108*d:-108*d;ty=k-d*400
  }else{
   tx=(s.i-1)*126*d;ty=k-d*(s.i===1?305:224)
  }
  focus=state.p
 }else if(line.owner&&line.owner.t===t){
  ({x:tx,y:ty,fast}=Rink.tactics.support(s,line));focus=state.p;
  if(line.rush&&(ty-s.y)*d>26){
   // При разгоне идём лицом вперёд. Взгляд через плечо не включает задний ход.
   focus=null;
   if(rookie)fast=false
  }
 }else{
  const open=!h,main=s===line.pressure;
  if(s.role==='rebound'&&open){
   tx=state.p.x>0?-49:49;ty=k-d*78;fast=true;focus=state.p
  }else if(main){
   const readDelay=rookie ? .23 : state.mode==='match' ? .105 : 0;
   if(!systems&&state.p.target&&line.release&&state.age-line.release.at<readDelay){
    // Сначала завершает движение к пасующему, затем реагирует на поперечный пас.
    tx=line.release.x;ty=line.release.y-d*34
   }else if(open){
    const eta=clamp(dist(s,state.p)/450,.02,state.p.rebound>0?.19:.33);
    ({x:tx,y:ty}=Rink.flight.chase(state.p,eta));fast=state.p.rebound>0||dist(s,state.p)>75
   }else{
    const deep=(state.p.y-own(t))*d;
    const lead=pro?clamp(dist(s,h)/760,.075,.165):.094;
    tx=state.p.x+state.p.vx*lead;ty=state.p.y+state.p.vy*lead-d*clamp(deep*.12,13,39);
    if(deep<0){
     const behind=(s.y-own(t))*d<0;
     tx=behind?state.p.x:Math.sign(state.p.x||s.x||1)*94;
     ty=own(t)+d*(behind?-32:-23)
    }
    if(state.mode==='pair'&&deep>160){tx=mix(tx*.65,h.x*.72,clamp((338-deep)/108,0,1));ty=own(t)+d*clamp(deep*.62,62,186)}
    // У новичка защитник сначала отступает к воротам и держит дистанцию.
    // На пятаке, при свободной шайбе и у вратаря правила остаются общими.
    const regroup=rookie&&deep>115&&state.age-(state.p.controlAt??-1)<skill.regroup;
    if(regroup){
     const position=(s.y-own(t))*d;
     tx=state.p.x*.4;
     ty=own(t)+d*clamp(deep-165,76,Math.max(76,position))
    }else if(rookie&&deep>115){
     tx=state.p.x*.84;
     ty=state.p.y-d*18
    }
    if(!rookie&&state.mode==='match'&&deep>220&&state.age-state.p.controlAt<skill.regroup){
     // При смене владения сначала закрываем путь в середину.
     tx=h.x*.8;ty=state.p.y-d*84
    }
    // После толчка самообладание помогает удержать внутреннюю позицию.
    // Место в схеме, сигнал на смену и ручной ввод остаются приоритетными.
    if(!regroup&&s.skill&&s.bump&&state.age-s.bump.at<.86&&dist(s,h)>49&&deep>90){
     const composure=s.skill.calm*clamp((.86-state.age+s.bump.at)/.54,0,1);
     tx-=clamp(h.x*.19,-29,29)*composure;
     ty-=d*13*composure
    }
    // Защитник на повышенной сложности сокращает дистанцию только со страховкой.
    if(pro&&deep>152&&line.anchor&&dist(s,h)>84){fast=true;ty+=d*16}
    if(!regroup&&task?.contain&&dist(s,h)>70){
     tx=task.contain.x;ty=task.contain.y;
     if(task.close)fast=true
    }
    const response=!regroup&&!(s.plant?.until>state.age)&&state.rules?.reactions?Rink.reactions.response(s,h):null;
    if(response&&deep>0&&dist(s,h)>41){
     if(response.kind==='hold'){
      // Сохраняем дистанцию и закрываем коридор к воротам.
      tx=h.x*.77;ty=h.y-d*44;fast=false
     }else{
      const body=response.kind==='body';
      tx=h.x+h.vx*.085;ty=h.y+h.vy*.085-d*(body?5:14);
      if(!body)tx=mix(tx,state.p.x,.65)
     }
    }
    if(!regroup&&state.mode==='match'&&dist(s,h)<86&&Rink.boards.edge(h).gap<13&&!h.pinWait){
     const edge=Rink.boards.edge(h);
     const along=(s.y-h.y)*edge.x-(s.x-h.x)*edge.y;
     const inside=abs(along)>(pro?7:11)&&(speed(h)<46||dist(s,h)<17&&speed(h)<120)?(pro?26:21):0;
     tx=h.x-edge.x*inside;ty=h.y+h.vy*.056-edge.y*inside;alongBoards=true
    }
    // Успеваем прочитать наклон, но уже нагруженный конёк нельзя
    // переставить за один кадр. Не смотрим на команду или сторону выхода.
    if(!regroup&&!s.poke&&!alongBoards&&dist(s,h)<97){
     const lean=Rink.dekes.lean(h),ahead=(s.x-h.x)*cos(h.face)+(s.y-h.y)*sin(h.face);
     const across=state.mode==='match'&&ahead>18&&ahead<75&&abs(lean)>.44&&speed(h)>95&&
      abs(diff(s.face,angle(s,h)))<1.17&&abs(s.vx*sin(h.face)-s.vy*cos(h.face))<148;
     if(across&&!s.plant){
      const read=lean*(rookie?32:pro?14:24);
      s.plant={owner:h,until:state.age+(rookie?.15:pro?.073:.109),reset:state.age+.58,
       x:state.p.x-sin(h.face)*read,y:state.p.y+cos(h.face)*read-d*36};
      Rink.record('defenseStep',{team:s.t,number:s.number,x:s.x,y:s.y,targetX:s.plant.x,targetY:s.plant.y})
     }
     if(s.plant?.owner===h&&s.plant.until>state.age){
      tx=s.plant.x;ty=s.plant.y;fast=false
     }else{
      const read=lean*(rookie?17:pro?6:11);
      tx-=sin(h.face)*read;ty+=cos(h.face)*read
     }
    }
    if((!regroup||dist(s,h)<88)&&s.think<=0&&s.cool<=0&&s.poke<=0){
     s.think=(rookie ? .37 : pro ? .189 : .252)+(systems?.03:s.i*.03)+((s.skill?.delay??.1)-.1);
     const facing=abs(diff(s.face,angle(s,state.p))),l=dist(s,state.p),lane=gap(s,state.p,h);
     if(l<34&&l>12&&lane>10&&facing<1.16){if(Rink.discipline.safePoke(s,h))actions.jab(s)}
     else if(state.mode==='match'&&Rink.discipline.wantsBody(s,h,rookie,lane,response)){
      s.challenge={carrier:h,at:state.age+skill.challenge,angle:angle(s,h),deke:h.deke,response:!!response}
     }
    }
   }
   focus=task?.close&&fast&&(ty-s.y)*d>0?null:state.p;
   if(state.difficulty!=='normal'&&t===0&&!state.aiOnly&&h&&(s.y-h.y)*d>26){
    // Возврат после потери. Сначала догоняем, затем разворачиваемся к шайбе.
    tx=mix(tx,0,.18);ty-=d*34;fast=true;focus=null
   }
  }else{
   ({x:tx,y:ty,fast}=Rink.tactics.defend(s,line));
   focus=state.p
   if(fast&&(s.y-ty)*d>62)focus=null
  }
 }
 const inset=alongBoards?8:20;
 tx=clamp(tx,-B+inset,B-inset);ty=clamp(ty,22,H-22);
 // Обход сетки и свободное место между партнёрами
 for(const y of [G,H-G]){
  if((s.y-y)*(ty-y)<0&&abs(s.x)<42&&abs(tx)<50)tx=(s.x<0?-1:1)*52;
 }
 let dx=tx-s.x,dy=ty-s.y;
 if(!job&&!outlet&&h!==s&&state.p.target!==s&&!(state.draw?.tied>0&&s.role==='chase'))[dx,dy]=Rink.tactics.yieldLane(s,line,dx,dy);
 const mag=hyp(dx,dy),receiving=state.p.target===s;
 const gathering=s===h&&distGoal>190;
 const pace=gathering?(rookie?.78:.89):fast?.96:.95;
 const scale=mag<(pressing?2:6)?0:pace/Math.max(receiving?57:pressing?32:47,mag);
 const brake=mag<12&&speed(s)>36&&s!==h;
 if(receiving&&state.p.route?.input?.active&&state.events&&state.collecting)
  Rink.record('receiverPath',{number:s.number,x:s.x,y:s.y});
 if(state.collecting){s.motion=[dx*scale,dy*scale,fast,focus,brake];return}
 skating.move(s,dx*scale,dy*scale,fast,focus,brake);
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

Object.assign(Rink.teams,{ai,challenge});
})();
