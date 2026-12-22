// Playwright и Chrome. Сервер доступен только на этом устройстве.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {once}=require('node:events');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const mime={'.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const prefix='/ice_arcade_hockey/';
const server=http.createServer((req,res)=>{
 let f=new URL(req.url,'http://localhost').pathname;
 if(!f.startsWith(prefix)){res.writeHead(404);res.end();return}
 f=f.slice(prefix.length)||'index.html';
 const name=path.resolve(root,f);
 if(!name.startsWith(root+path.sep)||!fs.existsSync(name)||!fs.statSync(name).isFile()){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(name).pipe(res)
});
(async()=>{
 server.listen(0,'127.0.0.1');await once(server,'listening');
 let browser;
 try{
  browser=await chromium.launchPersistentContext('',{...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true,isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  const page=browser.pages()[0]||await browser.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.playFrame=f});
  const base='http://127.0.0.1:'+server.address().port+prefix;
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('ServiceWorker.enable');
  await page.goto(base);
  const manifest=await cdp.send('Page.getAppManifest');
  assert.equal(manifest.url,base+'manifest.webmanifest');
  assert.equal(manifest.errors.length,0);
  assert.equal(JSON.parse(manifest.data).scope,'./');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{polling:100,timeout:15000});
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
  await page.evaluate(()=>window.playFrame(25));
  const tap=async name=>{
   const box=await page.locator('#'+name).boundingBox();
   assert.ok(box,name);
   await page.touchscreen.tap(box.x+box.width*.5,box.y+box.height*.5)
  };
  const three=async()=>{
   await tap('play');
   await page.locator('#panel button').filter({hasText:'3×3 · упрощённые'}).tap()
  };
  await tap('teamPlan');
  assert.equal(await page.locator('.planChoice').count(),4);
  await page.locator('[data-plan="control"]').tap();
  await tap('pro');await page.reload();
  assert.equal(await page.locator('#planName').textContent(),'Контроль');
  assert.equal(await page.locator('#pro').getAttribute('aria-pressed'),'true');
  await tap('playFive');
  assert.deepEqual(await page.evaluate(()=>[Rink.state.men.length,Rink.state.keepers.length]),[10,2]);
  await tap('pause');
  assert.match(await page.locator('#panel').textContent(),/Матч 5×5/);
  await page.locator('#panel .pausePlan').tap();
  await page.locator('[data-plan="balance"]').tap();
  await page.locator('#panel button').filter({hasText:'Сложность · Профи'}).tap();
  await page.locator('#panel button').filter({hasText:'Обычный'}).tap();
  assert.deepEqual(await page.evaluate(()=>[Rink.state.profilesAI[0],Rink.state.difficulty,Rink.view.screen,Rink.state.time]),['balance','normal','pause',120]);
  await page.locator('#panel button').filter({hasText:'В главное меню'}).tap();
  const labels=async (a,b)=>{
   const actual=await page.evaluate(()=>{
    Rink.ui.showHUD();Rink.camera.updateCam(1);Rink.camera.render();
    return ['pass','main'].map(x=>document.getElementById(x).dataset.label)
   });
   assert.deepEqual(actual,[a,b])
  };
  assert.ok(await page.locator('#install').isVisible());
  await page.evaluate(()=>window.dispatchEvent(Object.assign(new Event('beforeinstallprompt',{cancelable:true}),{
   prompt:async()=>window.invited=true,userChoice:Promise.resolve({outcome:'dismissed'})
  })));
  await tap('install');assert.ok(await page.evaluate(()=>window.invited));
  await tap('install');assert.equal(await page.evaluate(()=>Rink.view.screen),'install');
  await page.evaluate(()=>Rink.ui.lobby());await tap('help');
  const option=kind=>page.locator('#mobileDeke [data-mode="'+kind+'"]');
  const assist=kind=>page.locator('#mobileAssist [data-mode="'+kind+'"]');
  assert.equal(await assist('on').getAttribute('aria-pressed'),'true');
  await assist('off').tap();assert.equal(await page.evaluate(()=>Rink.bind.mobileAssist),false);
  await assist('on').tap();assert.equal(await page.evaluate(()=>Rink.bind.mobileAssist),true);
  assert.equal(await option('off').getAttribute('aria-pressed'),'true');
  await option('button').tap();await page.locator('#panel .list button').tap();
  await page.evaluate(()=>Rink.ui.startGame('duel'));await tap('deke');
  assert.ok(await page.evaluate(()=>Rink.state.user.deke>0));
  await tap('pause');await page.locator('#panel button').filter({hasText:'Управление'}).tap();
  await option('off').tap();await page.locator('#panel .list button').tap();
  await page.evaluate(()=>Rink.ui.lobby());await tap('rookie');await three();
  assert.equal(await page.evaluate(()=>Rink.state.difficulty),'rookie');
  await tap('pause');
  await page.locator('#panel button').filter({hasText:'Сложность · Новичок'}).tap();
  await page.locator('#panel button').filter({hasText:'Обычный'}).tap();
  assert.deepEqual(await page.evaluate(()=>[Rink.state.difficulty,Rink.view.screen,Rink.state.time]),['normal','pause',120]);
  await page.locator('#panel button').filter({hasText:'Продолжить'}).tap();
  await page.evaluate(()=>{Rink.state.stageTime=.23});
  await labels('ПАС','БОРЬБА');await tap('pass');
  assert.ok(await page.evaluate(()=>Rink.state.draw.accepted?.kind==='back'&&!Rink.keys.queue));
  await page.evaluate(()=>{
   const {actions:A,state:s}=Rink;s.phase='live';s.age=4;A.take(s.men[3])
  });
  await page.evaluate(()=>{Rink.state.men[3].y-=140});
  await labels('СИЛОВОЙ','СМЕНА');
  const pos=await page.locator('#pass').boundingBox();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pos.x+35,y:pos.y+35}]});
  assert.ok(await page.evaluate(()=>{for(let i=0;i<24;i++)Rink.match.tick();return Rink.keys.contest?.pressure&&Rink.state.user.vy<0&&!Rink.state.user.rush}));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  assert.ok(await page.evaluate(()=>!Rink.keys.contest&&!Rink.keys.defense&&!Rink.state.user.rush));
  await page.evaluate(()=>{Rink.state.men[3].y+=140});
  await labels('СИЛОВОЙ','СМЕНА');await tap('pass');
  assert.ok(await page.evaluate(()=>Rink.state.user.rush>0&&Rink.state.user.i===0));
  await tap('main');
  assert.ok(await page.evaluate(()=>Rink.state.user.i!==0&&!Rink.keys.held&&!Rink.state.user.rush));
  await page.evaluate(()=>{const {state:s}=Rink;s.p.holder=null;s.p.attackSide=0;s.p.rebound=.8});
  await labels('СМЕНА','ДОБИТЬ');await tap('main');
  assert.ok(await page.evaluate(()=>Rink.keys.followUp>0));
  await page.evaluate(()=>Rink.ui.startGame('pair'));
  await labels('ПАС','БРОСОК');
  for(const clear of [true,false]){
   const ok=await page.evaluate(safe=>{
    const {state:s,actions:a,camera,view:v}=Rink;
    const mate=a.bestMate(s.user),o=s.men.find(m=>m.t===1);
    o.x=safe?200:(s.p.x+mate.x)/2;o.y=mate.y+(s.p.y-mate.y)*.5;
    Rink.skating.stickPos(o);camera.updateCam(1);
    const marks=[],ctx=v.c,stroke=ctx.stroke;
    ctx.stroke=function(...args){
     if(this.strokeStyle===(safe?'#007557':'#c74c0d'))marks.push(this.getLineDash().length);
     return stroke.apply(this,args)
    };
    try{camera.render()}finally{ctx.stroke=stroke}
    return a.laneClear(s.user,mate)===safe&&marks.includes(2)
   },clear);
   assert.ok(ok,'Состояние линии '+clear)
  }
  await tap('pass');await labels('ПАС','С ХОДУ');
  await tap('main');assert.ok(await page.evaluate(()=>Rink.keys.queue>0));
  await tap('pass');assert.ok(await page.evaluate(()=>Rink.keys.returnPass?.receiver===Rink.state.user));
  await page.evaluate(()=>Rink.ui.startGame('free'));await labels('СТОП','РЫВОК');
  await page.evaluate(()=>Rink.ui.startGame('duel'));await tap('main');
  assert.equal(await page.evaluate(()=>Rink.state.user.intent.kind),'shot');
  await page.setViewportSize({width:844,height:390});
  await page.evaluate(()=>{Rink.ui.lobby();Rink.camera.resize();Rink.camera.render()});
  await page.context().setOffline(true);
  await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
  await page.reload();assert.ok(await page.locator('#install').isHidden());await three();
  assert.equal(await page.evaluate(()=>Rink.view.screen),'play');
  await page.goto(base+'index.html');await three();
  assert.equal(await page.evaluate(()=>Rink.view.screen),'play');
  assert.deepEqual(errors,[]);
  console.log(root,'OK. Manifest, service worker, offline, touch, pass assists and shots.')
 }finally{if(browser)await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
