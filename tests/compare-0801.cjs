'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href)+'?compare=1&lang=ru';
const n=Number(process.env.SKATERS||5);
(async()=>{
 const args=['--enable-gpu','--mute-audio'];
 if(process.env.UNLOCK)args.push('--disable-frame-rate-limit','--disable-gpu-vsync');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args});
 try{
  const ctx=await browser.newContext({viewport:{width:376,height:739},screen:{width:376,height:739},deviceScaleFactor:3,hasTouch:true,isMobile:true,locale:'ru-RU',serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{localStorage.setItem('led.0801.interrupted','test');localStorage.setItem('led.0703a5.interrupted','control')});
  await p.goto(url,{timeout:85000});await p.bringToFront();await p.getByText('Старт '+n+'×'+n).tap();
  await p.locator('#compare0801').waitFor({state:'visible',timeout:145000});
  console.log(await p.locator('#compare0801').innerText());
  assert.deepEqual(errors,[]);
  assert.equal(await p.locator('#compare0801 tr').count(),5);
  const event=p.waitForEvent('download');await p.getByText('Сохранить JSON').tap();
  const file=await event,data=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(data.skaters,n);assert.equal(data.buffer,'752×1478');
  assert.deepEqual(data.rows.map(r=>r.engine),['JS','GPU','GPU','JS']);
  assert(data.rows.every(r=>r.ms>=7500&&r.fps>0&&r.p95>0));
  assert.deepEqual(await p.evaluate(()=>[localStorage.getItem('led.0801.interrupted'),localStorage.getItem('led.0703a5.interrupted')]),['test','control']);
  if(process.argv[2]){
   await file.saveAs(process.argv[2]+'.json');await p.screenshot({path:process.argv[2]+'.png'})
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
