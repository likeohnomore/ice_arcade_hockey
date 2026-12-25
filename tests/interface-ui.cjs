'use strict';
// node tests/interface-ui.cjs [URL]  ·  Playwright + Chrome
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
  for(const [width,height]of [[390,844],[844,390],[320,568],[568,320],[1280,720]]){
   const touch=width<1000,errors=[];
   const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,offline:!process.argv[2]});
   p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
   p.setDefaultTimeout(4500);
   await p.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f);
   const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'..',width===844?'index.html':'Led_Rev_05.07a.html')).href;
   await p.goto(url,{timeout:25000});await p.evaluate(()=>{frame(0);frame(25);frame(50)});
   const loc=selector=>p.locator(selector),click=async target=>touch?target.tap():target.click();
   const tap=selector=>click(loc(selector)),btn=label=>click(loc('#panel button').filter({hasText:label}).first());
   const snap=async label=>{if(process.env.LED_SHOTS)await p.screenshot({path:path.join(process.env.LED_SHOTS,width+'-'+label+'.png')})};
   const check=async label=>{
    await snap(label);
    const bad=await p.evaluate(()=>{
     const bad=[];
     for(const e of document.querySelectorAll('#home,#home button,#panel,#panel button,.side,.teamHeat,.scorebox,.matchClock,.cupSide,.rounds,.statRow')){
      if(!e.offsetHeight)continue;
      if(e.scrollWidth>e.clientWidth+2||/undefined|NaN/.test(e.innerText))bad.push([e.id||e.className,e.scrollWidth-e.clientWidth])
     }
     if(!document.getElementById('hud').hidden){
      const box=document.querySelector('.scorebox').getBoundingClientRect();
      for(const id of ['pause','again','main','pass','joy']){
       const r=document.getElementById(id).getBoundingClientRect();
       if(r.width&&box.right>r.left&&box.left<r.right&&box.bottom>r.top&&box.top<r.bottom)bad.push(['перекрытие',id])
      }
     }
     return bad
    });
    assert.deepEqual(bad,[],width+' '+label+' '+JSON.stringify(bad))
   };
   const bars=async(a,b)=>assert.deepEqual(await loc('.heat').evaluateAll(nodes=>nodes.map(el=>[+el.getAttribute('aria-valuenow'),el.style.getPropertyValue('--level')])),[[a,a+'%'],[b,b+'%']]);
   const provoke=()=>p.evaluate(()=>{
    const g=Rink,s=g.state;
    s.phase='live';s.draw.done=true;s.tick++;g.official.before();
    const a=g.bench.base(0)[0],b=g.bench.base(1)[0];
    g.reactions.contact(a,b,'offPuck');g.reactions.contact(b,a,'board');s.reactions.time+=1;g.reactions.contact(a,b,'late');
    s.score=[2,1];s.time=49;g.camera.updateCam(1);g.camera.render();g.ui.showHUD()
   });
   const finish=win=>p.evaluate(win=>{
    const g=Rink,s=g.state;s.score=win?[3,2]:[2,3];s.rules.period=s.rules.periods;s.time=.001;
    s.phase='live';s.draw.done=true;s.tick++;g.official.before();g.match.tick()
   },win);
   await check('menu');assert.match(await loc('.revision').innerText(),/05\.07/);
   if(touch)await tap('#playFive');
   else{
    await p.keyboard.press('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.id),'playFive');
    await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>document.activeElement.id),'play');
    await p.keyboard.press('ArrowLeft');await p.keyboard.press('Enter')
   }
   await check('start');await bars(0,0);
   assert.match(await loc('#numbers').textContent(),/1 пер. · 5×5/);
   await provoke();await bars(60,82);await check('contact');
   assert.ok(await p.evaluate(()=>{
    const g=Rink,h=document.getElementById('hud'),old=g.camera.displayedPoint;
    try{
     g.camera.displayedPoint=()=>({sx:g.view.optics.W/2,sy:1});g.interface.avoidPuck();
     return h.classList.contains('puckTop')
    }finally{g.camera.displayedPoint=old;g.interface.avoidPuck()}
   }));
   if(touch)await tap('#pause');else await p.keyboard.press('Escape');
   await check('details');assert.equal(await loc('.teamHeat').count(),2);
   assert.match(await loc('.temperature').innerText(),/Поздний силовой \+34/);
   assert.ok(await loc('#panel .hot').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
   await tap('.pausedRules');await tap('#opt-reactions-1');await btn('Готово');await bars(60,82);
   assert.ok(await p.evaluate(()=>Rink.state.rules.reactions));
   await tap('.saveMatch');await btn('В главное меню');await check('saved');
   await tap('#resumeQuick');await bars(60,82);await finish(true);await check('final');
   assert.equal(await loc('.statRow').count(),27);await btn('В главное меню');
   await tap('#practice');await tap('.heatDrill');await bars(0,82);await check('exercise');
   assert.equal(await loc('#blue').textContent(),'СИН');
   await p.evaluate(()=>{for(let i=0;i<35;i++)Rink.match.tick();Rink.camera.updateCam(1);Rink.camera.render();Rink.ui.showHUD()});
   await check('answer');assert.match(await loc('#status').textContent(),/№97/);
   await tap('#pause');await tap('.compareHeat');await bars(0,0);
   await tap('#pause');await tap('.compareHeat');await bars(0,82);
   await tap('#pause');await btn('В главное меню');await tap('#cup');await btn('Жеребьёвка');await btn('Начать Кубок');
   await btn('Играть 5×5');await provoke();await tap('#pause');await btn('К сетке Кубка');await btn('Главное меню');
   await check('both-saves');await tap('#cup');await btn('Продолжить матч');await bars(60,82);await finish(true);
   await check('advance');await btn('Статистика матча');await check('cup-report');await btn('К Кубку');
   await btn('Сетка Кубка');await check('rounds');assert.equal(await loc('.rounds .passed').count(),1);
   await btn('Назад');await btn('Играть 5×5');await bars(0,0);await finish(false);
   await check('loss');assert.match(await loc('#modalHead').textContent(),/Вылет/);
   await btn('Новый Кубок');await btn('Жеребьёвка');await btn('Заменить Кубок');
   for(let i=0;i<4;i++){await btn('Играть 5×5');await finish(true)}
   await check('win');assert.match(await loc('#modalHead').textContent(),/Кубок твой/);
   await btn('Главное меню');await tap('#resumeQuick');await bars(60,82);
   assert.deepEqual(errors,[]);await p.close();console.log(width,height,'OK · меню, две шкалы, пауза, сохранения, №97, сетка, вылет, титул')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
