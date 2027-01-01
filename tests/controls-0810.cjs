'use strict';
// node tests/controls-0810.cjs [screenshots]. Playwright with an isolated user profile.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const out=process.argv[2];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 const errors=[];
 try{
  const p=await browser.newPage({viewport:{width:1280,height:768},locale:'ru-RU',serviceWorkers:'block'});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.setDefaultTimeout(7500);
  // Keep the puck in the selected situation while sending actual keyboard and mouse events.
  await p.addInitScript(()=>{const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f.name==='measure'?(window.savedFrame=f,1):raf(f)});
  await p.goto(url+'?lang=ru',{timeout:85000});
  const screen=()=>p.evaluate(()=>Rink.view.screen);
  const shot=async label=>{if(out)await p.screenshot({path:path.join(out,'test-'+label+'.png')})};
  const dev=d=>p.click('#bindTabs [data-dev='+d+']');
  const mode=i=>p.click('#bindModes [data-context="'+i+'"]');
  const cap=(a,i=0)=>'#bindRows [data-action="'+a+'"][data-idx="'+i+'"]';
  const rebind=async(a,key,i=0)=>{await p.click(cap(a,i));await p.keyboard.press(key);await p.locator('#bindCover').waitFor({state:'hidden'})};
  const hud=()=>p.locator('#keys').textContent();
  await p.click('#help');assert.equal(await screen(),'bindings');
  for(const a of ['up','left','down','right'])assert.equal(await p.locator('#bindRows [data-action='+a+']').count(),2);
  await shot('open');
  await p.click(cap('up'));await p.keyboard.press('j');assert(await p.locator('#bindCover').isVisible());
  await p.keyboard.press('Escape');assert.equal(await p.textContent(cap('up')),'W');
  await rebind('up','t');await rebind('left','f',1);
  await dev('pad');await p.click('[data-glyph=ps]');await mode(0);assert.equal(await p.textContent(cap('pass')),'✕');
  await dev('pc');await mode(5);assert.equal(await p.textContent(cap('up')),'T');
  await dev('mouse');await p.click('#mouseRows [data-action=right]');
  await p.locator('#mousePrompt').click({button:'middle'});
  await p.waitForFunction(()=>!document.getElementById('mouseListen').open);
  assert.equal(await p.textContent('#mouseRows [data-action=right] kbd'),'СКМ');
  await p.locator('#panel .tabsA').first().getByText('Клавиатура',{exact:true}).click();
  assert.equal(await p.textContent(cap('right',2)),'СКМ');
  await mode(0);await rebind('pass','n');await rebind('shoot','v');
  await mode(1);await rebind('switch','m');
  await mode(2);await rebind('drawPass','h');await mode(5);
  await p.click('#bindTips');assert.equal(await screen(),'guideA');
  assert.match(await p.textContent('#commandsA'),/T/);
  await p.keyboard.press('Escape');assert.equal(await screen(),'bindings');assert(await p.isVisible(cap('up')));
  await p.click('#bindDone');assert.equal(await screen(),'home');
  await p.reload({timeout:85000});await p.click('#help');
  assert.equal(await p.textContent(cap('up')),'T');assert.equal(await p.textContent(cap('right',2)),'СКМ');
  await p.keyboard.press('Escape');await p.click('#playFive');
  await p.evaluate(()=>{Rink.bind.setMouseLock(false);Rink.ui.showHUD()});
  assert.match(await p.textContent('#banner'),/H ·/);
  assert.match(await hud(),/↑ T/);
  const setPhase=who=>p.evaluate(who=>{
   const g=Rink,s=g.state;s.draw.done=true;s.phase='live';s.noticeT=0;
   s.p.holder=who==='attack'?s.user:s.men.find(x=>x.t===1);
   s.p.target=null;s.p.rebound=0;g.controls.dirKeys();g.ui.showHUD();g.camera.updateCam(1);g.camera.render();return g.controls.context()
  },who);
  assert.equal(await setPhase('attack'),'attack');assert.match(await hud(),/N \/ ПКМ · пас/);
  assert.match(await hud(),/V \/ X \/ Enter \/ ЛКМ/);assert.doesNotMatch(await hud(),/J \/ ПКМ|WASD/);await shot('attack');
  const axes=()=>p.evaluate(()=>[Rink.keys.screenX,Rink.keys.screenY]);
  await p.keyboard.down('w');assert.deepEqual(await axes(),[0,0]);await p.keyboard.up('w');
  await p.keyboard.down('t');assert.deepEqual(await axes(),[0,-1]);await p.keyboard.up('t');assert.deepEqual(await axes(),[0,0]);
  await p.keyboard.down('f');assert.deepEqual(await axes(),[-1,0]);await p.keyboard.up('f');
  await p.mouse.move(640,380);await p.mouse.down({button:'middle'});assert.deepEqual(await axes(),[1,0]);
  await p.mouse.up({button:'middle'});assert.deepEqual(await axes(),[0,0]);
  assert.equal(await setPhase('defense'),'defense');assert.match(await hud(),/M .*смена/);assert.doesNotMatch(await hud(),/N \/ ПКМ · пас/);
  await p.click('#pause');await p.locator('#panel .tabsA button').last().click();await p.click('.pauseControls');
  assert.equal(await screen(),'bindings');await mode(1);await rebind('switch','y');
  await p.click('#bindDone');assert.equal(await screen(),'pause');await p.click('.resumeMatch');
  assert.equal(await screen(),'play');assert.match(await hud(),/Y .*смена/);
  await p.click('#pause');await p.locator('#panel .tabsA button').last().click();await p.click('.pauseControls');
  await mode(5);await p.click(cap('left',1));await p.click('#emptyA');await p.click('#bindDone');await p.click('.resumeMatch');
  assert.doesNotMatch(await hud(),/Не назначено|← A\/F/);
  await p.close();console.log('PASS editor, keyboard, mouse, gamepad glyphs, directions, contextual hints, pause and persistence');
  const m=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:674},locale:'ru-RU',serviceWorkers:'block'});
  m.on('pageerror',e=>errors.push(e.message));
  await m.goto(url+'?lang=ru',{timeout:85000});await m.tap('#help');
  assert.equal(await m.evaluate(()=>Rink.view.screen),'help');await m.tap('[data-swap=attack]');
  assert(await m.evaluate(()=>Rink.bind.isSwapped('attack')));
  await m.tap('.backC');assert.equal(await m.evaluate(()=>Rink.view.screen),'home');await m.tap('#playFive');
  await m.waitForFunction(()=>Rink.state.phase==='live');await m.tap('#pause');await m.locator('#panel .tabsA button').last().tap();
  await m.tap('.pauseControls');assert(await m.isVisible('#mobileSwap'));await m.tap('.backC');
  assert.equal(await m.evaluate(()=>Rink.view.screen),'pause');await m.tap('.resumeMatch');
  assert.deepEqual(errors,[]);console.log('PASS direct touch controls, button swap and return to pause')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
