'use strict';
// Касания по координатам двух кругов. Игра получает настоящие события браузера.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'},headless:true});
 try{
  const p=await browser.newPage({viewport:{width:375,height:690},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  p.setDefaultTimeout(4000);
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>{window.frame=f;return 1}});
  await p.goto(pathToFileURL(path.resolve(process.argv[2]||'Led_Rev_06.08b.html')).href);
  const tap=sel=>p.locator(sel).tap();
  const open=async()=>{await tap('#help');await tap('#panel .nextC')};
  const groups=['attack','defense','draw'],base=[['Пас','Бросок'],['Силовой','Смена'],['Пас','Борьба']];
  const rows=()=>p.locator('#mobileSwap button').evaluateAll(list=>list.map(b=>[...b.querySelectorAll('span')].map(e=>e.textContent)));
  const swap=i=>tap('[data-swap='+groups[i]+']');
  const other=()=>p.evaluate(()=>[Rink.bind.hint('pass','pc'),Rink.bind.hint('hit','pad'),Rink.bind.mobileAssist]);
  const pc=await other();
  await open();assert.deepEqual(await rows(),base);
  assert.equal(await p.locator('#pad button').count(),2);
  assert.equal(await p.locator('#deke,#mobileDeke,[data-mode=swipe],#panel input[type=range]').count(),0);
  await swap(1);await swap(1);assert.deepEqual(await rows(),base);
  const state=()=>p.evaluate(()=>{
   const {keys:k,state:s,view:v}=Rink;
   return {draw:s.draw?.accepted?.kind,pressed:!!k.contest,held:!!k.held,intent:s.user.intent?.kind,
    user:s.user.number,pass:!!s.p.target,run:k.run,boost:v.boost,deke:!!s.user.deke,
    cleared:s.events.some(e=>e.type==='clear'&&e.quick),tap:s.events.some(e=>e.type==='checkTap'),pressure:s.events.some(e=>e.type==='pressureStart')}
  });
  const start=mode=>p.evaluate(mode=>{
   const {state:s,view:v,ui,actions}=Rink;
   v.muted=true;Rink.controls.device('touch');
   ui.startGame(mode==='free'?'free':'match',false,5);
   if(mode==='draw')s.stageTime=.13;
   else if(mode!=='free'){
    s.draw.done=true;s.phase='live';s.age=3;
    const h=s.lines[1].all[0],u=s.user;
    Object.assign(u,{x:10,y:mode==='clear'?960:610,drawLock:0,face:-Math.PI/2});
    Object.assign(h,{x:10,y:528,drawLock:0});
    actions.take(mode==='them'?h:u);
    if(mode==='clear')s.p.y=960
   }
   ui.showHUD()
  },mode);
  const point=async n=>p.evaluate(n=>{
   const small=+!n;
   return {x:innerWidth-(small?143:54),y:innerHeight-(innerHeight<=570?10:19)-(small?37:82)}
  },n);
  const labels=async()=>p.evaluate(pts=>pts.map(({x,y})=>document.elementFromPoint(x,y)?.closest('button')?.firstChild?.textContent),[await point(0),await point(1)]);
  const at=async i=>{const {x,y}=await point(i);await p.touchscreen.tap(x,y)};
  for(let m=0;m<8;m++){
   const flips=groups.map((_,i)=>(m>>i)&1);
   const expected=base.map((pair,i)=>flips[i]?[...pair].reverse():pair);
   if(m)for(let i=0;i<3;i++)if((m^(m-1))&(1<<i))await swap(i);
   assert.deepEqual(await rows(),expected);
   await p.reload();await open();assert.deepEqual(await rows(),expected);assert.deepEqual(await other(),pc);
   const [a,d,f]=flips;
   await start('draw');assert.deepEqual(await labels(),expected[2].map(n=>n.toUpperCase()));
   await at(f);assert.equal((await state()).draw,'back');
   await start('draw');await at(1-f);assert.equal((await state()).draw,'tie');
   await start('us');assert.deepEqual(await labels(),expected[0].map(n=>n.toUpperCase()));
   await at(a);assert.ok((await state()).pass);
   await start('us');await at(1-a);assert.equal((await state()).intent,'shot');
   await start('them');assert.deepEqual(await labels(),expected[1].map(n=>n.toUpperCase()));
   await at(d);assert.ok((await state()).tap);
   await start('them');const old=(await state()).user;await at(1-d);assert.notEqual((await state()).user,old);
   if(m<7){await p.evaluate(()=>Rink.ui.lobby());await open()}
  }
  console.log('8/8 · two buttons, actual taps, independent pairs, second tap, reload, keyboard and pad preserved');
  const c=await p.context().newCDPSession(p);
  const send=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
  const blue={...await point(0),id:2},red={...await point(1),id:3},left={x:67,y:609,id:1},fast={...left,y:546};
  await start('clear');assert.equal((await labels())[0],'ВЫНОС');await at(0);assert.ok((await state()).cleared);
  await start('them');await send('touchStart',red);assert.ok((await state()).pressed);
  await new Promise(resolve=>setTimeout(resolve,220));await send('touchEnd');
  assert.ok((await state()).pressure&&!(await state()).tap);
  await start('us');await send('touchStart',left);await send('touchMove',fast);
  await send('touchStart',fast,blue);await send('touchMove',fast,{...blue,x:blue.x-65});
  const held=await state();assert.ok(held.run&&held.held&&held.boost&&!held.deke);
  await send('touchCancel');assert.ok(!(await state()).held&&!(await state()).boost);
  await start('us');await send('touchStart',blue);
  await p.evaluate(()=>{Rink.actions.take(Rink.state.lines[1].all[0]);Rink.ui.showHUD()});
  await send('touchEnd');const lost=await state();assert.ok(!lost.tap&&!lost.held&&!lost.intent&&!lost.pressed);
  await start('free');assert.deepEqual(await labels(),['СТОП','РЫВОК']);
  await p.setViewportSize({width:658,height:360});await start('draw');assert.deepEqual(await labels(),['БОРЬБА','ПАС']);
  await at(0);assert.equal((await state()).draw,'tie');
  await start('us');await at(0);assert.equal((await state()).intent,'shot');
  await start('them');await at(1);assert.ok((await state()).tap);

  await start('draw');await tap('#pause');await tap('#panel .tabsA button:nth-child(3)');
  await p.locator('#panel .list button').filter({hasText:'Управление'}).first().tap();
  await tap('#panel .nextC');await swap(2);
  await tap('.dockC .backC');await tap('.dockC .backC');await tap('.dockC .nextC');
  assert.deepEqual(await labels(),['ПАС','БОРЬБА']);
  await at(1);assert.equal((await state()).draw,'tie');
  await p.evaluate(()=>{const s=Rink.state;s.phase='live';s.draw.done=true;s.age=3;
   Rink.actions.take(s.user);Rink.ui.showHUD()});
  assert.equal((await labels())[0],'БРОСОК');
  await p.evaluate(()=>{const s=Rink.state;Rink.actions.take(s.lines[1].all[0]);Rink.ui.showHUD()});
  assert.equal((await labels())[0],'СМЕНА');
  for(const old of ['button','swipe']){
   await p.evaluate(old=>{const key='led.0608b.led.input.v3',stored=JSON.parse(localStorage.getItem(key));
    delete stored.mobileSwap;stored.mobileDeke=old;
    localStorage.removeItem(key);localStorage.setItem('led.0605.led.input.v3',JSON.stringify(stored))
   },old);
   await p.reload();await open();assert.deepEqual(await rows(),base);
   assert.equal(await p.locator('#pad button').count(),2);
   assert.equal(await p.evaluate(()=>document.querySelector('#main').onpointermove),null);
   await swap(1);
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('led.0605.led.input.v3')).mobileDeke),old)
  }
  console.log('OK · change from pause, draw to attack to defense, old third button and drag settings ignored');
  assert.deepEqual(errors,[]);
  console.log('OK · press, multi-touch sprint + shot, drag, cancel, puck loss, quick clear, free skate, landscape')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
