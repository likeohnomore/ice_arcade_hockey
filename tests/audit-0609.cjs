// Проверки первого запуска. Чистый профиль для каждого экрана, виртуальные контроллеры.
// Запуск из корня проекта. CHROMIUM задаёт путь к исполняемому файлу.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const errors=[];
async function open(b,width,height,rev='06.09'){
 const touch=width<900;
 const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
 p.setDefaultTimeout(5000);
 p.on('pageerror',err=>errors.push(err.message));
 await p.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f);
 await p.goto(pathToFileURL(path.resolve(__dirname,'..','Led_Rev_'+rev+'.html')).href);
 await p.evaluate(()=>{window.frame(10);Rink.view.muted=true});
 p.hit=selector=>p[touch?'tap':'click'](selector);
 p.at=async screen=>assert.equal(await p.evaluate(()=>Rink.view.screen),screen);
 return p
}
async function routes(b){
 for(const rev of ['05.06f','06.09']){
  const p=await open(b,375,690,rev);
  await p.at('home');await p.hit('#playFive');await p.at('play');
  await p.hit('#pause');await p.at('pause');
  await p.locator('#panel button').filter({hasText:'Продолжить'}).first().tap();
  await p.at('play');assert.equal(await p.evaluate(()=>Rink.state.draw.early),false);
  await p.evaluate(()=>Rink.benchPanel.practice('injury'));await p.at('injury');
  const box=await p.locator('.replacement.preferred').boundingBox();
  assert.ok(box.y>0&&box.y+box.height<690);
  await p.hit('.replacement.preferred');await p.at('play');
  console.log(rev,'375×690 · 5×5, pause, return, injury, replacement',Math.round(box.y),Math.round(box.height));
  await p.close()
 }
}
async function pc(b){
 const p=await open(b,1280,720);
 const key=k=>p.keyboard.press(k);
 await key('Enter');await p.at('play');
 assert.equal(await p.evaluate(()=>Rink.state.draw.early),false);
 await key('Escape');await p.at('pause');
 for(const k of ['Shift+Tab',...Array(15).fill('Tab'),'ArrowLeft','ArrowUp']){
  await key(k);assert.ok(await p.evaluate(()=>document.activeElement.closest('#panel')!==null))
 }
 await key('Escape');await p.at('play');
 await p.reload();await p.hit('#choose0');await p.fill('#queryA','штор');
 await key('Escape');await p.at('catalog');assert.equal(await p.locator('#queryA').inputValue(),'');
 assert.equal(await p.locator('#poolA button').count(),32);
 await key('Escape');await p.at('home');
 await p.hit('#help');await p.locator('.tabsA button').nth(2).click();
 const glyph=()=>p.locator('#commandsA kbd').first().textContent();
 assert.equal(await glyph(),'A');
 await p.evaluate(()=>{
  let t=1000;
  window.my={connected:true,index:0,mapping:'standard',id:'DualSense',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
  Object.defineProperty(navigator,'getGamepads',{value:()=>[window.my]});
  window.poll=(...n)=>{my.buttons.forEach((v,i)=>v.pressed=n.includes(i));Rink.pad.poll(t+=30)};
  poll(0)
 });
 await p.at('guideA');assert.equal(await glyph(),'✕');
 await p.evaluate(()=>{poll();my.connected=false;poll()});
 assert.equal(await glyph(),'A');
 await p.evaluate(()=>{my.connected=true;poll(0);poll()});
 await p.at('guideA');assert.equal(await glyph(),'✕');
 await key('Escape');await p.hit('#playFive');
 await p.evaluate(()=>{poll(7);my.connected=false;poll()});await p.at('pause');
 await p.evaluate(()=>{my.connected=true;my.axes[0]=1;poll(0,7,9);poll(0,9);poll();my.axes[0]=0;poll();poll()});
 await p.at('pause');
 assert.deepEqual(await p.evaluate(()=>[!!Rink.keys.held,!!Rink.keys.contest,!!Rink.keys.run,Rink.state.draw.early]),[false,false,false,false]);
 await p.evaluate(()=>{poll(9);poll()});await p.at('play');
 assert.equal(await p.evaluate(()=>Rink.state.draw.early),false);
 await p.close();console.log('Keyboard, pause focus, search, DualSense detection and held buttons at reconnect OK')
}
async function school(b){
 const p=await open(b,375,690);
 await p.tap('#practice');await p.locator('.tabsA button').filter({hasText:'Атака'}).tap();
 await p.locator('.list button').filter({hasText:'Школа финтов'}).tap();await p.at('dekeList');
 await p.locator('button').filter({hasText:'Два коридора'}).first().tap();await p.at('dekeLesson');
 await p.locator('.list button').first().tap();await p.at('dekeCard');
 const mirror=p.locator('#panel button').filter({hasText:'Сменить фланг'});
 const text=()=>p.locator('#panel').innerText();
 const left=await text();await mirror.tap();const right=await text();assert.notEqual(left,right);
 assert.match(left,/← →/);assert.match(right,/→ ←/);
 // Распознавание самих движений изолировано в turn-input и boost-dekes.
 const results=await p.evaluate(()=>{
  let g=Rink,s=g.state,a=[];
  for(const id of ['shoulder','duel'])for(const r of [-1,1]){
   g.dekeSchool.start(id,r);
   let q=s.dekeDrill,oldY=q.foe.y;
   g.keys.y=-1;for(let i=0;i<27;i++)g.match.tick();
   const moved=q.foe.y>oldY+1;
   let started=g.dekes.start(q.u,'shoulder',r,q.heading,'stick');
   for(let i=0;i<515&&!q.done;i++)g.match.tick();
   g.ui.showHUD();a.push([id,r,moved,started,!!q.ok,g.view.screen,document.querySelector('#panel').innerText.includes('✓')])
  }return a
 });
 assert.equal(results.length,4);
 for(const [id,r,...result] of results)assert.deepEqual(result,[true,true,true,'dekeResult',true],id+' '+r);
 await p.close();console.log('Two lanes, mirrored instruction, opponent motion and duel report OK')
}
async function screen(b,w,h){
 const p=await open(b,w,h);
 await p.evaluate(()=>{
  const g=Rink,clubs=g.rosters.ranked.slice().sort((a,b)=>b.name.length-a.name.length).slice(0,2);
  g.rosterPanel.apply(clubs.map(c=>c.id))
 });
 const fit=async selector=>{
  const clipped=await p.evaluate(sel=>Array.from(document.querySelectorAll(sel)).filter(e=>e.offsetWidth&&
   (e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left< -1)).map(e=>e.id||e.innerText.slice(0,22)),selector);
  assert.deepEqual(clipped,[],w+' '+selector+' '+clipped.join(','))
 };
 await fit('#playA button,.frontA nav button,.matchA strong');
 await p.hit('#help');
 for(let device=0;device<3;device++){
  await p.locator('.tabsA').first().locator('button').nth(device).click();
  for(let mode=0;mode<5;mode++){
   await p.locator('.tabsA').nth(1).locator('button').nth(mode).click();
   await fit('.bodyC,.tabsA button,#commandsA>div,#commandsA kbd,.dockC button');
   const [card,footer]=await p.evaluate(()=>['#commandsA>div','.dockC'].map(sel=>document.querySelector(sel).getBoundingClientRect().top));
   assert.ok(card+45<=footer,w+' '+device+' '+mode+' first command below fold')
  }
 }
 await p.hit('.dockC .backC');await p.hit('#playFive');await p.at('play');
 assert.match(await p.locator('#banner').textContent(),/Жди сигнала/);
 const n=await p.evaluate(()=>{
  const g=Rink;let count=0;
  for(const side of [false,true]){
   g.profiles.switchTo(side);
   for(let mode=0;mode<4;mode++){
    g.profiles.preset(mode);g.camera.resize();
    for(let i=0;i<9;i++){
     g.match.resetRound(i,'start');g.camera.updateCam(1);g.ui.showHUD();
     const {sx,sy}=g.camera.project(g.state.draw.spot),x=sx*innerWidth/g.view.optics.W,y=sy*innerHeight/g.view.optics.H;
     const r=document.querySelector('#banner').getBoundingClientRect();
     if(!r.width||!Number.isFinite(x+y)||x<0||x>innerWidth||y<0||y>innerHeight||
      (x+14>r.left&&x-14<r.right&&y>r.top-10&&y<r.bottom+20))throw Error([innerWidth,side,mode,i,x,y,'faceoff']);
     count++
    }
   }
  }
  return count
 });
 assert.equal(n,72);await p.hit('#pause');await p.at('pause');
 if(w===568)assert.ok(await p.evaluate(()=>document.querySelector('.bodyC .list button').getBoundingClientRect().bottom<document.querySelector('.dockC').getBoundingClientRect().top));
 await fit('.kitSummary,.bodyC,.dockC button,.tabsA button');
 if(w===320){
  await p.setViewportSize({width:568,height:320});await p.evaluate(()=>Rink.camera.resize());await p.at('pause');
  await p.hit('.nextC');await p.at('play');await p.setViewportSize({width:320,height:568});await p.evaluate(()=>Rink.camera.resize());
  assert.equal(await p.locator('#pad').isVisible(),true)
 }
 await p.close();console.log(w,h,'15 guide combinations and',n,'faceoff positions OK')
}
(async()=>{
 const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:'chrome'});
 try{
  await routes(b);await pc(b);await school(b);
  for(const [w,h] of [[320,568],[375,690],[568,320],[740,360],[960,520],[1280,720],[1920,1080]])await screen(b,w,h);
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
