'use strict';
// node tests/kits-ui.cjs [URL опубликованной игры]
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
  for(const [width,height] of [[320,568],[568,320],[667,375],[390,844],[844,390],[1280,720]]){
   const touch=width<1000,errors=[];
   const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,offline:!process.argv[2]});
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',e=>{if(e.type()==='error'&&/svg|path|attribute/i.test(e.text()))errors.push(e.text())});
   await p.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f);
   const url=process.argv[2]||pathToFileURL(path.resolve(__dirname,'..',width===844?'index.html':'Led_Rev_05.06d.3.html')).href;
   await p.goto(url+'#kits');
   await p.evaluate(()=>window.nextFrame(0));
   p.setDefaultTimeout(4500);
   const press=async target=>touch?target.tap():target.click();
   const btn=label=>press(p.locator('#panel button').filter({hasText:label}).first());
   const fit=async()=>{
    assert.equal(await p.locator('.locker').count(),2);
    assert.ok(await p.locator('#panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await p.locator('#panel .hot').evaluate(el=>{
     const b=el.getBoundingClientRect(),a=el.closest('#panel').getBoundingClientRect();
     return b.bottom<=a.bottom+1&&b.top>=a.top
    }))
   };
   await fit();await btn('Вид со спины');assert.equal(await p.locator('.locker text').count(),2);
   await btn('Обе формы');await btn('Все 32');
   assert.equal(await p.locator('.catalogClub svg').count(),32);
   await btn('Портовые Акулы');await btn('Отмена');
   assert.equal(await p.evaluate(()=>Rink.rosterPanel.ids().join('/')),'bears/wolves');
   await press(p.locator('#clubs'));
   await press(p.locator('.openStudio'));await btn('Соперник');await btn('Все 32');await btn('Горные Рыси');
   await fit();assert.match(await p.locator('.kitNotice').textContent(),/Гости в домашней/);
   await btn('Выбрать пару');await press(p.locator('#playFive'));
   assert.deepEqual(await p.evaluate(()=>Rink.state.uniform.sets.map(k=>[k.id,k.index])),[['bears',0],['lynx',0]]);
   await p.evaluate(()=>{
    const {crests,kits,rosters}=Rink;
    for(const c of rosters.clubs)if(crests.stamp(kits.get(c)).length<10)throw Error(c.id)
   });
   for(const [clubs,n] of [[['bears','lynx'],5],[['lighthouse','sparrows'],3],[['aurora','aurora'],5]]){
    for(const side of [false,true]){
     await p.evaluate(({clubs,n,side})=>{
      const g=Rink;
      g.profiles.switchTo(side);g.ui.startGame('match',false,n,null,{clubs,rulesetId:'simple'});
      g.camera.updateCam(1);g.camera.render();g.ui.showHUD()
     },{clubs,n,side});
     assert.equal(await p.locator('.side.dressed .crest').count(),2);
     assert.equal(await p.locator('.side i[data-side="Д"]').count(),Number(clubs[0]===clubs[1]));
     assert.ok(await p.evaluate(()=>{
      const pause=document.querySelector('#pause').getBoundingClientRect();
      return [...document.querySelectorAll('.side')].every((el,t)=>{
       const b=el.getBoundingClientRect();
       return b.left>=0&&b.right<=pause.left&&el.style.getPropertyValue('--cloth')===Rink.kits.hex(Rink.state.uniform.sets[t].main)
      })
     }))
    }
   }
   await p.evaluate(()=>Rink.ui.pauseGame());assert.equal(await p.locator('.kitSummary .crest').count(),2);
   await p.evaluate(()=>{Rink.ui.lobby();Rink.ui.startGame('free');Rink.ui.showHUD()});
   assert.equal(await p.locator('.side.dressed').count(),0);
   assert.deepEqual(errors,[]);
   console.log(width,height,'OK · примерка, отмена, выбор, камера, табло, пауза, тренировка');
   await p.close()
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
