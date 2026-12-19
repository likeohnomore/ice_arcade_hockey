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
function mouseAim(){
 const {x,y,cx,cy,z}=view.camera;
 const px=x+(view.mouse.x-cx)/z,py=y+(view.mouse.y-cy)/z;
 const dx=px-state.user.x,dy=py-state.user.y,len=hyp(dx,dy)||1;
 setAim(dx/len,dy/len,Rink.clamp(px/(Rink.N-9),-1,1))
}
function dirKeys(){
 if(view.stickID!==null)return;
 let has=k=>view.heldKeys.has(k)?1:0;
 let x=(has('KeyD')||has('ArrowRight'))-(has('KeyA')||has('ArrowLeft')),y=(has('KeyS')||has('ArrowDown'))-(has('KeyW')||has('ArrowUp'));
 const l=Math.max(1,hyp(x,y));keys.x=x/l;keys.y=y/l;
 keys.run=has('ShiftLeft')||has('ShiftRight')||state.mode==='free'&&view.buttonID!==null;
 keys.brake=has('KeyZ')||state.mode==='free'&&(has('Space')||view.passID!==null)
 const aim=has('KeyO')-has('KeyU');
 if(aim)setAim(aim,0,aim);
 else if(view.mouse)mouseAim();
 else setAim()
}
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.repeat){
  if(view.screen==='play'&&['Space','Enter','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(e.code))e.preventDefault();
  return
 }
 const k=e.code;
 if(!['Escape','KeyP','KeyZ','KeyR','KeyJ','KeyK','KeyL','KeyQ','KeyE','KeyU','KeyO','KeyC','KeyX','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space','Enter','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(k))return;
 device('keyboard');
 if(k==='Escape'||k==='KeyP'){
  if(view.screen==='pause')ui.resumeGame();else if(view.screen==='play')ui.pauseGame();else if(view.screen==='drills')ui.lobby();else if(view.screen==='help')$('panel').querySelector('button').click();return
 }
 if(view.screen!=='play')return;
 if(view.demonstrating){if(k==='KeyR')ui.startGame('pair');return}
 if(['Space','Enter','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(k))e.preventDefault();
 if(['KeyJ','KeyK','KeyQ','KeyX','Enter','Space'].includes(k)&&view.mouseButton===null)view.mouse=null;
 view.heldKeys.add(k);dirKeys();
 if(k==='KeyR')ui.redo();
 if(['Space','KeyJ','KeyQ'].includes(k)&&state.mode!=='free'&&state.mode!=='duel')actions.passKey(k==='KeyQ');
 if(['KeyX','KeyK','Enter'].includes(k)&&state.mode!=='free')actions.actionDown();
 if(k==='KeyE'||k==='KeyL')actions.trick();
 if(k==='KeyC'&&state.phase==='live'&&state.mode!=='free')actions.check(state.user)
});
addEventListener('keyup',e=>{
 if(view.demonstrating||!view.heldKeys.has(e.code))return;
 view.heldKeys.delete(e.code);dirKeys();if(view.screen==='play'&&['Enter','KeyX','KeyK'].includes(e.code))actions.actionUp()
});
function initPad(e){
 const was=view.touch;device(e.pointerType==='touch'?'touch':'keyboard');
 if(was!==view.touch)lens.updateCam(1)
}
addEventListener('pointerdown',initPad,true);
can.onpointerdown=e=>{
 if(view.demonstrating||view.screen!=='play'||view.stickID!==null||e.clientX>view.w*.7&&view.touch)return;
 if(e.pointerType!=='touch'){
  if(![0,2].includes(e.button)||state.mode==='free')return;
  e.preventDefault();view.mouse={x:e.clientX,y:e.clientY};mouseAim();
  if(e.button===2){if(state.mode!=='duel')actions.passKey();return}
  view.mouseButton=e.pointerId;can.setPointerCapture(e.pointerId);actions.actionDown();return
 }
 can.setPointerCapture(e.pointerId);view.stickID=e.pointerId;
 view.origin=[e.clientX,e.clientY];$('joy').style.cssText='left:'+(view.origin[0]-54)+'px;top:'+(view.origin[1]-54)+'px;bottom:auto'
};
can.onpointermove=e=>{
 if(e.pointerType!=='touch'&&view.screen==='play'&&view.device==='keyboard'&&!view.demonstrating){
  view.mouse={x:e.clientX,y:e.clientY};mouseAim();return
 }
 if(view.stickID!==e.pointerId)return;let x=e.clientX-view.origin[0],y=e.clientY-view.origin[1],l=hyp(x,y);
 keys.x=l<5?0:x/Math.max(41,l);keys.y=l<5?0:y/Math.max(41,l);keys.run=l>51||state.mode==='free'&&view.buttonID!==null;
 $('knob').style.transform='translate('+keys.x*34+'px,'+keys.y*34+'px)'
};
can.onpointerup=can.onpointercancel=can.onlostpointercapture=e=>{
 if(view.mouseButton===e.pointerId){
  view.mouseButton=null;
  if(e.type==='pointerup')actions.actionUp();else keys.held=false;
  return
 }
 if(view.stickID!==e.pointerId)return;view.stickID=null;dirKeys();$('joy').style.cssText='';$('knob').style.transform=''
};
$('pass').onpointerdown=e=>{
 if(view.screen!=='play'||view.passID!==null)return;e.preventDefault();view.passID=e.pointerId;$('pass').setPointerCapture(e.pointerId);
 if(state.mode==='free')keys.brake=true;else actions.passKey()
};
$('pass').onpointerup=$('pass').onpointercancel=$('pass').onlostpointercapture=e=>{
 if(view.passID!==e.pointerId)return;
 view.passID=null;keys.brake=false;dirKeys()
};
$('main').onpointerdown=e=>{
 if(view.screen!=='play'||view.buttonID!==null)return;e.preventDefault();view.buttonID=e.pointerId;$('main').setPointerCapture(view.buttonID);
 if(state.mode==='free')keys.run=true;else actions.actionDown()
};
$('main').onpointerup=e=>{
 if(e.pointerId!==view.buttonID)return;view.buttonID=null;if(state.mode==='free')keys.run=false;else actions.actionUp()
};
$('main').onpointercancel=$('main').onlostpointercapture=e=>{
 if(view.buttonID===e.pointerId){view.buttonID=null;keys.held=false;keys.run=false}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&view.screen==='play')ui.pauseGame()});
addEventListener('blur',()=>{if(view.screen==='play')ui.pauseGame()});
addEventListener('resize',lens.resize);
addEventListener('contextmenu',e=>e.preventDefault());

Object.assign(Rink.controls, { dirKeys, initPad, device, setAim });
})();
