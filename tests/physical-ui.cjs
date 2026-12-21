// Контроль реальных обработчиков ввода в Chrome. Геймпад программный.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
 for(const [w,h,file] of [[390,844,'Led_Rev_03.11a.html'],[844,390,'index.html'],[1280,720,'Led_Rev_03.11a.html']]){
  const phone=w<1000,errors=[];
  const page=await browser.newPage({offline:true,viewport:{width:w,height:h},hasTouch:phone,isMobile:phone});
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>{
   window.requestAnimationFrame=f=>{window.frame=f};window.gameTime=200;
   window.pad={index:1,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   Object.defineProperty(navigator,'getGamepads',{value:()=>[null,window.pad]})
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',file)).href);
  const play=(n=1,pressed=[],axis=[0,0,0,0])=>page.evaluate(({n,pressed,axis})=>{
   window.pad.axes=axis;
   window.pad.buttons.forEach((b,i)=>{b.pressed=pressed.includes(i);b.value=Number(b.pressed)});
   for(let i=0;i<n;i++)window.frame(window.gameTime+=1000/120);
   const {keys,state:s}=Rink,e=s.events.find(e=>e.type==='clear');
   return {radius:keys.radius,cap:keys.clearEdge,id:Rink.view.stickID,origin:Rink.view.origin,aim:keys.freeAim,held:keys.held,mode:document.getElementById('main').dataset.label,
    vx:e?.dx,vy:e?.dy,clears:s.stats.clears[0],shots:s.shots[0],passes:s.stats.pass[0],phase:s.phase,device:Rink.view.device}
  },{n,pressed,axis});
  const setup=()=>page.evaluate(phone=>{
   const {state:s,ui,controls,actions,skating}=Rink;controls.device(phone?'touch':'keyboard');
   ui.startGame('match',false,5);s.phase='live';s.draw.done=true;
   const u=s.user;Object.assign(u,{x:0,y:730});skating.stickPos(u);
   Object.assign(s.p,u.stick);actions.take(u);
   for(const m of s.men)if(m!==u)m.drawLock=.8;
   ui.showHUD()
  },phone);
  const valid=q=>{assert.equal(q.clears,1,JSON.stringify(q));assert.equal(q.shots+q.passes,0);assert.ok(q.vx>.99&&Math.abs(q.vy)<.01,JSON.stringify(q))};
  await play(2);
  if(phone){
   const client=await page.context().newCDPSession(page);
   const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
   const start={x:55,y:h-107,id:1},outer={...start,x:161},inner={...start,x:105};
   for(const kind of ['dump','together','pause','pullBack','cancel','sprint']){
    await setup();await play(2);
    const button=await page.locator('#main').boundingBox();assert.ok(button);
    const shot={x:button.x+button.width/2,y:button.y+button.height/2,id:2};
    await touch('touchStart',start);
    const initial=kind==='sprint'?outer:inner;
    await touch('touchMove',initial);
    await page.waitForFunction(()=>Rink.keys.radius>.5,null,{polling:15,timeout:1400});
    await touch('touchStart',initial,shot);
    const armed=await play(3);assert.ok(armed.held&&!armed.aim,JSON.stringify(armed));
    if(kind!=='sprint'){
     await touch('touchMove',outer,shot);
     await page.waitForFunction(()=>Rink.keys.radius>1.55,null,{polling:15,timeout:1400});
     const q=await play(3);assert.ok(q.aim&&q.mode==='ВЫНОС',JSON.stringify(q));
    }
    if(kind==='pullBack'){
     await touch('touchMove',inner,shot);
     await page.waitForFunction(()=>Rink.keys.radius<1.17,null,{polling:15,timeout:1400});
     assert.equal((await play(2)).mode,'БРОСОК')
    }
    if(kind==='cancel')await touch('touchCancel');
    else if(kind==='pause'){await page.evaluate(()=>{Rink.ui.pauseGame();Rink.ui.resumeGame()});await touch('touchEnd')}
    else{await touch('touchEnd',kind==='together'?outer:shot);await touch('touchEnd')}
    const q=await play(36);
    if(kind==='dump'||kind==='together')valid(q);
    else{assert.equal(q.clears,0);assert.equal(q.shots,kind==='cancel'||kind==='pause'?0:1,JSON.stringify(q))}
   }
  }else{
   await setup();await play(2);
   await page.keyboard.down('KeyD');await page.keyboard.down('KeyK');await play(4);
   await page.keyboard.press('KeyJ');await page.keyboard.up('KeyK');await page.keyboard.up('KeyD');valid(await play(36));
   await setup();await play(2);
   await play(2,[],[1,0,0,0]);await play(3,[2],[1,0,0,0]);await play(2,[2,0],[1,0,0,0]);
   valid(await play(36))
  }
  assert.deepEqual(errors,[]);console.log(w,h,file,'OK');await page.close()
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
