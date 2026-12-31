// Functional tests for touch viewports only. This does not measure phone hardware.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 const errors=[];
 try{
  for(const [w,h,variant,expected] of [
   [376,739,'default','webgl2'],[376,739,'webgpu','webgpu'],[376,795,'direct','webgl2'],
   [360,674,'absent','webgl2'],[320,568,'null','webgl2'],[739,376,'loss','webgl2']
  ]){
   const p=await browser.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:3,locale:'en-US',serviceWorkers:'block'});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(variant=>{
    if(variant==='absent')Object.defineProperty(navigator,'gpu',{value:undefined});
    if(variant==='null')Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>null}});
    if(variant==='loss'){
     const request=GPUAdapter.prototype.requestDevice;
     GPUAdapter.prototype.requestDevice=async function(...args){const d=await request.apply(this,args);window.testDev=d;return d}
    }
    if(variant==='default')Object.defineProperty(navigator,'gpu',{get(){throw Error('WebGPU was requested during default play')}});
   },variant);
   const main=url+'?quality=120&lang=en'+(variant==='default'?'':variant==='direct'?'&transfer=direct':'&api=webgpu');
   await p.goto(main,{timeout:85000});
   assert.equal(await p.evaluate(()=>Rink.profiles.key()),'side');
   assert.equal(await p.evaluate(()=>Rink.profiles.current().zoom),100);
   await p.tap('#playFive');
   await p.waitForFunction(()=>Rink.state.phase==='live'&&Rink.renderer.stats.parts>0);
   if(variant==='loss'){
    await p.waitForFunction(()=>Rink.renderer.stats.path==='webgpu');
    await p.evaluate(()=>window.testDev.destroy());
    await p.waitForFunction(()=>Rink.renderer.stats.path==='webgl2'&&Rink.renderer.gpuError==='device-lost');
   }
   await p.waitForFunction(api=>Rink.renderer.stats.path===api&&Rink.renderer.stats.webglModels>0,expected);
   const info=await p.evaluate(()=>[Rink.renderer.label,Rink.renderer.stats.transfer,Rink.camera.display().sideCam,Rink.renderer.gpuError,Rink.view.screen]);
   console.log(w,h,variant,info);assert.equal(info[2],true);assert.equal(info[4],'play');
   assert.equal(info[1],variant==='direct'?'direct':'bitmap');
   if(['absent','null'].includes(variant))assert.ok(info[3]);
   if(out)await p.screenshot({path:path.join(out,variant+'.jpg')});
   if(variant==='default'){
    await p.evaluate(()=>Rink.profiles.switchTo(false));
    await p.reload();assert.equal(await p.evaluate(()=>Rink.profiles.key()),'end');
    await p.goto(main+'&camera=tv');assert.equal(await p.evaluate(()=>Rink.profiles.key()),'side');
    await p.goto(main);assert.equal(await p.evaluate(()=>Rink.profiles.key()),'end');
    await p.evaluate(()=>{
     localStorage.clear();
     localStorage.setItem('led.0802.led.view.v36',JSON.stringify({active:'end',side:{mode:-1,zoom:132}}))
    });
    await p.reload();assert.equal(await p.evaluate(()=>Rink.profiles.key()),'end');
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('led.0802.led.view.v36')).side.zoom),132);
   }
   await p.close()
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
