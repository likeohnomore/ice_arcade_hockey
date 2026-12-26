'use strict';
// Approximation only. Encodes the canvas in memory, without audio, OS and HUD layers.
// The result describes this browser, not the phone's screen recorder.
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try {
 for(const [rev,encode,cap] of [['05.06f',true,false],['06.01a',true,false],['06.01b',true,false],['06.01b',true,true],['06.01b',false,false]]){
  const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:658},deviceScaleFactor:3});
  const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(pathToFileURL(path.resolve('Led_Rev_'+rev+'.html')).href);
  await p.waitForTimeout(1200);
  const out=await p.evaluate(async({encode,cap})=>{
   const g=Rink,v=g.view,s=g.state;
   g.controls.device('touch');v.muted=true;g.quality.set('120');g.quality.setCap?.(cap);
   g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:2,clubs:['comets','wolves']});v.playRate=.75;
   const stream=encode?v.can.captureStream(60):null;
   const recorder=encode?new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:3500000}):null;
   let bytes=0;
   if(recorder){recorder.ondataavailable=ev=>bytes+=ev.data.size;recorder.start(1000)}
   let started=performance.now(),samples=[],prev=0;
   const render=g.camera.render;
   g.camera.render=()=>{
    const now=performance.now();
    if(s.phase==='live'){
     if(prev)samples.push(now-prev);
     prev=now
    }else prev=0;
    render()
   };
   await new Promise(done=>setTimeout(done,11500));
   g.camera.render=render;
   const ms=performance.now()-started;
   if(recorder){await new Promise(r=>{recorder.onstop=r;recorder.stop()});stream.getTracks().forEach(x=>x.stop())}
   const sum=samples.reduce((x,y)=>x+y,0);samples.sort((a,b)=>a-b);
   return {ms:Math.round(ms),active:Math.round(sum),count:samples.length,drawsPerSec:+(samples.length*1000/sum).toFixed(1),p95:Math.round(samples[Math.ceil(.95*samples.length)-1]),over25:samples.filter(x=>x>25).length,renderer:g.renderer.label,canvas:[v.can.width,v.can.height],bytes}
  },{encode,cap});
  console.log(JSON.stringify({rev,encode,cap,...out,errors}));
  await p.close()
 }
 }finally{await b.close()}
})()
