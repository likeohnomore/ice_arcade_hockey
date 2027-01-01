// Борьба перед воротами. Геометрия льда едина для обеих команд и камер.
'use strict';
Rink.crease=(()=>{
 const {state,keys,dist,dir,own,goal,clamp,abs,sin,cos,gap,dt,angle,turn,approach,actions,geo}=Rink;
 const ready=m=>m&&!m.down&&!m.stun&&!m.rush;
 const manual=m=>!state.aiOnly&&m===state.user;
 const live=()=>state.phase==='live'&&(state.mode==='match'||state.mode==='crease')&&!state.creaseDrill?.done;
 const depth=(s,t)=>(s.y-own(t))*dir(t);
 // Контекст синей кнопки. Вплотную к сопернику остаётся обычный отбор.
 function canBlock(s){
  if(!s)return false;
  const p=state.p,who=p.holder||(p.shot?p.last:null);
  if(!live()||!who||who.t===s.t||!ready(s)||s.block||s.poke||s.cool||s.follow||state.pin)return false;
  const z=depth(s,s.t),from=depth(p,s.t);
  if(p.shot&&Rink.flight.height(p,clamp((s.y-p.y)/p.vy,0,.4))>18)return false;
  if(z<17||from<z+8||from>275||abs(p.x)>183||dist(s,p)>196)return false;
  return (p.shot||dist(s,who)>45)&&abs(s.x-p.x*z/from)<(manual(s)&&!p.shot&&!(Rink.systems.enabled()?Rink.visibleWind(who)>.18:who.intent)?24:41)
 }
 function start(s){
  if(!canBlock(s))return false;
  const p=state.p;
  s.block=.36;s.cool=.73;s.challenge=null;
  s.blockAngle=angle(s,p);s.edges=null;
  if(manual(s))keys.defense=null;
  Rink.skating.spray(s,5);Rink.playSound('brake');
  Rink.record('plant',{team:s.t,number:s.number});
  return true
 }
 // После постановки коньков нельзя довернуться за передачей или ускориться.
 function glide(s){
  if(s.block<=0)return false;
  s.skating=s.back=false;s.brake=true;
  s.vx*=.91;s.vy*=.91;s.lean=approach(s.lean,0,dt*7);
  s.face=turn(s.face,s.blockAngle,dt*15);s.course=s.face;
  return true
 }
 function stance(s){
  return s.block>0&&!s.down&&!s.stun?clamp(Math.min((.36-s.block)/(.079*(s.skill?.delay??.1)*10),s.block/.103),0,1):0
 }
 function wing(s,i){
  const k=stance(s),a=s.face,u=geo.modelUnit;
  return {x:s.x+u*(cos(a)*3-sin(a)*i*18),y:s.y+u*(sin(a)*3+cos(a)*i*18),angle:a+i*1.17,lift:0,k}
 }
 function blade(s,k){
  const a=s.face,u=geo.modelUnit;
  const x=s.x+u*(cos(a)*18-sin(a)*s.side*17),y=s.y+u*(sin(a)*18+cos(a)*s.side*17);
  s.stick.x+=k*(x-s.stick.x);s.stick.y+=k*(y-s.stick.y)
 }
 function blockHit(s){
  state.stats.activeBlocks[s.t]++;
  Rink.skating.spray(s,7);Rink.playSound('block');
  if(!state.aiOnly){Rink.impact(.72);Rink.accent(s.t?'БРОСОК НАКРЫТ':'БЛОК БРОСКА',.6)}
 }
 // При выпуске выбираем ближнего к дальней штанге и его опекуна.
 // После сейва один едет на фактическую траекторию. Второй держит пятак.
 function prepare(){
  const p=state.p;
  if(!live())return;
  const shot=p.shot&&p.last,attack=shot?p.last.t:p.rebound>0?p.attackSide:-1;
  if(attack<0||p.holder||p.frozen){state.slot=null;return}
  const t=1-attack,d=dir(t),z=depth(p,t);
  if(z<0||z>279||abs(p.x)>211){state.slot=null;return}
  const old=state.slot;
  if(!Rink.systems.enabled()&&old&&old.id===p.attempt&&old.flight===!!shot&&state.age<old.until)return;
  const side=-Math.sign(p.origin?.x||p.x||d);
  const post={x:side*32,y:own(t)+d*47};
  const line=state.lines[attack],back=state.lines[t];
  const nearest=(list,spot,except)=>list.filter(s=>ready(s)&&s!==except).sort((a,b)=>dist(a,spot)-dist(b,spot))[0];
  const target=Rink.flight.chase(p,.12);
  // Когда игрок стоит в стороне, напарник продолжает погоню сам.
  const hunt=list=>{
   const first=nearest(list,target);
   if(!first||!manual(first)||dist(first,target)<34)return first;
   const onWay=keys.x*(target.x-first.x)+keys.y*(target.y-first.y);
   return onWay>11?first:nearest(list,target,first)||first
  };
  if(Rink.systems.enabled()){
   const carrier=shot?null:line.pressure,chase=back.pressure;
   const runner=shot?line.pressure:line.all.find(m=>m.role==='support');
   const marker=back.anchor;
   state.slot={t,attack,d,id:p.attempt,flight:!!shot,runner,marker,chase,carrier,post};return
  }
  const carrier=shot?null:hunt(line.all);
  const chase=shot?back.pressure:hunt(back.all);
  const runner=shot?line.pressure:nearest(line.all,post,carrier);
  const marker=nearest(back.all,post,chase);
  state.slot={t,attack,d,id:p.attempt,flight:!!shot,runner,marker,chase,carrier,post,until:state.age+(shot?.18:.12)}
 }
 function play(s,line){
  if(!live()||!ready(s))return null;
  const p=state.p,c=state.slot;
  const h=p.holder;
  if(h&&h.t!==s.t&&depth(h,s.t)<207&&depth(h,s.t)>37){
   // Один защитник занимает место между нападающим и дальней штангой.
   if(!Rink.systems.enabled()&&s===line.anchor&&s!==line.pressure){
    const threat=line.danger,side=-Math.sign(h.x||dir(s.t));
    const across=threat&&threat.x*side>0&&depth(threat,s.t)<140;
    const x=across?clamp(threat.x*.64,-39,39):side*15;
    return {x,y:own(s.t)+dir(s.t)*(across?clamp(depth(threat,s.t)-18,31,61):48),fast:true}
   }
   if(s===line.pressure&&(Rink.systems.enabled()?Rink.visibleWind(h)>.35:h.intent?.kind==='shot')&&canBlock(s)&&gap(p,goal(h.t),s)<22&&!Rink.tactics.rookie(s.t))start(s)
  }
  if(!c||p.holder||p.frozen)return null;
  if(c.flight&&s.t===c.t&&canBlock(s)&&!line.all.some(m=>m.block>0)){
   const time=(s.y-p.y)/p.vy;
   if(time>(Rink.tactics.rookie(s.t)?.137:.054)&&time<.36&&abs(s.x-p.x-p.vx*time)<18)start(s)
  }
  if((s===c.chase||s===c.carrier)&&!c.flight){
   const t=clamp(dist(s,p)/440,.018,.225);
   return {...Rink.flight.chase(p,t),fast:true}
  }
  if(s===c.runner&&s!==p.last)return {...c.post,fast:true};
  if(s===c.marker&&c.runner){
   const m=c.runner;
   return {x:clamp(m.x*.57+c.post.x*.32,-48,48),
    y:own(c.t)+c.d*clamp(depth(m,c.t)-17,30,58),fast:true}
  }
  if(s===c.chase&&c.flight){
   const z=clamp(depth(s,c.t),31,83);
   return {x:clamp(p.x*z/Math.max(14,depth(p,c.t)),-55,55),y:own(c.t)+c.d*z,fast:false}
  }
  return null
 }
 // Закрываем путь к шайбе весом, только пока игроки реально соприкасаются.
 function box(a,b,l){
  if(!live()||!l||!ready(a)||!ready(b)||a.t===b.t||state.p.holder||state.p.frozen)return;
  const p=state.p,att=p.shot?p.last?.t:p.rebound>0?p.attackSide:null;
  if(att==null||att<0)return;
  const t=1-att,d=dir(t),s=a.t===t?a:b,r=s===a?b:a;
  const z=depth(s,t);
  if(z<12||z>98||abs(s.x)>76||depth(p,t)>250||depth(r,t)<z-3||s.block>0)return;
  const x=(r.x-s.x)/l,y=(r.y-s.y)/l;
  if((r.vx-s.vx)*x+(r.vy-s.vy)*y>0)return;
  // Защитник на внутренней позиции принимает нагрузку на дальнюю ногу.
  const dv=Math.min(48,Math.max(0,(s.vx-r.vx)*x+(s.vy-r.vy)*y)*.21);
  r.vx+=x*dv;r.vy+=y*dv;s.vx-=x*dv;s.vy-=y*dv;
  if(!s.box&&!r.box){
   Rink.record('box',{team:t,number:s.number,rival:r.number});state.stats.boxes[t]++;
   Rink.playSound('nudge')
  }
  s.box=r.box=.19;
  s.boxSide=Math.sign(y*cos(s.face)-x*sin(s.face));r.boxSide=-Math.sign(y*cos(r.face)-x*sin(r.face));
  return s
 }
 function window(){
  const p=state.p;
  if(!live()||p.frozen||p.holder||p.attempt==null)return -1;
  if(p.rebound>0)return p.attackSide;
  if(p.shot&&p.last&&!p.last.keeper&&depth(p,1-p.last.t)>0&&depth(p,1-p.last.t)<245)return p.last.t;
  return -1
 }
 function queue(){
  const team=window();
  if(team===-1)return false;
  keys.crease={id:state.p.attempt,team,until:state.age+(state.p.shot?.72:.46),side:keys.goalX??keys.across??keys.x};
  keys.held=false;
  if(!state.aiOnly)Rink.accent(team?'ВЫНОС ПРИ ПОДБОРЕ':'ГОТОВ К ДОБИВАНИЮ',.45);
  return true
 }
 function canClear(s){
  return live()&&state.p.holder===s&&s.clearUntil>state.age&&depth(s,s.t)<177&&!s.intent&&!s.down&&!s.stun&&!state.pin
 }
 function clear(s,side=0){
  if(!canClear(s))return;
  const p=state.p,d=dir(s.t);
  // При нейтральном стике выбираем борт с меньшим риском перехвата.
  const room=i=>Math.min(96,...state.men.filter(m=>m.t!==s.t&&ready(m)).map(m=>gap(p,{x:i*Rink.B,y:p.y+185*d},m)));
  const natural=Math.sign(p.x||d);
  const sign=abs(side)>.22?Math.sign(side):room(-natural)>room(natural)+18?-natural:natural;
  s.intent={kind:'clear',x:sign*Rink.B,y:p.y+210*d,left:.06,total:.06,side:sign};
  s.poke=0;if(manual(s))keys.held=false
 }
 function chip(s,a){
  const d=dir(s.t),p=state.p;
  // Не проводим вынос поперёк открытого створа из-за линии ворот.
  const side=depth(p,s.t)<24&&abs(p.x)>8?Math.sign(p.x):a.side;
  actions.release(s,side*427,d*489,.21);if(Rink.state.rules)Rink.official.directed(s,'clear');
  s.follow=.16;state.stats.clears[s.t]++;
  Rink.record('clear',{team:s.t,number:s.number,side});
  Rink.playSound('slap');if(!state.aiOnly)Rink.accent(s.t?'ВЫНОС СОПЕРНИКА':'ВЫНОС',.56)
 }
 // Учебный эпизод ставит только начальный бросок. Контакт и подбор
 // проходят через ту же физику и вратаря, что и в матче.
 function drill(){
  const index=(state.serial-1)%3,attack=index===2?0:1,t=1-attack,d=dir(t),net=own(t);
  const x=[0,1,-11][index],from=index===0?210:167;
  const u=Rink.match.player(0,0,[0,56,6][index],net+d*[86,64,40][index]);
  const shooter=Rink.match.player(attack,1,x+dir(attack)*10,net+d*(from+15));
  state.user=u;state.men.push(u,shooter);state.keepers.push(Rink.match.goalie(t));
  shooter.lock=.25;shooter.follow=.245;
  Object.assign(state.p,{x,y:net+d*from,vx:0,vy:-d*[824,886,865][index],shot:true,origin:{x,y:net+d*from},
   attempt:++state.sequence,last:shooter,lock:.042,lastShot:'ЩЕЛЧОК'});
  state.shots[attack]++;
  Rink.record('shot',{id:state.sequence,team:attack,number:shooter.number,x,y:shooter.y,aim:x,power:.7,one:false});
  return {index,shooter,started:false,at:state.age,done:false,title:['Блок броска','Вынос','Добивание'][index],
   blocks:state.stats.activeBlocks[0],clears:state.stats.clears[0],shots:state.stats.followShots[0],saves:state.stats.secondSaves[1]}
 }
 function evaluate(q){
  const age=state.age-q.at,p=state.p,m=state.stats;
  let result='';
  if(state.phase==='goal')result=state.goalTeam?'Пропущен гол':m.followShots[0]>q.shots?'Гол с добивания!':'Гол после касания';
  else if(q.index===0&&age>.37)result=m.activeBlocks[0]>q.blocks?'Бросок накрыт':'Мимо блока';
  else if(q.index===1&&m.clears[0]>q.clears&&p.loose>.19)result='Шайба вынесена';
  else if(q.index===2&&m.secondSaves[1]>q.saves)result='Второй сейв';
  else if(q.index===2&&m.followShots[0]>q.shots&&!p.shot)result='Бросок мимо';
  else if(age>1.55||p.frozen||p.holder===q.shooter)result='Попробуй ещё раз';
  if(result){q.done=true;q.result=result;state.noticeT=0;state.flash=state.kick=0;state.eventUntil=0;Rink.clearKeys()}
 }
 return {drill,evaluate,canBlock,start,glide,stance,wing,blade,blockHit,prepare,play,box,window,queue,canClear,clear,chip}
})();
