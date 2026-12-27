'use strict';
// Сравниваем собственно холст площадки в одном браузере с эталонами,
// не включая меню новой ревизии и независимые от холста элементы табло.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const fixed=process.argv.includes('--software');
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true,
  args:fixed?['--use-angle=swiftshader','--disable-gpu-rasterization']:[]});
 async function reference(build,profile){
  const page=await browser.newPage({offline:true,viewport:{width:360,height:674},isMobile:true,hasTouch:true,deviceScaleFactor:3});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  try{
   await page.addInitScript(()=>{
    window.requestAnimationFrame=f=>window.gameFrame=f;
    let seed=365;
    Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
   });
   const file=path.resolve(__dirname,'..','Led_Rev_'+build+'.html');
   await page.goto(pathToFileURL(file).href);
   const report=await page.evaluate(async profile=>{
    const g=Rink,s=g.state,v=g.view;v.muted=true;
    g.quality.set(profile);g.controls.device('touch');g.profiles.switchTo(true);
    Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16,marker:'always'});
    g.ui.startGame('match',false,5,null,{rulesetId:'simple',clubs:['aurora','wolves'],periods:3,length:2});
    v.playRate=.75;g.camera.updateCam(1);
    const images=[],captures=[],paint=g.camera.render;
    g.camera.render=()=>{};
    for(let i=0;i<=780;i++){
     window.gameFrame(i*1000/60);
     if(![0,60,130,135,166,224,300,410,519,606,701,780].includes(i))continue;
     paint();
     const canvas=v.can,rgba=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
     const digest=await crypto.subtle.digest('SHA-256',rgba);
     captures.push(canvas.toDataURL());
     images.push([s.tick,s.phase,s.time,s.p.x,s.p.y,Array.from(new Uint8Array(digest)).join('.')])
    }
    const r=g.renderer.stats;
    return {images,captures,size:[v.can.width,v.can.height],renderer:r.path,transfer:r.transfer,compact:r.compactModels||0}
   },profile);
   if(process.env.LED_SHOTS&&report.captures.length)require('node:fs').writeFileSync(path.join(process.env.LED_SHOTS,'alpha-'+build+'-'+profile+'.png'),Buffer.from(report.captures[0].split(',')[1],'base64'));
   assert.deepEqual(errors,[]);
   assert.equal(report.images.length,12);assert.ok(new Set(report.images.map(i=>i.at(-1))).size>5);
   return report
  }finally{await page.close()}
 }
 try{
  for(const [profile,ref] of [['120','05.06f'],['60','05.06f'],['full','05.06f']]){
   const a=await reference(ref,profile),b=await reference(process.argv.includes('--repeat')?ref:'06.02',profile);
   assert.deepEqual(a.size,b.size);assert.equal(a.renderer,b.renderer);
   assert.equal(a.transfer,b.transfer);assert.equal(a.compact,b.compact);
   let max=0,changed=0,worst=0,exact=0;
   for(const [i,pic] of a.images.entries()){
    assert.deepEqual(b.images[i].slice(0,5),pic.slice(0,5),profile+' кадр '+i);
    if(b.images[i].at(-1)===pic.at(-1)){exact++;continue}
    const [left,right]=await Promise.all([a,b].map(x=>
     require('sharp')(Buffer.from(x.captures[i].split(',')[1],'base64')).ensureAlpha().raw().toBuffer()));
    let n=0;
    for(let j=0;j<left.length;j+=4){
     let d=0;
     for(let k=j;k<j+4;k++)d=Math.max(d,Math.abs(left[k]-right[k]));
     if(d)n++;
     max=Math.max(max,d)
    }
    changed+=n;worst=Math.max(worst,n)
   }
   console.log(JSON.stringify({profile,ref,size:b.size,frames:b.images.length,renderer:b.renderer,transfer:b.transfer,compact:b.compact,exact,max,changed,worst}));
   // При повторном запуске даже на эталоне аппаратное сглаживание даёт
   // небольшую вариацию отдельных пикселей. Строгий режим проверяет все байты.
   if(fixed)assert.equal(exact,b.images.length);
   else assert.ok(max<=10&&worst<=b.size[0]*b.size[1]*.0002)
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
