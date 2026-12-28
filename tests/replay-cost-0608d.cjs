// Отдельный замер записи 5×5 в Chrome без стоимости отрисовки или вычисления матча.
'use strict';
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'},headless:true});
 try{
  const p=await browser.newPage({viewport:{width:375,height:690},isMobile:true,hasTouch:true});
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f});
  await p.goto(pathToFileURL(path.resolve(__dirname,'../Led_Rev_06.08d.html')).href);
  const cdp=await p.context().newCDPSession(p);
  for(const rate of [1,4]){
   await cdp.send('Emulation.setCPUThrottlingRate',{rate});
   const result=await p.evaluate(()=>{
    const g=Rink,s=g.state;
    g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['bears','wolves']});
    s.draw.done=true;s.phase='live';s.age=4;s.tick++;
    g.tape.set(true);
    function run(){
     const start=performance.now();
     for(let i=0;i<12000;i++){
      s.tick++;s.age+=g.dt;
      s.p.x=i%80;s.p.y=i%250;
      g.tape.record()
     }
     return (performance.now()-start)/100
    }
    run();run();
    const ms=Array.from({length:9},run).sort((a,b)=>a-b);
    if(g.tape.count!==192||g.tape.bytes!==472320)throw Error('ring size');
    return {players:s.men.length+s.keepers.length,bytes:g.tape.bytes,medianMsPer120:ms[4],maxMsPer120:ms[8]}
   });
   console.log('Chrome CPU ×'+rate,result)
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
