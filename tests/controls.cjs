// Проверка в Chrome. Для запуска нужен Playwright. Виртуальный контроллер существует только на тестовой странице.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true,args:['--disable-background-networking']});
 try{
 for(const file of ['index.html','Led_Rev_05.06d.3.html']){
 const errors=[];
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
 // Здесь один кадр соответствует одному шагу физики. Все три темпа проверяет pace.cjs.
  localStorage.setItem("led.pace.v1","turbo");
  window.requestAnimationFrame=f=>{window.frame=f};window.gameTime=200;
 window.virtualPad={index:1,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 Object.defineProperty(navigator,'getGamepads',{value:()=>[null,window.virtualPad]})
 });
 await page.goto(pathToFileURL(path.resolve(__dirname,'..',file)).href);
 const play=(n=1,pressed=[],axis=[0,0,0,0])=>page.evaluate(({n,pressed,axis})=>{
 const pad=window.virtualPad;
 if(pad){
  pad.axes=axis;
  pad.buttons.forEach((b,i)=>{b.pressed=pressed.includes(i)&&i!==7;b.value=pressed.includes(i)?1:0});
 }
 for(let j=0;j<n;j++)window.frame(window.gameTime+=1000/120);
 const {state:s,view,keys}=Rink;
 return {screen:view.screen,phase:s.phase,device:view.device,connected:view.connected,
  active:document.activeElement?.textContent?.trim().slice(0,20),run:keys.run,brake:keys.brake,age:s.age,
  x:keys.x,y:keys.y,goal:keys.goalX,shots:s.shots[0],pass:s.stats.pass[0],complete:s.stats.complete[0],
  t:s.user.number,vec:s.user.intent?.x,held:keys.held,speed:Rink.speed(s.user),deke:s.user.deke,
  mode:s.mode,puck:s.p.holder?.number,one:s.stats.one[0],again:s.serial};
 },{n,pressed,axis});
 const hit=async i=>{await play(1,[i]);return play()};
 await play(3);
 assert.equal((await play(2,[],[.11,-.01,-.1,.09])).device,'keyboard');
 assert.match((await hit(15)).active,/3×3/);assert.match((await hit(14)).active,/5×5/);
 assert.match((await hit(13)).active,/Кубок/);
 const first=await hit(15);console.log(file,first.active);assert.match(first.active,/Тренировка/);
 assert.match((await hit(0)).active,/Командная игра/);
 assert.equal((await hit(0)).screen,'school');
 assert.match((await hit(13)).active,/Два в один/);
 assert.equal((await hit(0)).screen,'lessonCard');
 assert.equal((await hit(0)).screen,'play');
 await hit(0);await hit(2);
 await page.evaluate(()=>{for(let i=0;i<200;i++)Rink.match.tick();Rink.ui.showHUD()});
 assert.equal((await play(2)).screen,'report');
 assert.equal(await page.evaluate(()=>Rink.state.lesson.ok),true);
 assert.equal((await hit(1)).screen,'school');
 assert.equal((await hit(1)).screen,'drills');
 assert.match((await hit(15)).active,/Напряжение команд/);
 assert.match((await hit(15)).active,/Школа финтов/);
 assert.match((await hit(15)).active,/Командная игра/);
 assert.match((await hit(13)).active,/Дуэль с защитником/);
 assert.match((await hit(15)).active,/Вбрасывания/);
 assert.equal((await hit(0)).screen,'drawMenu');
 assert.equal((await hit(0)).screen,'play');
 await page.evaluate(()=>{Rink.state.stageTime=.2});
 await hit(2);
 assert.equal(await page.evaluate(()=>Rink.state.draw.accepted.kind),'tie');
 await page.evaluate(()=>{for(let i=0;i<240;i++)Rink.match.tick();Rink.ui.showHUD()});
 assert.equal((await play(1)).screen,'drawReport');
 assert.equal((await hit(1)).screen,'drawMenu');
 assert.equal((await hit(1)).screen,'drills');
 assert.match((await hit(15)).active,/Напряжение команд/);
 assert.match((await hit(15)).active,/Школа финтов/);
 assert.match((await hit(15)).active,/Командная игра/);
 assert.match((await hit(13)).active,/Дуэль с защитником/);
 assert.match((await hit(15)).active,/Вбрасывания/);
 assert.match((await hit(15)).active,/Школа правил/);
 assert.match((await hit(15)).active,/Дуэль с защитником/);
 assert.match((await hit(13)).active,/Высота шайбы/);
 assert.match((await hit(15)).active,/Замены и концовка/);
 assert.match((await hit(15)).active,/Удаления и штрафные/);
 assert.match((await hit(15)).active,/Высота шайбы/);
 assert.match((await hit(13)).active,/На пятаке/);assert.match((await hit(15)).active,/Трое против двоих/);assert.equal((await hit(0)).mode,'trio');
 assert.equal((await play(20)).age,0);
 const cut=await play(42,[3]);assert.equal(cut.pass,1);assert.equal(cut.t,88);
 await play(22);
 const back=await play(2,[file==='index.html'?0:11]);assert.equal(back.t,91);
 const rec=await play(54);assert.equal(rec.complete,2);
 await hit(8);const deke=await play(4,[4]);assert.ok(deke.deke>0);
 const sprint=await play(25,[7],[0,-1,.89,0]);assert.equal(sprint.run,true);assert.equal(sprint.goal,1);assert.ok(sprint.speed>110);
 const brake=await play(12,[6]);assert.ok(brake.brake&&brake.speed<sprint.speed);
 await hit(8);
 const charge=await play(35,[file==='index.html'?2:5],[0,-.8,-1,0]);assert.equal(charge.held,true);assert.ok(charge.y<-.65);assert.equal(charge.goal,-1);
 const fire=await play(1,[],[0,-.7,-1,0]);assert.ok(fire.vec<0);
 assert.equal((await play(22)).shots,1);
 assert.equal((await hit(9)).screen,'pause');
 assert.equal((await hit(1)).screen,'play');
 await hit(8);await hit(1);
 assert.equal(await page.evaluate(()=>Rink.state.user.intent?.power),1);
 assert.equal((await play(17)).shots,2);
 await page.evaluate(()=>Rink.ui.startGame('match',false,5));await play(2);
 assert.equal((await hit(10)).screen,'bench');
 assert.match((await play()).active,/Снять вратаря/);
 assert.equal((await hit(0)).screen,'play');
 assert.equal(await page.evaluate(()=>Rink.state.lines[0].all.length),6);
 await hit(10);assert.match((await play()).active,/Вернуть вратаря/);
 assert.equal((await hit(0)).screen,'play');
 assert.equal(await page.evaluate(()=>Rink.state.lines[0].all.length),5);
 await hit(10);await hit(13);assert.match((await hit(13)).active,/Звено 2/);
 assert.equal((await hit(0)).t,19);
 await hit(10);assert.equal((await hit(1)).screen,'play');
 await page.evaluate(()=>Rink.ui.startGame('trio'));await play(2);
 await hit(8);await play(6,[2]);await page.evaluate(()=>window.virtualPad=null);
 const disc=await play(3);assert.equal(disc.connected,false);assert.equal(disc.screen,'pause');assert.ok(!disc.held);
 await page.keyboard.press('Escape');await play(2);await page.keyboard.press('KeyR');
 await page.keyboard.down('KeyW');await play(12);await page.keyboard.down('KeyU');await page.keyboard.press('KeyK');assert.equal((await play(1)).vec,-16);
 await page.keyboard.up('KeyU');await page.keyboard.up('KeyW');await page.keyboard.press('KeyR');
 await play(2);await page.mouse.click(830,340,{button:'right'});assert.equal((await play(2)).t,88);
 await page.mouse.click(640,140,{button:'left'});assert.equal((await play(62)).one,1);
 await page.keyboard.press('KeyR');await play(2);await page.mouse.click(870,210,{button:'left'});
 assert.equal((await play(1)).vec,16);
 assert.deepEqual(errors,[]);await page.close();
 console.log('OK: gamepad menu, dead zone, give and go, deke, sprint, brake, independent aim, pause, disconnect, keyboard and mouse');
 }
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})


