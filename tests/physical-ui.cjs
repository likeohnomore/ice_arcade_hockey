// Контроль реальных обработчиков ввода в Chrome. Геймпад программный.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
 for(const [w,h,file] of [[390,844,'Led_Rev_03.13.html'],[844,390,'index.html'],[1280,720,'Led_Rev_03.13.html']]){
  const phone=w<1000,errors=[];
  const page=await browser.newPage({offline:true,viewport:{width:w,height:h},hasTouch:phone,isMobile:phone});
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>{
   // Здесь один кадр соответствует одному шагу физики. Все три темпа проверяет pace.cjs.
  localStorage.setItem("led.pace.v1","turbo");
  window.requestAnimationFrame=f=>{window.frame=f};window.gameTime=200;
   // Воспроизводим одни часы для искусственных кадров и нажатий.
   // Реальные события Playwright могут прийти в течение одного кадра.
   for(const name of ['keydown','keyup','pointerdown','pointerup','pointermove','pointercancel']){
    window.addEventListener(name,e=>Object.defineProperty(e,'timeStamp',{value:window.gameTime}),true)
   }
   window.pad={index:1,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   Object.defineProperty(navigator,'getGamepads',{value:()=>[null,window.pad]})
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',file)).href);
  const play=(n=1,pressed=[],axis=[0,0,0,0])=>page.evaluate(({n,pressed,axis})=>{
   window.pad.axes=axis;
   window.pad.buttons.forEach((b,i)=>{b.pressed=pressed.includes(i);b.value=Number(b.pressed)});
   for(let i=0;i<n;i++)window.frame(window.gameTime+=1000/120);
   const {keys,state:s}=Rink,e=s.events.find(e=>e.type==='clear');
   return {quick:e?.quick,held:keys.held,mode:document.getElementById('main').dataset.label,
    vx:e?.dx,vy:e?.dy,clears:s.stats.clears[0],shots:s.shots[0],passes:s.stats.pass[0],phase:s.phase,device:Rink.view.device}
  },{n,pressed,axis});
  const setup=(y=925)=>page.evaluate(({phone,y})=>{
   const {state:s,ui,controls,actions,skating}=Rink;controls.device(phone?'touch':'keyboard');
   ui.startGame('match',false,5);s.phase='live';s.draw.done=true;
   const u=s.user;Object.assign(u,{x:0,y});skating.stickPos(u);
   Object.assign(s.p,u.stick);actions.take(u);
   for(const m of s.men)if(m!==u)m.drawLock=.8;
   ui.showHUD()
  },{phone,y});
  const valid=q=>{assert.equal(q.clears,1,JSON.stringify(q));assert.equal(q.shots+q.passes,0);assert.ok(q.vx>.99&&Math.abs(q.vy)<.01,JSON.stringify(q))};
  await play(2);
  if(phone){
   const client=await page.context().newCDPSession(page);
   const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
   for(const kind of ['tap','pause','cancel','hold','outside','sprint','turn']){
    await setup(kind==='outside'?643:925);
    const ready=await play(2);
    assert.equal(ready.mode,kind==='outside'?'БРОСОК':'ВЫНОС');
    const button=await page.locator('#main').boundingBox();assert.ok(button);
    const shot={x:button.x+button.width/2,y:button.y+button.height/2,id:2};
    const stick=kind==='sprint'||kind==='turn';
    const start={x:78,y:h-107,id:1},end={...start,x:kind==='turn'?21:188};
    if(stick){
     await touch('touchStart',start);await touch('touchMove',end);
     await page.waitForFunction(()=>Math.abs(Rink.keys.x)>.5,null,{polling:15,timeout:1400})
    }
    await touch('touchStart',...stick?[end,shot]:[shot]);
    const armed=await play(kind==='hold'?38:3);assert.ok(armed.held,JSON.stringify(armed));
    if(kind==='hold')assert.equal(armed.mode,'БРОСОК');
    if(kind==='cancel')await touch('touchCancel');
    else if(kind==='pause'){await page.evaluate(()=>{Rink.ui.pauseGame();Rink.ui.resumeGame()});await touch('touchEnd')}
    else{await touch('touchEnd',shot);if(stick)await touch('touchEnd')}
    const q=await play(1);
    if(['tap','sprint','turn'].includes(kind)){
     assert.ok(q.quick&&q.vy<0&&q.clears===1&&!q.shots&&!q.passes,JSON.stringify(q));
     if(stick)assert.equal(Math.sign(q.vx),kind==='turn'?-1:1)
    }else{
     assert.equal(q.clears,0);assert.equal((await play(42)).shots,kind==='cancel'||kind==='pause'?0:1,JSON.stringify(q))
    }
   }
  }else{
   await setup();await play(2);await page.keyboard.press('KeyK');
   const tap=await play(1);assert.ok(tap.quick&&tap.vy<0&&!tap.shots);
   await setup();await play(2);await page.keyboard.down('KeyK');await play(38);await page.keyboard.up('KeyK');
   assert.equal((await play(35)).shots,1);
   await setup();await play(2,[],[1,0,0,0]);await play(2,[2],[1,0,0,0]);
   const pad=await play(1);assert.ok(pad.quick&&pad.vx>0&&pad.vy<0&&!pad.shots);
   await setup(695);await play(2);
   await page.keyboard.down('KeyD');await page.keyboard.down('KeyK');await play(4);
   await page.keyboard.press('KeyJ');await page.keyboard.up('KeyK');await page.keyboard.up('KeyD');valid(await play(36));
   await setup(695);await play(2);
   await play(2,[],[1,0,0,0]);await play(3,[2],[1,0,0,0]);await play(2,[2,0],[1,0,0,0]);
   valid(await play(36))
  }
  assert.deepEqual(errors,[]);console.log(w,h,file,'OK');await page.close()
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
