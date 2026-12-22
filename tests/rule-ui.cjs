'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
 for(const [w,h,touch]of [[390,844,true],[844,390,true],[1280,720,false],[360,740,true],[667,375,true]]){
  const page=await browser.newPage({offline:true,viewport:{width:w,height:h},hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
  page.setDefaultTimeout(4200);
  await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f;window.now=0});
  const click=async target=>{
   const e=typeof target==='string'?page.locator(target):page.locator('#panel .list button').filter({hasText:target});
   if(touch)await e.tap();else await e.click()
  };
  const screen=()=>page.evaluate(()=>Rink.view.screen);
  const draw=async(ticks=0)=>page.evaluate(n=>{
   for(let i=0;i<n;i++)Rink.match.tick();
   window.frame(window.now+=9)
  },ticks);
  const shot=async label=>{if(process.env.LED_SHOTS)await page.screenshot({path:path.join(process.env.LED_SHOTS,label+w+'.png')})};
  const go=()=>page.goto(pathToFileURL(path.resolve(__dirname,'..',w===390?'index.html':'Led_Rev_03.11c.html')).href);
  await go();await draw();await shot('home');
  await click('#rules');await shot('rules');assert.equal(await screen(),'rules');
  assert.match(await page.locator('#panel').innerText(),/20:00/);
  for(const n of [20,10,5,3,2,1]){
   const id='#opt-length-'+n;await click(id);
   assert.equal(await page.locator(id).getAttribute('aria-pressed'),'true');
   assert.match(await page.locator('.ruleSummary').innerText(),new RegExp('20:00 на табло · '+n+' мин'))
  }
  assert.equal(await page.locator('#opt-rulesetId-khl').getAttribute('aria-pressed'),'true');
  await click('#opt-discipline-rough');await click('#opt-rulesetId-simple');await click('#opt-periods-3');await click('#opt-rulesetId-nhl');await click('#opt-helpLevel-2');
  await shot('league');await click(/Справка/);await click(/Назад/);
  assert.equal(await page.locator('#opt-length-1').getAttribute('aria-pressed'),'true');
  await click(/Сохранить/);await page.reload();await draw();assert.match(await page.locator('#ruleName').innerText(),/NHL/);
  await click('#play');assert.equal(await screen(),'ruleConfirm');await click(/Назад/);
  await click('#playFive');await draw();await shot('first');
  assert.equal(await page.evaluate(()=>Rink.state.rules.discipline),'rough');
  assert.equal(await page.locator('#clock').innerText(),'20:00');
  const get=()=>page.evaluate(()=>{const s=Rink.state;return [s.rules.period,s.time,s.phase,s.skaterCount,s.rules.rulesetId]});
  assert.deepEqual(await get(),[1,60,'ready',5,'nhl']);
  await draw(186);await draw(120);
  assert.ok(Math.abs((await get())[1]-59)<.04);
  await page.evaluate(()=>Rink.official.blow('offside',0,4,'Вход раньше шайбы',17));await draw();await shot('whistle');
  const previous=await get();
  await click('#pause');await click(/Правила/);await shot('paused');await click('#opt-discipline-careful');await click('#opt-helpLevel-1');await click(/Готово/);await click(/Продолжить/);
  assert.equal(await page.evaluate(()=>Rink.state.rules.discipline),'careful');
  assert.deepEqual(await get(),previous);await draw(255);
  assert.equal((await get())[2],'ready');assert.equal((await get())[1],previous[1]);
  await shot('restart');assert.match(await page.locator('#banner').innerText(),/Вне игры/);
  await page.evaluate(()=>{Rink.state.stageTime=.15});if(touch)await click('#pass');else await page.keyboard.press('j');
  await draw(111);assert.equal((await get())[2],'live');
  await page.evaluate(()=>{Rink.state.time=.003});await draw(2);await shot('period');assert.equal((await get())[2],'whistle');
  await draw(240);assert.deepEqual(await get(),[2,60,'ready',5,'nhl']);
  await click('#pause');await click(/В главное меню/);
  await click('#play');await click(/3×3 · упрощённые/);await draw();
  assert.deepEqual(await get(),[1,60,'ready',3,'simple']);
  await click('#pause');await click(/В главное меню/);assert.match(await page.locator('#ruleName').innerText(),/NHL/);
  assert.deepEqual(errors,[]);await page.close();console.log(w,h,'OK')
 }
 }finally{await browser.close()}
})().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)});
