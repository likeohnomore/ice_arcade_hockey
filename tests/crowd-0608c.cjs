'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
async function main(){
 const browser=await chromium.launch({...process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'},headless:true});
 const errors=[];
 try{
  const open=async(old=false,touch=false)=>{
   const p=await browser.newPage({viewport:touch?{width:375,height:690}:{width:960,height:540},hasTouch:touch,isMobile:touch});
   p.on('pageerror',err=>errors.push(String(err)));
   p.setDefaultTimeout(4000);
   await p.addInitScript(()=>{
    // Сравниваем два фона в одном режиме растеризации, исключаем округление на GPU.
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(id,options){
     if(id==='2d'&&this.id==='rink')options={...options,willReadFrequently:true};
     return context.call(this,id,options)
    };
    let seed=606;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    window.requestAnimationFrame=f=>window.frame=f
   });
   await p.goto(pathToFileURL(path.resolve(__dirname,old?'../Led_Rev_06.07c.html':'../Led_Rev_06.08c.html')).href);
   return p
  };
  const play=()=>{const g=Rink,s=g.state;
   g.view.muted=true;
   g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['bears','wolves']});
   g.match.resetRound(1,'offside');s.draw.done=true;s.phase='live';s.age=4;s.tick++;
   Object.assign(s.p,{x:4,y:145,vy:-90,last:s.user});
   g.camera.updateCam(1);g.ui.showHUD()
  };
  const p=await open(false,true);
  await p.tap('[data-front=settingsA]');await p.tap('#graphics');await p.tap('.crowdEntry');
  assert.equal(await p.locator('.crowdMode').count(),5);
  assert.equal(await p.locator('.crowd-auto').getAttribute('aria-pressed'),'true');
  await p.tap('.crowd-scenes');await p.tap('.backC');await p.reload();
  assert.equal(await p.evaluate(()=>Rink.crowd.choice),'scenes');
  await p.evaluate(play);
  await p.evaluate(()=>Rink.ui.pauseGame());
  const graphics=p.locator('.pauseGraphics');
  await p.locator('#panel .tabsA button').nth(2).tap();
  await graphics.tap();await p.tap('.crowdEntry');
  await p.keyboard.press('Escape');
  assert.ok(await p.locator('.crowdEntry').isVisible());
  await p.tap('.crowdEntry');await p.tap('.crowd-static');await p.tap('.backC');
  assert.equal(await p.evaluate(()=>Rink.view.screen),'pause');
  await p.evaluate(()=>Rink.ui.resumeGame());
  await p.reload();assert.equal(await p.evaluate(()=>Rink.crowd.choice),'static');
  await p.close();
  console.log('Touch: graphics from home and pause, five choices, Esc, return, persistence OK');
  const old=await open(true),live=await open();
  const backdrops=()=>{
   const g=Rink,v=g.view,c=v.c,images=[];
   g.crowd?.set('off');
   for(const quality of ['120','60'])for(const side of [true,false]){
    g.quality.set(quality);g.profiles.switchTo(side);g.profiles.reset();g.profiles.preset(1);
    g.camera.updateCam(1);
    const f=v.optics;
    c.setTransform(v.can.width/f.W,0,0,v.can.height/f.H,0,0);
    g.scene.drawArenaBackdrop();
    images.push([JSON.stringify(f),v.can.toDataURL()])
   }
   return images
  };
  await old.evaluate(play);await live.evaluate(play);
  const former=await old.evaluate(backdrops),current=await live.evaluate(backdrops);
  current.forEach(([lens,pic],i)=>{
   assert.equal(lens,former[i][0]);
   assert.ok(pic===former[i][1],'Disabled stands changed the previous arena '+i)
  });
  await old.close();console.log('Off: identical to Rev 06.07c, two cameras and two profiles OK');
  await live.evaluate(()=>{
   const g=Rink,s=g.state,v=g.view,a=g.crowd,q=g.quality;
   function check(test,msg){if(!test)throw Error(msg)}
   a.set(null);check(a.choice==='off'&&!a.cached,'economy');
   q.set('120');check(a.choice==='auto'&&a.mode()==='dynamic','high');
   const feed=(fps,sec)=>{for(let i=0;i<sec*fps;i++)a.observe(1000/fps,s.events)};
   feed(40,3);check(a.mode()==='dynamic','isolated stutter');
   feed(40,1);check(a.mode()==='static','sustained load');
   feed(40,8);check(a.mode()==='static','hold');
   feed(40,6);check(a.mode()==='off','second drop');
   feed(60,15);check(a.mode()==='static','first recovery');
   feed(60,15);check(a.mode()==='dynamic','second recovery');
   a.set('dynamic');q.set('60');feed(25,20);
   check(a.mode()==='dynamic'&&q.economy,'manual setting');
   v.reduce=true;check(a.mode()==='static','reduced motion');v.reduce=false;
   q.set('120');g.profiles.switchTo(false);g.profiles.reset();g.profiles.preset(1);
   g.camera.updateCam(1);const c=v.c,f=v.optics;
   c.setTransform(v.can.width/f.W,0,0,v.can.height/f.H,0,0);
   const image=c.drawImage.bind(c);
   let count=0,teams=[];
   c.drawImage=(sprite,x,y,w,h,...dest)=>{
    const m=c.getTransform();
    check([m.a,m.b,m.c,m.d,m.e,m.f].every(Number.isFinite),'invalid projection');
    check(y>=0&&y+h<=sprite.height,'pose out of bounds');
    const pose=y/h;
    if(pose%6>=3)teams[Math.floor(pose/6)]=true;
    count++;return image(sprite,x,y,w,h,...dest)
   };
   const show=()=>{teams=[];count=0;g.scene.drawArenaBackdrop();return v.can.toDataURL()};
   const cheering=t=>check(teams[t]&&!teams[1-t],'wrong fans for '+t+' '+teams);
   a.set('off');a.set('scenes');show();check(!count&&!a.cached,'scene-only drew in live play');
   a.set('static');const first=show();s.age+=.76;
   check(count>0&&first===show(),'static');
   a.set('dynamic');const motion=show();s.age+=.74;
   check(motion!==show(),'idle movement');
   for(const t of [0,1]){s.saves[t]++;show();cheering(t);s.age+=1.1;show();check(!teams.some(Boolean),'save expired')}
   const body=m=>[m.x,m.y,m.vx,m.vy];
   const state=()=>JSON.stringify([s.age,s.tick,s.time,s.events,s.stats,s.score,s.men.map(body),body(s.p)]);
   const snapshot=state();
   for(const side of [true,false])for(const tilt of [0,1,25,48,90]){
    g.profiles.switchTo(side);g.profiles.adjust('tilt',tilt);
    g.profiles.adjust('persp',tilt%2?100:0);g.profiles.adjust('diag',side?24:0);
    g.camera.updateCam(1);g.scene.drawArenaBackdrop()
   }
   check(state()===snapshot,'camera or rendering changed game');
   g.profiles.switchTo(false);g.profiles.reset();g.camera.updateCam(1);
   a.set('scenes');g.official.blow('cover',1,2,'Контроль');
   check(g.post.active&&a.mode()==='dynamic','whistle');show();cheering(1);
   for(let i=0;i<20;i++)g.match.tick();
   g.post.skip();check(!g.post.active&&a.mode()==='off','skip');show();check(count===0,'extra draw after skip');
   g.match.resetRound(1,'offside');s.draw.done=true;s.phase='live';
   Object.assign(s.p,{x:4,y:65,z:16,last:s.user});g.physics.goalFor(0);g.camera.updateCam(1);
   check(g.post.active&&a.mode()==='dynamic','goal');show();cheering(0);
   g.post.clear();s.phase='live';s.rules.period=s.rules.periods;s.score=[1,2];g.official.horn();g.camera.updateCam(1);
   check(g.post.focus&&a.mode()==='dynamic','final');show();cheering(1);
   a.set('off');show();check(!count&&!a.cached,'off during scene')
  });
  assert.deepEqual(errors,[]);
  console.log('Modes, auto recovery, reduced motion, two teams, saves, whistle, skip, goal, final, angles OK')
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
