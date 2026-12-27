// Inserted into gamepad.js. The match still uses its own analog axes and bindings.
// Read button positions only when the player actually navigates.
const padMenu=(()=>{
 let heldDir=0,repeatAt=0,locked=false,context='',pageNode=null,priorFocus=null;
 let stack=[],axisX=null,previousY=null,activePad=null;
 const rootFor=()=>view.screen==='lens'?$('lensPanel'):view.screen==='home'?$('home'):$('panel');
 const marker=root=>root.querySelector?.('.bodyC')||root;
 const usable=(b,root)=>!!b&&root.contains(b)&&!b.disabled&&!b.closest('[inert],[hidden]')&&b.offsetHeight>0;
 const options=root=>Array.from(root.querySelectorAll('button,input[type=range],summary')).filter(b=>usable(b,root));
 const tabGroup=root=>{
  if(view.screen==='cup')return root.querySelector('.stagesE');
  if(view.screen==='bindings')return root.querySelector('#bindTabs');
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
  if(['cup','roster','dekeLesson','ruleSchool'].includes(s))return s+'/'+root.querySelector('h2')?.textContent;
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
  const reading=['review','guideA','help','ruleGuide','ruleCompare','bindings','end'].includes(view.screen);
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
  if(next!==el)show(next)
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
   if(back)activate(root,el,()=>menuBack(root,view.screen==='lens'),true);
   else if(tab)switchTab(root,tab);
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
