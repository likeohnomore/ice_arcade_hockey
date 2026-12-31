// node tests/rig-0801.cjs [outDir] — Chrome, Playwright. Isolated local game.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const args=['--enable-gpu','--mute-audio'];
if(process.env.SOFT)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args});
 const errors=[],results=[];
 try{
  for(const test of ['kits','show','match','noMulti','fallback']){
   const p=await browser.newPage({viewport:test==='match'?{width:376,height:739}:{width:1024,height:576},deviceScaleFactor:test==='match'?3:1,locale:'ru-RU',hasTouch:test==='match',isMobile:test==='match'});
   p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(test=>{
    let seed=801;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    window.requestAnimationFrame=f=>window.cb=f;
    // Pin 2D composition for pixel readback. Chrome can otherwise switch
    // Canvas backends between two reads of an identical WebGL frame.
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,opts){
     return get.call(this,k,k==='2d'?{...opts,willReadFrequently:true}:opts)
    };
    if(test==='noMulti'){
     const ext=WebGL2RenderingContext.prototype.getExtension;
     WebGL2RenderingContext.prototype.getExtension=function(k){return k==='WEBGL_multi_draw'?null:ext.call(this,k)}
    }
   },test);
   await p.goto(url);await p.evaluate(()=>document.fonts.ready);
   const report=await p.evaluate(test=>{
    const g=Rink,v=g.view,s=g.state,r=g.renderer;
    v.muted=true;g.quality.set('120');g.crowd.set('off');
    g.profiles.switchTo(false);g.profiles.reset();g.profiles.preset(1);
    const seen={},samples=[],pictures={},kits=new Set();
    function check(ok,msg){if(!ok)throw Error(test+' '+msg)}
    const raw=r.start;
    r.start=m=>{const key=m.performer!==undefined?'cast':m.referee?'ref':m.keeper?'keeper':'player';seen[key]=(seen[key]||0)+1;raw(m)};
    function pair(label,render,save){
     const paint=b=>{
      r.setRig(b);render();
      check(!r.rigError&&r.stats.path==='webgl2'&&(b?r.stats.parts>0:!r.stats.parts),label+' '+JSON.stringify(r.stats)+' '+r.rigError);
      return v.c.getImageData(0,0,v.can.width,v.can.height).data
     };
     if(test!=='show')g.camera.updateCam(1);
     // Warm the atlas before comparing equal poses. Do not advance the clock.
     r.setRig(false);render();
     const a=paint(false),b=paint(true);let n=0,large=0,max=0,sum=0;
     for(let i=0;i<a.length;i+=4){
      const diff=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
      if(diff)n++;if(diff>20)large++;sum+=diff;max=Math.max(max,diff)
     }
     const pct=large*400/a.length;
     samples.push({label,n,large,max,pct,mean:sum*4/a.length,parts:r.stats.parts,templates:r.stats.templates,batches:r.stats.batches,calls:r.stats.drawCalls});
     if(save)pictures[label]=v.can.toDataURL('image/png').split(',')[1];
     check(pct<.1&&sum*4/a.length<.2,label+' '+JSON.stringify(samples.at(-1)))
    }
    if(test==='show'){
     for(const [club,index] of [[g.rosters.clubs[0],0],[g.rosters.clubs[1],1]]){
      const show=g.iceShow,k=show.uniform=g.kits.get(club,index);show.palette=[k.trim,0xffcf53,0xfffae7,k.trim,k.paper,0xf5a534,0xffdf77,k.main];
      for(const beat of [9,16,24,32,38]){
       const f={...g.camera.centerLens(),worldX:0,worldY:100,cx:960,cy:670,k:36,iceShow:true,replay:true,mask:false,crowd:'off',age:beat/2,beat,fade:0,cheering:0,markerMode:'off'};
       const cast=show.set(beat,false);
       check(cast.men.length===5,'cast');
       pair('show-'+index+'-'+beat,()=>g.camera.replayFrame(f,cast),beat===16)
      }
     }
     check(seen.cast>0,'dance');
    }else{
     if(test==='fallback')g.createRig=()=>{throw Error('test-init')};
     g.ui.testMatch(5);
     const render=()=>g.camera.render();
     if(test==='fallback'){
      render();check(r.rigError==='test-init'&&r.stats.path==='webgl2'&&r.stats.webglModels>0,'fallback '+r.label);
      return {test,reason:r.rigError,seen}
     }
     if(test==='kits'){
      g.profiles.preset(3);
      for(const club of g.rosters.clubs){
       const sets=[g.kits.get(club,0),g.kits.get(club,1)];
       check(sets[0].main!==sets[1].main,'home/away');
       for(let i=0;i<2;i++){
        s.uniform={host:0,sets:i?[sets[1],sets[0]]:sets};
        kits.add(club.id+'-'+i);pair(club.id+'-'+i,render,club.id==='bears'&&i===0)
       }
      }
      check(kits.size===64&&seen.keeper&&seen.player&&seen.ref,'missing roles');
     }else{
      let age=0;
      const n=test==='match'?24:4;
      for(let j=0;j<n;j++){
       if(j===12){g.ui.testMatch(3);age=0}
       if(j===6||j===18)g.quality.set('60');
       if(j===12)g.quality.set('120');
       const t=80+(j%12)*82;
       while(age<t){g.match.tick();age++}
       g.profiles.switchTo(!!(j%2));g.profiles.reset();g.profiles.preset(j%3);
       pair(test+'-'+j,render,[2,11,15].includes(j))
      }
      if(test==='noMulti')check(r.stats.rigCalls>1,'multi disabled')
     }
    }
    return {test,seen,kitCount:kits.size,samples,pictures}
   },test);
   for(const [name,b64] of Object.entries(report.pictures||{}))if(out)fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(b64,'base64'));
   delete report.pictures;results.push(report);
   console.log(test,report.samples?.length||report.reason,report.seen,'max %',Math.max(0,...(report.samples||[]).map(r=>r.pct)));
   await p.close()
  }
  assert.deepEqual(errors,[]);
  if(out)fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify(results,null,2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
