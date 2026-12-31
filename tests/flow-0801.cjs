'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const url=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 const errors=[];
 try{
  for(const lang of ['ru','en']){
   const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:376,height:739},deviceScaleFactor:3,locale:lang,serviceWorkers:'block'});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(url+'?lang='+lang,{timeout:85000});await p.tap('#playFive');
   await p.waitForFunction(()=>Rink.state.phase==='live'&&Rink.renderer.stats.parts>0);
   for(const expected of [false,true]){
    await p.waitForTimeout(1150);await p.tap('#pause');await p.locator('#panel').getByText(lang==='en'?'Settings':'Параметры',{exact:true}).first().tap();
    await p.tap('.pauseGraphics');await p.tap('.extraEntry');await p.tap('.rigMode');
    assert.equal(await p.evaluate(()=>Rink.renderer.preferRig),expected);
    assert.equal(await p.evaluate(()=>Rink.main.frameStats()),null);
    await p.locator('#panel .muted').last().tap();await p.locator('#panel .muted').last().tap();
    await p.tap('.resumeMatch');
    await p.waitForFunction(b=>Rink.view.screen==='play'&&!!Rink.renderer.stats.parts===b,expected)
   }
   console.log(lang,'GPU → JS → GPU OK');await p.close()
  }
  const p=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.cb=f});
  await p.goto(url,{timeout:85000});
  const result=await p.evaluate(()=>{
   const g=Rink,s=g.state,v=g.view,r=g.replay;v.muted=true;g.ui.testMatch(5);
   for(let i=0;i<32000&&v.screen==='play';i++){
    g.match.tick();if(!(i%4))g.camera.updateCam(1/30);
    if(s.phase==='goal'&&s.stageTime<=.085&&r.open())break
   }
   if(!r.active)throw Error('Missing replay');
   for(let j=0;j<20&&r.transitioning;j++)r.frame(.08,true);
   const names=[],c=g.tape.clip;
   for(let j=0;j<5;j++){
    if(j)r.change(1);
    names.push(r.angle);
    for(const delta of [115,55,17,0,-8]){
     const at=c.tick-delta;r.jump(at);r.frame(0,true);
     if(g.renderer.stats.path!=='webgl2'||g.renderer.rigError)throw Error(g.renderer.label)
    }
   }
   return names
  });
  assert.deepEqual(result,['tv','net','eye','star','main']);console.log('replay',result);
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
