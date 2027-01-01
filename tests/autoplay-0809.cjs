'use strict';
// A full regulation game, three one-minute periods. No intervention after tapping Start.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:674},deviceScaleFactor:3,locale:'ru-RU',serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
  await p.goto(url+'?autotest=run&lang=ru&camera=tv&quality=120',{timeout:85000});
  if(out)await p.screenshot({path:path.join(out,'run-ru.png'),scale:'css'});
  const n=Number(process.env.SKATERS)||5;
  assert.equal(await p.evaluate(()=>Rink.main.autoPlay),true);
  await p.evaluate(()=>localStorage.setItem('led.0809.interrupted','untouched'));
  await p.tap('.run'+n+'x1');
  const start=Date.now();let info;
  do{
   await p.waitForTimeout(5000);
   info=await p.evaluate(()=>[Rink.view.screen,Rink.state.phase,Rink.state.rules?.period,Math.floor(Rink.state.time),Rink.state.score,
    Rink.replay.active,Rink.replay.paused,Rink.main.session.match?.commands]);
   if(out)fs.appendFileSync(path.join(out,'run-'+n+'.log'),JSON.stringify(info)+'\n');
   assert.deepEqual(errors,[]);
   assert(Date.now()-start<850000,JSON.stringify(info))
  }while(info[0]!=='end');
  if(out)await p.screenshot({path:path.join(out,'run-end-'+n+'.png'),scale:'css'});
  const d=p.waitForEvent('download');await p.tap('.testExport');const file=await d;
  const data=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(data.reason,'final');assert.equal(data.inputMode,'scripted');
  const test=data.liveByMatch[0];assert(test.complete);assert.equal(test.skaters,n);
  assert(test.periods.length>=3&&test.commands.drawPass>=3);
  assert(data.phases.live.durationMs>150000);
  assert(data.liveDrawsByScene.effects>0);assert(data.phases.live.draws===data.liveDrawsByScene.effects);
  assert.equal(await p.evaluate(()=>localStorage.getItem('led.0809.interrupted')),'untouched');
  assert.deepEqual(errors,[]);
  console.log('Unattended match finished',n,test.score,test.commands,data.phases.live.durationMs,Object.keys(data.phases));
  if(out)fs.writeFileSync(path.join(out,'auto-'+n+'.json'),JSON.stringify(data,null,2))
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
