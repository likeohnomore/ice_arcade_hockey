// Проверка меню, реальных команд и сохранения в автономной сборке.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
 for(const [w,h,touch]of [[390,844,true],[844,390,true],[1280,720,false]]){
  const page=await b.newPage({offline:true,viewport:{width:w,height:h},hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(3800);
  await page.addInitScript(()=>{
   window.requestAnimationFrame=f=>window.frame=f;window.now=0
  });
  const click=async target=>{
   const e=typeof target==='string'?page.locator(target):page.locator('#panel button').filter({hasText:target});
   if(touch)await e.tap();else await e.click()
  };
  const screen=()=>page.evaluate(()=>Rink.view.screen);
  const draw=()=>page.evaluate(()=>window.frame(window.now+=16));
  const shot=async label=>{if(process.env.LED_SHOTS)await page.screenshot({path:path.join(process.env.LED_SHOTS,label+w+'.png')})};
  const course=async()=>{await click('#practice');await click(/Командная игра/);assert.equal(await screen(),'school')};
  const play=async()=>{await click(/На лёд/);await draw();assert.equal(await screen(),'play')};
  const hit=async(action,key)=>{if(touch)await click('#'+action);else await page.keyboard.press(key)};
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',w===390?'index.html':'Led_Rev_03.11a.3.html')).href);
  await draw();await course();await shot('course');
  await click(/Два в один/);await shot('card');
  assert.match(await page.locator('.command').innerText(),touch?/Пас.*С ходу/:/J.*K/);
  await play();await shot('ice');
  await hit('pass','j');await draw();
  await hit('main','k');await draw();
  await page.evaluate(()=>{for(let i=0;i<220;i++)Rink.match.tick();Rink.ui.showHUD()});
  assert.equal(await screen(),'report');assert.equal(await page.evaluate(()=>Rink.state.lesson.ok),true);
  await shot('result');await click(/Другой фланг/);await draw();
  assert.equal(await page.evaluate(()=>Rink.state.lesson.side),-1);
  await hit('again','r');assert.equal(await page.evaluate(()=>Rink.state.lesson.side),-1);
  await click('#pause');await click(/Подсказки/);await click(/Продолжить/);await draw();
  assert.ok(await page.locator('#status').isHidden());
  await click('#pause');await click(/К эпизодам/);
  await click(/Игра на добивании/);await click(/Подсказки/);await play();
  await hit('main','k');await draw();
  await page.evaluate(()=>{for(let i=0;i<140;i++)Rink.match.tick();Rink.ui.showHUD()});
  assert.equal(await screen(),'report');assert.equal(await page.evaluate(()=>Rink.state.lesson.ok),true);
  await page.reload();await draw();await course();
  const content=await page.locator('#panel').innerText();
  assert.match(content,/Пройдено 2 из 8/);assert.match(content,/✓ Без подсказок/);
  await click(/Атака всей пятёркой/);await play();await hit('pass','j');await draw();
  await hit('pass','j');await draw();
  await page.evaluate(()=>{for(let i=0;i<40;i++)Rink.match.tick();Rink.ui.showHUD()});
  await hit('main','k');await draw();
  await page.evaluate(()=>{for(let i=0;i<195;i++)Rink.match.tick();Rink.ui.showHUD()});
  assert.equal(await page.evaluate(()=>Rink.state.lesson.ok),true);
  await click(/Матч 5×5/);await draw();
  assert.deepEqual(await page.evaluate(()=>[Rink.state.lesson,Rink.state.men.length,Rink.state.phase]),[null,10,'ready']);
  assert.ok(await page.locator('#again').isHidden());
  assert.deepEqual(errors,[]);await page.close();console.log(w,h,'OK')
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
