// Проверка касаний, клавиш и переключения профиля в настоящем браузере.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
  for(const [w,h,file] of [[390,844,'Led_Rev_05.06e.3.html'],[844,390,'index.html'],[1280,720,'Led_Rev_05.06e.3.html']]){
   const phone=w<1000,errors=[];
   const page=await browser.newPage({offline:!process.argv[2],viewport:{width:w,height:h},hasTouch:phone,isMobile:phone});
   page.setDefaultTimeout(5000);
   page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
   await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.playFrame=f;window.now=0});
   await page.goto(process.argv[2]||pathToFileURL(path.resolve(__dirname,'..',file)).href);
   const frame=n=>page.evaluate(n=>{for(let i=0;i<n;i++)window.playFrame(window.now+=1000/60)},n);
   await frame(2);
   const click=async locator=>phone?locator.tap():locator.click();
   const button=label=>page.locator('#panel button').filter({hasText:label}).first();
   const select=label=>click(button(label));
   const snap=async id=>{if(process.env.LED_SHOTS)await page.screenshot({path:path.join(process.env.LED_SHOTS,w+'-'+id+'.png')})};
   const read=()=>page.evaluate(()=>{
    const {state:s,view:v,scrum:a}=Rink,q=a.current();
    return {phase:s.phase,time:s.time,screen:v.screen,kind:q?.phase,round:q?.round,move:(a.intention()+1)%3,
     calls:s.rules?.box.calls.map(f=>[f.t,f.number,f.left]),index:s.draw?.index,score:s.score,enabled:s.rules?.reactions,
     teams:s.lines.map(l=>l.all.map(m=>m.number)),lab:!!s.contactLab}
   });
   const bounds=()=>page.evaluate(()=>{const p=document.querySelector('#panel'),r=p.getBoundingClientRect();
    return r.left>=-1&&r.right<=innerWidth+1&&p.scrollWidth<=p.clientWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1});
   await click(page.locator('#rules'));assert.equal(await page.locator('#opt-reactions-0').getAttribute('aria-pressed'),'true');
   await click(page.locator('#opt-reactions-1'));await snap('reaction-setting');await select('Сохранить');
   await page.reload();await frame(2);
   await click(page.locator('#playFive'));assert.equal((await read()).enabled,1);assert.equal((await read()).lab,false);
   await click(page.locator('#pause'));await select('Правила ·');await click(page.locator('#opt-reactions-0'));await select('Готово');
   assert.equal((await read()).enabled,0);
   await select('В главное меню');await click(page.locator('#practice'));await select('Стычки и драки');
   await select('Стычка после свистка');await frame(2);await snap('offer');
   assert.ok(await bounds());assert.equal((await read()).kind,'offer');
   await select('Разойтись');assert.deepEqual((await read()).calls,[]);
   for(const [label,shot] of [['Позвать партнёра','mate'],['Вмешательство судьи','ref']]){
    await select('Повторить');await select(label);await frame(2);await snap(shot);
    assert.deepEqual((await read()).calls,[])
   }
   await select('Повторить');await select('Принять вызов');await frame(3);
   const initial=await read();assert.equal(initial.kind,'play');assert.ok(await bounds());await snap('duel');
   for(let round=0;round<2;round++){
    const i=(await read()).move;
    if(phone)await click(page.locator('.duelMove').nth(i));
    else await page.keyboard.press(['KeyJ','KeyK','KeyL'][i]);
    await frame(23);assert.equal((await read()).kind,'motion');await snap('exchange'+round);
    await frame(30);assert.equal((await read()).time,initial.time)
   }
   assert.equal((await read()).kind,'result');await snap('result');
   await select('К вбрасыванию');const next=await read();
   assert.deepEqual(next.calls,[[0,91,300],[1,97,300]]);assert.equal(next.phase,'ready');assert.equal(next.index,2);
   assert.deepEqual(next.score,[0,0]);assert.deepEqual(next.teams.map(x=>x.length),[5,5]);
   assert.ok(!next.teams[0].includes(91)&&!next.teams[1].includes(97));
   await frame(3);await snap('restart');
   await click(page.locator('#pause'));await select('К тренировкам контакта');
   await select('Соперник отказывается');await select('Предложить драку');assert.deepEqual((await read()).calls,[]);
   await select('К упражнениям');await select('Два грубых приёма');await frame(12);await snap('response');
   assert.equal(await page.evaluate(()=>Rink.state.stats.responses[1]),1);
   await click(page.locator('#pause'));await select('К тренировкам контакта');await select('Пробный матч');
   assert.equal((await read()).lab,true);await frame(6);
   await click(page.locator('#pause'));await select('В главное меню');await click(page.locator('#playFive'));
   assert.equal((await read()).lab,false);assert.equal((await read()).enabled,0);
   assert.deepEqual(errors,[]);await page.close();console.log(w,h,'OK · настройки, стычка, отказ, драка, составы, вбрасывание и реакция ИИ')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
