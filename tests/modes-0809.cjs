'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:674},deviceScaleFactor:3,locale:'ru-RU',serviceWorkers:'block'});
  const errors=[];p.setDefaultTimeout(20000);p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
  await p.addInitScript(()=>{
   window.locks=0;Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{locks++;return {release:async()=>{locks--}}}}});
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){
    if(k.startsWith('led.0809.fps.')&&window.noSpace)throw new Error('test quota');
    original.call(this,k,v)
   }
  });
  const visit=q=>p.goto(url+'?lang=ru'+q,{timeout:85000});
  await visit('&compare=1&autotest=1');assert(await p.locator('#compare0804').isVisible());
  assert(await p.evaluate(()=>!Rink.main.session&&!!Rink.main.compare));
  await visit('&autotest=1#perf');assert(await p.evaluate(()=>!Rink.main.session&&!!Rink.main.perf));
  await visit('#session');assert(await p.evaluate(()=>Rink.main.session.legacy&&Rink.main.session.active));
  await p.evaluate(()=>Rink.ui.startGame('free'));await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>Rink.main.session.snapshot().matches),0);
  await visit('');await p.tap('#playFive');
  await p.waitForFunction(()=>Rink.state.phase==='live');
  await p.tap('#pause');await p.tap('.pauseTest');await p.tap('.testToggle');await p.tap('.backC');
  await p.evaluate(()=>{window.noSpace=true});await p.tap('.resumeMatch');
  await p.waitForFunction(()=>Rink.main.session.live?.draws>5);
  await p.tap('#pause');await p.tap('.pauseTest');
  assert.match(await p.locator('#panel').innerText(),/Нет доступа/);
  const d=p.waitForEvent('download');await p.tap('.testExport');const file=await d;
  assert.equal(JSON.parse(fs.readFileSync(await file.path(),'utf8')).inputMode,'player');
  assert.equal(await p.evaluate(()=>locks),0);
  await visit('');await p.tap('[data-front=settingsA]');await p.tap('#matchTest');await p.tap('.testRun');
  await p.waitForSelector('.run3x5');await p.tap('.run3x5');
  await p.waitForFunction(()=>Rink.main.session.live?.draws>10);
  assert.deepEqual(await p.evaluate(()=>[locks,Rink.state.rules.length,Rink.state.skaterCount,Rink.main.session.match.commands.drawPass]),[1,5,3,1]);
  await p.tap('#pause');await p.waitForFunction(()=>locks===0);
  assert.equal(await p.locator('.saveMatch').count(),0);
  await p.tap('.pauseTest');await p.tap('.backC');await p.tap('.resumeMatch');
  await p.waitForFunction(()=>locks===1);
  await p.evaluate(()=>{const s=Rink.state;s.rules.period=3;s.time=.001;s.score=[1,0]});
  await p.waitForFunction(()=>locks===0&&Rink.view.screen==='end');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('led.0809.fps.auto')).inputMode),'scripted');
  assert.equal(await p.evaluate(()=>localStorage.getItem('led.0809.fps.last')),null);
  assert.deepEqual(errors,[]);
  console.log('Legacy session, #perf, comparison, training excluded, mid-game enable, denied storage, automatic 3x3, separate slots, wake lock OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
