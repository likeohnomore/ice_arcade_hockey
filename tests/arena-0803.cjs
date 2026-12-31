// Functional and Canvas command comparison, not a phone FPS benchmark.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const out=process.argv[2];if(out)fs.mkdirSync(out,{recursive:true});
const url=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const args=['--enable-gpu','--mute-audio'];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args});
 const errors=[],results=[];
 try{
  for(const [w,h,n,quality,side,crowd,preset] of [
   [360,674,5,'120',true,'static',1],[375,690,5,'120',true,'static',1],
   [674,360,5,'120',true,'dynamic',1],[375,690,3,'120',true,'off',1],
   [375,690,5,'120',false,'static',2],[640,360,5,'full',false,'static',3],
   [360,674,5,'60',true,'off',1],[360,674,5,'120',true,'static',4]
  ]){
   const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:w,height:h},deviceScaleFactor:3,locale:'ru-RU',serviceWorkers:'block'});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{
    window.requestAnimationFrame=f=>window.cb=f;
    let seed=823;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,opts){return get.call(this,k,k==='2d'?{...opts,willReadFrequently:true}:opts)};
   });
   await p.goto(url);
   const report=await p.evaluate(({n,quality,side,crowd,preset})=>{
    const g=Rink,s=g.state,v=g.view,c=v.c,r=g.renderer;
    v.muted=true;g.quality.set(quality);g.crowd.set(crowd);g.controls.device('touch');
    g.profiles.switchTo(side);g.profiles.reset();if(preset===4)g.profiles.testView();else g.profiles.preset(preset);
    g.ui.testMatch(n);v.playRate=.75;
    const columns=['fill','stroke','fillRect','fillText','drawImage','lineTo','moveTo','arc','clip'],counts={},rows=[],pics={};
    for(const key of columns){
     const f=c[key];c[key]=function(...args){counts[key]++;return f.apply(this,args)}
    }
    function render(id){
     g.scene.setArena(id);for(const k of columns)counts[k]=0;
     g.camera.render();
     if(!r.stats.parts||r.stats.path!=='webgl2')throw Error('wrong renderer '+r.label);
     const ops=counts.fill+counts.stroke+counts.fillRect+counts.fillText+counts.drawImage;
     return {ops,...counts,models:r.stats.webglModels,triangles:r.stats.triangles,bytes:r.stats.uploadBytes}
    }
    function pixels(){return c.getImageData(0,0,v.can.width,v.can.height).data}
    let maxPct=-1,coldAA=null;
    for(let i=0;i<1000;i++){
     g.match.tick();if(i%2===0)g.camera.updateCam(1/60);
     if(i<220||i%12!==0||s.phase!=='live')continue;
     const state=JSON.stringify([s.tick,s.score,s.p.x,s.p.y,s.men.map(m=>[m.x,m.y]),s.marks.length]);
     if(!rows.length){
      // Check for a cold renderer effect independently of our A/B runs.
      render('classic');const cold=pixels();render('classic');const warm=pixels();
      coldAA=0;
      for(let j=0;j<cold.length;j+=4){
       if(Math.max(Math.abs(cold[j]-warm[j]),Math.abs(cold[j+1]-warm[j+1]),Math.abs(cold[j+2]-warm[j+2]))>20)coldAA++
      }
     }
     const classic=render('classic'),snap=rows.length%4===0,old=snap?pixels():null;
     const boards=render('boards'),ice=render('ice'),batch=render('batch');
     const row={tick:s.tick,marks:s.marks.length,classic,boards,ice,batch};
     for(const q of [boards,ice,batch]){
      if(q.bytes!==classic.bytes||q.models!==classic.models||q.triangles!==classic.triangles)throw Error('model mismatch')
     }
     if(snap){
      const next=pixels();let changed=0,large=0,max=0,sum=0;
      for(let j=0;j<next.length;j+=4){
       const d=Math.max(Math.abs(old[j]-next[j]),Math.abs(old[j+1]-next[j+1]),Math.abs(old[j+2]-next[j+2]));
       if(d)changed++;if(d>20)large++;sum+=d;max=Math.max(max,d)
      }
      const pct=large*400/next.length;
      row.diff={changed,large,pct,max,mean:sum*4/next.length};
      if(pct>maxPct){maxPct=pct;pics.batch=v.can.toDataURL().split(',')[1];render('classic');pics.classic=v.can.toDataURL().split(',')[1]}
     }
     if(state!==JSON.stringify([s.tick,s.score,s.p.x,s.p.y,s.men.map(m=>[m.x,m.y]),s.marks.length]))throw Error('state changed');
     rows.push(row)
    }
    return {size:[v.can.width,v.can.height],n,quality,side,crowd,preset,coldAA,pics,rows}
   },{n,quality,side,crowd,preset});
   if(out)for(const [k,v] of Object.entries(report.pics))fs.writeFileSync(path.join(out,'case'+results.length+'-'+k+'.png'),Buffer.from(v,'base64'));
   delete report.pics;
   const a=report.rows;assert(a.length>16);
   const metrics=['classic','boards','ice','batch'].map(k=>+(a.reduce((s,o)=>s+o[k].ops,0)/a.length).toFixed(2));
   const worst=Math.max(...a.map(o=>o.diff?.pct||0));
   console.log(report.size,n,quality,side,preset,a.length,metrics,'max %',worst.toFixed(3));
   results.push({...report,metrics,worst});
   await p.close()
  }
  if(out)fs.writeFileSync(path.join(out,'arena.json'),JSON.stringify(results));
  assert.deepEqual(errors,[]);
  for(const t of results){
   if(t.quality==='60'){assert.equal(t.worst,0);assert.equal(t.metrics[3],t.metrics[0])}
   else{assert(t.metrics[3]<t.metrics[0]);assert(t.worst<1.0)}
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
