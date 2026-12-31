// Test the real GL + overlay composition without stepping the match between paths.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.env.GAME_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-gpu','--mute-audio']});
 const errors=[],reports=[];
 try{
  for(const [w,h,n,lang] of [[360,674,5,'ru'],[742,375,3,'en']]){
   const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:w,height:h},deviceScaleFactor:3,locale:lang,serviceWorkers:'block'});
   p.on('pageerror',e=>errors.push(String(e)));
   p.on('console',m=>{if(/GL_INVALID|GL ERROR|INVALID_OPERATION|WebGL: .*error/i.test(m.text()))errors.push(m.text())});
   await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.cb=f;let seed=804;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
   await p.goto(url+'?quality=120&lang='+lang,{timeout:85000});
   const info=await p.evaluate(n=>{
    const g=Rink,s=g.state,v=g.view;v.muted=true;g.crowd.set('static');g.controls.device('touch');g.ui.testMatch(n);
    const mode=g.stadium.mode,rows=[];
    const capture=document.createElement('canvas'),ctx=capture.getContext('2d',{willReadFrequently:true});
    function render(id){
     g.stadium.set(id);g.camera.render();
     if(g.stadium.error||g.renderer.stats.path!=='webgl2'||!g.renderer.stats.parts)throw Error(id+' / '+g.stadium.error+' / '+g.renderer.label);
     const on=!!g.stadium.active;
     if(on!==(id!=='classic'))throw Error('Incorrect path '+id);
     capture.width=v.can.width;capture.height=v.can.height;
     if(on)ctx.drawImage(document.getElementById('iceWorld'),0,0);
     ctx.drawImage(v.can,0,0);
     return ctx.getImageData(0,0,capture.width,capture.height).data
    }
    function diff(a,b){
     let sum=0,large=0,very=0;
     for(let i=0;i<a.length;i+=4){
      const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
      sum+=d;if(d>20)large++;if(d>80)very++
     }
     return {mae:sum*4/a.length,over20:400*large/a.length,over80:400*very/a.length}
    }
    for(let i=0;i<=1050;i++){
     if(i)g.match.tick();if(i%2===0)g.camera.updateCam(i?1/60:1);
     if(![0,220,366,540,700,822,970,1040].includes(i))continue;
     if(i===540){g.profiles.switchTo(false);g.profiles.reset();g.profiles.preset(2)}
     if(i===700){g.crowd.set('off');g.profiles.preset(3)}
     if(i===822){g.profiles.switchTo(true);g.profiles.reset();g.crowd.set('dynamic')}
     if(i===970)g.quality.set('60');
     if(i===1040){g.quality.set('120');g.scene.setFinish('clean')}
     g.camera.updateCam(1);
     const prev=JSON.stringify([s.events,s.tick,s.score,s.p.x,s.p.y,s.men.map(m=>[m.x,m.y]),s.marks.length]);
     const classic=render('classic'),control=g.renderer.stats.triangles;
     const uploads=g.stadium.stats.atlasUploads;
     const actual=render(mode),r=g.renderer.stats,gl=g.stadium.active.gl;
     const error=gl.getError();if(error)throw Error('GL '+error);
     if(control!==r.triangles)throw Error('Model geometry changed');
     if(prev!==JSON.stringify([s.events,s.tick,s.score,s.p.x,s.p.y,s.men.map(m=>[m.x,m.y]),s.marks.length]))throw Error('Match changed');
     if(mode!=='arena'&&uploads!==g.stadium.stats.atlasUploads)throw Error('Unexpected atlas transfer');
     rows.push({tick:s.tick,crowd:g.crowd.mode(),side:g.profiles.side,quality:g.quality.active,models:r.webglModels,transfer:r.transfer,draws:g.stadium.stats.calls,...diff(classic,actual)})
    }
    g.ui.showHUD();
    return {mode,rows,stats:{...g.stadium.stats}}
   },n);
   reports.push({w,h,n,lang,...info});
   console.log(w,h,info.mode,info.rows.map(r=>[r.over20.toFixed(2),r.over80.toFixed(2)].join('/')).join(' '));
   if(out)await p.screenshot({path:path.join(out,'stage-'+w+'.jpg'),quality:94});
   for(const row of info.rows){assert(row.models>0);assert(row.mae<18&&row.over80<6,JSON.stringify(row))}
   await p.close()
  }
  assert.deepEqual(errors,[]);
  if(out)fs.writeFileSync(path.join(out,'stadium.json'),JSON.stringify(reports,null,2))
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
