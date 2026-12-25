// Стандартная раскладка Gamepad API. Читаем один снимок на кадр и выделяем фронты кнопок.
'use strict';
(() => {
const {state,keys,controls,ui,view,clamp}=Rink;
const { $ }=view;
const {held}=Rink.bind;
let active=null,lastNav=0,nav=0,screen='',selection=null,enabled=true,horizontal=0;
// Браузер может видеть и физический, и виртуальный контроллер.
let samples=new Map(),reserveNeutral=false;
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
 samples.delete(active);active=null;screen='';selection=null;Rink.bind.cancel();showDevice(null);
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
  reserveNeutral=screen==='injury'&&!!(move||lr);
  selection=available.includes(document.activeElement)?document.activeElement:view.screen==='home'?$('playFive'):available[0];nav=0;
 }
 // Горизонтальные группы в главном меню. Подтверждение остаётся на A.
 // Стик, которым только что вели игрока, не должен менять совет тренера.
 if(reserveNeutral&&screen==='injury'){
  if(!move&&!lr)reserveNeutral=false;
  move=lr=0
 }
 const spatial=['home','drills','pause','end','review'].includes(view.screen);
 if(spatial&&view.screen==='home')ui.write($('device'),Rink.bind.label(0,'pad')+' Выбрать   ·   '+Rink.bind.label(1,'pad')+' Назад');
 if(move&&(!nav||nav!==move||now>lastNav)){
  if(screen==='review'&&((move>0&&root.scrollTop+root.clientHeight<root.scrollHeight-1)||(move<0&&root.scrollTop>0))){
   const next=Rink.interface.navigate(available,selection,0,move);
   if(move*(next.getBoundingClientRect().top-selection.getBoundingClientRect().top)<=0)
    root.scrollTop+=move*Math.round(root.clientHeight*.65);
   else selection=next
  }else if(spatial)selection=Rink.interface.navigate(available,selection,0,move);
  else{
   const offset=view.screen==='bench'?Rink.benchPanel.step(available,selection,0,move):['roster','cup','injury'].includes(view.screen)?Rink.rosterPanel.step(available,selection,0,move):move;
   selection=available[(available.indexOf(selection)+offset+available.length)%available.length]
  }
  lastNav=now+(nav===move?165:360)
 }
 nav=move;
 if(['bench','roster','cup','injury'].includes(view.screen)&&!move&&lr&&lr!==horizontal){
  const offset=(view.screen==='bench'?Rink.benchPanel:Rink.rosterPanel).step(available,selection,lr,0);
  selection=available[(available.indexOf(selection)+offset+available.length)%available.length]
 }
 if(spatial&&!move&&lr&&lr!==horizontal)selection=Rink.interface.navigate(available,selection,lr,0);
 horizontal=lr;
 if(document.activeElement!==selection){
  selection.focus({preventScroll:true});
  selection.scrollIntoView({block:'nearest'})
 }
 if(lens&&lr&&selection.type==='range'&&now>lastNav){selection.value=+selection.value+lr;selection.dispatchEvent(new Event('input'));lastNav=now+95}
 if(press(1)||press(9)&&view.screen==='pause'){
  if(lens)Rink.lensPanel.close();
  else if(view.screen==='pause')ui.resumeGame();
  else if(view.screen==='review')Rink.review.close();
  else if(['scrum','scrumMenu'].includes(view.screen))Rink.scrumPanel.back();
  else if(['bench','benchDrills'].includes(view.screen))Rink.benchPanel.back();
  else if(view.screen==='roster')Rink.rosterPanel.back();
  else if(view.screen==='cup')Rink.cupPanel.back();
  else if(view.screen==='difficulty')ui.pauseGame();
  else if(view.screen==='pace')ui.closePace();
  else if(view.screen==='graphics')ui.closeGraphics();
  else if(['dekeList','dekeLesson','dekeCard','dekeResult'].includes(view.screen))Rink.dekeSchool.back();
  else if(['ruleSchool','ruleCall','ruleCompare'].includes(view.screen))Rink.ruleSchool.back();
  else if(['rules','ruleGuide','ruleConfirm'].includes(view.screen))Rink.rulePanel.back();
  else if(['strategy','specialPlan'].includes(view.screen))ui.closePlan();
  else if(['drawMenu','drawReport'].includes(view.screen))Rink.drawPanel.back();
  else if(['school','lessonCard','report'].includes(view.screen))Rink.lessons.back();
  else if(view.screen==='penaltyMenu'){ui.lobby();ui.practices()}
  else if(view.screen==='drills'||view.screen==='end'||view.screen==='install')ui.lobby();
  else if(view.screen==='bindings'){if(!Rink.bind.cancel())Rink.bind.close()}
  else if(view.screen==='help')available.at(-1).click();
  else if(view.screen==='example')available.at(-1).click()
 }else if(press(0)||press(9)&&view.screen!=='injury')selection.click()
}
// Внутри одного вызова браузера стики сохраняют отклонение.
// Повторяем только преобразование координат, без новых нажатий.
let axesReady=false,moveX=0,moveY=0,aimX=0,aimY=0;
function projectAxes(){
 if(!axesReady||state.phase==='whistle'||state.phase==='goal')return;
 controls.setMotion(moveX,moveY);
 const [ax,ay]=Rink.camera.inputVector(aimX,aimY);
 const across=Rink.profiles.side?aimY:aimX;
 controls.setAim(ax,ay,aimX||aimY?clamp(across*1.35,-1,1):null)
}
function poll(now){
 axesReady=false;
 if(!enabled||document.hidden||!document.hasFocus()||!navigator.getGamepads)return;
 let pads;
 try{pads=Array.from(navigator.getGamepads()).filter(p=>p&&p.connected!==false&&p.buttons.length>=4)}
 catch{enabled=false;disconnect();return}
 let p=pads.find(g=>g.index===active);
 if(!p)disconnect();
 const current=new Map();
 let pressed=null;
 for(const pad of pads){
  const b=buttons(pad),old=samples.get(pad.index);
  current.set(pad.index,b);
  if(b.some((v,i)=>v&&!old?.[i])&&(!pressed||pad===p))pressed=pad
 }
 p=pressed||p||pads[0];
 if(!p){samples=current;return}
 if(active!==p.index){
  if(active!==null&&view.screen==='play'&&view.device==='pad')ui.clearInput();
  active=p.index;showDevice(p)
 }
 const b=current.get(active);
 const previous=samples.get(active)||[];samples=current;
 const press=i=>b[i]&&!previous[i];
 const [lx,ly]=axis(p.axes[0],p.axes[1]),[rx,ry]=axis(p.axes[2],p.axes[3]);
 const down=a=>held('pad',a,i=>b[i]);
 const was=a=>held('pad',a,i=>previous[i]);
 const fire=a=>down(a)&&!was(a);
 if(view.screen==='bindings'&&Rink.bind.testing){
  const n=b.findIndex((v,i)=>press(i));
  if(n===9)Rink.bind.cancel();
  else if(n!==-1)Rink.bind.inspect(n,p);
  return
 }
 if(view.screen==='bindings'&&Rink.bind.editing){
  const n=b.findIndex((v,i)=>press(i));
  if(n!==-1)Rink.bind.capture('pad',n);
  return
 }
 if(view.device!=='pad'&&(b.some((v,i)=>press(i))||Math.hypot(lx,ly)>.48||Math.hypot(rx,ry)>.48))controls.device('pad');
 if(view.device==='pad'){
  if(view.screen==='scrum'&&Rink.scrumPanel.pad(press))return;
  if(view.screen!=='play'){
   const move=b[12]||ly<-.58?-1:b[13]||ly>.58?1:0;
   menu(move,press,now,b[14]||lx<-.6?-1:b[15]||lx>.6?1:0)
  }else if(fire('pause')){ui.pauseGame();screen=''}
  else if(!view.demonstrating&&fire('bench')&&Rink.bench.open()){Rink.benchPanel.open();screen=''}
  else if(fire('repeat')&&(state.contactLab||state.benchPractice||state.penaltyPractice||state.draw?.practice||state.ruleDrill||state.lesson||state.mode!=='match')){ui.redo()}
  else if(!view.demonstrating&&!state.dekeDrill?.demo&&state.phase!=='whistle'&&state.phase!=='goal'){
   screen='';
   const x=Number(down('right'))-Number(down('left')),y=Number(down('down'))-Number(down('up'));
   const len=Math.hypot(x,y);
   moveX=len?x/len:lx;moveY=len?y/len:ly;aimX=rx;aimY=ry;axesReady=true;
   projectAxes();
   // Допуск на неполный ход стика. Отпускаем ниже порога включения.
   view.padBoost=Rink.bind.casual&&!len&&Math.hypot(p.axes[0],p.axes[1])>=(view.padBoost?.76:.81);
   keys.run=view.padBoost||down('run')||state.mode==='free'&&down('shoot');
   keys.brake=down('brake')||state.mode==='free'&&down('pass');
   if(state.mode!=='free'){
    // В защите каждая физическая кнопка имеет свой фронт. Одновременное
    // нажатие двух дублей всё равно даёт только одну команду.
    const casual=Rink.bind.casual&&state.mode==='match';
    // Фиксируем границу выбора на вводе, независимо от отрисовки камеры.
    if(casual&&state.phase==='live'&&Rink.crease.window()===-1)Rink.defense.pick(state.user,true,true);
    else keys.mark=null;
    const fresh=casual?b.findIndex((v,i)=>press(i)&&Rink.bind.lookupCode('pad',i)==='pass'):-1;
    const second=fresh>=0&&was('pass')&&state.phase==='live'&&state.p.holder?.t===1&&controls.touchMode()==='defend';
    if(fire('pass')||fire('cut')||second)controls.playAction(fire('cut')?'cut':'pass',fresh,now);
    const pending=keys.contest;
    if(pending&&pending.button>=0&&!b[pending.button])Rink.defense.finish(pending.action,false,now);
    for(const action of ['slap','trick','shoot'])if(fire(action))controls.playAction(action,b.findIndex((v,i)=>press(i)&&Rink.bind.lookupCode('pad',i)===action),now);
    if(!down('trick'))keys.dekeButton=false;
    if(was('shoot')&&!down('shoot'))controls.releaseShot(false,false,now)
   }
  }
 }
}
addEventListener('gamepaddisconnected',e=>{samples.delete(e.gamepad.index);if(e.gamepad.index===active)disconnect()});
Object.assign(Rink.pad,{poll,axis,projectAxes});
})();
