// Playwright. Check the real clock, touch UI, fallback, final whistle and downloaded JSON.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 try{
  for(const [w,h,n,lang] of [[360,674,5,'ru'],[375,742,3,'en']]){
   const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:w,height:h},deviceScaleFactor:3,locale:lang,serviceWorkers:'block'});
   const errors=[];p.setDefaultTimeout(14000);p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
   const shot=async label=>{if(out)await p.screenshot({path:path.join(out,label+'-'+lang+'.png'),scale:'css'})};
   const report=()=>p.evaluate(()=>Rink.main.session.snapshot());
   const exportData=async()=>{
    const d=p.waitForEvent('download');await p.tap('.testExport');const file=await d;
    assert.match(file.suggestedFilename(),/^Led_08.09_match_/);
    return JSON.parse(fs.readFileSync(await file.path(),'utf8'))
   };
   await p.goto(url+'?lang='+lang+(n===5?'&autotest=1':''),{timeout:85000});
   assert.equal(await p.evaluate(()=>Rink.main.session.active),n===5);
   assert.equal(await p.evaluate(()=>Rink.stadium.mode),'effects');
   assert.equal(await p.evaluate(()=>Rink.main.session.snapshot()?.matches??0),0);
   await shot('home');
   if(n===5)await p.tap('#playFive');
   else{
    await p.tap('[data-front=settingsA]');await shot('settings');await p.tap('#matchTest');await shot('init');
    await p.tap('.testToggle');assert(await p.evaluate(()=>Rink.main.session.active));
    await p.tap('#panel .backC');await p.tap('#playBackC');await p.tap('#play')
   }
   await p.waitForFunction(()=>Rink.main.session.live?.draws>=12);
   await p.touchscreen.tap(w/2,h/2);await p.waitForFunction(()=>Rink.main.session.snapshot().phases.live.inputToDrawEnd.n>0);
   await p.tap('#pause');await shot('pause');
   const a=await report(),first=a.phases.live;
   assert.equal(a.revision,'08.09');assert.equal(a.matches,1);assert(first.draws>0&&first.steps>0);
   assert(first.renderCode.meanMs>0);assert(first.drawIntervals.n>0);
   assert.equal(a.liveDrawsByScene.effects,first.draws);
   assert.equal(a.liveByProfile[0].info.transfer,'shared');
   assert.equal(a.liveByProfile[0].info.skaters,n);
   assert(Object.hasOwn(a.phases,'ready'));assert.equal(a.interruptions.pause,1);
   await p.tap('.pauseTest');await shot('metrics');
   const saved=await exportData();assert.equal(saved.phases.live.durationMs,first.durationMs);
   await p.keyboard.press('Escape');await p.tap('.resumeMatch');
   await p.waitForFunction(d=>Rink.main.session.live.durationMs>d+350,first.durationMs);
   await p.evaluate(()=>Rink.renderer.toggle());
   await p.waitForFunction(()=>Rink.main.session.snapshot().liveDrawsByScene.canvas>=3);
   await p.evaluate(()=>Rink.renderer.toggle());
   await p.waitForFunction(()=>Rink.stadium.active?.method==='effects');
   await p.evaluate(()=>{
    const g=Rink,s=g.state;
    s.score=[1,0];s.rules.period=s.rules.periods;s.time=.001;s.phase='live';s.penaltyShot=null
   });
   await p.waitForFunction(()=>Rink.view.screen==='end'&&document.querySelector('.testExport'));
   await shot('end');
   const end=await exportData();
   assert.equal(end.reason,'final');assert(end.liveByMatch[0].complete);assert.deepEqual(end.liveByMatch[0].score,[1,0]);
   assert(end.phases.live.durationMs>first.durationMs);assert(end.liveByProfile.some(x=>x.info.actualScene==='canvas'));
   assert.equal(end.liveByProfile.reduce((a,x)=>a+x.draws,0),end.phases.live.draws);
   assert.equal(end.liveByMatch[0].live.draws,end.phases.live.draws);
   assert.equal(end.phases.live.draws,end.liveDrawsByScene.effects+end.liveDrawsByScene.canvas);
   await p.goto(url+'?lang='+lang,{timeout:85000});
   await p.tap('[data-front=settingsA]');await p.tap('#matchTest');await shot('after');
   assert.equal(await p.evaluate(()=>Rink.main.session.active),false);
   const archive=await exportData();assert.equal(archive.reason,'final');
   assert.deepEqual(archive.phases.live,end.phases.live);assert.deepEqual(archive.liveByMatch,end.liveByMatch);
   await p.tap('.testPlay');await p.waitForFunction(()=>Rink.main.session.live?.draws>=4);
   assert.equal(await p.evaluate(()=>Rink.state.skaterCount),5);
   await p.tap('#pause');await p.tap('.pauseTest');await p.tap('.testToggle');
   assert.equal(await p.evaluate(()=>Rink.main.session.active),false);
   await p.tap('#panel .backC');await p.tap('.resumeMatch');
   assert.equal(await p.evaluate(()=>Rink.view.screen),'play');
   assert.deepEqual(errors,[]);await p.close();
   console.log(lang,n+'x'+n,'touch, pause, controls, scene fallback, final, export, reload and restart OK')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
