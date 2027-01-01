// Общая модель управления для клавиатуры и касаний.
'use strict';
(() => {
const { actions, camera: lens, hyp, keys, state, ui, view } = Rink;
const { $, can } = Rink.view;
Rink.hooks.defenseAssist=()=>view.touch&&Rink.bind.mobileAssist;
Rink.hooks.checkHelp=()=>!view.touch||Rink.bind.mobileAssist;

function device(name){
 if(name!==view.device){
  if(view.screen==='play'&&!view.demonstrating)ui.clearInput();
  if(name!=='keyboard')Rink.mouseLock.release();
  view.device=name;
  document.body.classList.toggle('gamepad',name==='pad');
 }
 view.touch=name==='touch';
 $('pad').hidden=!view.touch||view.screen!=='play'||view.demonstrating||Rink.post.active||!!Rink.broadcast?.active
}
function setAim(x=0,y=0,goalX=null){
 keys.aimX=x;keys.aimY=y;keys.goalX=goalX
}
function setMotion(x,y){
 // Поперечное отклонение для броска оставляем в координатах кнопок.
 // Поворот ТВ-камеры сам по себе не должен менять выбранную штангу.
 keys.screenX=x;keys.screenY=y;keys.across=Rink.profiles.side?y:x;
 [keys.x,keys.y]=lens.inputVector(x,y);
 // В первом уроке с ТВ-камерой направление → на подсказке ведёт вдоль льда.
 // В матче и серии без подсказок остаётся обычная проекция на экран.
 const q=state.dekeDrill;
 if(view.touch&&Rink.profiles.side&&q?.index===0&&!q.duel&&!q.demo&&!q.challenge&&q.id!=='turn'&&x>0&&Math.abs(y)<x*.13){
  keys.x=0;keys.y=-hyp(x,y)
 }
}
function mouseAim(){
 const point=lens.mouse(view.mouse.x,view.mouse.y);
 if(!point)return setAim();
 const {x:px,y:py}=point;
 const dx=px-state.user.x,dy=py-state.user.y,len=hyp(dx,dy)||1;
 setAim(dx/len,dy/len,Rink.clamp(px/Rink.geo.aimLimit,-1,1))
}
const {held,lookupCode}=Rink.bind;
const down=a=>held('pc',a,code=>view.heldKeys.has(code));
function dirKeys(){
 if(view.stickID!==null)return;
 const x=Number(down('right'))-Number(down('left')),y=Number(down('down'))-Number(down('up'));
 const l=Math.max(1,hyp(x,y));setMotion(x/l,y/l);
 keys.run=down('run')||state.mode==='free'&&view.buttonID!==null;
 keys.brake=down('brake')||state.mode==='free'&&(down('pass')||view.passID!==null);
 const aim=Number(down('aimR'))-Number(down('aimL'));
 if(aim)setAim(aim,0,aim);
 else if(view.mouse)mouseAim();
 else setAim()
}
function press(code,mouse=false,stamp){
 const common=lookupCode('pc',code,'common');
 const action=common||(view.screen==='play'&&!view.demonstrating?lookupCode('pc',code,context()):null);
 if(!action&&code!=='Escape')return;
 if(action&&view.screen==='play'&&(mouse||Rink.bind.driverKey(action,code)))Rink.bind.setDesktop('mouse',false);
 if(code==='Escape'||action==='pause'){
  if(view.screen==='play')ui.pauseGame();
  else if(view.screen==='pause')ui.resumeGame();
  else if(view.screen==='confirmExit')ui.pauseGame();
  else if(view.screen==='review')Rink.review.close();
  else if(['scrum','scrumMenu'].includes(view.screen))Rink.scrumPanel.back();
  else if(['bench','benchDrills'].includes(view.screen))Rink.benchPanel.back();
  else if(view.screen==='roster')Rink.rosterPanel.back();
  else if(view.screen==='cup')Rink.cupPanel.back();
  else if(view.screen==='difficulty')ui.pauseGame();
  else if(view.screen==='pace')ui.closePace();
  else if(view.screen==='graphics')ui.closeGraphics();
  else if(['dekeList','dekeLesson','dekeCard','dekeResult'].includes(view.screen))Rink.dekeSchool.back();
  else if(['ruleSchool','ruleCall','ruleReference'].includes(view.screen))Rink.ruleSchool.back();
  else if(['rules','ruleGuide'].includes(view.screen))Rink.rulePanel.back();
  else if(['strategy','specialPlan'].includes(view.screen))ui.closePlan();
  else if(['drawMenu','drawReport'].includes(view.screen))Rink.drawPanel.back();
  else if(['school','lessonCard','report'].includes(view.screen))Rink.lessons.back();
  else if(view.screen==='penaltyMenu'){ui.lobby();ui.practices()}
  else if(view.screen==='transfer')Rink.storage.close();
  else if(view.screen==='drills'||view.screen==='end'||view.screen==='install')ui.lobby();
  else if(view.screen==='help')$('panel').querySelector('.dockC button').click();
  return
 }
 if(view.screen==='play'&&!view.demonstrating&&action==='bench')return Rink.benchPanel.open();
 if(view.screen==='play'&&!view.demonstrating&&action==='goalie')return Rink.benchPanel.quick();
 if(view.screen!=='play'||Rink.post.active||state.phase==='whistle'||Rink.broadcast?.active)return;
 if(state.dekeDrill?.demo){if(action==='repeat')ui.redo();return}
 if(view.demonstrating){if(action==='repeat')ui.startGame('pair');return}
 if(!mouse&&['pass','cut','shoot','slap'].includes(action)&&!Rink.bind.driverKey(action,code))view.mouse=null;
 const already=view.heldKeys.has(code);
 view.heldKeys.add(code);dirKeys();
 if(already)return;
 if(action==='repeat')return ui.redo();
 if(!common&&state.mode!=='free')holdAction(code,action,-1,stamp);
}
Rink.hooks.defenseNote=(label,message)=>{
 view.padFeedback={label,message,until:state.age+.58,request:keys.defense,user:state.user}
};
// Контекст выбираем при нажатии, даже если следующий кадр уже после перехвата.
function context(mode){
 const {phase,draw,p,user}=state;
 if(state.airDrill||state.mode==='free')return 'attack';
 if(phase==='ready'||draw?.released&&!draw.done&&state.age-draw.at<=.19)return 'draw';
 if(phase!=='live'||p.frozen||draw?.practice&&draw.done)return 'idle';
 if(state.penaltyShot)return !state.penaltyShot.t&&state.penaltyShot.wait<=0&&p.holder===user?'attack':'idle';
 mode??=touchMode();
 if(mode==='wait')return 'idle';
 if(p.holder===user||mode==='receive')return 'attack';
 if(mode==='block'||mode==='clear')return 'net';
 if(mode==='rebound')return 'rebound';
 return 'defense'
}
const activeKeys=new Map();
Rink.hooks.dropCommands=()=>activeKeys.clear();
function holdAction(code,action,button,stamp){
 if(activeKeys.has(code))return;
 const user=state.user;
 // У дублей одна команда до отпускания последней из нажатых кнопок.
 for(const press of activeKeys.values()){
  if(press.action===action&&press.user===user&&press.p===state.p&&press.owner===state.p.holder&&
    (!press.charge||keys.held&&press.charge===keys.charge)&&
    (action!=='hit'||press.contest&&press.contest===keys.contest)){
   activeKeys.set(code,press);return
  }
 }
 const before=keys.charge;
 const press={action,user,p:state.p,owner:state.p.holder};
 activeKeys.set(code,press);
 playAction(action,button,stamp,code);
 if(action==='shoot'||action==='poke'||action==='netPoke')press.charge=keys.held&&keys.charge!==before?keys.charge:null;
 if(action==='hit')press.contest=keys.contest
}
function endAction(code,cancel,stamp){
 const press=activeKeys.get(code);
 if(!press)return;
 activeKeys.delete(code);
 for(const other of activeKeys.values())if(other===press)return;
 const {action,user,owner,p,charge,contest}=press;
 const ended=cancel||view.screen!=='play'||state.phase!=='live'||state.user!==user||state.p!==p||p.frozen;
 if(action==='trick'&&![...activeKeys.values()].some(q=>q.action==='trick'))keys.dekeButton=false;
 if(contest&&keys.contest===contest)Rink.defense.finish(action,!!ended,stamp);
 if(charge&&keys.held&&keys.charge===charge){
  const invalid=ended||p.holder!==owner||(action==='shoot'?owner!==user:owner===user||p.target===user);
  releaseShot(!!invalid,false,stamp,action)
 }
}
function beginDefense(action,button,stamp,code){
 const pad=view.device==='pad';
 const label=button>=0?Rink.bind.label(button,'pad'):view.touch?'':code?Rink.bind.label(code,'pc'):Rink.bind.hint(action);
 view.padFeedback=null;
 Rink.defense.begin(action,label,pad&&Rink.bind.casual,button,stamp)
}
function playAction(action,button=-1,stamp,code){
 if(state.phase==='whistle'||state.phase==='goal'||state.dekeDrill?.demo)return;
 if(state.penaltyShot&&(state.penaltyShot.t||state.penaltyShot.wait>0||!['shoot','slap','trick'].includes(action)))return;
 if(state.airDrill){
  if(['pass','shoot','slap'].includes(action))Rink.flightDrill.choose(action!=='pass');
  return
 }
 if(state.draw?.practice&&state.draw.done)return;
 switch(action){
  case 'drawPass':return actions.passKey(false,stamp);
  case 'drawTie':return actions.actionDown(stamp);
  case 'switch':case 'followSwitch':case 'netSwitch':
   Rink.record('input',{action:'switch',phase:state.phase});return actions.selectDefender();
  case 'hit':
   if(state.mode==='match')return beginDefense(action,button,stamp,code);
   return actions.check(state.user);
  case 'poke':case 'netPoke':
   // Не допускаем автодобивания, если шайба перешла под крюк во время тычка.
   Rink.record('input',{action:'poke',phase:state.phase});
   if(!keys.held&&!state.user.down&&!state.user.stun&&!state.checkDrill?.kind){
    keys.held=true;keys.charge=Rink.startHold(stamp);keys.quick=null
   }
   return;
  case 'cover':{
   const block=Rink.crease.canBlock(state.user);
   if(button>=0)Rink.hooks.defenseNote(Rink.bind.label(button,'pad'),block?'БЛОК':'ВЫНОС');
   return block?Rink.crease.start(state.user):Rink.crease.queue()
  }
  case 'finish':return actions.actionDown(stamp);
  case 'pass':case 'cut':
   if(state.mode!=='duel')actions.passKey(action==='cut',stamp);
   return;
  case 'shoot':return actions.actionDown(stamp);
  case 'slap':
   if(state.p.holder===state.user){
    Rink.record('input',{action:'slap'});
    keys.held=false;actions.arm(state.user,'shot',1)
   }else if(state.p.target===state.user)actions.actionDown(stamp);
   return;
  case 'trick':
   if(state.p.holder===state.user){keys.dekeButton=true;actions.trick()}
 }
}
function release(code,cancel=false,stamp){
 if(view.demonstrating||!view.heldKeys.delete(code))return;
 dirKeys();endAction(code,cancel,stamp)
}
function releaseShot(cancel=false,touch=false,stamp,action='shoot'){
 if(cancel||action==='shoot'&&state.p.holder!==state.user){keys.held=false;keys.quick=null}
 else if(action==='poke'||action==='netPoke'){keys.held=false;keys.quick=null;actions.jab(state.user)}
 else actions.actionUp(stamp)
}
addEventListener('keydown',e=>{
 // В том же событии Enter мог открыть матч или возобновить игру из меню.
 if(e.defaultPrevented)return;
 if(e.code==='Escape'&&Rink.mouseLock.consumeEscape(e))return;
 if(Rink.broadcast?.active){
  if(e.ctrlKey||e.altKey||e.metaKey||e.code==='Tab')return;
  e.preventDefault();
  if(!e.repeat&&Rink.broadcast.canJump&&(e.code==='KeyN'||e.code==='Enter'&&document.activeElement===$('airAward')))Rink.broadcast.jump();
  else if(!e.repeat&&['Space','Escape','Enter'].includes(e.code))Rink.broadcast.skip();
  return
 }
 if(Rink.replay?.active||Rink.replay?.transitioning){
  if(e.ctrlKey||e.altKey||e.metaKey||e.code==='Tab')return;
  if(e.code==='Enter'&&!e.repeat&&e.target?.tagName==='BUTTON'&&!Rink.replay.transitioning)return;
  e.preventDefault();if(!e.repeat)Rink.replay.key(e.code);return
 }
 if(e.code==='Escape'&&view.screen==='example'){$('panel').querySelector('.backC')?.click();return}
 if(e.code==='Escape'&&Rink.design.back()){e.preventDefault();return}
 if(view.screen==='catalog'&&e.target?.tagName==='INPUT')return;
 if(Rink.main.deviceTest){
  if(e.code==='Escape'&&view.screen==='play')ui.pauseGame();
  return
 }
 if(e.ctrlKey||e.altKey||e.metaKey||view.screen==='bindings')return;
 if(view.screen==='play'&&Rink.post.active&&e.code==='Space'){
  e.preventDefault();if(!e.repeat)Rink.post.skip();return
 }
 if(view.screen==='injury'){
  // Тормоз на пробеле и удерживаемая клавиша броска не подтверждают сменщика.
  if(e.code==='Space'||e.code==='Escape'||(e.repeat&&e.code==='Enter'))e.preventDefault();
  return
 }
 if(view.screen==='scrum'&&Rink.scrumPanel.key(e))return;
 if(!e.repeat&&Rink.lensPanel.shortcut(e)){e.preventDefault();return}
 if(view.screen==='lens')return;
 if(!Rink.bind.assigned('pc',e.code)&&e.code!=='Escape')return;
 // Игровые клавиши не должны менять устройство и гасить сенсорные кнопки в меню.
 if(view.screen!=='play'&&e.code!=='Escape'&&lookupCode('pc',e.code,'common')!=='pause')return;
 if(view.screen==='play')e.preventDefault();
 if(e.repeat)return;
 if(view.screen==='play')device('keyboard');
 press(e.code,false,e.timeStamp)
});
addEventListener('keyup',e=>{if(!Rink.main.deviceTest)release(e.code,false,e.timeStamp)});
function initPad(e){
 if(Rink.main.deviceTest)return;
 if(Rink.broadcast?.active||view.screen==='bindings'||view.screen==='lens'||Rink.replay?.active||Rink.replay?.transitioning)return;
 const was=view.touch;device(e.pointerType==='touch'?'touch':'keyboard');
 if(was!==view.touch)lens.updateCam(1)
}
addEventListener('pointerdown',initPad,true);
// При нажатии второй кнопки мыши браузер не посылает второй pointerdown.
// Отслеживаем кнопки раздельно, чтобы можно было отдать пас во время замаха.
can.addEventListener('mousedown',e=>{
 if(Rink.replay?.active)return;
 if(view.screen!=='play'||view.touch||view.demonstrating||e.sourceCapabilities?.firesTouchEvents)return;
 const code=Rink.bind.mouseButton(e.button);
 if(!code)return;
 e.preventDefault();
 if(e.button>2&&!Rink.bind.assigned('pc',code))return;
 if(Rink.mouseLock.hud(e))return;
 view.mouse=Rink.mouseLock.down(e);mouseAim();
 press(code,true,e.timeStamp)
});
addEventListener('mouseup',e=>{
 const code=Rink.bind.mouseButton(e.button);
 if(!code||e.sourceCapabilities?.firesTouchEvents)return;
 if(e.button>2&&(view.heldKeys.has(code)||e.target===can))e.preventDefault();
 release(code,false,e.timeStamp)
});
can.addEventListener('auxclick',e=>e.preventDefault());
function stickMove(){
 if(view.stickID===null||!view.rawMove)return;
 setMotion(...view.rawMove);
 keys.run=view.boost||state.mode==='free'&&view.buttonID!==null;
 keys.brake=state.mode==='free'&&view.passID!==null
}
function boostAt(radius,previous){
 return radius>=(previous ? .77 : .85)
}
can.onpointerdown=e=>{
 if(Rink.post.active)return;
 if(e.pointerType==='mouse'||state.airDrill||state.dekeDrill?.demo||view.demonstrating||view.screen!=='play'||view.stickID!==null||e.clientX>view.w*.7&&view.touch)return;
 if(e.pointerType!=='touch'){
  e.preventDefault();view.mouse={x:e.clientX,y:e.clientY};mouseAim();
  can.setPointerCapture(e.pointerId);press('Mouse'+e.button,true,e.timeStamp);return
 }
 can.setPointerCapture(e.pointerId);view.stickID=e.pointerId;
 view.boost=false;view.stickDistance=0;view.rawMove=[0,0];view.origin=[e.clientX,e.clientY];$('joy').style.cssText='left:'+(view.origin[0]-54)+'px;top:'+(view.origin[1]-54)+'px;bottom:auto'
};
function readStick(e){
 const x=e.clientX-view.origin[0],y=e.clientY-view.origin[1],l=hyp(x,y);
 const radius=l/54,m=Rink.clamp((radius-.09)/.65,0,1);
 // Катание ограничено единичным вектором. Для жеста сохраняем реальный радиус.
 view.stickDistance=l;view.rawMove=l?[x/l*m,y/l*m]:[0,0];
 view.boost=boostAt(radius,view.boost);
 stickMove();Rink.dekes.finger(e.timeStamp)
}
// При захвате координаты clientX/Y неподвижны. Считаем смещения только по mousemove.
can.addEventListener('mousemove',e=>{
 const point=Rink.mouseLock.move(e);
 if(point){view.mouse=point;mouseAim()}
});
can.onpointermove=e=>{
 if(e.pointerType==='mouse'&&Rink.mouseLock.active)return;
 if(e.pointerType!=='touch'&&view.screen==='play'&&view.device==='keyboard'&&!view.demonstrating){
  view.mouse={x:e.clientX,y:e.clientY};mouseAim();return
 }
 if(view.stickID!==e.pointerId)return;
 // Браузер может объединить оба отклонения в одно событие на медленном кадре.
 const path=e.getCoalescedEvents?.();
 if(path)for(const p of path)readStick(p);
 readStick(e);
 $('joy').classList.toggle('boost',view.boost);
 const x=e.clientX-view.origin[0],y=e.clientY-view.origin[1],draw=34/Math.max(54*.85,view.stickDistance);
 $('knob').style.transform='translate('+x*draw+'px,'+y*draw+'px)'
};
can.onpointerup=can.onpointercancel=can.onlostpointercapture=e=>{
 if(e.pointerType==='mouse'&&e.type!=='pointercancel')return;
 if(e.pointerType!=='touch'){
  for(const code of view.heldKeys)if(code.startsWith('Mouse'))release(code,e.type!=='pointerup',e.timeStamp);
  return
 }
 if(view.stickID!==e.pointerId)return;
 Rink.dekes.lift(e.type==='pointerup');view.stickID=null;view.boost=false;view.stickDistance=0;dirKeys();$('joy').classList.remove('boost');$('joy').style.cssText='';$('knob').style.transform=''
};
// Один источник для подписей и действий сенсорных кнопок.
const layouts={
 quick:['ПАС','ВЫНОС'],quickBank:['ПРОБРОС','ВЫНОС'],block:['БЛОК','СМЕНА'],clear:['ВЫНОС','СМЕНА'],relief:['ПАС','ВЫНОС'],
 bankAim:['ПАС','БРОСОК'],bank:['ПРОБРОС','БРОСОК'],ready:['ПАС','БОРЬБА'],free:['СТОП','РЫВОК'],solo:['ПРОБРОС','БРОСОК'],
 wait:['ПАС','ПРИЁМ'],attack:['ПАС','БРОСОК'],receive:['ПАС','С ХОДУ'],
 defend:['СИЛОВОЙ','СМЕНА'],rebound:['СМЕНА','ДОБИТЬ']
};
function touchMode(){
 const {mode,phase,p,user}=state;
 if(state.dekeDrill?.mate&&state.dekeDrill.mate===p.holder||state.dekeDrill&&p.target===state.dekeDrill.mate)return 'wait';
 if(state.creaseDrill?.done||state.checkDrill?.kind||state.boardDrill?.finished)return 'wait';
 if(state.penaltyShot)return !state.penaltyShot.t&&phase==='live'&&p.holder===user?'solo':'wait';
 if(phase==='ready'||view.touch&&state.draw?.released&&!state.draw.done&&state.age-state.draw.at<=.19)return 'ready';
 if(mode==='free')return 'free';
 if(phase!=='live'||p.frozen)return 'wait';
 if(p.thread&&!p.holder&&p.thread.owner===user&&!p.deflected)return 'wait';
 if(state.bank&&!p.holder)return 'wait';
 if(Rink.bank.plan()?.aimed)return actions.canQuickClear()?'quickBank':'bank';
 if(state.bank?.stage==='start')return 'bankAim';
 if(Rink.crease.canClear(user))return 'relief';
 if(actions.canQuickClear())return 'quick';
 if(p.holder===user)return mode==='solo'?'solo':'attack';
 if(p.target===user)return !p.last||p.last.keeper?'wait':'receive';
 const window=Rink.crease.window();
 if(window===0)return 'rebound';
 if(window===-1&&Rink.defense.pick(user,view.device==='pad'&&Rink.bind.casual))return 'defend';
 if(Rink.crease.canBlock(user))return 'block';
 if(window===1)return 'clear';
 if(p.rebound>0&&p.attackSide===0)return 'rebound';
 if(mode==='solo'||mode==='duel')return 'wait';
 return 'defend'
}
function casualAction(action,button=-1,stamp){
 if(state.penaltyShot&&(state.penaltyShot.wait>0||state.penaltyShot.t||action!=='shoot'))return;
 if(state.airDrill){Rink.flightDrill.choose(action==='shoot');return}
 const mode=touchMode();
 if(mode==='ready'||state.draw?.released&&!state.draw.done&&state.age-state.draw.at<=.19){
  if(action==='pass')actions.passKey(false,stamp);else actions.actionDown(stamp);return
 }
 if(action==='pass'){
  if(state.mode==='match'&&mode==='defend')return beginDefense(action,button,stamp);
  if(button>=0&&state.mode==='match'&&['block','clear'].includes(mode))
   Rink.hooks.defenseNote(Rink.bind.label(button,'pad'),layouts[mode][0]);
  if(mode==='free')keys.brake=true;
  else if(mode==='block')Rink.crease.start(state.user);
  else if(mode==='clear')Rink.crease.queue();
  else if(mode==='defend'){
   if(Rink.defense.enabled())Rink.defense.press();
   else actions.check(state.user)
  }
  else if(mode!=='wait'&&state.mode!=='duel')actions.passKey(false,stamp)
 }else if(mode==='free')keys.run=true;
 else if(['block','clear','defend'].includes(mode))actions.selectDefender();
 else if(mode!=='ready'&&mode!=='wait')actions.actionDown(stamp)
}
$('pass').onpointerdown=e=>{
 if(view.screen!=='play'||view.passID!==null)return;e.preventDefault();view.passID=e.pointerId;$('pass').setPointerCapture(e.pointerId);
 casualAction('pass',-1,e.timeStamp)
};
$('pass').onpointerup=$('pass').onpointercancel=$('pass').onlostpointercapture=e=>{
 if(view.passID!==e.pointerId)return;
 if(e.type!=='pointerup'&&keys.crease?.team===1)keys.crease=null;
 const cancel=e.type==='pointercancel'||e.type==='lostpointercapture';
 if(state.mode==='match')Rink.defense.finish('pass',cancel,e.timeStamp);
 else Rink.defense.release(cancel);
 view.passID=null;keys.brake=false;dirKeys()
};
$('main').onpointerdown=e=>{
 if(view.screen!=='play'||view.buttonID!==null)return;e.preventDefault();view.buttonID=e.pointerId;$('main').setPointerCapture(view.buttonID);
 casualAction('shoot',-1,e.timeStamp);
};
$('main').onpointerup=e=>{
 if(e.pointerId!==view.buttonID)return;view.buttonID=null;
 if(state.mode==='free')keys.run=!!view.boost;
 else releaseShot(false,true,e.timeStamp)
};
$('main').onpointercancel=$('main').onlostpointercapture=e=>{
 if(view.buttonID===e.pointerId){if(keys.crease?.team===0)keys.crease=null;view.buttonID=null;keys.held=false;keys.quick=null;keys.run=!!view.boost}
};
// Телефон может сразу скрыть страницу, а на ПК окно часто остаётся
// видимым. Повторные события одного ухода не открывают меню заново.
function interrupt(){
 Rink.pad.interrupt?.();
 Rink.main.resetClock?.();
 if(Rink.broadcast?.active){
  Rink.broadcast.suspend();ui.clearInput();return
 }
 if(Rink.replay?.active){Rink.replay.suspend();return}
 const playing=view.screen==='play';
 if(playing)ui.pauseGame();
 if(Rink.main.deviceTest||state.aiOnly||state.phase==='end')return;
 // Также страхуем закрытие из уже открытой паузы и её подменю.
 if(!playing&&state.rules?.stage==='cup')Rink.cupPanel.checkpoint();
 const info=Rink.checkpoint.backup();
 if(view.screen!=='pause'||!playing&&!info)return;
 const panel=$('panel'),head=panel.querySelector?.('.kicker');
 if(playing&&head)head.textContent='Лёд  /  Автопауза';
 if(info){
  const note=panel.querySelector?.('.note');
  if(note){
   const line=panel.querySelector('.backupE')||document.createElement('div');
   line.className='backupE gameFacts';line.setAttribute('role','status');
   line.textContent=info;if(!line.parentNode)note.append(line)
  }
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
document.addEventListener('freeze',interrupt);
addEventListener('pagehide',interrupt);
addEventListener('blur',interrupt);
addEventListener('resize',()=>{
 const landscape=view.w>view.h;
 lens.resize();Rink.mouseLock.resize();
 // После смены ориентации начало старого жеста находится уже в другой системе координат.
 if(landscape!==(view.w>view.h)&&view.touch&&view.screen==='play'&&(view.stickID!==null||view.buttonID!==null||view.passID!==null))ui.clearInput()
});
addEventListener('contextmenu',e=>e.preventDefault());

Object.assign(Rink.controls, { stickMove,dirKeys, initPad, device, setAim, setMotion, touchMode, layouts, context, holdAction, endAction, playAction, releaseShot, boostAt });
})();
