'use strict';
// Tap the rendered UI. A fixed animation clock keeps the game from advancing
// between commands. This suite is about menu geometry, not GPU performance.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try {
 for(const [w,h] of [[320,568],[390,844],[658,360],[844,390],[1366,768]]){
  const touch=w<1000,errors=[];
  const page=await browser.newPage({offline:true,viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});
  page.setDefaultTimeout(2800);
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.playFrame=f});
  await page.goto(pathToFileURL(path.resolve(__dirname,'..','Led_Rev_06.04.html')).href);
  await page.evaluate(t=>{window.playFrame(25);Rink.controls.device(t?'touch':'pc');Rink.view.muted=true},touch);
  const el=s=>page.locator(s);
  const click=async s=>touch?el(s).tap():el(s).click();
  const expect=async screen=>assert.equal(await page.evaluate(()=>Rink.view.screen),screen);
  const back='.dockC .backC',next='.dockC .nextC';
  let y,checks=0;
  async function dock(left,right){
   const data=await page.evaluate(()=>{
    const d=document.querySelector('#panel .dockC'),frame=d.closest('#panel'),body=frame.querySelector('.bodyC');
    const read=()=>[...d.querySelectorAll('button')].map(b=>{
     const r=b.getBoundingClientRect();
     const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
     return {label:b.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height,hit:b.contains(top)}
    });
    const first=read(),pos=body.scrollTop;body.scrollTop=body.scrollHeight;const second=read();body.scrollTop=pos;
    return {first,second,edge:frame.getBoundingClientRect().right,over:body.scrollWidth-body.clientWidth,
     screen:Rink.view.screen,overTitle:frame.querySelector('h2').scrollWidth-frame.querySelector('h2').clientWidth}
   });
   assert.deepEqual(data.first,data.second);
   assert.deepEqual(data.first.map(b=>b.label),[left,right].filter(Boolean),data.screen+' '+w);
   assert.ok(data.over<=2&&data.overTitle<=2,JSON.stringify(data));
   for(const b of data.first){
    assert.ok(b.y+b.h<=h&&b.h>=44&&b.hit,JSON.stringify(data));
    if(b.label===left)assert.ok(b.x<w/2);
    if(b.label===right)assert.ok(b.x+b.w>w/2);
    y??=b.y;assert.ok(Math.abs(y-b.y)<1.1,'drift '+y+' '+JSON.stringify(data))
   }
   checks++
  }
  await click('#choose0');await dock('Назад');
  await el('#queryA').fill('Волки');await click(back);
  await click('#styleA');await dock('Отмена','Применить');await click(back);
  await click('#clubs');await dock('Назад','Выбрать клуб');await click(back);
  await click('#practice');await dock('Назад');await click('#panel .tabsA button:nth-child(3)');await dock('Назад');await click(back);
  await click('#help');await dock('Назад',touch?'Помощь и финты':'Настроить кнопки');
  await click(next);await dock('Назад');await click(back);await expect('guideA');
  await click('.tabsA:first-child button:nth-child(2)');await click(next);await expect('bindings');await dock('Назад');
  await click('#bindRows button:first-of-type >> nth=0');await click('#bindCancel');await click(back);await click(back);
  await click('[data-front=settingsA]');await click('#rules');await dock('Отмена','Сохранить');
  await click('.minutes button:nth-child(3)');await dock('Отмена','Сохранить');
  await click('#guideOpen');await dock('Назад');await click(back);await click(back);
  await click('#teamPlan');await dock('Назад');await click(back);
  await click('#graphics');await dock('Назад');await click(back);
  await page.evaluate(data=>Rink.design.result(data,'<p>Протокол</p>',null,Rink.ui.lobby),require('../prototype-e/sample.json'));await dock('Назад','Подробнее');await click(next);await dock('Назад','Скачать JSON');
  await click(back);await click(back);await click('#playBackC');
  await click('#cup');await dock('Назад','Жеребьёвка');await click(next);await dock('Назад','Начать Кубок');
  await click(next);await dock('В меню','Играть 5×5');await click('.squadEntry');
  await dock('Отмена','Сохранить заявку');await click(back);await click(back);await expect('home');
  await click('#play');await dock('Назад','Играть 3×3');await click(back);await click('#playFive');await expect('play');
  await click('#pause');await dock('Замены','Продолжить');
  await click(back);await dock('Назад','Продолжить');await click(back);await expect('pause');
  await click(next);await expect('play');
  if(!touch){
   await page.keyboard.press('Escape');await expect('pause');
   await page.keyboard.press('ArrowLeft');await page.keyboard.press('Enter');await expect('bench');
   await page.keyboard.press('Escape');await expect('pause');
   await page.keyboard.press('Enter');await expect('play');
   await click('#pause');
   const pad=async key=>page.evaluate(key=>{
    if(!window.padC){
     window.padC={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
     Object.defineProperty(navigator,'getGamepads',{value:()=>[window.padC]});
     window.tC=20000
    }
    const b=window.padC.buttons[key];Rink.pad.poll(window.tC+=400);
    b.pressed=true;Rink.pad.poll(window.tC+=400);b.pressed=false;Rink.pad.poll(window.tC+=400)
   },key);
   await pad(14);await pad(0);await expect('bench');await pad(1);await expect('pause');
   assert.ok(await page.evaluate(()=>document.activeElement.matches('.benchBtn')));
   await pad(15);await pad(0);await expect('play')
  }
  assert.deepEqual(errors,[]);await page.close();console.log(w,h,checks,'OK',touch?'touch':'mouse, arrows, synthetic gamepad')
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
