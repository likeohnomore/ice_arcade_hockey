'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 const errors=[];
 try{
  for(const [w,h] of [[375,690],[1280,800],[640,360],[320,568],[390,844],[1024,740],[844,390]]){
   const touch=w<1000,p=await browser.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
   p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(7500);
   await p.goto(pathToFileURL(path.resolve(__dirname,'index.html')).href);
   await p.evaluate(()=>window.ready);
   await p.waitForFunction(()=>ready===true);
   await p.evaluate(()=>{if(!paused)play();jump(.1)});
   assert.equal(await p.locator('#club option').count(),32);
   assert.equal(await p.evaluate(()=>movie.getAttribute('src')),null);
   async function fit(){
    const report=await p.evaluate(()=>{
     const bad=[];
     for(const el of document.querySelectorAll('button,select,input,a')){
      const r=el.getBoundingClientRect();
      if(r.width&&r.height&&(r.left<-1||r.top<-1||r.bottom>innerHeight+1||r.right>innerWidth+1))bad.push([el.id||el.tagName,r.left,r.top,r.right,r.bottom])
     }
     return bad
    });
    assert.deepEqual(report,[])
   }
   await fit();
   const snap=async key=>{if(process.argv[2])await p.screenshot({path:path.resolve(process.argv[2],'ledLab-'+w+key+'.png')})};
   await snap('start');
   await p.selectOption('#club','wolves');await p.selectOption('#camera','close');await p.evaluate(()=>jump(3.82));
   await snap('solo');
   if(w===375)await p.evaluate(()=>{
    for(const [id]of clubs){pick.value=id;team();redraw()}
    pick.value='wolves';team();redraw()
   });
   await p.click('#mp4');await p.waitForFunction(()=>movie.readyState>=2&&!movie.seeking);
   assert.equal(await p.evaluate(()=>movie.paused&&Math.abs(movie.currentTime-3.82)<.08),true);
   await fit();await snap('mp4');
   await p.click('#play');await p.waitForFunction(()=>movie.currentTime>4);
   await p.click('#play');await p.click('#anim');
   assert.equal(await p.locator('#club').inputValue(),'wolves');
   assert.equal(await p.locator('#camera').inputValue(),'close');
   await p.click('#again');assert.equal(await p.locator('#seek').inputValue(),'0');
   await p.click('#expand');await p.waitForFunction(()=>document.querySelector('main').classList.contains('full'));await p.click('#expand');
   await p.waitForFunction(()=>!document.querySelector('main').classList.contains('full'));
   console.log(w,h,'OK');await p.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
