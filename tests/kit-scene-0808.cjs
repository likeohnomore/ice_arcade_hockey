// Both kits of every club, the same view at the initial faceoff.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 try{
  const p=await b.newPage({viewport:{width:1024,height:576},locale:'ru-RU',serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.cb=f});
  await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  const result=await p.evaluate(()=>{
   const g=Rink,v=g.view,s=g.state;v.muted=true;g.quality.set('120');g.crowd.set('static');
   g.profiles.switchTo(false);g.profiles.preset(3);g.ui.testMatch(5);g.camera.updateCam(1);
   const cv=document.createElement('canvas'),c=cv.getContext('2d',{willReadFrequently:true});
   cv.width=v.can.width;cv.height=v.can.height;
   function picture(mode){
    g.stadium.set(mode);g.camera.render();
    if(g.stadium.error||g.renderer.stats.webglModels!==13)throw Error(g.stadium.error||'missing players');
    if(g.stadium.active)c.drawImage(document.getElementById('iceWorld'),0,0);
    c.drawImage(v.can,0,0);return c.getImageData(0,0,cv.width,cv.height).data
   }
   const rows=[];
   for(const club of g.rosters.clubs)for(const id of [0,1]){
    s.uniform={host:0,sets:[g.kits.get(club,id),g.kits.get(club,1-id)]};
    const a=picture('arena'),q=picture('unified'),t=picture('effects');
    let big=0,total=0;
    for(let i=0;i<a.length;i+=4){
     const delta=Math.max(Math.abs(a[i]-q[i]),Math.abs(a[i+1]-q[i+1]),Math.abs(a[i+2]-q[i+2]));
     if(delta>20)big++;total+=delta
    }
    const error=g.stadium.active.gl.getError();
    if(error||g.renderer.stats.transfer!=='shared'||t.length!==a.length)throw Error('GL '+error);
    rows.push({club:club.id,id,big,mean:total*4/a.length})
   }
   return rows
  });
  assert.equal(result.length,64);assert.deepEqual(errors,[]);
  console.log('Kits:',result.length,'largest mean',Math.max(...result.map(r=>r.mean)),'largest count >20',Math.max(...result.map(r=>r.big)));
  assert(result.every(r=>r.mean<.25&&r.big<200));
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2))
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
