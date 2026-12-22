// Реальные события ввода, оба ракурса и обе половины площадки.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 const url=process.argv[2];
 try{
  for(const [w,h,file] of [[390,844,'Led_Rev_04.02.html'],[844,390,'index.html'],[1280,720,'Led_Rev_04.02.html']]){
   const phone=w<1000,errors=[];
   const page=await browser.newPage({offline:!url,viewport:{width:w,height:h},hasTouch:phone,isMobile:phone});
   page.on('pageerror',err=>errors.push(err.message));
   await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.playFrame=f});
   await page.goto(url||pathToFileURL(path.resolve(__dirname,'..',file)).href);
   await page.evaluate(()=>window.playFrame(25));
   const click=async locator=>phone?locator.tap():locator.click();
   const action=async (id,key)=>phone?click(page.locator('#'+id)):page.keyboard.press(key);
   const frame=steps=>page.evaluate(n=>{
    const {state:s,camera,match,ui}=Rink;
    for(let j=0;j<n&&!s.airDrill.done;j++)match.tick();
    camera.updateCam(1);ui.showHUD();camera.render();
    const q=s.airDrill;
    return [q.index,q.started,q.done,q.result,s.p.z]
   },steps);
   await click(page.locator('#practice'));
   await click(page.locator('#panel button').filter({hasText:'Высота шайбы'}));
   for(const side of [false,true])for(const t of [0,1]){
    await page.evaluate(({t,side})=>{
     Rink.profiles.switchTo(side);Rink.match.resetRound(0,'start',false,{t,index:0})
    },{t,side});
    for(let i=0;i<3;i++){
     await frame(0);
     const bar=await page.evaluate(()=>{
      const {state:s,camera,opp,view}=Rink;
      return camera.project({x:0,y:opp(s.airDrill.t)},4).sy*view.h/view.optics.H
     });
     assert.ok(bar>85&&bar<h-60,'Перекладина закрыта интерфейсом');
     for(const high of [false,true]){
      if(high)await action('main','KeyK');else await action('pass','KeyJ');
      const now=await frame(14);
      assert.deepEqual(now.slice(0,3),[i,true,false]);
      if(high)assert.ok(now[4]>0);
      if(process.env.LED_SHOTS&&t===0&&high&&i===1)
       await page.screenshot({path:path.join(process.env.LED_SHOTS,w+'-'+side+'.png')});
      const end=await frame(140);
      assert.equal(end[2],true);
      assert.match(end[3],(high?[/Гол над/,/перекладины/,/принял/]:[/Щиток/,/Гол под/,/Крюк/])[i]);
      assert.ok((await page.locator('#status').textContent()).includes(end[3]));
      if(phone)for(const id of ['main','pass']){
       const b=await page.locator('#'+id).boundingBox();
       assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=w+1&&b.y+b.height<=h+1)
      }
     }
     await action('again','KeyR');
     assert.equal((await frame(0))[0],(i+1)%3)
    }
   }
   await page.evaluate(()=>{Rink.ui.startGame('match',false,5);Rink.camera.render()});
   assert.equal(await page.evaluate(()=>!!Rink.state.airDrill||document.querySelector('#pad').classList.contains('airLesson')),false);
   assert.deepEqual(errors,[]);await page.close();console.log(w,h,'OK · 24 эпизода и возврат в матч')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
