'use strict';
// Playwright. Isolated storage and real mouse/keyboard events with a controlled match clock.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const out=process.argv[2];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 const errors=[];
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},locale:'ru-RU',serviceWorkers:'block'});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.setDefaultTimeout(9500);
  await p.addInitScript(()=>{const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==='measure'?(window.savedFrame=f,1):raf(f)});
  await p.goto(url+'?lang=ru',{timeout:85000});
  const screen=()=>p.evaluate(()=>Rink.view.screen);
  const shot=async label=>{if(out)await p.screenshot({path:path.join(out,'test-'+label+'.png')})};
  const dev=d=>p.click('#bindTabs [data-dev='+d+']');
  const mode=i=>p.click('#bindModes [data-context="'+i+'"]');
  const cap=(a,i=0)=>'#bindRows [data-action="'+a+'"][data-idx="'+i+'"]';
  const mouse=a=>'#bindRows [data-mouse="'+a+'"]';
  const rebind=async(a,key,i=0)=>{await p.click(cap(a,i));await p.keyboard.press(key);await p.locator('#bindCover').waitFor({state:'hidden'})};
  const quiet=async()=>{
   assert.equal(await p.locator('#keys,#rpKeys').count(),0);
   assert.doesNotMatch(await p.locator('#hud').innerText(),/ЛКМ|ПКМ|СКМ|WASD|Пробел|Esc|[Нн]ажми|[Дд]ержи/);
  };
  const active=()=>p.evaluate(()=>Rink.bind.desktop);
  const reset=async()=>{await p.click('#bindReset');assert.match(await p.innerText('#bindReset'),/Подтвердить/);await p.click('#bindReset')};
  const defaults=async()=>{
   for(const i of [5,0,1,2,4,3]){
    await mode(i);
    const missing=await p.evaluate(()=>Array.from(document.querySelectorAll('.bindRow')).filter(r=>!r.querySelector('.cap:not(.emptyKey),.mouseAction.bound')).map(r=>r.innerText));
    assert.deepEqual(missing,[],'missing actions in '+i)
   }
  };
  await p.click('#help');assert.equal(await screen(),'bindings');assert.equal(await active(),'mouse');
  assert.match(await p.innerText('#bindTabs [aria-pressed=true]'),/Клавиатура \+ мышь/);
  assert(await p.isVisible(cap('up')));assert(await p.isVisible(mouse('up')));await shot('open');
  for(const d of ['mouse','pc','pad']){
   await dev(d);
   for(const profile of ['casual','standard']){
    await p.click('[data-scheme='+profile+']');await reset();await defaults()
   }
  }
  await dev('mouse');await mode(0);assert.equal(await p.textContent(cap('pass')),'J');
  assert.equal(await p.textContent(mouse('pass')),'ПКМ');assert.equal(await p.textContent(mouse('shoot')),'ЛКМ');
  await shot('mixed');
  await p.click(mouse('shoot'));await p.locator('#mousePrompt').click({button:'right'});await p.click('#mouseAccept');
  assert.equal(await p.textContent(mouse('pass')),'ЛКМ');assert.equal(await p.textContent(cap('pass')),'J');
  assert.equal(await p.evaluate(()=>Rink.bind.legend('shoot')),'ПКМ');
  await p.click(mouse('shoot'));await p.click('#mouseClear');assert.equal(await p.evaluate(()=>Rink.bind.hint('shoot')),'K');
  await reset();await mode(5);await rebind('up','t');await p.click(mouse('right'));await p.keyboard.press('9');
  await p.waitForFunction(()=>!document.getElementById('mouseListen').open);
  assert.match(await p.textContent(mouse('right')),/9/);
  await p.click('#bindDone');await p.reload({timeout:85000});await p.click('#help');
  assert.equal(await p.textContent(cap('up')),'T');assert.match(await p.textContent(mouse('right')),/9/);
  await dev('pc');await reset();assert.equal(await p.textContent(cap('up')),'W');
  assert.equal(await p.locator('.mouseAction').count(),0);
  await dev('mouse');assert.match(await p.textContent(mouse('right')),/9/);
  await reset();await mode(0);await p.click('#bindTips');assert.match(await p.innerText('#commandsA'),/ПКМ/);
  await p.keyboard.press('Escape');await p.click('#bindDone');
  await p.evaluate(()=>Rink.bind.setMouseLock(false));await p.click('#playFive');
  await p.evaluate(()=>{Rink.ui.showHUD();Rink.camera.render()});
  await quiet();assert.match(await p.innerText('#banner'),/ВБРАСЫВАНИЕ/);await shot('draw');
  await p.evaluate(()=>{Rink.state.stageTime=.15;Rink.ui.showHUD()});
  assert.match(await p.innerText('#banner'),/СЕЙЧАС/);await quiet();
  await p.mouse.click(640,350,{button:'right'});assert(await p.evaluate(()=>!!Rink.state.draw.accepted));
  const situation=async who=>p.evaluate(who=>{
   const g=Rink,s=g.state;s.draw.done=true;s.phase='live';s.noticeT=0;
   s.p.holder=who==='attack'?s.user:s.men.find(x=>x.t===1);
   s.p.target=null;s.p.rebound=0;g.controls.dirKeys();g.ui.showHUD();g.camera.updateCam(1);g.camera.render();
   return g.controls.context()
  },who);
  assert.equal(await situation('attack'),'attack');
  for(const key of ['w','a','s','d','Shift']){
   await p.keyboard.down(key);await p.evaluate(()=>Rink.ui.showHUD());
   assert.equal(await active(),'mouse');await quiet();
   await p.keyboard.up(key)
  }
  await shot('attack');assert.equal(await situation('defense'),'defense');
  await quiet();
  await shot('defense');
  const toControls=async()=>{await p.click('#pause');await p.locator('#panel .tabsA button').last().click();await p.click('.pauseControls')};
  const resume=async()=>{await p.click('#bindDone');assert.equal(await screen(),'pause');await p.click('.resumeMatch')};
  await toControls();await dev('pc');await resume();assert.equal(await active(),'pc');
  await situation('attack');await quiet();
  await p.mouse.move(640,350);await p.mouse.down({button:'left'});
  assert.equal(await active(),'mouse');assert(await p.evaluate(()=>Rink.keys.held));await p.mouse.up({button:'left'});
  await situation('attack');await p.keyboard.press('d');await quiet();
  await toControls();await dev('mouse');await mode(2);await p.click(mouse('drawPass'));await p.keyboard.press('7');
  await p.waitForFunction(()=>!document.getElementById('mouseListen').open);await resume();
  assert.match(await p.evaluate(()=>Rink.bind.hint('drawPass')),/7/);assert.equal(await p.evaluate(()=>Rink.bind.hint('pass')),'ПКМ');
  await p.reload({timeout:85000});assert.equal(await active(),'mouse');await p.click('#help');await reset();await p.click('#bindDone');
  assert.equal(await p.evaluate(()=>Rink.bind.hint('drawPass')),'ПКМ');
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS mixed mode, 6 sections in both presets, keyboard, pad, swaps, resets, storage, faceoff, WASD, shift, attack and defense');
  const m=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:674},locale:'ru-RU',serviceWorkers:'block'});
  m.on('pageerror',e=>errors.push(e.message));await m.goto(url+'?lang=ru',{timeout:85000});await m.tap('#help');
  assert.equal(await m.evaluate(()=>Rink.view.screen),'help');await m.tap('[data-swap=attack]');await m.tap('.touchReset');
  assert(await m.evaluate(()=>Rink.bind.isSwapped('attack')));await m.tap('.touchReset');
  assert(!await m.evaluate(()=>Rink.bind.isSwapped('attack')));await m.tap('.backC');await m.tap('#playFive');
  await m.waitForFunction(()=>Rink.state.phase==='live');assert(await m.isVisible('#pad'));assert(!await m.isVisible('#keys'));
  assert.deepEqual(errors,[]);console.log('PASS phone reset, touch layout and live play')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
