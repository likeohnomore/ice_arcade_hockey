// Реальные события клавиатуры и касаний, запуск матча и восстановление скамейки.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 const url=process.argv[2];
 try{
  for(const [w,h,file] of [[390,844,'Led_Rev_06.02.html'],[844,390,'Led_Rev_06.02.html'],[1280,720,'Led_Rev_06.02.html']]){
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
   page.setDefaultTimeout(4800);
   const state=()=>page.evaluate(()=>{
    const {state:s,bench:b,view:v}=Rink;
    return {screen:v.screen,extra:b.extra(0)?.number,g:b.goalie(0)?.number,auto:b.entry(0)?.auto,
     nums:b.base(0).map(m=>m.number),drill:s.benchPractice}
   });
   let direct=true;
   const open=async()=>{
    if(phone){if(direct)await click(page.locator('#benchB'));else{await click(page.locator('#pause'));await click(page.locator('.dockC .benchBtn'))}direct=!direct}
    else await page.keyboard.press('KeyB');
    assert.equal((await state()).screen,'bench');
    assert.ok(await page.evaluate(()=>{const p=document.querySelector('#panel'),r=p.getBoundingClientRect();
     return r.left>=0&&r.right<=innerWidth+1&&p.scrollWidth<=p.clientWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1
    }),'границы панели '+w)
   };
   await click(page.locator('#playFive'));await open();await snap('bench');
   assert.ok((await state()).auto);
   await click(button('Автосмена звеньев'));assert.ok(!(await state()).auto);
   await click(button('Автосмена звеньев'));assert.ok((await state()).auto);
   await click(button('Звено 2'));assert.deepEqual((await state()).nums,[19,36,64,23,11]);
   await open();await click(button('Игроки'));await click(button('№19'));
   await snap('reserves');await click(button('№91'));assert.equal((await state()).nums[0],91);
   await open();await click(button('Вратарь'));await click(button('Выпустить вратаря'));assert.equal((await state()).g,30);
   await open();await click(button('Вратарь'));await click(button('Снять вратаря'));assert.ok((await state()).extra);
   assert.match((await frame(0)).msg,/6×5/);await snap('six');
   if(phone){await open();await click(button('Вратарь'));await click(button('Вернуть вратаря'))}
   else await page.keyboard.press('KeyG');
   assert.equal((await state()).g,30);
   await click(page.locator('#pause'));await click(button('В главное меню'));await click(button('Подтвердить выход'));
   await click(page.locator('#practice'));await click(button('Правила'));await click(button('Замены и концовка'));
   for(const [name,id] of [['Смена на ходу','shift'],['Шестой полевой','attack'],['Пустые ворота','defend'],['Снять и вернуть','pull'],['Травма и замена','injury']]){
    await click(button(name));assert.equal((await state()).drill,id);
    if(id==='injury'){assert.equal((await state()).screen,'injury');await snap('injury');await click(button('Совет тренера'))}
    await frame(250);await action('again','KeyR');assert.equal((await state()).drill,id);
    if(id==='injury'){
     if(phone)await click(button('Совет тренера'));
     else{
      const no=await page.evaluate(()=>Rink.squad.candidates()[1].number);
      await page.keyboard.press('ArrowDown');await page.keyboard.press('Space');
      assert.equal((await state()).screen,'injury');await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>Rink.state.user.number),no)
     }
     assert.equal((await state()).screen,'play');
     await open();await click(button('Игроки'));
     assert.match(await page.locator('#panel .injury').innerText(),/Травмы и замены/);
     await click(page.locator('.injuryToggle'));assert.equal(await page.evaluate(()=>Rink.squad.auto),true);
     await click(page.locator('.injuryToggle'));assert.equal(await page.evaluate(()=>Rink.squad.auto),false);
     await click(page.locator('.nextC'))
    }
    await click(page.locator('#pause'));await click(button('К тренировкам замен'))
   }
   assert.deepEqual(errors,[]);await page.close();console.log(w,h,'OK · замены, голкипер, 5 упражнений')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
