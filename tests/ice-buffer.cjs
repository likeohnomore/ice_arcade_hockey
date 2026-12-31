// Compare incremental uploads with the exact queue of visible strokes.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:674},deviceScaleFactor:3,locale:'ru-RU',serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.cb=f});
  await p.goto(url+'?quality=120&lang=ru',{timeout:85000});
  const result=await p.evaluate(()=>{
   const g=Rink,s=g.state,v=g.view,r=g.stadium;
   g.quality.set('120');g.crowd.set('static');v.muted=true;g.ui.testMatch(5);
   const fields={frames:0,added:0,total:0,peak:0,uploads:0,snow:0,stale:0,checkpoints:0};
   let previous=null;
   const check=(test,why)=>{if(!test)throw Error(why)};
   function render(){
    g.camera.updateCam(.033);
    const before=s.marks.length;
    g.camera.render();
    check(!r.error&&r.active?.effects,g.renderer.label+' '+r.error);
    check(g.renderer.stats.transfer==='shared','transfer');
    check(before===s.marks.length,'mutated');
    return {...r.stats}
   }
   for(let i=0;i<2000;i++){
    g.match.tick();
    if(i%4||s.phase!=='live')continue;
    const a=render(),marks=s.marks,n=marks.length;
    const index=previous?marks.lastIndexOf(previous):-1;
    const count=n-index-1;
    check(a.added===count&&a.trackBytes===count*24&&a.tracks===n,'queue '+JSON.stringify([i,a,n,count]));
    previous=marks.at(-1);
    fields.frames++;fields.added+=count;fields.total+=n;fields.uploads+=a.trackBytes;
    fields.snow+=a.dust;fields.peak=Math.max(fields.peak,n);
    if(!(fields.frames%42)){
     const q=render();check(q.added===0,'repeat');fields.checkpoints++
    }
   }
   check(fields.peak===540&&fields.added>650&&fields.snow>0,'tail '+JSON.stringify(fields));
   g.scene.setFinish('clean');check(render().tracks===0,'clean');
   g.scene.setFinish('tracks');check(render().added===s.marks.length,'restored');
   g.quality.set('60');check(render().tracks===0,'low');
   g.quality.set('120');g.ui.testMatch(3);check(render().tracks===0,'new match');
   g.scene.setFinish('full');g.camera.render();
   check(r.stats.atlasUploads===0,'atlas');
   return fields
  });
  assert.deepEqual(errors,[]);console.log(result);
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2))
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
