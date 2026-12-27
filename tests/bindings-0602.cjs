// Проверка переназначения с клавиатуры, мыши и виртуального геймпада в настоящем браузере.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
 for(const file of ['index.html','Led_Rev_06.02.html']){
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
 page.setDefaultTimeout(3000);
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.addInitScript(()=>{
  // Здесь один кадр соответствует одному шагу физики. Все три темпа проверяет pace.cjs.
  localStorage.setItem("led.pace.v1","turbo");
  window.requestAnimationFrame=f=>window.frame=f;window.now=100;
  window.pad={connected:true,index:0,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
  Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]})
 });
 const tick=(n=1,keys=[])=>page.evaluate(({n,keys})=>{
  window.pad.buttons.forEach((v,i)=>v.pressed=keys.includes(i));
  for(let i=0;i<n;i++)window.frame(window.now+=1000/120);
  const {state:s,view,keys:control}=Rink;
  return {screen:view.screen,shots:s.shots[0],pass:s.stats.pass[0],id:s.user.number,y:control.y,held:control.held,mode:s.mode}
 },{n,keys});
 const button=(name,i=0)=>page.locator('[data-action="'+name+'"][data-idx="'+i+'"]');
 const tab=dev=>page.locator('[data-dev="'+dev+'"]').click();
 const click=id=>page.locator('#'+id).click();
 const key=k=>page.keyboard.press(k);
 const swap=async(a,b)=>{await button(a).click();await key(b)};
 const get=(a,i)=>button(a,i).textContent();
 await page.goto(pathToFileURL(path.resolve(__dirname,'..',file)).href);
 await tick(3);await click('help');await page.locator('#panel .nextC').click();
 await page.locator('[data-scheme="casual"]').click();
 assert.equal(await get('pass'),'Пробел');await swap('pass','KeyF');
 await page.locator('[data-scheme="standard"]').click();
 assert.equal(await get('pass'),'J');
 await swap('shoot','KeyJ');
 assert.equal(await get('pass'),'Не назначено');assert.equal(await get('shoot'),'J');
 await swap('up','KeyF');await swap('cut','KeyH');
 await swap('shoot','Escape');assert.equal(await get('shoot'),'J');
 await button('pass',1).click();await page.locator('#bindPrompt').click({button:'middle'});
 await page.waitForFunction(()=>!Rink.bind.editing,null,{polling:25});
 assert.equal(await get('pass',1),'СКМ');
 await tab('pad');
 await page.locator('[data-glyph="ps"]').click();assert.equal(await get('shoot'),'□');
 await page.locator('[data-glyph="auto"]').click();
 await button('pass').click();await tick(1,[2]);await tick();
 assert.equal(await get('pass'),'X');assert.equal(await get('shoot'),'Не назначено');
 await page.reload();await tick(2);await click('help');await page.locator('#panel .nextC').click();
 assert.equal(await get('up'),'F');assert.equal(await get('cut'),'H');
 assert.equal(await get('pass',1),'СКМ');await tab('pad');assert.equal(await get('shoot'),'Не назначено');
 await click('bindDone');await page.locator('.dockC .backC').click();await click('practice');await page.locator('#panel .tabsA button').filter({hasText:'Атака'}).click();await page.locator('#panel button').filter({hasText:'Трое против двоих'}).click();await tick(2);
 assert.match(await page.locator('#keys').textContent(),/H · выход/);
 await page.keyboard.down('KeyW');assert.equal((await tick()).y,0);await page.keyboard.up('KeyW');
 await page.keyboard.down('KeyF');assert.ok((await tick(8)).y<-.99);await page.keyboard.up('KeyF');
 await key('KeyJ');assert.equal((await tick(30)).shots,1);
 await key('KeyR');await tick();await key('KeyK');assert.equal((await tick()).pass,0);
 await key('KeyR');await tick();await page.mouse.click(764,328,{button:'middle'});assert.equal((await tick()).pass,1);
 await key('KeyR');await tick();assert.equal((await tick(3,[5])).held,true);assert.equal((await tick(34)).shots,2);
 await tick(1,[8]);await tick();assert.equal((await tick(1,[2])).pass,2);
 await tick();await tick(1,[9]);assert.equal((await tick()).screen,'pause');
 await page.locator('#panel button').filter({hasText:'Управление'}).click();
 await page.locator('.dockC .nextC').click();await tab('pad');await click('bindReset');await click('bindReset');assert.equal(await get('shoot'),'X');
 await tab('pc');assert.equal(await get('up'),'F');await click('bindReset');await click('bindReset');
 assert.equal(await get('up'),'W');assert.equal(await get('shoot'),'K');
 await key('Escape');assert.equal((await tick()).screen,'guideA');await key('Escape');assert.equal((await tick()).screen,'pause');
 await key('Escape');await key('KeyR');
 const before=await tick(2);
 await page.mouse.move(764,328);await page.mouse.down({button:'left'});
 assert.equal((await tick(10)).held,true);
 await page.mouse.down({button:'right'});await page.mouse.up({button:'right'});
 assert.equal((await tick()).held,false);await page.mouse.up({button:'left'});
 const after=await tick(15);
 assert.equal(after.pass,before.pass+1);assert.equal(after.shots,before.shots);
 await page.reload();await tick(2);await click('help');await page.locator('#panel .nextC').click();assert.equal(await get('up'),'W');
 // Старый профиль с персональными назначениями сохраняет пустой слот щелчка.
 await page.evaluate(()=>{
  const saved=JSON.parse(localStorage.getItem('led.0602.led.input.v2')).profiles.standard;
  localStorage.clear();
  Object.assign(saved.pad,{pass:[0,4],shoot:[2,5],trick:[1],cut:[10]});delete saved.pad.slap;
  localStorage.setItem('led.input.v1',JSON.stringify(saved))
 });
 await page.reload();await tick(2);await click('help');await page.locator('#panel .nextC').click();await tab('pad');
 assert.equal(await get('cut'),'LS');assert.equal(await get('slap'),'Не назначено');
 assert.equal(await get('trick'),'B');assert.equal(await get('pass',1),'LB');
 // Два назначения на одно действие, как на сохранённом профиле PlayStation.
 await page.locator('[data-scheme="casual"]').click();
 await page.locator('[data-glyph="ps"]').click();
 for(const [a,i,b] of [['pass',1,5],['shoot',0,1],['shoot',1,4],['trick',0,2]]){
  await button(a,i).click();await tick(1,[b]);await tick()
 }
 await page.reload();await tick(2);await click('help');await page.locator('#panel .nextC').click();await tab('pad');
 const savedPad=await page.evaluate(()=>localStorage.getItem('led.0602.led.input.v2'));
 assert.deepEqual(await Promise.all([get('pass'),get('pass',1),get('shoot'),get('shoot',1),get('trick')]),['✕','R1','○','L1','□']);
 await click('bindTest');
 for(const [b,what] of [[0,'✕   ·   Пас / силовой'],[5,'R1   ·   Пас / силовой'],[1,'○   ·   Бросок / смена'],[2,'□   ·   Финт / силовой']]){
  assert.equal((await tick(1,[b])).screen,'bindings');await tick();
  assert.equal(await page.locator('#bindPrompt').textContent(),what)
 }
 await tick(1,[9]);await tick();assert.ok(await page.locator('#bindCover').isHidden());
 assert.equal(await page.evaluate(()=>localStorage.getItem('led.0602.led.input.v2')),savedPad);
 await click('bindDone');
 await page.evaluate(()=>{
  const {ui,state:s,actions:a,skating}=Rink;
  ui.startGame('match',false,5);s.phase='live';s.draw.done=true;s.age=3;
  const u=s.user,h=s.lines[1].all[0];
  for(const [i,q] of s.men.entries())Object.assign(q,{x:180,y:300+i*58,drawLock:2,vx:0,vy:0});
  Object.assign(u,{drawLock:0,x:0,y:660,face:-Math.PI/2,course:-Math.PI/2});
  Object.assign(h,{x:0,y:478});a.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
  Rink.camera.updateCam(1)
 });
 await tick(2,[0]);
 assert.match(await page.locator('#keys').textContent(),/✕ +· +Отпусти для силового/);
 await tick(95);
 assert.equal(await page.evaluate(()=>Rink.state.stats.hits[0]),1);
 await page.evaluate(()=>{
  const {ui,state:s,actions:a,skating}=Rink;
  ui.startGame('match',false,5);s.phase='live';s.draw.done=true;s.age=3;
  const u=s.user,h=s.lines[1].all[0];
  for(const [i,q] of s.men.entries())Object.assign(q,{x:180,y:300+i*58,drawLock:2,vx:0,vy:0});
  Object.assign(u,{drawLock:0,x:0,y:660,face:-Math.PI/2,course:-Math.PI/2});
  Object.assign(h,{x:0,y:478});a.take(h);skating.stickPos(h);Object.assign(s.p,h.stick)
 });
 await tick(28,[0]);assert.match(await page.locator('#keys').textContent(),/✕ +· +Прессинг/);
 await tick(92,[0]);await tick(10);
 assert.deepEqual(await page.evaluate(()=>[Rink.state.stats.steals[0],Rink.state.stats.hits[0],!!Rink.keys.contest]),[1,0,false]);
 await page.reload();await tick(2);await click('help');await page.locator('#panel .nextC').click();await tab('pad');
 await page.locator('[data-scheme="standard"]').click();
 await tab('pc');
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('test')}});
 await swap('up','KeyT');assert.match(await page.locator('#bindNote').textContent(),/Только до/);
 assert.equal(await get('up'),'T');
 assert.deepEqual(errors,[]);await page.close();console.log(file,'Настройки, замена занятых кнопок, игра, сохранение, пауза, сброс и отказ хранилища проверены.')
 }
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
