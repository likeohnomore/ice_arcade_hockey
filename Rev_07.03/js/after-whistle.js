// Движение после свистка. Расстановка, судейство и статистика видят только исходных игроков.
'use strict';
Rink.post=(()=>{
 const {state:s,view:v,dt,clamp,mix,approach,angle,turn,dist,dir,own,opp,B,M,PI,
  geo:{bodyR,puckR},physics,skating}=Rink;
 let scene=null;
 const decay=['down','stun','impactTime','follow','wind','poke','deke','shield','shelter','reachForPass','box'];
 const at=m=>scene?.models.get(m)??m;
 function clear(){scene=null}
 function enabled(){
  return s.mode==='match'&&s.rules&&!s.aiOnly&&!s.draw?.practice&&!s.lesson&&!s.ruleDrill&&!s.contactLab&&
   !s.benchPractice&&!s.penaltyPractice&&!v.demonstrating&&!Rink.main.deviceTest
 }
 function start(kind,done=null){
  clear();
  if(!enabled())return false;
  const models=new Map();
  for(const m of s.men)models.set(m,{...m,stick:{...m.stick},intent:null,movePuck:null,
   challenge:null,lock:1,drawLock:0,block:0,rush:0,brake:false});
  for(const g of s.keepers)models.set(g,{...g});
  models.set(s.p,{...s.p});
  const stop=kind==='whistle'?s.rules.last:null;
  const winner=kind==='goal'?s.goalTeam:done?Number(s.score[1]>s.score[0]):null;
  scene={kind,done,models,winner,age:0,actors:[],keepers:s.keepers.map(g=>models.get(g)),disc:models.get(s.p)};
  const lead=kind==='goal'&&models.has(s.scorer)?at(s.scorer):null;
  const goal=done&&scene.keepers.find(g=>g.t===winner);
  const crowd=done?goal||at(s.men.find(m=>m.t===winner))||{t:winner,x:0,y:own(winner)}:
   lead||{x:0,y:opp(winner)-dir(winner)*90};
  const cover=stop?.reason==='cover'&&scene.keepers.find(g=>g.t===stop.team);
  if(done)scene.focus=crowd;
  for(const player of s.men){
   const m=at(player),side=Math.sign(m.x)||m.side,d=dir(m.t);
   const a={m,look:stop&&Rink.faceoff.spots[stop.index],target:null,pace:0,pose:0,
    delay:.07+.035*((m.i+2*m.t)%4)};
   scene.actors.push(a);
   if(winner!==null){
    if(m.t!==winner){a.pose=-1;a.look=done?null:scene.disc;continue}
    const author=m===lead;
    a.pose=author?1:.8;
    a.target=author?{x:side*184,y:opp(m.t)-d*115}:m===crowd?null:crowd;
    a.look=author||m===crowd?null:crowd;
    a.pace=author?86:done?235:168;
    a.gap=author?8:done?27:22;
    a.delay=author ? .025 : a.delay+.05
   }else if(stop.reason==='period'){
    a.target=Rink.bench.gate(m.t);a.pace=118
   }else if((stop.reason==='penalty'||stop.reason==='penaltyShot')&&
     ((stop.team===m.t&&stop.number===m.number)||s.rules.box.calls.some(q=>q.t===m.t&&q.number===m.number))){
    a.target={x:-B+12,y:M-d*43};a.pace=122;a.pose=-.48
   }else if(cover&&dist(m,cover)<225){
    const home=m.t===cover.t;
    // Два разных коридора перед воротами и за спинами защитников.
    a.target=home?{x:side*(24+8*(m.i%2)),y:cover.y+d*(31+13*(m.i%3))}:
     {x:side*(73+16*(m.i%3)),y:cover.y+d*28};
    a.pace=home?84:120;a.look=cover;a.delay=.035
   }
  }
  Rink.motion.reset();
  if(kind==='goal')Rink.hooks.resetInput();
  return true
 }
 function glide(a,t,h){
  const {m,target,look,pace,delay,pose}=a;
  const up=m.down<=0,age=t-delay,go=up&&age>0&&target;
  const distance=go?dist(m,target):0,heading=go?angle(m,target):m.face;
  const desired=go?clamp((distance-(a.gap||5))*3,0,pace):0;
  // Плавно снимаем скорость, затем переносим вес на конёк для нового направления.
  const drag=go?4.8:age<0?1.5:up?4.3:3;
  const ease=1-Math.exp(-h*drag);
  m.vx=mix(m.vx,desired*Math.cos(heading),ease);
  m.vy=mix(m.vy,desired*Math.sin(heading),ease);
  const speed=Rink.speed(m);
  m.x+=m.vx*h;m.y+=m.vy*h;
  const push=desired>18&&age>.08;
  m.drive=approach(m.drive,push ? .52 : 0,h*4);
  m.step+=h*speed*.095;
  m.transfer=mix(m.transfer,m.drive*Math.sin(m.step),ease);
  m.braking=approach(m.braking,up&&!push&&age>0?Math.min(.88,speed/80):0,h*6);
  m.lean=mix(m.lean,0,ease);
  m.back=false;m.sprint=0;
  m.goalPose=approach(m.goalPose,up&&age>0?pose:0,h*(pose===1?4:2.1));
  for(const k of decay)
   m[k]=approach(m[k],0,h*3);
  const face=push?heading:look?angle(m,look):heading;
  if(up&&age>0){
   m.face=turn(m.face,face,h*5);
   m.glance=turn(m.glance,look?angle(m,look):face,h*8);
   m.course=turn(m.course,speed>18?Math.atan2(m.vy,m.vx):m.face,h*6)
  }
 }
 function advance(h=dt){
  if(!scene||scene.skip)return;
  const {actors,keepers,disc:p,winner,kind}=scene;
  const t=scene.age+=h;
  Rink.referee?.advance(h);
  for(const g of keepers){
   const lost=winner!==null&&g.t!==winner;
   g.drop=approach(g.drop,lost?1:(at(s.p.frozen)===g ? .72 : 0),h*2.7);
   g.body=turn(g.body??dir(g.t)*PI/2,dir(g.t)*PI/2,h*2);
   g.glance=turn(g.glance,g.body,h*4);
   g.lean=approach(g.lean,0,h*2);g.poke=approach(g.poke,0,h);
   g.reach=approach(g.reach,0,h*3);g.secondReach=approach(g.secondReach,0,h*3)
  }
  for(const a of actors)glide(a,t,h);
  // Только геометрия на копиях. Ни контактов, ни отбора, ни звука удара.
  for(let i=0;i<actors.length;i++){
   const m=actors[i].m;
   for(const g of keepers)physics.separate(m,g.x,g.y,bodyR*2.85,0);
   for(let j=0;j<i;j++){
    const n=actors[j].m;
    physics.separate(m,n.x,n.y,bodyR*2.42,0)
   }
   physics.wall(m,bodyR,0,true);physics.netSolid(m,bodyR);skating.stickPos(m)
  }
  if(kind==='goal'){
   p.y=approach(p.y,opp(winner)+dir(winner)*12,h*167);p.x=clamp(p.x,-15,15)
  }else if(!p.frozen&&!p.holder){
   const drag=Math.exp(-9*h);
   p.vx*=drag;p.vy*=drag;p.x+=p.vx*h;p.y+=p.vy*h;
   physics.wall(p,puckR,0,true);physics.netSolid(p,puckR)
  }else if(p.holder&&at(p.holder).stick){
   const k=at(p.holder).stick;p.x=k.x;p.y=k.y;p.vx=p.vy=0
  }
  if(p.z>0){p.vz-=h*193;p.z=Math.max(0,p.z+p.vz*h)}
 }
 // Результат и сетка уже сохранены. Откладываем только открытие экрана статистики.
 function final(done,cupSize=0){
  if(v.reduce||(s.ot&&!Rink.broadcast?.enabled())||!start('final',done)){done();return}
  scene.cupSize=cupSize;
  v.screen='play';Rink.say('ФИНАЛЬНАЯ СИРЕНА',s.score.join('  :  '),2)
 }
 function finish(){
  const done=scene?.done;
  if(!done)return;
  clear();s.noticeT=0;v.screen='end';done()
 }
 function endStep(h){
  if(!scene?.done)return;
  advance(h);if(scene.age>=2)finish()
 }
 function canSkip(){return scene&&v.screen==='play'&&!s.medical?.choice&&scene.age>=.12}
 function skip(){
  if(!canSkip()||Rink.replay?.active)return;
  Rink.broadcast?.dismiss?.();
  scene.dismissed=true;
  if(scene.done)return finish();
  // Проходим только оставшиеся такты остановки. Иначе изменятся возраст матча,
  // выбор соперника на точке и окно приёма первого нажатия.
  const current=scene,limit=Math.ceil(s.stageTime/dt)+1;
  // Ускоряем только празднование. Оставляем запас на один кадр и запись движения шайбы в сетке.
  const replay=Rink.tape.pending;
  if(!replay)current.skip=true;
  const step=dt/(v.playRate||1);
  for(let i=0;i<limit&&scene===current&&(!replay||s.stageTime>.17);i++)Rink.match.tick(step,step,s.inputStamp);
  Rink.camera.updateCam(1);Rink.ui.showHUD()
 }
 return {enabled,start,clear,advance,at,final,finish,endStep,canSkip,skip,get active(){return !!scene},get shot(){return scene&&!scene.dismissed?scene:null},
  get focus(){return scene?.focus},get elapsed(){return scene?.age??0}}
})();
