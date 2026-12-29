// Состав, вбрасывание, время, последовательность шагов и реакция на гол.
'use strict';
(() => {
const { G, M, PI, actions, angle, approach, clamp, clearKeys, cos, dir, dist, dt, feedback, hooks, keys, mix, opp, own, physics, playSound, say, sin, skating, state, teams, tune, turn } = Rink;

function player(t,i,x,y){
 const a=dir(t)*PI/2;
 return {t,i,x,y,vx:0,vy:0,face:a,course:a,side:i%2?-1:1,step:i,lean:0,back:false,skating:false,
  block:0,blockAngle:0,box:0,boxSide:0,clearUntil:0,shield:0,shelter:0,pinWait:0,balance:0,bump:null,fall:null,runIn:0,leadSide:0,drive:0,braking:0,pushLeg:1,startBurst:0,sprint:0,transfer:0,glance:a,
  secondChance:0,goalPose:0,wind:0,reachForPass:0,impactTime:0,deke:0,dekeWait:0,cutSide:0,
  stick:{x,y},lock:0,poke:0,cool:0,down:0,stun:0,rush:0,follow:0,challenge:null,
  intent:null,think:0,aiDelay:0,number:[[91,17,88,44,72],[97,29,13,55,76]][t][i],glide:0,brake:false}
}

function goalie(t){return Rink.goalies.create(t)}
function begin(type='match',auto=false,skaters=3,practiceSpot=null,settings=null){
 state.dekeDrill=null;state.lesson=null;state.ruleDrill=null;state.penaltyShot=null;state.penaltyPractice=null;
 state.skaterCount=type==='match'?(skaters===5?5:3):0;
 state.tick=0;state.clockStep=dt;state.inputTime=0;state.inputStamp=null;state.events=[];state.sequence=0;state.bank=null;state.checkDrill=null;state.possession=0;
 state.trial=type==='stop'?Rink.stops.create():null;
 if(state.trial)type='free';
 state.mode=type;state.aiOnly=auto;state.age=0;state.serial=0;state.time=tune.period;state.ot=false;state.score=[0,0];state.shots=[0,0];state.saves=[0,0];
 Rink.official.init(type==='match'&&practiceSpot===null?settings:null);
 state.resultText=state.shotStyle='';state.resultUntil=0;
 Rink.rosters?.init(state.rules&&settings?.clubs);
 // Назначение комплектов не зависит от порядка хоккеистов в заявке.
 state.uniform=Rink.kits?.resolve(state.clubs,state.rules?.stage==='cup'&&settings?.host===1?1:0,settings?.uniform);
 Rink.squad?.init(settings?.medical);
 Rink.stamina?.init();Rink.bench.init();Rink.reactions.init();
 state.stats={responses:[0,0],changes:[0,0],pulls:[0,0],emptyGoals:[0,0],highShots:[0,0],saucers:[0,0],checks:[0,0],late:[0,0],rough:[0,0],draws:[0,0],activeBlocks:[0,0],clears:[0,0],boxes:[0,0],secondSaves:[0,0],pins:[0,0],scrums:[0,0],lead:[0,0],stick:[0,0],catches:[0,0],outlets:[0,0],rebounds:[0,0],followShots:[0,0],followGoals:[0,0],pass:[0,0],complete:[0,0],intercept:[0,0],hits:[0,0],dislodged:[0,0],falls:[0,0],pokes:[0,0],one:[0,0],blocks:[0,0],steals:[0,0]};
 hooks.resetLog?.();
 state.marks=[];state.dust=[];
 if(type==='match'&&Number.isInteger(practiceSpot)&&Rink.faceoff.spots[practiceSpot])resetRound(practiceSpot,'practice',true);
 else resetRound()
}

function resetRound(index=0,reason=state.serial?'goal':'start',practice=false,replay=null){
 Rink.post.clear();Rink.tape.reset();
 state.airDrill=null;state.penaltyShot=null;
 Rink.bench.reset(reason);Rink.squad?.apply();Rink.reactions.clear();
 if(state.contactLab)state.contactLab.pending=null;
 Rink.official.clear();state.draw=null;
 state.slot=null;state.creaseDrill=null;state.pin=null;state.boardDrill=null;state.handOff=null;state.run=null;
 clearKeys();state.goalTeam=-1;state.scorer=null;state.goalLabel='';state.kick=state.flash=0;state.eventUntil=0;state.men=[];state.keepers=[];state.noticeT=0;state.serial++;state.dust=[];
 state.p={z:0,vz:0,attempt:null,frozen:null,route:null,rebound:0,attackSide:-1,deflected:false,contacts:new Map(),bounce:null,putBack:false,lastPass:-10,passTeam:-1,lastShot:'',x:0,y:M,vx:0,vy:0,holder:null,last:null,shot:false,target:null,flight:0,lock:0,loose:0,trail:[],origin:null};
 if(state.mode==='height'){
  Rink.flightDrill.setup(replay?.t,replay?.index)
 }else if(state.mode==='crease'){
  state.phase='live';state.creaseDrill=Rink.crease.drill()
 }else if(state.mode==='boards'){
  state.phase='live';state.boardDrill=Rink.boards.drill()
 }else if(state.mode==='shoulder'){
  state.phase='live';
  state.checkDrill=Rink.shoulder.drill();
  state.user=state.checkDrill.defender;
  state.men.push(state.user,state.checkDrill.carrier)
 }else if(state.mode==='bank'){
  const side=state.serial%2?1:-1;
  state.phase='live';state.user=player(0,0,side*143,414);
  state.user.side=side;state.men.push(state.user);
  state.bank={side,stage:'start'};
 }else if(state.mode==='match'){
  Rink.faceoff.setup(index,reason,practice);
 }else{
  // Учебный выход начинается у синей линии, в 25 футах от центра.
  const rush=M-25*Rink.geo.FT;
  state.phase='live';state.user=player(0,0,state.mode==='pair'?-98:state.mode==='trio'?-118:0,state.mode==='free'||state.mode==='solo'?M+66:rush+46);state.men.push(state.user);
  if(state.mode==='pair')state.men.push(player(0,2,133,rush+19),player(1,0,8,G+198));
  if(state.mode==='trio')state.men.push(player(0,2,129,rush-36),player(0,1,-37,rush+144),player(1,0,-12,rush-206),player(1,2,58,rush-272));
  if(['pair','trio','duel'].includes(state.mode))state.keepers.push(goalie(1));
 }
 Rink.tactics.reset();
 for(const s of state.men)skating.stickPos(s);
 if(state.trial)Rink.stops.setRoute();
 if(state.airDrill)Rink.flightDrill.ready(state.airDrill);
 else if(state.mode!=='match'&&state.mode!=='free'&&!state.creaseDrill){
  const first=state.boardDrill?.h||state.checkDrill?.carrier||state.user;
  actions.take(first);skating.stickPos(first);Object.assign(state.p,first.stick)
 }
 // Для отработки паса ставим игру на ожидание прямо в контакте.
 if(state.boardDrill?.index===1)physics.collide();
 state.waiting=state.mode==='trio';
 if(state.waiting)Rink.tactics.plan();
 if(state.rules?.stage==='cup'&&!['start','load','attempt'].includes(reason))Rink.cupPanel?.checkpoint()
}

// Период измеряется в реальном времени чистой игры. Скорость коньков,
// решения ИИ всегда рассчитываются с постоянным dt. Ввод идёт в темпе руки.
function tick(clockStep=dt,inputStep=clockStep,stamp=null){
 if(state.phase==='end')return Rink.post.endStep(inputStep);
 if(state.contactLab?.duel||state.medical?.choice)return;
 state.inputStamp=stamp;
 state.clockStep=clockStep;
 state.inputTime+=inputStep;
 if(state.airDrill)return Rink.flightDrill.advance(state.airDrill);
 if(state.phase==='live'){
  Rink.referee?.advance(dt);
  if(Rink.tape.enabled)Rink.tape.record()
 }
 if(state.penaltyShot&&state.phase==='live')return Rink.penaltyShot.advance();
 const practice=state.dekeDrill;
 if(practice){
  if(!Rink.dekeDrills.advance(practice))return;
  step();Rink.dekeDrills.judge(practice);return
 }
 const drill=state.ruleDrill;
 if(!drill)return step();
 if(!Rink.ruleDrills.advance(drill))return;
 step();
 Rink.ruleDrills.judge(drill)
}
function step(){
 if(state.phase==='end')return;
 if(state.draw?.practice&&state.draw.done){
  state.draw.wait-=dt;return
 }
 if(state.lesson&&!Rink.school.advance(state.lesson))return;
 state.tick++;
 if(state.creaseDrill){
  const q=state.creaseDrill,u=state.user;
  if(q.done)return;
  if(!q.started){
   if(!keys.crease&&!keys.x&&!keys.y&&!keys.held&&!u.block&&!u.poke&&!u.rush)return;
   q.started=true;playSound('slap')
  }
 }
 if(state.boardDrill){
  const u=state.user,d=state.boardDrill;
  if(d.finished)return;
  if(!d.started){
   if(!keys.x&&!keys.y&&!keys.held&&!keys.defense&&!u.rush&&!u.poke&&state.p.holder===d.h&&!u.intent&&!u.deke)return;
   d.started=true
  }
 }
 if(state.checkDrill){
  if(state.checkDrill.finished)return;
  if(!state.checkDrill.started){
   if(!keys.x&&!keys.y&&!keys.defense&&!state.user.rush&&!state.user.poke)return;
   state.checkDrill.started=true
  }
 }
 if(state.bank?.stage==='start'&&state.phase==='live')return;
 if(state.waiting){
  if(!keys.x&&!keys.y&&!keys.held&&state.p.holder===state.user&&!state.user.intent&&!state.user.deke)return;
  state.waiting=false
 }
 state.age+=dt;state.noticeT-=dt;
 state.kick*=Math.exp(-dt*17);state.flash=Math.max(0,state.flash-dt);
 if(!Rink.post.active)state.p.rebound=Math.max(0,state.p.rebound-dt);
 keys.followUp=Math.max(0,keys.followUp-dt);
 updateParticles();
 if(state.trial?.wait>0){Rink.stops.next();return}
 if(state.phase==='whistle'){
  state.stageTime-=dt;Rink.post.advance();
  if(state.stageTime<=0){
   Rink.post.clear();
   if(state.penaltyPractice&&state.penaltyShot)return Rink.rulePanel.practice(state.penaltyPractice);
   Rink.official.restart()
  }
  return
 }
 if(state.phase==='goal'){
  state.stageTime-=dt;
  if(Rink.post.active){Rink.post.advance();Rink.tape.tail()}else celebrate();
  if(state.stageTime<=0){
   Rink.post.clear();
   if(state.penaltyPractice&&state.penaltyShot)return Rink.rulePanel.practice(state.penaltyPractice);
   if(state.ot){state.phase='end';hooks.finish()}else if(state.rules&&state.time<1e-8){state.penaltyShot=null;Rink.official.horn()}else resetRound()
  }return
 }
 if(state.phase==='ready'){
  state.stageTime-=dt;
  if(state.stageTime>0)return;
  Rink.faceoff.drop()
 }
 if(state.rules){if(!Rink.official.before())return}
 else if(state.mode==='match'&&!state.ot&&!state.draw?.practice){
  state.time=Math.max(0,state.time-state.clockStep);
  if(state.time<=0){
   Rink.boards.finish('end');
   if(state.score[0]!==state.score[1]){state.phase='end';playSound('whistle');hooks.finish();return}
   state.ot=true;resetRound(0,'overtime');say('ОВЕРТАЙМ','До первого гола',1.35);return
  }
 }
 if(!state.dekeDrill&&((state.mode==='pair'||state.mode==='trio')&&state.p.holder?.t===1||state.mode!=='match'&&state.mode!=='free'&&state.p.loose>4&&state.p.y>M+60)){
  const lost=state.p.holder?.t===1;resetRound();feedback(lost?'Защитник забрал шайбу · ещё раз':'Новая попытка');return
 }
 Rink.bench.tick();Rink.reactions.tick();
 Rink.boards.step();Rink.boards.protect();
 Rink.dekes.input();
 keys.queue=Math.max(0,keys.queue-dt);
 if(keys.returnPass&&(keys.returnPass.until<state.age||state.p.target!==keys.returnPass.receiver))keys.returnPass=null;
 Rink.tactics.plan();Rink.crease.prepare();
 if(keys.crease&&(keys.crease.id!==state.p.attempt||state.age>keys.crease.until))keys.crease=null;
 for(const s of state.men){
  for(const k of ['block','box','pinWait','lock','poke','stun','cool','down','rush','follow','glide','think','aiDelay','impactTime','startBurst','deke','dekeWait'])s[k]=Math.max(0,s[k]-dt);
  if(s.movePuck&&(!s.deke||s!==state.p.holder||s.down||s.stun||state.pin))Rink.dekes.end(s);
  if(s.poke){s.tipX=s.stick.x;s.tipY=s.stick.y}
  if(state.rules?.delay?.team===s.t)s.challenge=null;
  if(s.rush&&s.cpuCheck&&s.checkCarrier!==state.p.holder)Rink.discipline.pullUp(s);
  if(s.challenge){
   if(s===state.user&&!state.aiOnly)s.challenge=null;
   else teams.challenge(s)
  }
 }
 // В матче решения всех полевых готовятся до первого сдвига координат.
 if(Rink.systems.enabled()){
  state.collecting=true;state.afterPlan=null;
  for(const s of state.men){
   s.motion=null;
   if(state.pin&&(s===state.pin.h||s===state.pin.d))continue;
   if(s===state.user&&!state.aiOnly&&state.p.target!==s||state.ruleDrill&&s.drawLock>0)continue;
   if(!Rink.bench.skate(s))teams.ai(s);if(!s.motion)s.motion=false
  }
  state.collecting=false;
  state.afterPlan?.();state.afterPlan=null
 }
 for(const s of state.men){
  if(s.drawLock>0){s.drawLock=Math.max(0,s.drawLock-dt);s.motion=null;continue}
  if(s.motion===false){s.motion=null;continue}
  if(state.dekeDrill&&Rink.dekeDrills.skate(state.dekeDrill,s))continue;
  if(s.motion){skating.move(s,...s.motion);s.motion=null}
  else if(state.pin&&(s===state.pin.h||s===state.pin.d)){
   skating.move(s,0,0,false,null)
  }else if(s===state.user&&!state.aiOnly&&state.p.target!==s){
   const focus=state.p.holder===s?null:state.p;
   if(state.handOff===s&&(keys.x||keys.y)){Rink.record('steer',{number:s.number});state.handOff=null}
   const bank=Rink.dekes.chase(s)||Rink.bank.skate(s);
   const move=bank||(keys.contest||Rink.defense.enabled()||keys.defense?.tap?Rink.defense.steer(s):null);
   skating.move(s,move?.x??keys.x,move?.y??keys.y,(keys.run||move?.fast)&&!bank,state.mode==='free'?null:focus,keys.brake||move?.brake)
  }else if(state.creaseDrill){
   skating.move(s,0,0,false,null)
  }else if(state.boardDrill&&Rink.boards.train(s)){
   continue
  }else if(state.checkDrill){
   const lane=state.checkDrill;
   skating.move(s,lane.vx/tune.speed,lane.vy/tune.speed,false,null)
  }else teams.ai(s)
 }
 for(const g of state.keepers.slice())if(!Rink.bench.guard(g))Rink.goalies.guard(g);
 const receiver=state.p.target;
 physics.collide();
 Rink.fouls.sticks();
 if(state.phase==='whistle'){Rink.official.after();return}
 if(state.p.frozen){
  // Решение вратаря приходится на конец шага. При равенстве времени звучит сирена.
  if(state.rules){
   state.rules.fraction=1;
   if((!state.ot||state.rules.stage==='cup')&&state.time<=state.clockStep+1e-8){Rink.official.after();return}
  }
  Rink.goalies.outlet(state.p.frozen)
 }
 else if(state.mode!=='free')physics.battle();
 if(state.rules){
  Rink.official.after();
  if(state.phase!=='live')return
 }
 if(receiver?.t===0&&state.p.target!==receiver&&state.p.holder!==receiver){
  keys.queue=0;keys.queuedAim=null;keys.returnPass=null;
  if(state.handOff===receiver)state.handOff=null;
  if(!state.p.target)state.p.route=null
 }
 if(state.creaseDrill)Rink.crease.evaluate(state.creaseDrill);
 if(state.boardDrill)Rink.boards.evaluate(state.boardDrill);
 if(state.checkDrill)Rink.shoulder.evaluate(state.checkDrill);
 if(state.draw?.released&&!state.draw.done)Rink.faceoff.judge(state.draw);
 if(state.lesson)Rink.school.judge(state.lesson);
 if(state.trial)Rink.stops.evaluate();
 if(state.bank&&state.phase==='live'&&state.p.loose>2.65){
  hooks.resetInput();resetRound()
 }
}

function updateParticles(){

 for(let m of state.marks)m.life-=dt;
 while(state.marks.length&&state.marks[0].life<=0)state.marks.shift();
 for(let i=state.dust.length-1;i>=0;i--){let b=state.dust[i];b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.life<=0)state.dust.splice(i,1)}
}

function celebrate(){
 // После сирены тела продолжают скользить, автор гола поворачивается к трибунам.
 const passed=tune.goalPause-state.stageTime;
 Rink.flight.step(state.p,dt);
 state.p.y=approach(state.p.y,opp(state.goalTeam)+dir(state.goalTeam)*12,dt*167);
 state.p.x=clamp(state.p.x,-15,15);
 for(const s of state.men){
  const won=s.t===state.goalTeam,lead=s===state.scorer;
  s.goalPose=approach(s.goalPose,won?1:-1,dt*(lead?4.6:2.6));
  s.follow=Math.max(0,s.follow-dt);s.drive*=.93;s.braking*=.92;
  s.down=Math.max(0,s.down-dt);s.wind*=.88;
  const target=lead?{x:s.x<0?-185:185,y:opp(s.t)-dir(s.t)*115}:state.scorer;
  const aim=won&&target?angle(s,target):s.face;
  const speedTo=won&&target&&dist(s,target)>48?(lead?92:118):0;
  s.vx=mix(s.vx,speedTo*cos(aim),dt*5);
  s.vy=mix(s.vy,speedTo*sin(aim),dt*5);
  s.x+=s.vx*dt;s.y+=s.vy*dt;
  s.face=turn(s.face,lead&&passed>.43?PI*.49:aim,dt*5.2);s.glance=s.face;
  s.transfer*=.88;s.lean*=.94;s.brake=false;
  physics.wall(s,Rink.geo.bodyR,0);physics.netSolid(s,Rink.geo.bodyR);skating.stickPos(s)
 }
 for(const g of state.keepers)g.drop=approach(g.drop,g.t===state.goalTeam?0:1,dt*7);
}

Object.assign(Rink.match, { player, goalie, begin, resetRound, tick, updateParticles, celebrate });
})();
