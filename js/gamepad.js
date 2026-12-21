// Стандартная раскладка Gamepad API. Читаем один снимок на кадр и выделяем фронты кнопок.
'use strict';
(() => {
const {state,keys,controls,ui,view,clamp}=Rink;
const { $ }=view;
const {held}=Rink.bind;
let active=null,previous=[],lastNav=0,nav=0,screen='',selection=null,enabled=true,horizontal=0;
function axis(x=0,y=0){
 const len=Math.hypot(x,y);
 if(!Number.isFinite(len)||len<=.19)return [0,0];
 const k=clamp((len-.19)/.76,0,1)/len;
 return [x*k,y*k]
}
function buttons(p){
 return Array.from({length:17},(_,i)=>{
  const b=p.buttons[i];
  const threshold=(i===6||i===7)?.31:.55;
  return !!b&&(b.pressed||b.value>threshold)
 })
}
function showDevice(p){
 Rink.bind.detect(p);
 view.connected=!!p;
 $('device').hidden=!p;
 if(view.screen==='bindings'&&!Rink.bind.editing)Rink.bind.idle();
 if(p)$('device').textContent=p.mapping==='standard'?'●  Геймпад подключён':'●  Геймпад · проверь кнопки';
}
function disconnect(){
 if(active===null)return;
 active=null;previous=[];screen='';selection=null;Rink.bind.cancel();showDevice(null);
 if(view.device==='pad'){
  if(view.screen==='play')ui.pauseGame();
  controls.device('keyboard');ui.clearInput()
 }
}
function menu(move,press,now,lr){
 const lens=view.screen==='lens';
 const root=lens?$('lensPanel'):view.screen==='home'?$('home'):$('panel');
 const available=Array.from(root.querySelectorAll(lens?'button,input':'button')).filter(b=>b.offsetHeight&&!b.disabled);
 if(!available.length)return;
 if(screen!==view.screen||!available.includes(selection)){
  screen=view.screen;
  selection=available.includes(document.activeElement)?document.activeElement:available[0];nav=0;
 }
 // Горизонтальные группы в главном меню. Подтверждение остаётся на A.
 const home=view.screen==='home';
 const groups=home?[[$('playFive'),$('play')],[$('practice'),$('teamPlan')],[$('rookie'),$('normal'),$('pro')]]:[];
 const group=groups.find(row=>row.includes(selection));
 if(move&&(!nav||nav!==move||now>lastNav)){
  const rows=home?available.filter(b=>!groups.some(row=>row.slice(1).includes(b))):available;
  const from=group?.[0]||selection;
  selection=rows[(rows.indexOf(from)+move+rows.length)%rows.length];
  if(selection===$('rookie'))selection=$(state.difficulty);
  lastNav=now+(nav===move?165:360)
 }
 nav=move;
 if(group&&!move&&lr&&lr!==horizontal){
  selection=group[clamp(group.indexOf(selection)+lr,0,group.length-1)]
 }
 horizontal=lr;
 if(document.activeElement!==selection){
  selection.focus({preventScroll:true});
  selection.scrollIntoView({block:'nearest'})
 }
 if(lens&&lr&&selection.type==='range'&&now>lastNav){selection.value=+selection.value+lr;selection.dispatchEvent(new Event('input'));lastNav=now+95}
 if(press(1)||press(9)&&view.screen==='pause'){
  if(lens)Rink.lensPanel.close();
  else if(view.screen==='pause')ui.resumeGame();
  else if(view.screen==='difficulty')ui.pauseGame();
  else if(['rules','ruleGuide','ruleConfirm'].includes(view.screen))Rink.rulePanel.back();
  else if(view.screen==='strategy')ui.closePlan();
  else if(['drawMenu','drawReport'].includes(view.screen))Rink.drawPanel.back();
  else if(['school','lessonCard','report'].includes(view.screen))Rink.lessons.back();
  else if(view.screen==='drills'||view.screen==='end'||view.screen==='install')ui.lobby();
  else if(view.screen==='bindings'){if(!Rink.bind.cancel())Rink.bind.close()}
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
 const b=buttons(p),press=i=>b[i]&&!previous[i];
 const [lx,ly]=axis(p.axes[0],p.axes[1]),[rx,ry]=axis(p.axes[2],p.axes[3]);
 const down=a=>held('pad',a,i=>b[i]);
 const was=a=>held('pad',a,i=>previous[i]);
 const fire=a=>down(a)&&!was(a);
 if(view.screen==='bindings'&&Rink.bind.editing){
  const n=b.findIndex((v,i)=>press(i));
  if(n!==-1)Rink.bind.capture('pad',n);
  previous=b;return
 }
 if(view.device!=='pad'&&(b.some((v,i)=>press(i))||Math.hypot(lx,ly)>.48||Math.hypot(rx,ry)>.48))controls.device('pad');
 if(view.device==='pad'){
  if(view.screen!=='play'){
   const move=b[12]||ly<-.58?-1:b[13]||ly>.58?1:0;
   menu(move,press,now,b[14]||lx<-.6?-1:b[15]||lx>.6?1:0)
  }else if(fire('pause')){ui.pauseGame();screen=''}
  else if(fire('repeat')&&(state.draw?.practice||state.lesson||state.mode!=='match')){ui.redo()}
  else if(!view.demonstrating&&state.phase!=='whistle'&&state.phase!=='goal'){
   screen='';
   const x=Number(down('right'))-Number(down('left')),y=Number(down('down'))-Number(down('up'));
   const len=Math.hypot(x,y);
   controls.setMotion(len?x/len:lx,len?y/len:ly);
   view.padBoost=Rink.bind.casual&&!len&&controls.boostAt(Math.hypot(p.axes[0],p.axes[1]),view.padBoost);
   keys.run=view.padBoost||down('run')||state.mode==='free'&&down('shoot');
   keys.brake=down('brake')||state.mode==='free'&&down('pass');
   const [ax,ay]=Rink.camera.vector(rx,ry);
   const across=Rink.profiles.side?ry:rx;
   controls.setAim(ax,ay,rx||ry?clamp(across*1.35,-1,1):null);
   if(state.mode!=='free'){
    if(fire('pass')||fire('cut'))controls.playAction(fire('cut')?'cut':'pass');
    for(const action of ['slap','trick','shoot'])if(fire(action))controls.playAction(action);
    if(was('shoot')&&!down('shoot'))controls.releaseShot()
   }
  }
 }
 previous=b
}
addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===active)disconnect()});
Object.assign(Rink.pad,{poll,axis});
})();
