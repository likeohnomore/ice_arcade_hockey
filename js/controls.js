// Общая модель управления для клавиатуры и касаний.
'use strict';
(() => {
const { actions, camera: lens, hyp, keys, state, ui, view } = Rink;
const { $, can } = Rink.view;

function device(name){
 if(name!==view.device){
  if(view.screen==='play'&&!view.demonstrating)ui.clearInput();
  view.device=name;
  document.body.classList.toggle('gamepad',name==='pad');
 }
 view.touch=name==='touch';
 $('pad').hidden=!view.touch||view.screen!=='play'||view.demonstrating
}
function setAim(x=0,y=0,goalX=null){
 keys.aimX=x;keys.aimY=y;keys.goalX=goalX
}
function setMotion(x,y){
 // Поперечное отклонение для броска оставляем в координатах кнопок.
 // Поворот ТВ-камеры сам по себе не должен менять выбранную штангу.
 keys.across=Rink.profiles.side?y:x;
 [keys.x,keys.y]=lens.vector(x,y)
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
function press(code,mouse=false){
 const action=lookupCode('pc',code);
 if(!action&&code!=='Escape')return;
 if(code==='Escape'||action==='pause'){
  if(view.screen==='play')ui.pauseGame();
  else if(view.screen==='pause')ui.resumeGame();
  else if(view.screen==='drills'||view.screen==='install')ui.lobby();
  else if(view.screen==='help')$('panel').querySelector('button').click();
  return
 }
 if(view.screen!=='play')return;
 if(view.demonstrating){if(action==='repeat')ui.startGame('pair');return}
 if(!mouse&&['pass','cut','shoot'].includes(action))view.mouse=null;
 const already=down(action);
 view.heldKeys.add(code);dirKeys();
 if(already)return;
 if(action==='repeat')ui.redo();
 if((action==='pass'||action==='cut')&&state.mode!=='free'&&state.mode!=='duel')actions.passKey(action==='cut');
 if(action==='shoot'&&state.mode!=='free')actions.actionDown();
 if(action==='trick')actions.trick();
 if(action==='hit'&&state.phase==='live'&&state.mode!=='free')actions.check(state.user)
}
function release(code,cancel=false){
 if(view.demonstrating||!view.heldKeys.delete(code))return;
 dirKeys();
 if(view.screen==='play'&&lookupCode('pc',code)==='shoot'&&!down('shoot')){
  if(cancel)keys.held=false;else actions.actionUp()
 }
}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||view.screen==='bindings')return;
 if(!e.repeat&&Rink.lensPanel.shortcut(e)){e.preventDefault();return}
 if(view.screen==='lens')return;
 if(!lookupCode('pc',e.code)&&e.code!=='Escape')return;
 if(view.screen==='play')e.preventDefault();
 if(e.repeat)return;
 device('keyboard');press(e.code)
});
addEventListener('keyup',e=>release(e.code));
function initPad(e){
 if(view.screen==='bindings'||view.screen==='lens')return;
 const was=view.touch;device(e.pointerType==='touch'?'touch':'keyboard');
 if(was!==view.touch)lens.updateCam(1)
}
addEventListener('pointerdown',initPad,true);
// При нажатии второй кнопки мыши браузер не посылает второй pointerdown.
// Отслеживаем кнопки раздельно, чтобы можно было отдать пас во время замаха.
can.addEventListener('mousedown',e=>{
 if(view.screen!=='play'||view.touch||view.demonstrating||e.button>2||e.sourceCapabilities?.firesTouchEvents)return;
 e.preventDefault();view.mouse={x:e.clientX,y:e.clientY};mouseAim();
 press('Mouse'+e.button,true)
});
addEventListener('mouseup',e=>{
 if(!e.sourceCapabilities?.firesTouchEvents)release('Mouse'+e.button)
});
function stickMove(){
 if(view.stickID===null||!view.rawMove)return;
 setMotion(...view.rawMove)
}
can.onpointerdown=e=>{
 if(e.pointerType==='mouse'||view.demonstrating||view.screen!=='play'||view.stickID!==null||e.clientX>view.w*.7&&view.touch)return;
 if(e.pointerType!=='touch'){
  e.preventDefault();view.mouse={x:e.clientX,y:e.clientY};mouseAim();
  can.setPointerCapture(e.pointerId);press('Mouse'+e.button,true);return
 }
 can.setPointerCapture(e.pointerId);view.stickID=e.pointerId;
 view.rawMove=[0,0];view.origin=[e.clientX,e.clientY];$('joy').style.cssText='left:'+(view.origin[0]-54)+'px;top:'+(view.origin[1]-54)+'px;bottom:auto'
};
can.onpointermove=e=>{
 if(e.pointerType!=='touch'&&view.screen==='play'&&view.device==='keyboard'&&!view.demonstrating){
  view.mouse={x:e.clientX,y:e.clientY};mouseAim();return
 }
 if(view.stickID!==e.pointerId)return;let x=e.clientX-view.origin[0],y=e.clientY-view.origin[1],l=hyp(x,y);
 view.rawMove=l<5?[0,0]:[x/Math.max(41,l),y/Math.max(41,l)];stickMove();keys.run=l>51||state.mode==='free'&&view.buttonID!==null;
 $('knob').style.transform='translate('+view.rawMove[0]*34+'px,'+view.rawMove[1]*34+'px)'
};
can.onpointerup=can.onpointercancel=can.onlostpointercapture=e=>{
 if(e.pointerType==='mouse'&&e.type!=='pointercancel')return;
 if(e.pointerType!=='touch'){
  for(const n of [0,1,2])release('Mouse'+n,e.type!=='pointerup');
  return
 }
 if(view.stickID!==e.pointerId)return;view.stickID=null;dirKeys();$('joy').style.cssText='';$('knob').style.transform=''
};
// Один источник для подписей и действий сенсорных кнопок.
const layouts={
 ready:['ПАС','БРОСОК'],free:['СТОП','РЫВОК'],solo:['ПРОБРОС','БРОСОК'],
 wait:['ПАС','ПРИЁМ'],attack:['ПАС','БРОСОК'],receive:['ПАС','С ХОДУ'],
 defend:['СИЛОВОЙ','СМЕНА'],rebound:['СМЕНА','ДОБИТЬ']
};
function touchMode(){
 const {mode,phase,p,user}=state;
 if(phase==='ready')return 'ready';
 if(mode==='free')return 'free';
 if(phase!=='live'||p.frozen)return 'wait';
 if(p.holder===user)return mode==='solo'?'solo':'attack';
 if(p.target===user)return !p.last||p.last.keeper?'wait':'receive';
 if(p.rebound>0&&p.attackSide===0)return 'rebound';
 if(mode==='solo'||mode==='duel')return 'wait';
 return 'defend'
}
$('pass').onpointerdown=e=>{
 if(view.screen!=='play'||view.passID!==null)return;e.preventDefault();view.passID=e.pointerId;$('pass').setPointerCapture(e.pointerId);
 const mode=touchMode();
 if(mode==='free')keys.brake=true;
 else if(mode==='defend')actions.check(state.user);
 else if(mode!=='wait')actions.passKey()
};
$('pass').onpointerup=$('pass').onpointercancel=$('pass').onlostpointercapture=e=>{
 if(view.passID!==e.pointerId)return;
 view.passID=null;keys.brake=false;dirKeys()
};
$('main').onpointerdown=e=>{
 if(view.screen!=='play'||view.buttonID!==null)return;e.preventDefault();view.buttonID=e.pointerId;$('main').setPointerCapture(view.buttonID);
 const mode=touchMode();
 if(mode==='free')keys.run=true;
 else if(mode==='defend')actions.selectDefender();
 else if(mode!=='ready'&&mode!=='wait')actions.actionDown()
};
$('main').onpointerup=e=>{
 if(e.pointerId!==view.buttonID)return;view.buttonID=null;
 if(state.mode==='free')keys.run=false;
 else if(state.p.holder===state.user)actions.actionUp();
 else keys.held=false
};
$('main').onpointercancel=$('main').onlostpointercapture=e=>{
 if(view.buttonID===e.pointerId){view.buttonID=null;keys.held=false;keys.run=false}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&view.screen==='play')ui.pauseGame()});
addEventListener('blur',()=>{if(view.screen==='play')ui.pauseGame()});
addEventListener('resize',lens.resize);
addEventListener('contextmenu',e=>e.preventDefault());

Object.assign(Rink.controls, { stickMove,dirKeys, initPad, device, setAim, setMotion, touchMode, layouts });
})();
