// node tests/release-0703a4.cjs — Playwright, Chromium. Local app, isolated profiles.
// Network requests are served from this checkout. Only a tiny test audio fixture is used.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..'),url='http://localhost:33703/';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 const errors=[];
 let fault='',p;
 async function profile(width=390,height=844){
  if(p)await p.close();
  p=await browser.newPage({viewport:{width,height},locale:'ru-RU',serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.savedCallback=f});
  await p.route('**/*',route=>{
   const u=new URL(route.request().url()),file=u.pathname.slice(1)||'index.html';
   if(u.origin+'/'!==url||!/^[-\w./]+$/.test(file)||file.includes('..'))return route.abort();
   if(file==='js/sound-data.js'){
    if(fault==='missing')return route.abort('failed');
    const data=fault==='corrupt'?'!!!':'AAAAAA==';
    return route.fulfill({contentType:'text/javascript',body:'Rink.soundData={pads:{data:"'+data+'"}};'})
   }
   const name=path.join(root,file);
   if(!fs.existsSync(name))return route.fulfill({status:404});
   return route.fulfill({contentType:mime[path.extname(name)]||'application/octet-stream',body:fs.readFileSync(name)})
  })
 }
 const hit=sel=>p.evaluate(s=>{const el=document.querySelector(s);if(!el||el.disabled||!el.offsetHeight)throw Error(s+' on '+Rink.view.screen);el.click()},sel);
 const screen=()=>p.evaluate(()=>Rink.view.screen);
 const slot=()=>p.evaluate(()=>localStorage.getItem('led.0703a4.interrupted'));
 const blur=()=>p.evaluate(()=>window.dispatchEvent(new Event('blur')));
 const key=k=>p.keyboard.press(k);
 const focus=()=>p.evaluate(()=>document.activeElement.id||document.activeElement.dataset.id||document.activeElement.className);
 try{
  for(const kind of ['missing','corrupt']){
   fault=kind;await profile();await p.goto(url+(kind==='missing'?'?lang=en':'?lang=fi'));
   for(const selector of ['#playFive','#play']){
    await hit(selector);assert.equal(await screen(),'play');
    await hit('#pause');assert.equal(await screen(),'pause');
    await hit('.resumeMatch');assert.equal(await screen(),'play');
    await p.evaluate(()=>Rink.ui.lobby())
   }
   await hit('[data-front=settingsA]');await hit('#sound');
   assert(await p.locator('#mxRetry').isVisible());
   fault='';await hit('#mxRetry');
   await p.waitForFunction(()=>document.getElementById('mxRetry').hidden,null,{polling:75,timeout:6000});
   await hit('#mxFold');await hit('[data-front=playA]');await hit('#playFive');
   assert.equal(await screen(),'play');assert.deepEqual(errors,[]);
   console.log('OK audio',kind,'3v3 / 5v5 / pause / retry')
  }
  await profile(320,568);await p.goto(url+'?lang=ru');await hit('#play');
  await p.evaluate(()=>{Rink.state.score[0]=2;Rink.state.rules.period=2});await blur();
  const copy=await slot();assert.equal(JSON.parse(copy).n,3);
  await p.reload();await key('Enter');
  assert.deepEqual(await p.evaluate(()=>[Rink.view.screen,Rink.state.skaterCount,Rink.state.rules.period,Rink.state.score[0]]),['play',3,2,2]);
  await p.reload();
  const beforeCancel=await slot();assert.equal(JSON.parse(beforeCancel).score[0],2);
  for(const selector of ['#playFive','#play']){
   await hit(selector);assert.equal(await screen(),'confirmNew');
   assert.match(await focus(),/keepGame/);
   assert((await p.locator('.keepGame').innerText()).includes('3×3'));
   await hit('.confirmNewGame');assert.equal(await screen(),'confirmNew');
   await blur();await key('Escape');assert.equal(await screen(),'home');
   assert.equal(await slot(),beforeCancel)
  }
  await hit('#playFive');
  await p.evaluate(()=>{const k='led.0703a4.interrupted',v=JSON.parse(localStorage[k]);v.time=45;localStorage[k]=JSON.stringify(v)});
  await p.waitForTimeout(425);await hit('.confirmNewGame');assert.equal(await screen(),'home');
  assert.equal(JSON.parse(await slot()).time,45);
  await hit('#playFive');await p.waitForTimeout(425);await hit('.confirmNewGame');
  assert.equal(await screen(),'play');assert.equal(JSON.parse(await slot()).n,3);
  await blur();assert.equal(JSON.parse(await slot()).n,5);
  await p.evaluate(raw=>localStorage.setItem('led.0703a4.led.match.save.0501',raw),copy);
  await p.reload();await key('Enter');assert.equal(await screen(),'resumeChoice');
  await hit('.manualResume');assert.equal(await screen(),'play');
  await p.evaluate(()=>Rink.state.time--);await blur();assert.equal(JSON.parse(await slot()).n,5);
  await p.reload();await hit('#play');await hit('.keepGame');
  assert.equal(await screen(),'play');assert.equal(await p.evaluate(()=>Rink.state.skaterCount),5);
  assert.deepEqual(errors,[]);console.log('OK Enter / confirm both / escape / double click / stale tab / auto + manual');
  await profile(1366,768);
  for(const [suffix,active,test] of [['?lang=sv&quality=60#perf','60',false],['?quality=60&lang=sk#session','60',false],['?lang=fi&test=honor10#perf','120',true],['?test=honor10&lang=fi#perf','120',true],['?quality=bogus&lang=de#perf','120',false]]){
   await p.goto(url+suffix);assert.deepEqual(await p.evaluate(()=>[Rink.quality.active,!!Rink.main.deviceTest]),[active,test])
  }
  console.log('OK quality / test / preview language');
  await p.goto(url+'?lang=sv&quality=60#session');
  await p.focus('#help');await key('ArrowUp');assert.equal(await focus(),'langChoice');
  await key('Enter');assert.equal(await screen(),'language');assert.equal(await focus(),'sv');
  await key('Escape');assert.equal(await focus(),'langChoice');
  await key('Enter');await hit('[data-id=fi].languageOption');assert.equal(await screen(),'home');
  assert.deepEqual(await p.evaluate(()=>[document.documentElement.lang,location.search,location.hash,localStorage.getItem('led.locale.v1')]),['fi','?quality=60','#session','fi']);
  await p.reload();assert.equal(await p.evaluate(()=>Rink.i18n.language),'fi');
  console.log('OK keyboard / language persistence / query');
  await p.evaluate(()=>{
   const pad={index:0,connected:true,mapping:'standard',id:'Virtual',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
   navigator.getGamepads=()=>[pad];let t=500;
   window.pushPad=i=>{pad.buttons[i].pressed=true;Rink.pad.poll(t+=75);pad.buttons[i].pressed=false;Rink.pad.poll(t+=75)};
   Rink.controls.device('pad');Rink.pad.poll(t++);Rink.pad.poll(t++);
   document.getElementById('help').focus()
  });
  const button=n=>p.evaluate(i=>window.pushPad(i),n);
  await button(12);assert.equal(await focus(),'langChoice');
  await button(0);assert.equal(await screen(),'language');assert.equal(await focus(),'fi');
  await button(1);assert.equal(await screen(),'home');assert.equal(await focus(),'langChoice');
  await button(0);await button(14);const next=await focus();assert.notEqual(next,'fi');
  await button(0);assert.equal(await screen(),'home');assert.equal(await p.evaluate(()=>Rink.i18n.language),next);
  assert.deepEqual(errors,[]);console.log('OK virtual pad / D-pad / confirm / cancel',next)
 }finally{if(errors.length)console.error(errors);await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
