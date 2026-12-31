'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=(process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href)+'?compare=1&lang=ru';
const pair=process.env.PAIR||'stages';
const n=Number(process.env.SKATERS||5);
(async()=>{
 const args=['--enable-gpu','--mute-audio'];
 if(process.env.UNLOCK)args.push('--disable-frame-rate-limit','--disable-gpu-vsync');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args});
 try{
  const ctx=await browser.newContext({viewport:{width:376,height:739},screen:{width:376,height:739},deviceScaleFactor:3,hasTouch:true,isMobile:true,locale:'ru-RU',serviceWorkers:'block'});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{localStorage.setItem('led.0808.interrupted','test');localStorage.setItem('led.0804.interrupted','control')});
  if(process.env.NO_GPU)await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
  await p.goto(url+'&pair='+pair,{timeout:85000});await p.bringToFront();await p.getByText('Старт '+n+'×'+n).tap();
  await p.locator('#compare0804 h2').filter({hasText:/Результат|прервана/}).waitFor({state:'visible',timeout:145000});
  console.log(await p.locator('#compare0804').innerText());
  assert.deepEqual(errors,[]);
  assert.ok(await p.locator('#compare0804 tr').count()>=4);
  const event=p.waitForEvent('download');await p.getByText('Сохранить JSON').tap();
  const file=await event,data=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(data.skaters,n);assert.equal(data.buffer,'752×1478');
  assert.equal(data.camera,'side');assert.equal(data.zoom,100);
  const target=process.env.NO_GPU&&pair==='api'?'transfer':pair;
  assert.equal(data.pair,target);
  const order={stages:['08.04','08.05','08.06','08.07'],duel:['08.04','08.07'],finish:['08.03','Царапины','Чистый','Следы','Быстрый'],rink:['08.02','Борта','Лёд','08.03','Чистый'],quick:['08.03','Быстрый'],phone:['WebGL 2',...(process.env.NO_GPU?[]:['WebGPU']),'Direct','Без арены','Без фигур'],api:['WebGL 2','WebGPU'],transfer:['Bitmap','Direct'],arena:['Матч','Без арены'],models:['JS','GPU']}[target];
  assert.deepEqual(data.rows.map(r=>r.engine),[...order,...(target==='finish'?['08.03']:target==='stages'?['08.04']:[]),...order.slice().reverse()]);
  if(target==='stages'||target==='duel'){
   assert(!data.error&&!data.aborted);
   for(const r of data.rows){
    assert.equal(r.scene.method,{'08.04':'classic','08.05':'arena','08.06':'unified','08.07':'effects'}[r.engine]);
    assert.equal(r.transfer,r.engine==='08.04'?'bitmap':r.engine==='08.05'?'atlas':'shared');
    assert.equal(r.scene.atlasFrames,r.engine==='08.05'?r.frames:0);
    if(r.engine==='08.07')assert(r.scene.ringDraws>0&&r.scene.markBytes>0)
   }
  }
  if(target==='finish'){
   assert.deepEqual(data.rows.map(r=>r.iceFinish),['full','scratches','clean','tracks','fast','full','fast','tracks','clean','scratches','full']);
   assert(data.rows.every(r=>r.arena==='batch'&&r.api==='webgl2'&&r.transfer==='bitmap'));
  }
  assert(data.rows.every(r=>r.intervalsMs.length===r.frames));
  if(target==='rink'){
   assert.deepEqual(data.rows.slice(0,5).map(r=>r.arena),['classic','boards','ice','batch','plain']);
   assert(data.rows.every(r=>r.api==='webgl2'&&r.transfer==='bitmap'&&r.bytes>0&&r.breakdownMs.board>0));
  }
  assert(data.rows.every(r=>r.draw>0&&r.samples>0));
  assert(data.rows.every(r=>r.ms>=(['finish','rink','phone','stages'].includes(target)?4500:7500)&&r.fps>0&&r.p95>0));
  assert(data.rows.every(r=>r.engine!=='Без фигур'||(!r.bytes&&!r.calls)));
  assert(data.rows.every(r=>r.engine!=='Без арены'||(!r.breakdownMs.stands&&!r.breakdownMs.board)));
  assert.deepEqual(await p.evaluate(()=>[localStorage.getItem('led.0808.interrupted'),localStorage.getItem('led.0804.interrupted')]),['test','control']);
  if(process.argv[2]){
   await file.saveAs(process.argv[2]+'.json');await p.screenshot({path:process.argv[2]+'.png'})
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
