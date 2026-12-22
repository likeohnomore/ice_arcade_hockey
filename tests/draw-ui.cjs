'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
 for(const [w,h,touch]of [[390,844,true],[844,390,true],[1280,720,false],[360,740,true]]){
  const page=await browser.newPage({offline:true,viewport:{width:w,height:h},hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(4500);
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
  const hit=async(action,key)=>{if(touch)await click('#'+action);else await page.keyboard.press(key)};
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',w===390?'index.html':'Led_Rev_03.11a.2.html')).href);
  await draw();await click('#practice');await click(/Вбрасывания/);
  assert.equal(await screen(),'drawMenu');
  assert.equal(await page.locator('.dropSpot').count(),9);
  await shot('menu');
  for(let i=0;i<9;i++){
   await click('.dropSpot:nth-child('+(i+1)+')');
   assert.equal(await page.locator('.dropSpot').nth(i).getAttribute('aria-pressed'),'true')
  }
  await click(/Состав/);await click(/На лёд/);await draw();
  assert.equal(await screen(),'play');
  assert.deepEqual(await page.evaluate(()=>[Rink.state.draw.index,Rink.state.men.length]),[8,6]);
  await shot('ready');
  await hit('pass','j');await draw();
  assert.match(await page.locator('#banner').innerText(),/РАНО/);
  await draw(262);assert.match(await page.locator('#banner').innerText(),/СЕЙЧАС/);
  await shot('go');
  await hit('main','k');await draw();
  assert.equal(await page.evaluate(()=>Rink.state.draw.accepted.kind),'tie');
  await shot('accepted');
  await hit('pass','j');await draw(35);
  assert.equal(await page.evaluate(()=>Rink.state.draw.move),'tie');
  await shot('battle');
  await draw(230);assert.equal(await screen(),'drawReport');
  await shot('report');
  await click(/Повторить/);await draw();
  await click('#pause');await click(/Выбрать точку/);
  await click('.dropSpot:nth-child(1)');await click(/На лёд/);await draw(270);
  await hit('pass','j');await draw(240);
  assert.equal(await page.evaluate(()=>Rink.state.draw.move),'back');
  await click(/Следующая точка/);await draw(500);
  assert.match(await page.locator('#panel').innerText(),/Поздно/);
  await click(/К упражнениям/);await click('#panel .list .muted');
  await click('#playFive');await draw();await shot('match');
  if(touch){
   const cdp=await page.context().newCDPSession(page);
   const p={x:70,y:h-107,id:1},end={x:12,y:h-107,id:1};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[end]});
   await draw(160);
   const box=await page.locator('#pass').boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[end,{x:box.x+25,y:box.y+25,id:2}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.keyboard.down('a');await draw(160);await page.keyboard.press('j');await page.keyboard.up('a')
  }
  await draw(86);
  assert.deepEqual(await page.evaluate(()=>{const q=Rink.state.draw;return [q.move,q.side,q.to,q.team,q.number]}),['wing',-1,17,0,17]);
  await shot('won');await draw(180);assert.equal(await screen(),'play');
  assert.ok(await page.locator('#again').isHidden());
  assert.deepEqual(errors,[]);await page.close();console.log(w,h,'OK')
 }
 }finally{await browser.close()}
})().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)});
