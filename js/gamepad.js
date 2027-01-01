// Стандартная раскладка Gamepad API. Читаем один снимок на кадр и выделяем фронты кнопок.
'use strict';
(() => {
const {state,keys,controls,ui,view,clamp}=Rink;
const { $ }=view;
const {held}=Rink.bind;
let active=null,enabled=true,awaitNeutral=false;
// Браузер может видеть и физический, и виртуальный контроллер.
let samples=new Map();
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
 Rink.replay?.resetPad();samples.delete(active);active=null;padMenu.reset();
 if(Rink.bind.testing||Rink.bind.editing?.dev==='pad')Rink.bind.cancel();
 showDevice(null);
 if(view.device==='pad'){
  if(view.screen==='play')ui.pauseGame();
  controls.device('keyboard');ui.clearInput()
 }
}
// Меню и игровой ввод используют разные обработчики.
// Read button positions only when the player actually navigates.
const padMenu=(()=>{
 let heldDir=0,repeatAt=0,locked=false,context='',pageNode=null,priorFocus=null;
 let stack=[],axisX=null,previousY=null,activePad=null;
 const rootFor=()=>view.screen==='lens'?$('lensPanel'):view.screen==='home'?$('home'):$('panel');
 const marker=root=>root.querySelector?.('.bodyC')||root;
 const usable=(b,root)=>!!b&&root.contains(b)&&!b.disabled&&!b.closest('[inert],[hidden]')&&b.offsetHeight>0;
 const options=root=>Array.from(root.querySelectorAll('button,input[type=range],summary,#langChoice')).filter(b=>usable(b,root));
 const tabGroup=root=>{
  if(view.screen==='cup')return root.querySelector('.stagesE');
  if(view.screen==='bindings')return root.querySelector(document.activeElement?.closest?.('#bindTabs')?'#bindTabs':'#bindModes');
  if(view.screen==='catalog')return root.querySelector('.tabsA');
  if(view.screen==='home')return root.querySelector('nav');
  return root.querySelector('.reviewSwitch,.tabsA,.lens-tabs')
 };
 function reset(){
  if(!context&&!locked&&!heldDir&&!stack.length)return;
  heldDir=repeatAt=0;locked=false;context='';pageNode=priorFocus=activePad=null;
  axisX=previousY=null;stack.length=0
 }
 // A D-pad press takes priority. Sticks have separate engage and release
 // thresholds. A diagonal must decisively change axis before it counts again.
 function direction(b,x,y){
  let dx=+b[15]-b[14],dy=+b[13]-b[12];
  const digital=!!(b[12]||b[13]||b[14]||b[15]);
  if(!digital){dx=x;dy=y}
  const a=Math.abs(dx),c=Math.abs(dy);
  if(locked){
   if(!digital&&Math.hypot(x,y)<.34)locked=false;
   return 0
  }
  if(Math.max(a,c)<(heldDir ? .34 : .56))return 0;
  if(heldDir&&Math.abs(heldDir)===1&&dx*heldDir>=.34&&c<a+.2)return heldDir;
  if(heldDir&&Math.abs(heldDir)===2&&dy*Math.sign(heldDir)>=.34&&a<c+.2)return heldDir;
  if(Math.max(a,c)<.56)return 0;
  return a>c?Math.sign(dx):2*Math.sign(dy)
 }
 function fromIce(b,x,y){
  reset();if(b.slice(12,16).some(Boolean)||Math.hypot(x,y)>.34)block()
 }
 function block(){
  locked=true;heldDir=0;repeatAt=0
 }
 function show(el){
  if(!el)return;
  el.focus({preventScroll:true});
  // The footer is a sibling of the scroll surface. Never change scroll on
  // a footer focus, and don't drag a sticky tab up over readable content.
  if(!el.closest('.dockC,.lens-bottom,.reviewSwitch,.stagesE')){
   el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
  }
  priorFocus=el
 }
 function first(root,buttons){
  const focused=buttons.find(b=>b===document.activeElement);
  if(focused&&view.screen!=='review'&&view.screen!=='injury')return focused;
  if(view.screen==='home'&&buttons.includes($('resumeQuick')))return $('resumeQuick');
  const wanted={
   home:'#playFive, [data-front="settingsA"][aria-pressed=true]',
   review:'.reviewSwitch [aria-pressed=true]',bindings:'#bindTabs [aria-pressed=true]',
   injury:'.replacement.preferred',pause:'.dockC .nextC',catalog:'.tabsA [aria-pressed=true]'
  }[view.screen];
  return wanted&&buttons.find(b=>b.matches(wanted))||focused
   ||buttons.find(b=>b.matches('.activeLevel,.selected,[aria-pressed=true]'))||buttons[0]
 }
 function hints(root){
  const glyph=i=>Rink.bind.label(i,'pad'),group=tabGroup(root);
  if(view.screen==='home'){
   ui.write($('device'),glyph(0)+' Выбрать   ·   '+glyph(1)+' Назад');return
  }
  const dock=root.querySelector('.dockC');
  if(!dock||dock.hidden)return;
  let hint=dock.querySelector('.padHelpD');
  if(!hint){hint=document.createElement('span');hint.className='padHelpD';hint.setAttribute('aria-hidden','true');dock.append(hint)}
  const tabs=group?glyph(4)+' / '+glyph(5)+' Вкладки   ':'';
  hint.textContent=tabs+glyph(0)+' Выбрать   '+glyph(1)+(view.screen==='pause'?' На лёд':' Назад')
 }
 function pageKey(root){
  const s=view.screen;
  if(s==='home')return s+($('playA').hidden?'/settings':'/play');
  if(s==='bench')return s+(root.querySelector('.reselectB')?'/reserve':'/bench');
  if(s==='roster'&&root.querySelector('.playerC'))return s+'/card';
  if(['cup','roster','dekeLesson','ruleSchool','graphics'].includes(s))return s+'/'+root.querySelector('h2')?.textContent;
  return s
 }
 function remember(root,el){
  const buttons=options(root);
  return {page:pageKey(root),index:buttons.indexOf(el),id:el?.id,
   code:el?.dataset.id,dom:el,scroll:marker(root).scrollTop}
 }
 function restore(root,entry){
  const buttons=options(root);
  const el=buttons.find(b=>b===entry.dom)||(entry.id&&buttons.find(b=>b.id===entry.id))
   ||(entry.code&&buttons.find(b=>b.dataset.id===entry.code))||buttons[entry.index];
  if(!el)return false;
  marker(root).scrollTop=entry.scroll;show(el);return true
 }
 function enter(root,entry){
  pageNode=marker(root);context=view.screen;activePad=active;axisX=previousY=null;
  hints(root);
  if(!entry||!restore(root,entry))show(first(root,options(root)))
 }
 function activate(root,el,fn,back=false){
  const before=remember(root,el),oldNode=marker(root);
  fn();
  if(view.screen==='play'){reset();return}
  const target=rootFor(),after=pageKey(target);
  if(before.page===after&&oldNode===marker(target)){
   if(target.querySelector('.boardE')){if(heldDir)block();return}
   if(usable(el,target)&&!Rink.bind.editing&&!Rink.bind.testing)show(el);
   if(context==='bindings')hints(target);
   return
  }
  // Release a held movement before entering another menu. A button tap
  // without any direction should never consume the next fresh movement.
  if(heldDir)block();
  let restoreTo;
  if(after!==before.page){
   const index=stack.map(e=>e.page).lastIndexOf(after);
   if(index>=0){restoreTo=stack[index];stack.length=index}
   else if(!back){stack.push(before);if(stack.length>12)stack.shift()}
   else stack=[]
  }else if(context==='pause'||context==='rules')restoreTo=before;
  if(view.screen==='home'||view.screen==='pause')stack.length=0;
  enter(target,restoreTo)
 }
 function switchTab(root,dir){
  const group=tabGroup(root);if(!group)return;
  const tabs=Array.from(group.querySelectorAll('button')).filter(b=>usable(b,root)&&(!b.closest('#home')||b.dataset.front));
  const i=tabs.findIndex(b=>b.getAttribute('aria-pressed')==='true');
  if(i<0||tabs.length<2)return;
  const tab=tabs[(i+dir+tabs.length)%tabs.length];
  show(tab);activate(root,tab,()=>tab.click());
  const selected=tabGroup(rootFor())?.querySelector('[aria-pressed=true]');
  if(selected)show(selected)
 }
 // Build rows in layout coordinates. The club pool scrolls independently,
 // so its content must never become neighbours of the filters above it.
 function layout(root,buttons){
  const body=root.querySelector('.bodyC')||root,pool=root.querySelector('#poolA');
  const containers=buttons.map(b=>{
   const r=b.getBoundingClientRect(),dock=!!b.closest('.dockC,.lens-bottom');
   const nested=pool?.contains(b)?pool.scrollTop:0;
   const top=r.top+body.scrollTop+nested;
   return {b,dock,x:r.left+r.width/2,y:top+r.height/2,l:r.left,r:r.right,t:top,h:r.height}
  });
  // The sticky review tabs stay the first row even if the body scrolls.
  if(view.screen==='review')for(const c of containers)if(c.b.closest('.reviewSwitch'))c.y=-100;
  // A small keycap belongs to its whole action column. Widths here are
  // used only for row selection. Horizontal movement uses the real centres.
  if(view.screen==='bindings')for(const c of containers){
   const section=c.b.closest('#bindRows section');
   if(section){const box=section.getBoundingClientRect();c.l=box.left;c.r=box.right}
  }
  const floor=Math.max(...containers.filter(p=>!p.dock).map(p=>p.t+p.h),0);
  for(const p of containers)if(p.dock){p.t=floor+24;p.y=p.t+24}
  return containers
 }
 const nearest=(arr,score)=>arr.reduce((best,p)=>!best||score(p)<score(best)?p:best,null);
 function target(root,el,dx,dy){
  const board=view.screen==='cup'&&root.querySelector('.boardE');
  if(board)return board.step(el,dx,dy);
  const cells=layout(root,options(root)),a=cells.find(c=>c.b===el);
  if(!a)return el;
  const others=cells.filter(c=>c!==a),tabs=cells.filter(c=>c.b.hasAttribute('data-tab'));
  // In the wide bench layout the tabs are beside the list, never a row
  // between the second and third lines. Up from line 1 also reaches them.
  if(view.screen==='bench'&&tabs.length){
   const picks=cells.filter(c=>c.b.closest('.list')),tab=tabs.find(p=>p.b.matches('[aria-pressed=true]'))||tabs[0];
   const wide=picks.length&&tabs.at(-1).r<=picks[0].l+1;
   if(picks.includes(a)){
    const row=picks.filter(c=>Math.abs(c.y-a.y)<8);
    if(wide&&dx<0&&a===row[0])return tab.b;
    if(dy<0&&!picks.some(p=>p.y<a.y-8))return tab.b
   }
   if(tabs.includes(a)&&picks.length){
    if(dy>0||(wide&&dx>0&&a===tabs.at(-1)))return (picks.find(p=>p.b.matches('.selected'))||picks[0]).b;
    if(dy<0&&wide)return el
   }
  }
  if(dx){
   const side=others.filter(c=>c.dock===a.dock&&(c.x-a.x)*dx>2);
   const row=side.filter(c=>Math.abs(c.y-a.y)<Math.min(14,(a.h+c.h)*.23));
   if(row.length)return nearest(row,c=>Math.abs(c.x-a.x)).b;
   // Paired groups at slightly different heights, e.g. rules and time.
   const group=el.closest('.ruleGroupC');
   if(group){
    const peers=side.filter(c=>c.b.closest('.ruleGroupC')&&!group.contains(c.b)&&(dx>0?c.l>=a.r:c.r<=a.l));
    if(peers.length)return nearest(peers,c=>Math.abs(c.y-a.y)*5+Math.abs(c.x-a.x)).b
   }
   return el
  }
  const vertical=others.filter(c=>(c.y-a.y)*dy>12&&!(a.dock&&c.dock));
  // Preserve the horizontal lane through full-width controls and short rows.
  if(axisX===null||previousY!==el)axisX=a.x;
  let choices=vertical.filter(c=>Math.min(a.r,c.r)-Math.max(a.l,c.l)>2);
  if(view.screen==='bench'&&tabs.length&&!tabs.includes(a)&&!a.dock)choices=choices.filter(c=>!tabs.includes(c));
  if(view.screen==='bindings'&&el.matches('.cap')){
   const section=el.closest('section');
   const inColumn=choices.filter(c=>section?.contains(c.b));
   if(inColumn.length)choices=inColumn
  }
  if(!choices.length)choices=vertical.filter(c=>!tabs.includes(c)||a.dock);
  if(!choices.length)return el;
  const near=nearest(choices,c=>Math.abs(c.y-a.y));
  const row=vertical.filter(c=>Math.abs(c.y-near.y)<12);
  return nearest(row,c=>Math.abs(c.x-axisX)).b
 }
 function readMore(root,el,next,dy){
  const body=root.querySelector('.bodyC');
  if(!body||!dy||body.scrollHeight<=body.clientHeight+1)return false;
  const fromDock=el.closest('.dockC'),toDock=next.closest('.dockC');
  if((dy>0&&fromDock)||(dy<0&&toDock))return false;
  const top=body.scrollTop,bottom=body.scrollHeight-body.clientHeight;
  const box=body.getBoundingClientRect(),r=next.getBoundingClientRect();
  const gap=dy>0?r.top-box.bottom:box.top-r.bottom;
  const reading=['review','guideA','help','ruleGuide','ruleReference','bindings','end'].includes(view.screen);
  if(!reading)return false;
  if(dy<0&&top>0&&el.closest('.reviewSwitch')){
   body.scrollTop=Math.max(0,top-Math.floor(body.clientHeight*.68));return true
  }
  const beyond=dy>0?bottom-top:top;
  if(beyond<=1)return false;
  if((toDock&&dy>0)||(fromDock&&dy<0&&r.top<box.top-2)||gap>body.clientHeight*.38||
    (next===el&&dy<0&&top>1)){
   body.scrollTop=top+dy*Math.max(44,Math.floor(body.clientHeight*.68));return true
  }
  return false
 }
 function move(root,el,dir){
  const dx=Math.abs(dir)===1?dir:0,dy=dx?0:Math.sign(dir);
  if(dx){
   axisX=previousY=null;
   if(el.type==='range'){
    el.value=Number(el.value)+dx;el.dispatchEvent(new Event('input'));return
   }
  }
  const next=target(root,el,dx,dy);
  if(readMore(root,el,next,dy))return;
  if(dy)previousY=next;
  if(next!==el){Rink.audio?.nav();show(next)}
 }
 function poll(b,x,y,press,now){
  const root=rootFor();
  if(!root?.querySelector||!root.contains)return;
  const changed=context!==view.screen||pageNode!==marker(root)||activePad!==active;
  if(changed){
   if(context!==view.screen)stack.length=0;
   if(view.screen==='injury'&&(b.slice(12,16).some(Boolean)||Math.hypot(x,y)>.34))block()
   enter(root)
  }
  let el=document.activeElement;
  if(!el||!root.contains(el)||el.disabled||!el.isConnected||el===document.body||el.closest('[hidden],[inert]')){
   el=first(root,options(root));if(!el)return;show(el)
  }
  if(el.matches?.('input[type=search]')&&(press(0)||b.slice(12,16).some(Boolean)||Math.hypot(x,y)>.55)){
   // Text entry remains available by mouse/keyboard. Resume on the sort row.
   el=root.querySelector('.tabsA [aria-pressed=true]');show(el);block();return
  }
  if(el!==priorFocus){priorFocus=el;axisX=previousY=null}
  const dir=direction(b,x,y);
  const back=press(1)||(press(9)&&view.screen==='pause');
  const confirm=press(0);
  const tab=press(4)?-1:press(5)?1:0;
  if(back||confirm||tab){
   if(dir)block();
   if(back){Rink.audio?.back();activate(root,el,()=>menuBack(root,view.screen==='lens'),true)}
   else if(tab)switchTab(root,tab);
   else if(el.id==='langChoice')activate(root,el,Rink.design.languages);
   else if(usable(el,root))activate(root,el,()=>el.click(),el.matches('.backC:not(.benchBtn),#camDone,#camClose,#playBackC'));
   return
  }
  if(!dir){heldDir=repeatAt=0;return}
  const fresh=dir!==heldDir;
  if(!fresh&&now<repeatAt)return;
  heldDir=dir;repeatAt=now+(fresh?385:el.type==='range'?85:155);
  move(root,el,dir)
 }
 return {poll,reset,block,fromIce}
})();

function menuBack(root,lens){
  if(Rink.design.back())return;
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
  else if(['ruleSchool','ruleCall','ruleReference'].includes(view.screen))Rink.ruleSchool.back();
  else if(['rules','ruleGuide'].includes(view.screen))Rink.rulePanel.back();
  else if(['strategy','specialPlan'].includes(view.screen))ui.closePlan();
  else if(['drawMenu','drawReport'].includes(view.screen))Rink.drawPanel.back();
  else if(['school','lessonCard','report'].includes(view.screen))Rink.lessons.back();
  else if(view.screen==='penaltyMenu'){ui.lobby();ui.practices()}
  else if(view.screen==='transfer')Rink.storage.close();
  else if(view.screen==='drills'||view.screen==='end'||view.screen==='install')ui.lobby();
  else if(view.screen==='bindings'){if(!Rink.bind.cancel())Rink.bind.close()}
  else if(['help','example'].includes(view.screen))root.querySelector('.backC')?.click();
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
  Rink.replay?.resetPad();active=p.index;
  // Подключение может прийти уже с зажатым подтверждением или отклонённым стиком.
  awaitNeutral=!samples.has(active);
  showDevice(p)
 }
 const b=current.get(active);
 const previous=samples.get(active)||[];samples=current;
 const press=i=>b[i]&&!previous[i];
 if(view.screen==='bindings'&&$('mouseListen')?.open){
  padMenu.block();if(press(1))$('mouseCancel').click();return
 }
 const [lx,ly]=axis(p.axes[0],p.axes[1]),[rx,ry]=axis(p.axes[2],p.axes[3]);
 if(awaitNeutral){
  if(b.some(Boolean)||Math.hypot(lx,ly)>.34||Math.hypot(rx,ry)>.34){
   if(view.device!=='pad'&&(view.screen!=='play'||Rink.replay?.active))controls.device('pad');
   if(view.screen==='bindings'&&!Rink.bind.editing&&!Rink.bind.testing)ui.write($('bindNote'),'Отпусти кнопки и верни стики в центр.');
   return
  }
  awaitNeutral=false;
  if(view.screen==='bindings'&&!Rink.bind.editing&&!Rink.bind.testing)Rink.bind.idle()
 }
 const down=a=>held('pad',a,i=>b[i]);
 const was=a=>held('pad',a,i=>previous[i]);
 const fire=a=>down(a)&&!was(a);
 if(view.screen==='bindings'&&Rink.bind.testing){
  const n=b.findIndex((v,i)=>press(i));
  if(n===9){padMenu.block();Rink.bind.cancel()}
  else if(n!==-1)Rink.bind.inspect(n,p);
  return
 }
 if(view.screen==='bindings'&&Rink.bind.editing){
  padMenu.block();Rink.bind.capturePad(b,press,now)
  return
 }
 if(view.screen!=='play'&&view.device!=='pad')padMenu.reset();
 if(view.device!=='pad'&&(b.some((v,i)=>press(i))||Math.hypot(lx,ly)>.48||Math.hypot(rx,ry)>.48))controls.device('pad');
 if(Rink.broadcast?.active){
  if(previous.length&&(press(0)||press(1))){padMenu.block();Rink.broadcast.skip()}
  else if(previous.length&&press(3)&&Rink.broadcast.canJump){padMenu.block();Rink.broadcast.jump()}
  return
 }
 if(Rink.replay?.active||Rink.replay?.transitioning){
  // Даже если игрок пользовался мышью, учитываем нейтральное положение стиков.
  // Первое состояние после подключения не считается нажатием.
  if(previous.length)Rink.replay.pad(press,lx,ly,rx,
   p.buttons[6]?.value||(b[6]?1:0),p.buttons[7]?.value||(b[7]?1:0),now);
  return
 }
 if(previous.length&&Rink.audio.pad(b,press,lx,ly,now))return;
 if(view.device==='pad'){
  if(view.screen==='scrum'&&Rink.scrumPanel.pad(press))return;
  if(view.screen!=='play'){
   padMenu.poll(b,lx,ly,press,now);
  }else if(fire('pause')){padMenu.fromIce(b,lx,ly);ui.pauseGame()}
  else if(Rink.post.active&&press(0)){padMenu.block();Rink.post.skip()}
  else if(!view.demonstrating&&fire('bench')&&Rink.bench.open()){padMenu.fromIce(b,lx,ly);Rink.benchPanel.open()}
  else if(fire('repeat')&&(state.contactLab||state.benchPractice||state.penaltyPractice||state.draw?.practice||state.ruleDrill||state.lesson||state.mode!=='match')){ui.redo()}
  else if(!Rink.post.active&&!view.demonstrating&&!state.dekeDrill?.demo&&state.phase!=='whistle'&&state.phase!=='goal'){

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
    // Снимок кнопок относится к одной ситуации, даже если первая команда сменила владельца.
    let mode;
    for(let i=0;i<16;i++){
     if(!b[i]&&previous[i])controls.endAction(i,false,now);
    }
    for(let i=0;i<16;i++){
     if(!press(i)||Rink.bind.lookupCode('pad',i,'common'))continue;
     mode??=controls.context();
     const action=Rink.bind.lookupCode('pad',i,mode);
     if(action)controls.holdAction(i,action,i,now)
    }
   }
  }
 }
}
addEventListener('gamepaddisconnected',e=>{samples.delete(e.gamepad.index);if(e.gamepad.index===active)disconnect()});
function interrupt(){
 // Не воспринимаем кнопку, зажатую в фоне, как команду «Продолжить».
 axesReady=false;awaitNeutral=true;samples.clear();padMenu.reset();Rink.replay?.resetPad()
}
Object.assign(Rink.pad,{poll,axis,projectAxes,resetMenu:padMenu.reset,interrupt});
})();
