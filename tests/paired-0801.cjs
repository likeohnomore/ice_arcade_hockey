// Paired render-only timing, no readback. Run separately from the interactive FPS test.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 const result={chrome:browser.version(),samples:[]},errors=[];
 try{
  for(const [w,h,n,quality,side] of [[376,739,5,'120',false],[376,739,3,'120',false],[376,739,5,'120',true],[739,376,5,'120',false],[360,674,5,'60',true]]){
   const p=await browser.newPage({isMobile:true,hasTouch:true,locale:'en-US',viewport:{width:w,height:h},deviceScaleFactor:3});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.cb=f;let seed=70305;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
   await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
   const fields=await p.evaluate(({n,quality,side})=>{
    const gl=document.createElement('canvas').getContext('webgl2');
    const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);gl.getExtension('WEBGL_lose_context')?.loseContext();
    const g=Rink,r=g.renderer,v=g.view,s=g.state;v.muted=true;
    g.quality.set(quality);g.controls.device('touch');g.crowd.set(quality==='60'?'off':'static');
    if(side)g.profiles.testView();else {g.profiles.switchTo(false);g.profiles.reset();g.profiles.preset(1)}
    g.ui.testMatch(n);v.playRate=.75;
    g.main.perf={measuring:true,models:0,visible:0,composite:0,graphicsChanged(){},gpuLost(){},bufferEvent(){}};
    let frame=0;const pairs=[];
    function render(b){
     r.setRig(b);const a=performance.now();g.camera.render();const dt=performance.now()-a;
     const t=r.stats;
     if(r.rigError||t.path!=='webgl2'||t.transfer!=='bitmap'||!!t.parts!==b)throw Error('Rendering path '+r.label);
     return [dt,t.geometryMs,t.submitMs,t.uploadBytes,t.drawCalls,t.triangles,t.atlasPixels,t.webglModels,t.newTemplates]
    }
    while(pairs.length<420&&frame<2000){
     g.match.tick();g.match.tick();g.camera.updateCam(1/60);
     if(s.phase!=='live'){frame++;continue}
     const b=frame++%2===0;
     const a=render(b),c=render(!b);
     if(a[7]!==c[7])throw Error('Model count mismatch');
     if(frame>200)pairs.push(b?[c,a]:[a,c])
    }
    function summary(slot){
     const rows=pairs.map(a=>a[slot]);
     const stats=k=>{
      const a=rows.map(r=>r[k]).sort((a,b)=>a-b);
      return {mean:a.reduce((x,y)=>x+y,0)/a.length,p50:a[Math.floor(a.length/2)],p95:a[Math.ceil(.95*a.length)-1]}
     };
     return Object.fromEntries(['draw','geometry','submit','bytes','calls','triangles','atlas','models','created'].map((name,k)=>[name,stats(k)]))
    }
    return {gpu,n,quality,side,size:[v.can.width,v.can.height],count:pairs.length,js:summary(0),rig:summary(1),wins:pairs.filter(p=>p[1][0]<p[0][0]).length,pairs}
   },{n,quality,side});
   assert.ok(!/swiftshader|basic render|llvmpipe/i.test(fields.gpu));assert.equal(fields.count,420);
   const {js,rig}=fields;
   console.log(n,quality,side,fields.size,...['draw','geometry','submit','bytes','calls','atlas'].map(k=>[k,...[js,rig].map(s=>+s[k].mean.toFixed(3))]),fields.wins);
   result.samples.push(fields);await p.close();
  }
  assert.deepEqual(errors,[]);
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result))
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
