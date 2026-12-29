// Синтетическая траектория для отрисовки. Сравнение стоимости работы, не измерение частоты экрана.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const versions=(process.env.LED_BUILDS||'05.06f,06.10,07.01').split(',');
const rows=[
 [1280,720,1,false,'120',5,true],[375,690,2,true,'120',5,false],
 [360,674,3,true,'60',5,true],[1920,1080,1,false,'120',3,false],
 [690,375,2,true,'60',3,false],[1280,720,1.25,false,'120',5,false],
 [375,690,2,true,'120',3,true],[1366,768,1,false,'60',5,true]
];
const frames=Number(process.env.LED_FRAMES||48);
const make=async (browser,rev,row,mode,round)=>{
 const [width,height,deviceScaleFactor,mobile,quality,n,side]=rows[row];
 const p=await browser.newPage({offline:true,viewport:{width,height},deviceScaleFactor,isMobile:mobile,hasTouch:mobile}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f;let seed=702;
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
  await p.goto(pathToFileURL(path.resolve('Led_Rev_'+rev+'.html')).href);
  const x=await p.evaluate(({quality,n,side,mobile,mode,frames,rev})=>{
   const g=Rink,s=g.state,v=g.view;v.muted=true;
   g.controls.device(mobile?'touch':'keyboard');g.quality.set(quality);
   g.crowd?.set(mode);g.tape?.set(false);
   g.profiles.switchTo(side);g.profiles.reset();g.profiles.preset(1);
   g.ui.startGame('match',false,n,null,{rulesetId:n===3?'simple':'khl',periods:3,length:2,clubs:['aurora','wolves']});
   v.playRate=.75;g.match.resetRound(0,'start');s.draw.done=true;s.phase='live';s.age=4;s.tick++;
   s.p.holder=null;s.p.last=null;s.p.z=0;
   const start=s.men.map(m=>[m.x,m.y]);const points=[],times=[],submit=[],visible=[];
   for(let i=-16;i<frames;i++){
    const u=Math.max(i,0)/frames*3,k=Math.min(2,Math.floor(u)),f=u-k;
    // От борта вверх, разворот и перевод на другой край.
    const bx=k===0?-223:k===1?-178-45*Math.cos(Math.PI*f):-133+351*f;
    const by=k===0?790-355*f:k===1?435-45*Math.sin(Math.PI*f):435+105*f;
    s.p.x=bx;s.p.y=by;s.p.vx=k===2?350:0;s.p.vy=k===0?-350:0;
    for(let j=0;j<s.men.length;j++){
     const m=s.men[j];m.x=j?start[j][0]+24*Math.sin(u+j):k===2?-125:bx+8;
     m.y=j?start[j][1]+(by-600)*.33:k===2?460:by+15;
     if(m.stick){m.stick.x=m.x+4;m.stick.y=m.y+(m.t?12:-12)}
    }
    const a=performance.now();g.camera.updateCam(i===-16?1:1/60);
    g.ui.showHUD();g.camera.render();const b=performance.now();
    v.c.getImageData(0,0,1,1);const c=performance.now();
    if(i<0)continue;
    times.push(c-a);submit.push(b-a);
    if(i%10===0)points.push([s.p.x,s.p.y,...s.men.flatMap(m=>[m.x,m.y])]);
    visible.push(g.renderer.stats.models)
   }
   const q=a=>{a.sort((x,y)=>x-y);return [.5,.95,.99,1].map(f=>+a[Math.max(0,Math.ceil(a.length*f)-1)].toFixed(2))};
   return {canvas:[v.can.width,v.can.height],renderer:g.renderer.label,clubs:s.clubs.map(c=>c.id),
    mode:g.crowd?.mode()||'off',camera:[g.profiles.key(),g.profiles.current().zoom],ms:q(times),commands:q(submit),
    models:q(visible),points,revision:document.querySelector('.revision')?.textContent||document.title}
  },{quality,n,side,mobile,mode,frames,rev});
  assert.deepEqual(errors,[]);assert.ok(x.revision.includes(rev.toUpperCase())||x.revision.includes(rev));
  assert.equal(x.mode,mode);assert.ok(x.ms[0]>0);assert.ok(x.models[0]>0);
  const {points,...stats}=x;
  const fingerprint=require('node:crypto').createHash('sha256').update(JSON.stringify(points)).digest('hex').slice(0,12);
  return {rev,row,round,device:mobile?'mobile viewport':'desktop viewport',css:[width,height],scale:deviceScaleFactor,quality,n,frames,fingerprint,...stats}
 }finally{await p.close()}
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-rasterization','--mute-audio']});
 try{
  const variants=process.argv.includes('--crowd');
  for(const row of (variants?[1,2]:rows.map((_,i)=>i))){
   let ref;
   for(let k=0;k<Number(process.env.LED_ROUNDS||2);k++){
    const jobs=variants?['off','static','dynamic'].map(mode=>['07.02',mode]):versions.map(rev=>[rev,'off']);
    for(const [rev,mode]of ((row+k)%2?jobs.reverse():jobs)){
     const z=await make(browser,rev,row,mode,k);
     const sig=[z.clubs,z.canvas,z.camera,z.fingerprint];ref??=sig;assert.deepEqual(sig,ref);
     console.log(JSON.stringify(z))
    }
   }
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
