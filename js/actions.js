// Владение, выбор партнёра, подготовка и выпуск броска, отбор.
'use strict';
(() => {
const { B, H, N, abs, accent, angle, clamp, cos, diff, dir, dist, feedback, gap, hyp, impact, keys, mix, opp, playSound, sin, state, tune, turn } = Rink;

const {aimLimit}=Rink.geo;
function take(s){
 if(state.p.z>Rink.flight.bladeTop)return;
 if(state.rules&&Rink.official.touch(s,'control'))return;
 Rink.flight.floor(state.p);
 if(state.pin)Rink.boards.finish('take');
 if(state.p.holder&&state.p.holder!==s)state.p.holder.shield=state.p.holder.shelter=0;
 state.p.contacts.clear();state.p.deflected=false;state.p.bounce=null;state.p.putBack=false;
 keys.defense=null;keys.mark=null;Rink.cancelContest();
 const puck=state.p;
 keys.samples=null;keys.combo=null;keys.gesture=null;puck.thread=null;
 puck.chip=null;
 if(state.bank?.stage==='back')state.bank.stage='finish';
 Rink.record(puck.target===s?'receive':'control',{team:s.t,number:s.number,attempt:puck.attempt,x:s.x,y:s.y});
 const cmd=keys.crease;
 const queued=!state.aiOnly&&s.t===0&&cmd&&cmd.id===puck.attempt&&cmd.team===puck.attackSide&&cmd.until>=state.age&&puck.rebound>0?cmd:null;
 const defensive=puck.rebound>0&&puck.attackSide===1-s.t;
 keys.crease=null;s.block=0;s.clearUntil=defensive?state.age+.70:0;
 puck.attempt=null;
 if(state.handOff&&s!==state.handOff)state.handOff=null;
 let prev=state.p.last,receiver=state.p.target;
 const second=state.p.rebound>0&&state.p.attackSide===s.t;
 const snap=second&&s.t===0&&!state.aiOnly&&(keys.followUp>0||!!queued);
 const give=keys.returnPass;
 keys.returnPass=null;
 if(state.run&&state.run.t!==s.t)state.run=null;
 if(state.offer&&state.offer.t!==s.t)state.offer=null;
 if(second)state.stats.rebounds[s.t]++;
 state.p.rebound=0;keys.followUp=0;state.p.lastShot='';
 if(prev&&receiver&&s!==prev){
  if(prev.t===s.t){if(!prev.keeper)state.stats.complete[s.t]++;state.p.lastPass=state.age;state.p.passTeam=s.t}
  else {state.stats.intercept[s.t]++;state.p.passTeam=-1}
 }
 const keeper=state.keepers.find(g=>g.t!==s.t);
 const controlled=!state.aiOnly&&s.t===0;
 const rookie=Rink.tactics.rookie(s.t),pro=Rink.tactics.pro(s.t);
 // На лёгком уровне бросаем с ходу только из ближней открытой позиции.
 // После поперечного паса в большинстве допускаем бросок с круга,
 // когда никто не закрывает дорожку. Ручному игроку оставляем выбор.
 const seam=!controlled&&!rookie&&s===receiver&&prev?.t===s.t&&prev.x*s.x<0&&abs(prev.x-s.x)>112&&
  state.rules&&Rink.penalties.short(1-s.t)&&state.lines[1-s.t].all.every(m=>gap(s,Rink.goal(s.t),m)>12);
 const cpuShot=!controlled&&keeper&&prev&&!prev.keeper&&prev.t===s.t&&
   abs(diff(angle(s,Rink.goal(s.t)),s.face))<2.32&&
   (!rookie||dist(s,Rink.goal(s.t))<110&&abs(s.x)<74&&abs(keeper.x-s.x)>41)&&
   (opp(s.t)-s.y)*dir(s.t)>42&&dist(s,Rink.goal(s.t))<(seam?228:pro?210:189)&&
   abs(keeper.x-s.x)>.48*abs(s.x)+(pro&&keeper.vx*s.x<0?4:9);
 const instant=s===receiver&&prev&&prev.t===s.t&&!prev.keeper&&(controlled?keys.queue>0:cpuShot);
 const aim=controlled?keys.queuedAim??(instant?Math.sign(s.x||s.side)*aimLimit:null):keeper?(keeper.x>0?-14:14):null;
 state.p.route=null;state.p.controlAt=state.age;state.p.still=0;
 s.contact={x:state.p.x-s.x,y:state.p.y-s.y,at:state.age};
 if(!prev&&!receiver||hyp(s.contact.x,s.contact.y)>30)s.contact=null;
 state.p.holder=s;state.p.last=s;state.p.shot=false;state.p.target=null;state.p.flight=0;state.p.trail.length=0;state.p.origin=null;state.p.loose=0;
 for(const q of state.men)if(q.t!==s.t)q.think=Math.max(q.think,Rink.systems.enabled()?(Rink.tactics.pro(q.t)?.17:.27):.23+q.i*.051);
 // Разворот после подбора требует времени. Ручную команду не задерживаем.
 const turnCost=second?abs(diff(angle(s,Rink.goal(s.t)),s.face))/Math.PI:0;
 const deep=(opp(s.t)-s.y)*dir(s.t);
 const settle=rookie ? clamp((deep-85)*.0015+.18,.18,.48) : pro ? (deep>250?.173:.105) : deep>250&&!controlled ? .265 : .13;
 s.aiDelay=second ? (rookie?.155:.072)+.06*turnCost : settle;
 s.think=.06;s.poke=0;s.rush=0;s.challenge=null;
 if(!state.aiOnly){
  if(s.t===0)state.user=s===state.dekeDrill?.mate?state.dekeDrill.u:s;
  keys.held=false;keys.quick=null;keys.dekeButton=false
 }
 if(state.run?.runner===s)state.run=null;
 s.secondChance=second?state.age+.4:0;
 if(give?.receiver===s&&prev?.t===s.t&&controlled&&give.until>=state.age){
  const to=bestMate(s,give.x,give.y);
  if(to)arm(s,'pass',0,to)
 }else if(queued&&defensive)Rink.crease.clear(s,queued.side);
 else if(snap||instant)arm(s,'shot',snap?.64:.78,null,!!instant,instant?aim:queued?(abs(queued.side)>.2?queued.side*aimLimit:keeper?-Math.sign(keeper.x||s.x||s.side)*14:null):null);
 if(second&&s.t===0&&!state.aiOnly)accent(snap?'ДОБИВАНИЕ':'ПОДБОР',.52);
 keys.queue=0;keys.queuedAim=null;
 playSound('pickup')
}

function release(s,vx,vy,delay=.2){
 Rink.flight.floor(state.p);state.p.touchedBy=null;
 if(state.pin?.h===s)Rink.boards.finish(s.intent?.kind||'lost');
 state.p.chip=null;keys.crease=null;s.clearUntil=0;
 s.shield=s.shelter=0;
 state.p.contacts.clear();state.p.deflected=false;state.p.blockedAttempt=undefined;
 state.p.bounce=null;state.p.putBack=false;state.p.trail.length=0;
 keys.defense=null;keys.mark=null;Rink.cancelContest();
 if(s.movePuck)Rink.dekes.end(s);
 keys.samples=null;keys.combo=null;keys.gesture=null;state.p.thread=null;
 s.releasedAt=state.age;
 state.p.holder=null;state.p.target=null;state.p.last=s;state.p.shot=false;state.p.flight=0;state.p.vx=vx;state.p.vy=vy;state.p.lock=.042;state.p.loose=0;state.p.origin=null;
 s.lock=delay;s.intent=null;s.contact=null;state.p.route=null;
 if(s===state.user){keys.held=false;keys.quick=null;keys.queue=0;keys.dekeButton=false}
}

function selectDefender(){
 if(state.creaseDrill)return;
 keys.crease=null;
 keys.defense=null;keys.mark=null;Rink.cancelContest();
 const list=state.men.filter(m=>m.t===0&&!m.changing&&m!==state.user&&m.down<=0&&m.stun<=0&&m.rush<=0&&!m.block);
 const value=m=>{
  if(Rink.systems.enabled()){
   const p=state.p,spot={x:p.x+p.vx*.12,y:p.y+p.vy*.12};
   return Rink.systems.eta(m,spot)+(m.y<p.y-13?.17:0)+(m.role==='slot'&&abs(m.x)<55&&dist(m,p)>92?.12:0)
  }
  const p=state.p,deep=p.holder&&m.y<p.y-10?78:0;
  return Rink.tactics.nearPuck(m)+deep
 };
 if(list.length){
  if(state.pin?.d===state.user)Rink.boards.finish('switch');
  state.p.chip=null;
  state.user=list.sort((a,b)=>value(a)-value(b))[0];
  state.user.challenge=null;keys.held=false;keys.quick=null;keys.dekeButton=false;keys.queue=0;keys.followUp=0
 }
}
const routeTo=Rink.passing.classic;
function laneClear(s,f){
 const from=s.keeper?s:state.p.holder===s?state.p:s;
 const aim=Rink.passing.route(s,f,from);
 if(Rink.flight.passPlan(s,f,aim,from))return true;
 if(aim.safe!==undefined)return aim.safe;
 const point={x:aim.tipX,y:aim.tipY};
 const len=dist(from,point);
 return !state.men.some(o=>{
  if(o.t===s.t||o.down>0||o.stun>0)return false;
  const ahead=clamp(dist(from,o)/aim.speed,0,.19);
  const at={x:o.x+o.vx*ahead,y:o.y+o.vy*ahead};
  return gap(from,point,at)<10||gap(from,point,o.stick)<9&&dist(from,o.stick)<len
 })
}
function bestMate(s,x=0,y=0){
 let best=null,lo=Infinity;
 const directed=hyp(x,y)>.19,smart=Rink.passing.assisted(s);
 for(const f of state.men){
  if(f===s||f.changing||f.t!==s.t||f.down>0||f.stun>0||f.rush>0||dist(f,s)<31)continue;
  const n=dist(f,s),blocked=!laneClear(s,f);
  if(Rink.systems.enabled()){
   if(f.block)continue;
   const at=state.p.holder===s?state.p:s;
   const pass=Rink.passing.route(s,f,at);
   const target={x:pass.tipX,y:pass.tipY};
   if(Rink.passing.netBetween(at,target))continue;
   if(directed){
    const aim=Math.atan2(y,x);
    const delta=abs(diff(aim,angle(s,f)))*.68+abs(diff(aim,angle(at,target)))*.32;
    const cost=delta*490+n*.087+(blocked?45:0);
    if(cost<lo){best=f;lo=cost}
    continue
   }
  }
  const offset=directed?abs(diff(Math.atan2(y,x),angle(s,f))):0;
  const sector=Math.round(offset/(Math.PI/4));
  const gain=(f.y-s.y)*dir(s.t);
  // При явном направлении приоритет у выбранного фланга, даже под давлением.
  const runner=state.run?.runner===f&&state.run.until>state.age;
  const deliberate=smart&&directed&&offset<.49;
  const cost=n*.27-gain*.36+(blocked?(smart?235:directed?108:167):0)+[0,48,165,420,525][sector]-
   (runner&&!directed&&(!blocked||state.run.manual)?148:0)-(deliberate?650:0);
  if(cost<lo){best=f;lo=cost}
 }
 return best
}
function sendPass(s,f,cut=false,flat=false){
 const p=state.p,route=Rink.passing.route(s,f,p);
 const lift=!flat&&Rink.flight.passPlan(s,f,route,p);
 if(lift)route.speed=lift.speed;
 Rink.tactics.afterPass(s,f,route,cut);
 if(state.run?.manual)accent('ПАС И ВЫХОД',.7);
 const dx=route.tipX-p.x,dy=route.tipY-p.y;
 const len=hyp(dx,dy)||1;
 // Коридор и адресат остаются прежними. Ошибка выпуска поворачивает вектор,
 // сохраняя скорость и время полёта подкидки.
 const backhand=!s.keeper&&(dy*cos(s.face)-dx*sin(s.face))*s.side<-.48*len;
 const error=s.skill?Rink.rosters.passError(s)*(backhand?1.12:1):0,c=cos(error),b=sin(error);
 const vx=(dx*c-dy*b)/len*route.speed,vy=(dy*c+dx*b)/len*route.speed;
 if(s.keeper){
  Rink.flight.floor(p);p.touchedBy=null;
  Object.assign(p,{vx,vy,frozen:null,holder:null,last:s,shot:false,lock:.055,loose:0});
  state.stats.outlets[s.t]++
 }else{
  release(s,vx,vy,.16);state.stats.pass[s.t]++
 }
 if(state.rules)Rink.official.directed(s,'pass');
 p.attempt=null;Rink.record('pass',{from:s.number||1,to:f.number,team:s.t,kind:route.kind,x:route.x,y:route.y});
 if(!s.keeper&&route.kind!=='standard'){
  state.stats[route.kind][s.t]++;
  if(state.mode!=='match')feedback(route.kind==='lead'?'Пас на ход':'Пас под крюк')
 }
 p.route=route;p.target=f;p.flight=len/route.speed+.24;
 if(lift)Rink.flight.saucer(s,lift);
 p.trail.length=0;keys.queuedAim=null;keys.queue=0;keys.returnPass=null;
 if(!state.aiOnly&&s.t===0){
  state.user=f===state.dekeDrill?.mate?state.dekeDrill.u:f;state.handOff=state.user;Rink.record("marker",{number:f.number});f.challenge=null;keys.held=false;
  if(!s.keeper)route.input={x:keys.screenX??keys.x,y:keys.screenY??keys.y,active:false}
 }
 playSound('pass')
}
function passVector(){
 return hyp(keys.aimX,keys.aimY)>.15?[keys.aimX,keys.aimY]:[keys.x,keys.y]
}
// Вынос летит по выбранному вектору без поиска ворот или принимающего.
function clearVector(){
 if(state.mode!=='match'||state.phase!=='live'||state.aiOnly||state.p.holder!==state.user)return null;
 const s=state.user;
 if(s.intent?.kind==='dump')return s.intent;
 if(!keys.held||s.intent||s.down||s.stun||state.pin)return null;
 let {x,y}=keys;
 if(hyp(x,y)<.2)[x,y]=passVector();
 const l=hyp(x,y);
 return l>.19?{dx:x/l,dy:y/l}:{dx:cos(s.face),dy:sin(s.face)}
}
// За своей синей короткий бросок отправляет шайбу в свободный фланг.
const tapLimit=.23;
const shotPower=stamp=>clamp(Rink.heldFor(keys.charge,stamp)/tune.releaseTime,0,1);
function canQuickClear(stamp){
 const s=state.user;
 if(state.mode!=='match'||state.phase!=='live'||state.aiOnly||!s||state.p.holder!==s||
    state.pin||s.down||s.stun||s.intent||state.p.frozen||Rink.crease.canClear(s))return false;
 if(keys.held)return keys.quick?.s===s&&Rink.heldFor(keys.charge,stamp)+1e-9<tapLimit;
 return Rink.official.depth(1-s.t,state.p.y)>Rink.geo.FT/2+Rink.geo.puckR
}
function quickVector(s,manual=true){
 const p=state.p,d=dir(s.t),deep=(p.y-Rink.own(s.t))*d;
 const safe=Math.sign(p.x||s.x||s.side);
 // Вдоль борта сохраняем продольную скорость. За воротами сначала обходим сетку.
 const lane=side=>{
  // Из-за сетки направляем шайбу к скруглению, не в заднюю стенку ворот.
  if(deep< -Rink.geo.netDepth&&abs(p.x)<N+4){
   const room=Math.max(0,-deep-Rink.geo.netDepth-2);
   const exit=Math.max(2,N+5-side*p.x);
   const slope=clamp(room/exit,0,.92),norm=hyp(1,slope);
   return {dx:side/norm,dy:d*slope/norm}
  }
  const wide=deep<22?1.35:clamp((B-18-side*p.x)/265,.12,1.18);
  const norm=hyp(wide,1);
  return {dx:side*wide/norm,dy:d/norm}
 };
 if(deep<55&&abs(p.x)>7)return lane(safe);
 if(manual&&abs(keys.x)>.23)return lane(Math.sign(keys.x));
 const room=side=>{
  const {dx,dy}=lane(side),end={x:p.x+dx*249,y:p.y+dy*249};
  let best=86;
  for(const q of state.men)if(q.t!==s.t&&!q.stun&&!q.down)best=Math.min(best,gap(p,end,q));
  return best
 };
 return lane(room(-safe)>room(safe)+12?-safe:safe)
}
function quickClear(s){
 const nearNet=(state.p.y-Rink.own(s.t))*dir(s.t)<55;
 const {dx,dy}=nearNet||abs(keys.x)>.23?quickVector(s):keys.quick.aim;
 s.intent={kind:'dump',dx,dy,power:.4,quick:true};
 keys.held=false;keys.quick=null;keys.queue=0;keys.returnPass=null;
 fire(s)
}
function manualClear(v,stamp){
 const s=state.user,{dx,dy}=v;
 const power=shotPower(stamp);
 const wait=.046+.036*power+.043*abs(diff(Math.atan2(dy,dx),s.face));
 s.intent={kind:'dump',dx,dy,x:s.x+dx*200,y:s.y+dy*200,left:wait,total:wait,power};
 keys.held=false;keys.quick=null;keys.returnPass=null;keys.queue=0;s.poke=0
}
function passKey(cut=false,stamp){
 if(state.penaltyShot)return;
 if(state.boardDrill?.finished)return;
 Rink.record("input",{action:cut?"cut":"pass",phase:state.phase});
 if(Rink.faceoff.press())return;
 if(state.phase!=='live'||state.p.frozen)return;
 if(state.p.holder===state.user){
  if(state.user.intent?.kind==='dump')return;
  const v=!cut&&clearVector();
  if(v){manualClear(v,stamp);return}
  const bank=!cut&&Rink.bank.plan();
  if(bank?.aimed){Rink.bank.send(bank);return}
  if(state.bank)return;
  let to=bestMate(state.user,...passVector());
  if(!to&&state.mode==='solo'){release(state.user,cos(state.user.face)*442,sin(state.user.face)*442);playSound('pass');return}
  if(to&&!state.user.stun){
   keys.held=false;arm(state.user,'pass',0,to);
   if(state.user.intent?.kind==='pass'){state.user.intent.cut=cut;fire(state.user)}
  }
 }else if(state.p.target===state.user&&state.p.last?.t===0&&!state.p.last.keeper){
  const [x,y]=passVector();
  keys.queue=0;keys.queuedAim=null;
  keys.returnPass={receiver:state.user,x,y,until:state.age+state.p.flight}
 }else if(!state.p.target||state.p.target.t!==0)selectDefender()
}

function trick(forcedSide=0){
 const s=state.user;
 if(state.boardDrill?.finished||state.phase!=='live'||s.down||s.stun||state.p.frozen||state.checkDrill?.kind||state.mode==='free'||state.bank&&state.bank.stage!=='finish')return;
 if(state.p.holder!==s){check(s);return}
 if(s.intent||s.deke||s.dekeWait>0||keys.held||state.pin)return;
 Rink.dekes.button(s,forcedSide)
}
function feint(s,side,kind='shoulder'){
 return Rink.dekes.start(s,kind,side,s.face,'ai')
}

function actionDown(stamp){
 Rink.record("input",{action:"shoot"});
 if(Rink.faceoff.press(true))return;
 if(state.creaseDrill?.done||state.boardDrill?.finished||state.phase!=='live'||state.p.frozen||keys.held||state.user.down>0||state.user.stun>0||state.checkDrill?.kind)return;
 if(state.bank&&state.bank.stage!=='finish')return;
 if(state.p.target===state.user&&state.p.flight>0){
  if(state.p.last&&!state.p.last.keeper){
   keys.queue=Math.min(1.08,state.p.flight+.02);
   keys.returnPass=null;
   keys.queuedAim=keys.goalX!==null||abs(keys.across??keys.x)>.2?aimBias(state.user)*aimLimit:null
  }
  return
 }
 if(Rink.crease.canClear(state.user)){Rink.crease.clear(state.user,keys.across??keys.x);return}
 if(Rink.crease.window()===0&&Rink.crease.queue())return;
 if(!state.p.holder&&state.p.rebound>0&&state.p.attackSide===0){
  keys.followUp=tune.reboundWindow;return
 }
 keys.quick=canQuickClear()?{s:state.user,aim:quickVector(state.user)}:null;
 keys.held=true;keys.charge=Rink.startHold(stamp);
}

function actionUp(stamp){
 if(!keys.held)return;
 if(canQuickClear(stamp)){quickClear(state.user);return}
 keys.held=false;keys.quick=null;
 if(state.phase!=='live'||state.user.down>0||state.user.stun>0)return;
 if(state.p.holder===state.user)arm(state.user,'shot',shotPower(stamp));
 else if(state.p.target===state.user)keys.queue=.38;
 else if(Rink.heldFor(keys.charge,stamp)>=.26&&state.mode!=='match')check(state.user);else jab(state.user);
}

function jab(s){
 if(state.boardDrill?.finished||state.pin?.d===s)return;
 if(s.cool>0||s.down>0||s.stun>0||state.p.holder===s)return;
 s.lastJab=state.age;s.foulChecked=false;s.pokeAngle=turn(s.face,angle(s,state.p),1.05);
 s.tipX=s.stick.x;s.tipY=s.stick.y;
 Rink.record('pokeStart',{team:s.t,number:s.number,angle:s.pokeAngle,x:s.x,y:s.y});
 s.poke=.23;s.cool=.48;s.rush=0;state.stats.pokes[s.t]++;playSound('swish')
}

function check(s,committedAngle=null,closeTarget=null){
 if(state.creaseDrill?.done)return;
 if(s===state.user&&!state.aiOnly&&committedAngle===null){
  if(Rink.crease.window()===-1){
   const q=Rink.defense.pick(s);
   if(q){Rink.defense.startTap(s,q,false);return}
  }
  if(Rink.crease.start(s))return;
  if(Rink.crease.window()===1&&Rink.crease.queue())return
 }
 if(state.boardDrill?.finished||state.pin?.d===s)return;
 if(s.cool>0||s.down>0||s.stun>0||state.p.holder===s||state.p.frozen||state.p.target===s||state.checkDrill?.kind)return;
 let a=s===state.user&&!state.aiOnly&&hyp(keys.x,keys.y)>.25?Math.atan2(keys.y,keys.x):s.face;
 if(state.p.holder&&state.p.holder.t!==s.t&&dist(s,state.p.holder)<76&&abs(diff(a,angle(s,state.p.holder)))<.7)a=angle(s,state.p.holder);
 if(committedAngle!==null)a=committedAngle;
 const manual=s===state.user&&!state.aiOnly;
 const target=committedAngle!==null?closeTarget:state.p.holder;
 const away=target&&hyp(keys.x,keys.y)>.48&&abs(diff(a,angle(s,target)))>1.94;
 const close=manual&&!away&&target&&dist(s,target)<=33?Rink.defense.closeAngle(s,target):null;
 if(close!==null&&(committedAngle===null||abs(diff(close,a))<.01)){
  Rink.shoulder.start(s,close,target)
 }else Rink.shoulder.start(s,a)
}

function aimBias(s){
 if(s===state.user&&!state.aiOnly&&keys.goalX!==null)return keys.goalX;
 const across=keys.across??keys.x;
 return abs(across)>.17?clamp(across*1.45,-1,1):clamp(s.x/190,-.76,.76)
}
function arm(s,kind,power=0,to=null,one=false,aim=null){
 if(state.p.holder!==s||s.down>0||s.stun>0||s.intent&&kind!=='pass')return;
 if(state.boardDrill?.finished||state.checkDrill||state.bank&&state.bank.stage!=='finish')return;
 const isPass=kind==='pass',y=isPass?to.y:opp(s.t);
 // Обе команды читают положение щитков. Открытый верх важнее дальней дистанции.
 if(!isPass&&!one&&s.secondChance<=state.age&&(state.aiOnly||s!==state.user)&&state.mode==='match'){
  const g=state.keepers.find(k=>k.t!==s.t);
  if(g&&dist(s,g)>56&&(g.drop>.58||!Rink.tactics.rookie(s.t)&&
    Math.sin(state.age*2.7+Rink.tactics.aimPhase(s))>.48))
   power=Math.max(power,g.drop>.58?.92:.82)
 }
 const bias=aimBias(s);
 const x=isPass?to.x:clamp(aim??bias*aimLimit,-aimLimit,aimLimit);
 const a=Math.atan2(y-s.y,x-s.x),delta=abs(diff(a,s.face));
 // Подготовка и контакт. Разворот нельзя обойти нажатием кнопки.
 const putBack=kind==='shot'&&s.secondChance>state.age;
 const wait=one?.042:isPass?.035:(putBack?.032:.049+.062*power)+Math.max(0,delta-.94)*.069;
 s.intent={kind,to,power,x,y,left:wait,total:wait,one,putBack,directed:s===state.user&&keys.goalX!==null};s.poke=0
}

function fire(s){
 const a=s.intent;if(!a||state.p.holder!==s)return;
 // Выпуск через физику может попасть ровно на последний шаг штрафа.
 if(state.rules&&state.phase==='live'&&!state.penaltyShot)Rink.penalties.sync(state.rules.fraction,true);
 if(a.kind==='dump'){
  // Состав может измениться между замахом и вылетом шайбы.
  const exempt=!!(state.rules?.hybrid&&Rink.penalties.short(s.t));
  const speed=a.pk?(exempt?758:clamp(355-(state.p.y-Rink.own(s.t))*dir(s.t)*.31,243,360)):mix(575,894,a.power);
  release(s,a.dx*speed,a.dy*speed,.21);
  if(!a.quick&&a.power>.76){
   state.p.air='clear';state.p.vz=60+90*(a.power-.76)/.24
  }
  Object.assign(state.p,{attempt:null,attackSide:-1,rebound:0,lastShot:''});
  if(state.rules)Rink.official.directed(s,'clear');
  state.stats.clears[s.t]++;s.follow=.16;s.wind=0;
  Rink.record('clear',{team:s.t,number:s.number,manual:!a.pk,pk:!!a.pk,exempt,speed,quick:!!a.quick,dx:a.dx,dy:a.dy,power:a.power});
  if(!a.pk)accent('ВЫНОС',.56);playSound('slap');return
 }
 if(a.kind==='clear'){Rink.crease.chip(s,a);return}
 if(a.kind==='pass'){
  if(Rink.systems.enabled()&&(!a.to||a.to.changing||a.to.down||a.to.stun||a.to.rush||a.to.block||
   (s!==state.user||state.aiOnly)&&!laneClear(s,a.to))){s.intent=null;s.think=0;return}
  sendPass(s,a.to,!!a.cut)
 }else{
  const grip=s.skill?Rink.rosters.aim(s,a.one):null;
  const v=(a.one?tune.oneTimer:mix(tune.wrist,tune.slap,a.power))*(s.skill?.shot??1)*(grip?.speed??1);
  const aim=Math.atan2(a.y-state.p.y,a.x-state.p.x);
  const directed=s===state.user&&!state.aiOnly&&a.directed;
  const theta=(a.one||directed?aim:turn(s.face,aim,.9))+(grip?.angle??0);
  release(s,v*cos(theta),v*sin(theta),.25);state.p.shot=true;
  if(state.rules)Rink.official.directed(s,'shot');
  state.p.origin={x:state.p.x,y:state.p.y};state.shots[s.t]++;
  state.p.attempt=++state.sequence;state.p.putBack=!!a.putBack;
  Rink.flight.shoot(s,a);
  Rink.record('shot',{id:state.sequence,team:s.t,number:s.number,x:s.x,y:s.y,aim:a.x,power:a.power,one:a.one});
  if(a.one)state.stats.one[s.t]++;
  if(a.putBack)state.stats.followShots[s.t]++;
  state.p.lastShot=a.one?'С ХОДУ':a.putBack?'ДОБИВАНИЕ':a.power>.55?'ЩЕЛЧОК':'КИСТЕВОЙ';
  state.p.deflected=false;
  if(state.p.air==='high')state.p.lastShot='ВЕРХОМ';
  if(a.one||a.putBack||state.p.air==='high')accent(state.p.lastShot,.6);
  if(a.one||a.power>.6)impact(.6);
  s.wind=0;
  if(s.t===0){state.shotStyle=state.p.air==='high'?'Бросок верхом':a.one?'С ходу':a.putBack?'Добивание':a.power>.55?'Щелчок':'Кистевой';feedback(state.shotStyle)}
  playSound(a.one||a.power>.55?'slap':'shot')
 }
 s.follow=a.kind==='pass'?.13:.245;
}

Object.assign(Rink.actions, { shotPower, canQuickClear, quickVector, clearVector, feint, take, release, selectDefender, bestMate, routeTo, sendPass, laneClear, passVector, passKey, trick, actionDown, actionUp, jab, check, aimBias, arm, fire });
})();
