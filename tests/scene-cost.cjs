// Count commands on identical poses. Do not treat API calls as frame times.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:674},deviceScaleFactor:3,locale:'ru-RU',serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.cb=f;let seed=823;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
  await p.goto(url);
  const runs=await p.evaluate(()=>{
   const g=Rink,s=g.state,v=g.view,c=v.c,r=g.renderer;
   v.muted=true;g.quality.set('120');g.crowd.set('static');g.controls.device('touch');
   g.profiles.switchTo(true);g.profiles.reset();g.profiles.preset(1);g.ui.testMatch(5);v.playRate=.75;
   let ops=0;
   for(const name of ['fill','stroke','fillRect','fillText','drawImage','strokeText']){
    const fn=c[name];c[name]=function(...args){ops++;return fn.apply(this,args)}
   }
   const rows=[];
   for(let i=0;i<1000;i++){
    g.match.tick();if(i%2===0)g.camera.updateCam(1/60);
    if(i<220||i%12||s.phase!=='live')continue;
    const row={tick:s.tick,marks:s.marks.length};
    for(const mode of ['classic','arena','unified','effects']){
     ops=0;
     const a=g.stadium.stats,uploads=a.atlasUploads;
     g.stadium.set(mode);g.camera.render();
     if(g.stadium.error||r.stats.path!=='webgl2'||!r.stats.parts)throw Error('wrong renderer '+g.stadium.error);
     const on=!!g.stadium.active;
     row[mode]={canvas:ops,glArena:on?a.calls:0,glModels:r.stats.drawCalls,transfer:r.stats.transfer,atlasUploads:a.atlasUploads-uploads,
      trackBytes:on?a.trackBytes:0,triangles:r.stats.triangles,models:r.stats.webglModels};
    }
    rows.push(row)
   }
   return rows
  });
  assert.equal(runs.length,65);assert.deepEqual(errors,[]);
  for(const name of ['classic','arena','unified','effects']){
   for(const run of runs){
    assert.equal(run[name].triangles,run.classic.triangles);assert.equal(run[name].models,run.classic.models);
    assert.equal(run[name].atlasUploads,name==='arena'?1:0);
    assert.equal(run[name].transfer,name==='arena'?'atlas':name==='classic'?'bitmap':'shared')
   }
   console.log(name,...['canvas','glArena','glModels','trackBytes'].map(k=>+(runs.reduce((a,r)=>a+r[name][k],0)/runs.length).toFixed(2)))
  }
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(runs))
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
