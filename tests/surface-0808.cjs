// Touch layout, real in-page controls, scene changes and safe recovery.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 const errors=[];
 try{
  for(const [w,h,n,lang] of [[360,674,5,'ru'],[375,742,3,'en']]){
   const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:w,height:h},deviceScaleFactor:3,locale:lang,serviceWorkers:'block'});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(url+'?quality=120&lang='+lang,{timeout:85000});await p.tap(n===5?'#playFive':'#play');
   const ready=async()=>p.waitForFunction(()=>Rink.view.screen==='play'&&Rink.stadium.active&&Rink.renderer.stats.transfer==='shared'&&Rink.renderer.stats.parts>0);
   await ready();await p.waitForFunction(()=>Rink.state.phase==='live');
   assert.equal(await p.evaluate(()=>Rink.profiles.key()),'side');
   assert.equal(await p.evaluate(()=>Rink.stadium.stats.atlasUploads),0);
   if(out)await p.screenshot({path:path.join(out,'live-'+w+'.jpg'),quality:94});
   await p.tap('#pause');await p.waitForFunction(()=>Rink.view.screen==='pause');
   await p.tap('.resumeMatch');await ready();
   await p.setViewportSize({width:h,height:w});
   await p.waitForFunction(h=>Rink.view.can.width===h*2&&document.getElementById('iceWorld').width===h*2,h);
   await ready();
   if(out)await p.screenshot({path:path.join(out,'landscape-'+w+'.jpg'),quality:94});
   await p.evaluate(()=>Rink.profiles.switchTo(false));await p.waitForFunction(()=>!Rink.camera.display().sideCam);
   await p.evaluate(()=>Rink.profiles.adjust('tilt',0));await p.waitForFunction(()=>!Rink.stadium.active&&Rink.renderer.stats.transfer==='bitmap');
   await p.evaluate(()=>Rink.profiles.reset());await ready();
   await p.evaluate(()=>Rink.profiles.switchTo(true));await ready();
   const had=await p.evaluate(()=>{window.ext=Rink.stadium.active.gl.getExtension('WEBGL_lose_context');if(!window.ext)return false;window.ext.loseContext();return true});
   if(had){
    await p.waitForFunction(()=>!Rink.stadium.active&&Rink.renderer.stats.transfer==='bitmap');
    await p.waitForTimeout(300);await p.evaluate(()=>window.ext.restoreContext());await ready()
   }
   console.log(w,h,n,'rotation, camera, pause, recovery',had);await p.close()
  }
  const p=await browser.newPage({viewport:{width:360,height:674},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){if(this.id==='iceWorld')return null;return get.call(this,k,...args)}});
  await p.goto(url,{timeout:85000});await p.tap('#playFive');
  await p.waitForFunction(()=>Rink.state.phase==='live'&&Rink.renderer.stats.webglModels>0);
  assert.equal(await p.evaluate(()=>Rink.stadium.error),'no-webgl2');assert.equal(await p.evaluate(()=>Rink.renderer.stats.transfer),'bitmap');
  console.log('forced fallback OK');assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
