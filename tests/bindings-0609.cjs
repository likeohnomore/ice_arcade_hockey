// Проверка переназначения с клавиатуры, мыши и виртуального геймпада в настоящем браузере.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),http=require('node:http'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:'chrome'},headless:true});
 // Отдельный постоянный origin для обоих вариантов, как при установке игры.
 const server=http.createServer((req,res)=>{
  const name=req.url.slice(1);
  if(!/^(?:index\.html|Led_Rev_06\.09\.html|(?:js|css)\/[\w.-]+\.(?:js|css))$/.test(name)){res.writeHead(404);res.end();return}
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'}[path.extname(name)];
  res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});
  fs.createReadStream(path.resolve(__dirname,'..',name)).pipe(res)
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
 for(const file of ['index.html','Led_Rev_06.09.html']){
 const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1280,height:720}});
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
 const mode=i=>page.locator('#bindModes button').nth(i).click();
 const glyph=g=>page.locator('[data-glyph="'+g+'"]').click();
 const scheme=g=>page.locator('[data-scheme="'+g+'"]').click();
 const assign=async(a,i,b,n=1)=>{await button(a,i).click();await tick(n,[b]);await tick()};
 const hint=(a,dev='pad')=>page.evaluate(([a,d])=>Rink.bind.hint(a,d),[a,dev]);
 const start=async()=>{await tick(3);await click('help');await page.locator('#panel .nextC').click()};
 const again=async()=>{
  // Не теряем диагностическую информацию, если профиль недоступен при перезагрузке.
  const snapshot=()=>page.evaluate(()=>localStorage.getItem('led.0609.led.input.v3'));
  const before=await snapshot();await page.reload();await start();
  if(before!==null)assert.equal(await snapshot(),before,'Изменены сохранённые назначения')
 };
 const shot=async label=>{if(process.env.LED_SHOTS&&file==='index.html')await page.screenshot({path:process.env.LED_SHOTS+'/'+label+'.png'})};
 await page.goto('http://127.0.0.1:'+server.address().port+'/'+file);
 await start();
 await scheme('casual');assert.equal(await get('pass'),'Пробел');await swap('pass','KeyF');
 assert.equal(await hint('hit','pc'),'Пробел');assert.equal(await hint('drawPass','pc'),'Пробел');
 await scheme('standard');assert.equal(await get('pass'),'J');
 await swap('shoot','KeyJ');
 assert.equal(await get('pass'),'Не назначено');assert.equal(await get('shoot'),'J');
 assert.equal(await hint('switch','pc'),'J');
 await mode(3);await swap('up','KeyF');await mode(0);await swap('cut','KeyH');
 await swap('shoot','Escape');assert.equal(await get('shoot'),'J');
 await button('pass',1).click();await page.locator('#bindPrompt').click({button:'middle'});
 await page.waitForFunction(()=>!Rink.bind.editing,null,{polling:25});
 assert.equal(await get('pass',1),'СКМ');
 await tab('pad');await glyph('ps');assert.equal(await get('shoot'),'□');
 await glyph('auto');await assign('pass',0,2);
 assert.equal(await get('pass'),'X');assert.equal(await get('shoot'),'Не назначено');
 await again();await mode(3);
 assert.equal(await get('up'),'F');await mode(0);assert.equal(await get('cut'),'H');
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
 await tab('pc');await mode(3);assert.equal(await get('up'),'F');await click('bindReset');await click('bindReset');
 assert.equal(await get('up'),'W');await mode(0);assert.equal(await get('shoot'),'K');
 await key('Escape');assert.equal((await tick()).screen,'guideA');await key('Escape');assert.equal((await tick()).screen,'pause');
 await key('Escape');await key('KeyR');
 const before=await tick(2);
 await page.mouse.move(764,328);await page.mouse.down({button:'left'});
 assert.equal((await tick(10)).held,true);
 await page.mouse.down({button:'right'});await page.mouse.up({button:'right'});
 assert.equal((await tick()).held,false);await page.mouse.up({button:'left'});
 const after=await tick(15);
 assert.equal(after.pass,before.pass+1);assert.equal(after.shots,before.shots);
 await page.reload();await tick(2);await click('help');await page.locator('#panel .nextC').click();await mode(3);assert.equal(await get('up'),'W');
 // Старый профиль с персональными назначениями сохраняет пустой слот щелчка.
 await page.evaluate(()=>{
  const saved=JSON.parse(localStorage.getItem('led.0609.led.input.v3')).profiles.standard;
  localStorage.clear();
  Object.assign(saved.pad,{pass:[0,4],shoot:[2,5],trick:[1],cut:[10]});delete saved.pad.slap;
  localStorage.setItem('led.input.v1',JSON.stringify(saved))
 });
 await page.reload();await tick(2);await click('help');await page.locator('#panel .nextC').click();await tab('pad');
 assert.equal(await get('cut'),'LS');assert.equal(await get('slap'),'Не назначено');
 assert.equal(await get('trick'),'B');assert.equal(await get('pass',1),'LB');
 // Старый профиль 06.02 с двумя кнопками паса и явным пропуском.
 await page.evaluate(()=>{
  localStorage.clear();
  localStorage.setItem('led.0602.led.input.v2',JSON.stringify({scheme:'casual',glyph:'ps',mobileDeke:'button',mobileAssist:false,profiles:{
   casual:{pad:{pass:[0,5],shoot:[1,4],trick:[2],bench:[null]},pc:{pass:['KeyT',null,'Mouse2']}},
   standard:{pad:{pass:[3,11],cut:[0]}}
  }}));
 });
 await again();await tab('pad');
 const source=await page.evaluate(()=>localStorage.getItem('led.0602.led.input.v2'));
 assert.deepEqual(await Promise.all([get('pass'),get('pass',1),get('shoot'),get('shoot',1),get('trick')]),['✕','R1','○','L1','□']);
 assert.equal(await hint('bench'),'Не назначено');
 assert.equal(await hint('hit'),'✕');assert.equal(await hint('switch'),'○');assert.equal(await hint('drawPass'),'✕');assert.equal(await hint('drawTie'),'○');
 assert.equal(await hint('cover'),'✕');assert.equal(await hint('finish'),'○');
 await click('bindTest');
 for(const [b,what] of [[0,'Силовой'],[5,'Пас'],[1,'Смена игрока'],[2,'Финт']]){
  assert.equal((await tick(1,[b])).screen,'bindings');await tick();
  assert.ok((await page.locator('#bindExplanation').textContent()).includes(what))
 }
 await tick(1,[9]);await tick();assert.ok(await page.locator('#bindCover').isHidden());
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
 await again();await tab('pad');
 await mode(1);await assign('switch',0,0);
 assert.equal(await get('hit'),'Не назначено');assert.equal(await get('hit',1),'R1');
 assert.equal(await get('switch'),'✕');assert.equal(await hint('pass'),'✕');
 await shot('defense');
 await mode(0);await assign('shoot',0,0);
 assert.equal(await get('pass'),'Не назначено');assert.equal(await get('pass',1),'R1');
 assert.equal(await get('shoot'),'✕');
 await shot('attack');
 await again();await tab('pad');
 assert.equal(await get('pass'),'Не назначено');assert.equal(await get('pass',1),'R1');
 assert.equal(await hint('switch'),'✕');assert.equal(await hint('drawTie'),'○');
 assert.equal(await hint('hit'),'R1');assert.equal(await hint('finish'),'○');
 assert.equal(await page.evaluate(()=>Rink.bind.lookupCode('pad',1,'attack')),undefined);
 assert.equal(await page.evaluate(()=>localStorage.getItem('led.0602.led.input.v2')),source);
 await mode(2);await assign('drawPass',0,3);assert.equal(await hint('drawPass'),'△');
 await mode(4);await assign('finish',0,3);await assign('cover',0,3);
 assert.equal(await hint('cover'),'△');assert.equal(await hint('finish'),'△');assert.equal(await hint('shoot'),'✕');
 await mode(0);await assign('pass',1,5,131);assert.equal(await hint('pass'),'Не назначено');
 assert.match(await page.locator('#bindWarning').innerText(),/Пас/);
 await again();await tab('pad');assert.equal(await hint('pass'),'Не назначено');assert.equal(await hint('hit'),'R1');
 await assign('pass',1,5);await mode(1);await button('poke').click();await tick(1,[7]);await tick();
 assert.match(await page.locator('#bindExplanation').textContent(),/Общее/);await key('Escape');
 assert.equal(await hint('run'),'R2');await assign('poke',0,1);
 await scheme('standard');assert.equal(await hint('switch'),'△');
 assert.deepEqual(await page.evaluate(()=>[Rink.bind.selected('pc'),Rink.bind.isSwapped("attack"),Rink.bind.mobileAssist]),['casual',false,false]);
 await again();assert.equal(await hint('pass','pc'),'T');
 await tab('pad');assert.equal(await hint('pass'),'△');
 await scheme('casual');await mode(1);await click('bindDone');
 const rows=page.locator('#commandsA');
 assert.match(await rows.innerText(),/Смена игрока\s+✕/);assert.match(await rows.innerText(),/Силовой\s+R1/);
 await page.locator('[aria-label="Ситуация"] button').nth(2).click();
 assert.match(await rows.innerText(),/Пас назад\s+△/);
 await page.locator('[aria-label="Ситуация"] button').nth(0).click();
 assert.match(await rows.innerText(),/Пас\s+R1/);
 await page.locator('.dockC .nextC').click();
 for(const [width,height]of [[390,844],[320,568],[844,390],[1366,768]]){
  await page.setViewportSize({width,height});
  for(let i=0;i<5;i++){
   await mode(i);
   assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#bindModes button,#bindRows button,.bodyC')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.id||e.innerText.slice(0,14))),[]);
   if(width===390&&i===1)await shot('phone')
  }
 }
 await click('bindDone');
 await page.evaluate(()=>{
  const g=Rink,s=g.state;g.ui.startGame('match',false,5);s.stageTime=.15;g.ui.showHUD()
 });
 await tick(1,[0]);assert.equal(await page.evaluate(()=>Rink.state.draw.accepted),null);await tick();
 await tick(1,[3]);assert.equal(await page.evaluate(()=>Rink.state.draw.accepted?.kind),'back');await tick();
 const possession=async owner=>page.evaluate(owner=>{
  const g=Rink,s=g.state;g.ui.startGame('match',false,5);s.phase='live';s.draw.done=true;s.age=3;
  const u=s.user,h=s.lines[1].all[0];u.x=0;u.y=630;u.drawLock=0;h.x=0;h.y=550;
  if(owner!=='loose')g.actions.take(owner==='home'?u:h);
  return u.number
 },owner);
 const first=await possession('away');assert.notEqual((await tick(1,[0])).id,first);await tick();
 await possession('home');assert.ok((await tick(1,[0])).held);
 await page.evaluate(()=>{const s=Rink.state;s.p.holder=s.lines[1].all[0]});
 const end=await tick();assert.equal(end.held,false);
 assert.deepEqual(await page.evaluate(()=>[!!Rink.keys.contest,!!Rink.keys.defense,Rink.state.stats.pokes[0],Rink.state.user.rush||0]),[false,false,0,0]);
 await possession('away');await tick(1,[5]);assert.ok(await page.evaluate(()=>!!Rink.keys.contest));
 await page.evaluate(()=>Rink.actions.take(Rink.state.user));await tick();
 assert.deepEqual(await page.evaluate(()=>[Rink.state.stats.pass[0],!!Rink.keys.contest]),[0,false]);
 await possession('loose');await tick(1,[5]);assert.equal(await page.evaluate(()=>Rink.state.stats.pass[0]),0);await tick();
 console.log('PS · modes, duplicates, empty slots, long press, guide, draw, press/switch, transfer OK');

 await page.reload();await tick(2);await click('help');await page.locator('#panel .nextC').click();await tab('pad');
 await page.locator('[data-scheme="standard"]').click();
 await tab('pc');await scheme('standard');await mode(3);
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('test')}});
 await swap('up','KeyT');assert.match(await page.locator('#bindNote').textContent(),/Только до/);
 assert.equal(await get('up'),'T');
 assert.deepEqual(errors,[]);await page.close();console.log(file,'Настройки, замена занятых кнопок, игра, сохранение, пауза, сброс и отказ хранилища проверены.')
 }
 }finally{await browser.close();server.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
