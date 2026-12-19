// Стандартная раскладка Gamepad API. Читаем один снимок на кадр и выделяем фронты кнопок.
'use strict';
(() => {
const {state,keys,controls,ui,view,actions,clamp}=Rink;
const { $ }=view;
let active=null,previous=[],lastNav=0,nav=0,screen='',selection=null,enabled=true;
function axis(x=0,y=0){
 const len=Math.hypot(x,y);
 if(!Number.isFinite(len)||len<=.19)return [0,0];
 const k=clamp((len-.19)/.76,0,1)/len;
 return [x*k,y*k]
}
function buttons(p){
 return Array.from({length:17},(_,i)=>{
  const b=p.buttons[i];
  return !!b&&(b.pressed||b.value>(i===6||i===7?.31:.55))
 })
}
function showDevice(p){
 view.connected=!!p;
 $('device').hidden=!p;
 if(p)$('device').textContent=p.mapping==='standard'?'●  Геймпад подключён':'●  Геймпад · проверь кнопки';
}
function disconnect(){
 if(active===null)return;
 active=null;previous=[];screen='';selection=null;showDevice(null);
 if(view.device==='pad'){
  if(view.screen==='play')ui.pauseGame();
  controls.device('keyboard');ui.clearInput()
 }
}
function menu(move,press,now){
 const root=view.screen==='home'?$('home'):$('panel');
 const available=Array.from(root.querySelectorAll('button')).filter(b=>b.offsetHeight&&!b.disabled);
 if(!available.length)return;
 if(screen!==view.screen||!available.includes(selection)){
  screen=view.screen;selection=available[0];nav=0;
 }
 if(move&&(!nav||nav!==move||now>lastNav)){
  selection=available[(available.indexOf(selection)+move+available.length)%available.length];
  lastNav=now+(nav===move?165:360)
 }
 nav=move;
 if(document.activeElement!==selection){
  selection.focus({preventScroll:true});selection.scrollIntoView({block:'nearest'})
 }
 if(press(1)||press(9)&&view.screen==='pause'){
  if(view.screen==='pause')ui.resumeGame();
  else if(view.screen==='drills'||view.screen==='end')ui.lobby();
  else if(view.screen==='help')available.at(-1).click();
  else if(view.screen==='example')available.at(-1).click()
 }else if(press(0)||press(9))selection.click()
}
function poll(now){
 if(!enabled||document.hidden||!document.hasFocus()||!navigator.getGamepads)return;
 let pads;
 try{pads=Array.from(navigator.getGamepads()).filter(p=>p&&p.connected!==false&&p.buttons.length>=4)}
 catch{enabled=false;disconnect();return}
 let p=pads.find(g=>g.index===active);
 if(!p){
  disconnect();
  p=pads.find(g=>buttons(g).some(Boolean))||pads[0];if(!p)return;
  active=p.index;showDevice(p)
 }
 const b=buttons(p),press=i=>b[i]&&!previous[i],release=i=>!b[i]&&previous[i];
 const [lx,ly]=axis(p.axes[0],p.axes[1]),[rx,ry]=axis(p.axes[2],p.axes[3]);
 if(view.device!=='pad'&&(b.some((v,i)=>press(i))||Math.hypot(lx,ly)>.48||Math.hypot(rx,ry)>.48))controls.device('pad');
 if(view.device==='pad'){
  if(view.screen!=='play'){
   const move=b[12]||ly<-.58?-1:b[13]||ly>.58?1:0;
   menu(move,press,now)
  }else if(press(9)){ui.pauseGame();screen=''}
  else if(press(8)&&state.mode!=='match'){ui.redo()}
  else if(!view.demonstrating&&state.phase!=='goal'){
   screen='';
   const x=Number(b[15])-Number(b[14]),y=Number(b[13])-Number(b[12]);
   const len=Math.hypot(x,y);
   keys.x=len?x/len:lx;keys.y=len?y/len:ly;
   keys.run=b[7]||state.mode==='free'&&b[2];
   keys.brake=b[6]||state.mode==='free'&&b[0];
   controls.setAim(rx,ry,rx||ry?clamp(rx*1.35,-1,1):null);
   if(state.mode!=='free'){
    if((press(0)||press(3))&&state.mode!=='duel')actions.passKey(press(3));
    if(press(1))actions.trick();
    if(press(2))actions.actionDown();
    if(release(2))actions.actionUp()
   }
  }
 }
 previous=b
}
addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===active)disconnect()});
Object.assign(Rink.pad,{poll,axis});
})();
