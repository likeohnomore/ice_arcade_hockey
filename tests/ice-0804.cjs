// Touch UI and render equivalence tests. No phone performance estimates.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
const url=process.env.GAME_URL||pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 const errors=[],results=[];
 try{
  for(const [w,h,n,lang] of [[360,674,5,'ru'],[375,742,5,'en'],[674,360,3,'ru']]){
   const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:w,height:h},deviceScaleFactor:3,locale:lang,serviceWorkers:'block'});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{
    let seed=804;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,opts){return get.call(this,k,k==='2d'?{...opts,willReadFrequently:true}:opts)}
   });
   const base=url+'?camera=tv&quality=120&lang='+lang;
   await p.goto(base,{timeout:85000});
   assert.equal(await p.evaluate(()=>Rink.scene.finish),'full');
   await p.tap('[data-front=settingsA]');await p.tap('#graphics');await p.tap('.extraEntry');await p.tap('.iceEntry');
   if(out)await p.screenshot({path:path.join(out,'menu-'+w+'.jpg')});
   const labels=await p.locator('#panel .btn').allInnerTexts();console.log(lang,w,labels.slice(0,5).map(s=>s.split('\n')[0]));
   if(lang==='en')assert(labels.some(s=>s.includes('Clean ice')));
   await p.tap('.ice-clean');
   assert.equal(await p.evaluate(()=>Rink.scene.finish),'clean');
   await p.goto(base+'&ice=fast');assert.equal(await p.evaluate(()=>Rink.scene.finish),'fast');
   await p.goto(base);assert.equal(await p.evaluate(()=>Rink.scene.finish),'clean');
   await p.tap(n===5?'#playFive':'#play');
   await p.waitForFunction(()=>Rink.state.phase==='live'&&Rink.renderer.stats.parts>0);
   assert.deepEqual(await p.evaluate(()=>[Rink.scene.finish,Rink.quality.active,Rink.profiles.key(),Rink.state.men.length]),['clean','120','side',n*2]);
   if(out)await p.screenshot({path:path.join(out,'clean-'+w+'.jpg')});
   if(!process.env.GAME_URL){
    // Measure the first faceoff of a fresh match, independent of how fast
    // the UI checks above completed. The second opening can score early.
    await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.savedCallback=f});
    await p.goto(base);
    const sample=await p.evaluate(n=>{
     const g=Rink,s=g.state,v=g.view,c=v.c,r=g.renderer;
     g.ui.testMatch(n);g.crowd.set('static');v.muted=true;
     let strokes=0;const stroke=c.stroke;c.stroke=function(...args){strokes++;return stroke.apply(this,args)};
     const rows=[];
     function paint(ice,arena='batch'){
      g.scene.setArena(arena);g.scene.setFinish(ice);strokes=0;
      g.camera.render();return {strokes,bytes:r.stats.uploadBytes,triangles:r.stats.triangles}
     }
     function snap(){return c.getImageData(0,0,v.can.width,v.can.height).data}
     function diff(a,b){
      let total=0,max=0,large=0;
      for(let j=0;j<a.length;j+=4){
       const d=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]));
       total+=d;if(d>20)large++;max=Math.max(max,d)
      }
      return {mean:total*4/a.length,max,large,pct:large*400/a.length}
     }
     for(let i=0;i<960;i++){
      g.match.tick();if(i%2===0)g.camera.updateCam(1/60);
      if(i<220||i%24!==0||s.phase!=='live')continue;
      if(!rows.length){paint('full');snap();paint('full');snap()}
      const row={tick:s.tick,marks:s.marks.length};
      row.full=paint('full');const full=snap();
      row.fast=paint('fast');row.delta=diff(full,snap());
      row.scratches=paint('scratches');row.tracks=paint('tracks');
      row.clean=paint('clean');const clean=snap();
      paint('full','plain');row.control=diff(clean,snap());
      for(const type of ['fast','scratches','tracks','clean']){
       if(row.full.triangles!==row[type].triangles||row.full.bytes!==row[type].bytes)throw Error('3D changed')
      }
      rows.push(row)
     }
     return {skaters:n,width:v.can.width,height:v.can.height,rows}
    },n);
    results.push(sample);const a=sample.rows;
    const avg=id=>a.reduce((x,r)=>x+r[id].strokes,0)/a.length;
    const worst=k=>Math.max(...a.map(r=>r[k].pct));
    console.log(w,a.length,avg('full'),avg('fast'),worst('delta'),worst('control'));
    assert(a.length>15&&avg('fast')<avg('full')&&worst('delta')<.2&&worst('control')===0);
   }
   await p.close()
  }
  assert.deepEqual(errors,[]);
  if(out&&results.length)fs.writeFileSync(path.join(out,'ice.json'),JSON.stringify(results))
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
