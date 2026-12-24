'use strict';
// Короткая проверка выгрузки на синтетических часах, без расчёта производительности.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs/promises'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
 try{
  for(const [width,height,file] of [[390,844,'Led_Rev_05.06e.1.html'],[844,390,'index.html'],[1920,1080,'Led_Rev_05.06e.1.html']]){
   const mobile=width<1000;
   const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,offline:!process.argv[2]});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(6000);
   await page.addInitScript(()=>window.requestAnimationFrame=f=>window.loop=f);
   const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'..',file)).href;
   await page.goto(url);
   assert.equal(await page.evaluate(()=>!!Rink.main.perf),false);
   await page.goto(url+'#perf');await page.reload();
   await page.evaluate(()=>{
    const g=Rink,s=g.state,v=g.view;
    g.camera.render=()=>{};
    v.muted=true;
    g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:2,clubs:['bears','wolves']});
    v.playRate=.75;
    // Отдельно проверяем проводку игрового цикла, затем точные границы окон.
    window.t=1000;loop(t);loop(t+=20);
    window.menu=()=>{g.ui.pauseGame();document.querySelector('.pausePace').click()};
    menu()
   });
   assert.equal(await page.locator('.perfSave').count(),0);
   const checkLayout=async()=>{
    assert.equal(await page.evaluate(()=>[...document.querySelectorAll('#panel button')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.getBoundingClientRect().right<=innerWidth+1)),true)
   };
   await checkLayout();
   await page.locator('.perfStart').click();
   await page.evaluate(()=>{
    const g=Rink;
    for(let i=0;i<680;i++)loop(t+=1000/60);
    menu()
   });
   const download=async()=>{
    const [d]=await Promise.all([page.waitForEvent('download'),page.locator('.perfSave').click()]);
    const result=JSON.parse(await fs.readFile(await d.path(),'utf8'));
    await d.delete();return result
   };
   const partial=await download();
   assert.equal(partial.status,'pause');assert.ok(partial.activeMs>0&&partial.activeMs<2000);
   await page.locator('.perfStart').click();
   await page.evaluate(()=>{
    const {frame}=Rink.main.perf;
    frame(0,0,false);frame(10000,1,true);
    let at=10000;
    for(const [ms,live] of [[30,true],[30,true],[80,false],[20,true],[30,true]])frame(at+=ms,1,live);
    for(let i=0;i<7000;i++)frame(at+=10,i%10===0?0:1,true);
    menu()
   });
   await checkLayout();
   const q=await download();
   assert.equal(q.status,'complete');assert.equal(q.activeMs,60000);
   assert.equal(q.all.ms,60100);assert.equal(q.live.ms,60000);assert.equal(q.live.frames,5994);
   assert.equal(q.live.late[60].longest,2);assert.equal(q.all.late[60].longest,3);
   assert.equal(q.live.over50ms,0);assert.equal(q.all.over50ms,1);assert.equal(q.live.p99,10);
   assert.equal(q.rows.length,q.all.frames);assert.equal(q.players,5);
   await page.locator('.perfStart').click();
   await page.evaluate(()=>{
    const {frame}=Rink.main.perf;
    frame(0,0,true);frame(10000,1,true);frame(10016,1,true);
    dispatchEvent(new Event('resize'));frame(10032,1,true);menu()
   });
   const resized=await download();
   assert.equal(resized.status,'resize');assert.equal(resized.rows.length,1);
   assert.deepEqual(errors,[]);
   console.log(width,q.version,'off, pause, complete, resize, download OK');
   await page.close()
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
