'use strict';
// Chrome, deterministic touch viewport. Measure DOM writes on a fixed timeline.
// Renderer excluded in this probe. It does NOT measure device FPS.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try {
 for(const version of process.argv.length>2?process.argv.slice(2):['05.06f','06.01a','06.01b']){
 const p=await b.newPage({viewport:{width:360,height:658},deviceScaleFactor:3,hasTouch:true,isMobile:true});
 p.on('pageerror',err=>console.error(err));
 await p.addInitScript(()=>{window.requestAnimationFrame=fn=>{window.step=fn;return 1}});
 await p.goto(pathToFileURL(path.resolve('Led_Rev_'+version+'.html')).href);
 const stats=await p.evaluate(()=>{
  const g=Rink,s=g.state,v=g.view;g.controls.device('touch');v.muted=true;
  g.quality.set('120');g.camera.render=()=>{};
  g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['aurora','wolves']});
  v.playRate=.75;const observer=new MutationObserver(()=>{});
  for(const id of ['hud','pad'])observer.observe(document.getElementById(id),{subtree:true,attributes:true,childList:true});
  const buckets={};let timing=[],stepCount=0;
  for(let i=0;i<720;i++){
   const start=performance.now();window.step(i*1000/60);timing.push(performance.now()-start);
   const writes=observer.takeRecords(),k=s.phase;
   const q=buckets[k]??={frames:0,writes:0,hidden:0};
   q.frames++;q.writes+=writes.length;q.hidden+=writes.filter(e=>e.attributeName==='hidden').length;
   if(s.phase==='live')stepCount++
  }
  return {buckets,stepCount,score:s.score,age:s.age,ms:Math.round(timing.reduce((a,b)=>a+b,0))}
 });
 console.log(version,JSON.stringify(stats));assert(stats.stepCount>0);await p.close()
 }
 }finally{await b.close()}
})()
