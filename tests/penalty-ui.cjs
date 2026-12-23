// Реальные события клавиатуры и касаний, запуск матча и восстановление скамейки.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 const url=process.argv[2];
 try{
  for(const [w,h,file] of [[390,844,'Led_Rev_04.04.html'],[844,390,'index.html'],[1280,720,'Led_Rev_04.04.html']]){
   const phone=w<1000,errors=[];
   const page=await browser.newPage({offline:!url,viewport:{width:w,height:h},hasTouch:phone,isMobile:phone});
   page.on('pageerror',err=>errors.push(err.message));
   await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.playFrame=f});
   await page.goto(url||pathToFileURL(path.resolve(__dirname,'..',file)).href);
   await page.evaluate(()=>window.playFrame(25));
   const click=async locator=>phone?locator.tap():locator.click();
   const action=async (id,key)=>phone?click(page.locator('#'+id)):page.keyboard.press(key);
   const button=label=>page.locator('#panel button').filter({hasText:label}).first();
   const snap=async id=>{if(process.env.LED_SHOTS)await page.screenshot({path:path.join(process.env.LED_SHOTS,w+'-'+id+'.png')})};
   const frame=steps=>page.evaluate(n=>{
    const {state:s,camera,match,ui}=Rink;
    for(let j=0;j<n;j++)match.tick();
    camera.updateCam(1);ui.showHUD();camera.render();
    const el=document.getElementById('strength'),rect=el.getBoundingClientRect();
    return {msg:el.hidden?'':el.textContent,phase:s.phase,practice:s.penaltyPractice,shot:s.penaltyShot?.t,
     inside:rect.left>=0&&rect.right<=innerWidth,launched:s.penaltyShot?.launched}
   },steps);
   await click(page.locator('#teamPlan'));
   for(const [kind,id,choice] of [['Большинство','power','Два наверху'],['Меньшинство','kill','Ромб']]){
    await click(button(kind));await click(page.locator('.planChoice').getByText(choice,{exact:true}));assert.ok((await button(kind).innerText()).includes(choice));
    assert.equal(await page.evaluate(k=>localStorage.getItem('led.special.'+k),id),id==='power'?'pair':'diamond')
   }
   await click(button('Назад'));
   await click(page.locator('#practice'));await click(button('Удаления и штрафные'));await snap('menu');
   for(const [id,title,match] of [['power','Большинство ·',/5×4.*2:00/],['kill','Меньшинство ·',/4×5.*2:00/],
    ['doublePower','5×3',/5×3.*0:40/],['doubleKill','3×5',/3×5.*0:40/],
    ['four','4×3',/4×3.*2:00/],['three','3×4',/3×4.*2:00/],
    ['delay','Отложенный штраф',/Отложенный штраф/],['shoot','Штрафной бросок',/^$/],['save','Защита ворот',/^$/]]){
    await click(button(title));
    const a=await frame(id==='shoot'||id==='save'?109:0);
    assert.equal(a.practice,id);assert.ok(a.inside);assert.match(a.msg,match);await snap(id);
    if(id==='shoot'||id==='save')for(const side of [true,false]){
     const ok=await page.evaluate(side=>{
      const {state:s,camera,view,profiles}=Rink;
      profiles.switchTo(side);camera.updateCam(1);Rink.ui.showHUD();camera.render();
      return [s.user,s.penaltyShot.g,{x:0,y:Rink.opp(s.penaltyShot.t)}].every(body=>{
       const a=camera.project(body,4);
       return a.sy/view.optics.H*innerHeight>80&&a.sy/view.optics.H*innerHeight<innerHeight-35&&a.sx>0&&a.sx<view.optics.W
      })
     },side);
     assert.ok(ok,[w,h,id,side]);if(side)await snap(id+'-tv')
    }
    if(id==='shoot'){
     assert.equal(a.shot,0);await action('main','KeyK');
     assert.ok((await frame(29)).launched,'Бросок после свистка');
    }
    if(id==='save'){assert.equal(a.shot,1);await frame(160)}
    if(id==='power'||id==='kill'){
     await frame(213);await snap(id+'-live');
    }
    await action('again','KeyR');assert.equal((await frame(0)).practice,id);
    await click(page.locator('#pause'));await click(button('К штрафным упражнениям'))
   }
   await click(button('Назад'));await page.evaluate(()=>{
    const {state:s,ui,penalties,official}=Rink;ui.startGame('match',false,5);
    s.phase='live';s.draw.done=true;penalties.signal(s.user,'trip',null,{stop:true});official.restart()
   });
   assert.match((await frame(0)).msg,/4×5/);
   await click(page.locator('#pause'));await snap('pause');await click(button('Сохранить матч'));
   await click(button('В главное меню'));await click(page.locator('#rules'));await click(button('Загрузить матч'));
   assert.match((await frame(0)).msg,/4×5.*2:00/);
   assert.deepEqual(errors,[]);await page.close();console.log(w,h,'OK · 5 эпизодов, пауза и загрузка')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
