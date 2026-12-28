// Проверка плеера в Chrome. Синтетический бросок пересекает линию между тактами.
// Полные матчи с вводом и сравнением с 06.07c находятся в input-0608c.cjs.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(path.resolve(__dirname,'../Led_Rev_06.08c.html')).href;
function prepare(){
 const g=Rink,s=g.state,v=g.view,tape=g.tape;
 if(innerWidth===320)g.quality.set('60');
 window.now=0;
 window.framesOf=n=>{for(let i=0;i<n;i++)window.frame(window.now+=1000/60)};
 window.transition=()=>{
  const tick=s.tick,phase=s.phase;
  let ready;
  for(let i=0;i<80&&g.replay.transitioning;i++){
   framesOf(1);
   if(s.phase==='ready'){
    ready??=s.stageTime;
    check(ready===s.stageTime&&!s.draw.early&&!s.draw.accepted,'faceoff during wipe')
   }
  }
  check(!g.replay.transitioning&&document.getElementById('rpWipe').hidden,'transition stuck');
  if(g.replay.active)check(phase===s.phase&&s.tick===tick,'goal advanced under intro')
 };
 window.snap=()=>JSON.stringify([s.phase,s.tick,s.age,s.time,s.inputTime,s.stageTime,s.score,s.stats,s.events,
  s.rules.history,s.men.map(m=>[m.x,m.y,m.vx,m.vy,m.number]),s.p.x,s.p.y,s.p.z,g.checkpoint.snapshot(),Object.entries(localStorage),Object.entries(v.optics).map(([k,x])=>[k,typeof x==='number'?+x.toFixed(7):x])]);
 window.check=(ok,what)=>{if(!ok)throw Error(what)};
 v.muted=true;
 window.start=(n=5)=>{
  g.ui.startGame('match',false,n,null,{rulesetId:n===3?'simple':'khl',periods:3,length:1,clubs:['bears','wolves']});
  g.match.resetRound(1,'offside');s.draw.done=true;s.phase='live';s.age=4;s.tick++;
  g.camera.updateCam(1)
 };
 window.score=({team=0,empty=false,own=false,ot=false,rejected=false,early=false,n=5,x=10,z=12,quick=false}={})=>{
  start(n);
  s.ot=ot;
  if(empty)s.keepers=s.keepers.filter(m=>m.t===team);
  const u=s.men.find(m=>m.t===(own?1-team:team)),d=g.dir(team),y=g.opp(team)+g.geo.goalEdge*d;
  const length=early?21:1021;
  for(let i=length;i>0;i--){
   s.tick++;s.age+=g.dt;
   Object.assign(s.p,{last:u,x:x-1,y:y-Math.min(325,i*2)*d,z:z-1,vy:480*d,holder:null});
   tape.record()
  }
  s.tick++;s.age+=g.dt;Object.assign(s.p,{x:x+1,y:y+2*d,z:z+1});
  if(rejected)s.rules.high={team,number:u.number,bar:true};
  g.official.segment(x-1,y-2*d,0,1,z-1);
  if(rejected){check(!s.score[team]&&s.phase==='whistle'&&!tape.clip,'goal disallowed');return}
  check(s.phase==='goal'&&s.score[team]===1,'goal missing');
  for(let i=0;i<(quick?18:204);i++)g.match.tick();
  g.camera.updateCam(1);g.ui.showHUD();window.frame(window.now);
  if(quick){
   const b=document.getElementById('skipStop');
   check(b.textContent.includes('К повтору')&&!b.hidden,'celebration button');
   b.click();
   for(let i=0;i<30&&!g.replay.active;i++)framesOf(1)
  }
  check(g.replay.active===tape.enabled,'automatic replay '+[s.phase,s.stageTime,v.screen,s.tick,tape.count,tape.clip?.tick,g.post.active,s.mode,tape.enabled]);
  if(!tape.enabled)return;
  check(g.replay.transitioning!==v.reduce,'motion preference');
  if(!v.reduce){
   const pos=g.replay.tick;
   check(!document.getElementById('rpWipe').hidden,'wipe');
   g.replay.key('Space');g.replay.pad(i=>i===0);g.post.skip();
   framesOf(22);
   check(g.replay.tick===pos&&g.replay.active&&g.replay.transitioning,'intro lost input');
   check(document.getElementById('rpSheet').getBoundingClientRect().width>=innerWidth,'coverage');
   transition()
  }
  const c=tape.clip;
  check(c.tick-c.start===(early?21:720)&&c.end-c.tick===36,'clip bounds');
  check(c.empty===empty&&(own?c.author==null:c.author===u.number),'attribution');
  check(c.x===x&&c.z===z&&c.y===y,'interpolated goal');
  check(c.team===team&&c.score[team]===1&&c.clubs[team]===s.clubs[team].abbr,'team');
  check(tape.bytes===463104,'bounded allocation '+tape.bytes);
  const q=tape.sample(c.tick-1);
  check(q.p.x===x-1&&q.p.z===z-1&&q.p.y===y-2*d,'previous puck');
  check(q.men.length===s.men.length&&q.men[0].replayKit===s.uniform.sets[q.men[0].t],'kit');
  check(tape.sample(c.tick-.5).p.z===z-.5,'interpolation');
  check((tape.sample(c.tick+1).p.y-y)*d>0,'net');
  window.before=snap()
 };
 const render=g.camera.replayFrame;
 window.angles={};window.speeds=new Set();
 window.seriesCheck=(order,hz,manualSpeed=false)=>{
  const r=g.replay,c=tape.clip,txt=id=>document.getElementById(id).textContent;
  const seen=[],goals=[],ends=[];
  let frames=0;
  if(manualSpeed)r.key('ArrowUp');
  for(;frames<25*hz&&!r.paused;frames++){
   check(r.active&&!r.transitioning,'unexpected exit');
   if(seen.at(-1)!==r.angle){
    const i=seen.length;
    seen.push(r.angle);
    check(r.angle===order[i]&&txt('rpCount')==='Серия '+(i+1)+'/'+order.length,'angle order '+seen);
    check(r.tick>=c.start&&r.tick<c.tick,'start before goal');
    const name=document.getElementById('rpName'),box=name.parentElement;
    check(name.offsetWidth<=box.clientWidth+1&&box.scrollHeight<=box.clientHeight,'camera label '+r.angle);
    if(i===1){
     const t=r.tick;
     r.pause();for(let j=0;j<hz;j++)r.frame(1/hz,false);
     check(r.tick===t&&r.angle===order[i]&&r.paused,'pause in series');
     r.pause()
    }
   }
   if(manualSpeed)check(txt('rpSpeedText')==='1×','speed reset');
   r.frame(1/hz,false);
   if(r.tick===c.tick)goals.push(r.angle);
   if(r.tick===c.end){
    ends.push(r.angle);
    check((txt('rpMoment')==='Конец повтора')===(ends.length===order.length),'end label')
   }
  }
  check([seen,goals,ends].every(a=>a.join()===order.join()),'missing shot '+[seen,goals,ends]);
  check(r.paused&&r.active&&r.tick===c.end&&before===snap(),'series changed game');
  for(let j=0;j<60*hz;j++)r.frame(1/hz,false);
  check(r.active&&r.paused&&r.tick===c.end&&before===snap(),'auto exit');
  return frames/hz
 };
 g.camera.replayFrame=(f,q)=>{
  render(f,q);
  if(g.replay.angle==='eye'){
   const k=q.goalie;
   check(!k||q.keepers.includes(k)!==f.mask,'missing keeper on line');
   if(f.mask){
    const u=g.geo.FT,ex=f.camX-k.x/u,ey=f.camY-k.y/u;
    check(Math.hypot(ex,ey)<2.6&&f.Y/f.invD<5&&f.Y/f.invD>3,'eye height/position');
   }
   window.views??=new Set();views.add(f.mask?'mask':'line')
  }
  if(q.tick!==tape.clip.tick)return;
  const a=g.replay.angle,p=q.p,d=g.dir(tape.clip.team),y=g.opp(tape.clip.team)+g.geo.goalEdge*d;
  check(p.x===tape.clip.x&&p.z===tape.clip.z&&p.y===y,'goal plane '+a);
  check(a!=='eye'||!f.mask&&q.keepers.includes(q.goalie),'goalie visible at goal');
  const dx=p.x/g.geo.FT-f.worldX,dy=p.y/g.geo.FT-f.worldY,z=p.z/g.geo.FT;
  const h=dx*f.sinY+dy*f.cosY,scale=f.k/(1-(h*f.Z+z*f.Y)*f.invD);
  const X=f.cx+(dx*f.cosY-dy*f.sinY)*scale,Y=f.cy+(h*f.Y-z*f.Z)*scale;
  check(scale>0&&X>0&&X<f.W&&Y>0&&Y<f.H,'outside '+a);
  const yGoal=g.opp(tape.clip.team)/g.geo.FT;
  const ceiling=document.querySelector('.rpTop').getBoundingClientRect().bottom;
  const floor=document.querySelector('.rpBottom').getBoundingClientRect().top;
  for(const sign of [-1,1])for(const [width,depth,level]of [[3.09,0,0],[3.09,0,4.09],[2.7,40/12,0]]){
   const x=sign*width-f.worldX,y=yGoal+d*depth-f.worldY;
   const h=x*f.sinY+y*f.cosY,k=f.k/(1-(h*f.Z+level*f.Y)*f.invD);
   const left=(f.cx+(x*f.cosY-y*f.sinY)*k)*innerWidth/f.W;
   const top=(f.cy+(h*f.Y-level*f.Z)*k)*innerHeight/f.H;
   check(left>0&&left<innerWidth&&top>ceiling&&top<floor,'posts '+[a,left,top,ceiling,floor])
  }
  window.angles[a]=[f.k,f.cosY,f.sinY,f.Y,f.worldX,f.worldY].join()
 };
}
async function run(browser,width,height,touch){
 const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f});
 await p.goto(url);await p.evaluate(prepare);
 await p.evaluate(touch=>{Rink.controls.device(touch?'touch':'keyboard');score();framesOf(2)},touch);
 const click=async selector=>{
  const b=await p.locator('#'+selector).boundingBox();
  assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+.5&&b.y+b.height<=height+.5,selector);
  await (touch?p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2):p.mouse.click(b.x+b.width/2,b.y+b.height/2));
  if(selector!=='rpExit')await p.evaluate(()=>framesOf(1))
 };
 const duration=await p.evaluate(()=>seriesCheck(['tv','net','eye','star','main'],innerWidth===320?24:innerWidth===375?120:innerWidth===640?144:60));
 console.log('series',width,Math.round(duration*100)/100+'s');
 await click('rpPause');
 await p.evaluate(()=>check(!Rink.replay.paused&&Rink.replay.angle==='tv'&&Rink.replay.tick<Rink.tape.clip.tick,'restart series'));
 await click('rpLine');
 assert.equal(await p.locator('#rpCount').textContent(),'Вручную');
 for(let i=0;i<5;i++)await click('rpNext');
 await p.evaluate(()=>{
  check(Rink.replay.paused&&Rink.replay.tick===Rink.tape.clip.tick,'diamond');
  check(Object.keys(angles).join()==='tv,net,eye,star,main'&&new Set(Object.values(angles)).size===5,'five angles');
  if(before!==snap()){
   const a=JSON.parse(before),b=JSON.parse(snap()),i=a.findIndex((e,j)=>JSON.stringify(e)!==JSON.stringify(b[j]));
   const x=JSON.stringify(a[i]),y=JSON.stringify(b[i]);let k=0;while(x[k]===y[k])k++;
   throw Error('state changed '+i+' '+k+' '+x.slice(Math.max(k-35,0),k+50)+' -> '+y.slice(Math.max(k-35,0),k+50))
  }
 });
 for(const text of ['1×','0,5×','0,25×','Авто']){
  await click('rpSpeed');assert.equal(await p.locator('#rpSpeed').textContent(),text)
 }
 await click('rpAgain');
 await p.evaluate(()=>check(!Rink.replay.paused&&Rink.replay.tick<=Rink.tape.clip.start+3,'rewind'));
 await click('rpSeek');
 await p.evaluate(()=>check(Rink.replay.paused&&Math.abs(Rink.replay.tick-Rink.tape.clip.tick+342)<10,'seek'));
 await click('rpPause');await click('rpExit');
 await p.evaluate(()=>{
  check(Rink.replay.transitioning&&before===snap(),'skip');
  transition();check(!Rink.replay.active,'exit');
  framesOf(12);check(Rink.state.phase==='ready'&&Rink.state.score[0]===1&&!Rink.tape.clip,'return to draw')
 });
 // Оба верхних угла и низкий бросок в противоположные ворота.
 await p.evaluate(()=>{
  const g=Rink,r=g.replay;
  for(const [team,x,z] of [[1,-16,22],[0,16,22],[1,16,1],[0,-16,1]]){
   g.profiles.switchTo(x<0);g.profiles.preset(z===1?3:2);
   score({team,x,z,quick:z===1});
   r.jump(g.tape.clip.tick);
   for(let i=0;i<5;i++){r.frame(0,true);r.change(1)}
   check(before===snap(),'angle state');r.finish();transition();framesOf(10)
  }
  g.profiles.switchTo(false);g.profiles.reset()
 });
 if(!touch){
  await p.evaluate(()=>{score({team:1,early:true,n:3});framesOf(1)});
  await p.keyboard.press('g');await p.keyboard.press('ArrowRight');await p.keyboard.press('Period');
  await p.evaluate(()=>{framesOf(1);check(Rink.replay.angle==='net'&&Rink.replay.tick===Rink.tape.clip.tick+1,'keys')});
  await p.keyboard.press('Comma');await p.keyboard.press('ArrowRight');
  await p.evaluate(()=>{
   framesOf(1);check(Rink.replay.angle==='eye'&&Rink.replay.paused,'reverse');
   const b=Array.from({length:17},()=>({pressed:false,value:0}));
   const pad={index:0,connected:true,id:'DualSense',mapping:'standard',buttons:b,axes:[0,0,0,0]};
   Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
   const press=i=>{b[i].pressed=true;b[i].value=1;framesOf(1);b[i].pressed=false;b[i].value=0;framesOf(1)};
   const g=Rink,r=g.replay,c=g.tape.clip,txt=id=>document.getElementById(id).textContent;
   pad.axes=[1,0,1,0];b[7].value=1;
   press(1);framesOf(10);
   check(r.active&&!r.transitioning&&r.paused&&r.angle==='eye'&&r.tick===c.tick,'held on connect');
   check(txt('rpPlayKey')==='✕'&&txt('rpExitKey')==='○'&&txt('rpNext')==='R1'&&txt('rpKeys').includes('L2'),'PS hints');
   pad.axes=[0,0,0,0];b[7].value=0;framesOf(1);
   press(15);check(r.angle==='star','pad next');
   press(4);check(r.angle==='eye'&&r.tick===c.tick,'L1');
   pad.axes[0]=-.99;framesOf(22);check(r.angle==='net','one left stick flick');
   pad.axes[0]=0;framesOf(1);pad.axes[0]=.97;framesOf(2);check(r.angle==='eye','return right');
   pad.axes[0]=0;press(6);check(r.paused&&r.tick===c.tick-1,'back one tick');
   press(7);check(r.tick===c.tick,'forward one tick');
   pad.axes[2]=-.9;framesOf(40);check(r.tick<c.tick-4&&r.paused,'reverse stick');
   pad.axes[2]=0;framesOf(1);press(13);check(r.paused&&r.tick===c.tick,'pad goal');
   press(2);check(txt('rpSpeedText')==='1×','speed');
   press(0);check(!r.paused&&r.active&&!r.transitioning,'pad resume');
   const late=r.tick;press(5);check(r.angle==='star'&&r.tick>late,'R1 without rewind');
   press(0);check(r.paused&&!r.transitioning,'pad pause');
   press(3);check(!r.paused&&r.tick<c.tick,'triangle restart');
   r.jump(c.end);press(0);check(r.tick<c.tick&&!r.paused&&r.active,'replay after end');
   pad.connected=false;framesOf(1);check(r.paused&&r.active,'disconnect');
   pad.connected=true;pad.id='Xbox';b[1].pressed=true;framesOf(8);
   check(!r.transitioning&&r.active&&txt('rpPlayKey')==='A'&&txt('rpExitKey')==='B'&&txt('rpPrev')==='LB','Xbox reconnect');
   b[1].pressed=false;framesOf(1);
   press(1);transition();check(!r.active,'pad exit');framesOf(12);
   check(g.state.phase==='ready'&&g.state.score[1]===1,'team 1');
   for(const [opt,order] of [
    [{empty:true,own:true},['tv','net','main']],
    [{empty:true},['tv','net','star','main']],
    [{team:1,own:true,early:true,n:3},['tv','net','eye','main']]
   ]){
    score(opt);seriesCheck(order,30,true);r.finish();transition();framesOf(12)
   }
   score();r.change(1);
   for(let i=0;i<600&&!r.paused;i++)r.frame(1/60,false);
   check(r.active&&r.angle==='net'&&r.paused&&before===snap(),'manual camera took over');
   r.finish();transition();framesOf(12);
   score({empty:true,own:true});
   for(const a of ['net','main','tv']){r.change(1);check(r.angle===a,'empty net or missing scorer')}
   for(let i=0;i<400&&r.active&&!r.paused;i++){
    r.frame(1/60,i%12===0);
    if(!r.paused)speeds.add(document.getElementById('rpMoment').textContent.split('·').pop().trim())
   }
   framesOf(3600);
   check(r.active&&r.paused&&r.tick===g.tape.clip.end&&speeds.size===3&&before===snap(),'manual speed '+[...speeds]);
   r.change(1);framesOf(3);check(r.angle==='net'&&r.tick===g.tape.clip.end,'end frame');
   r.key('KeyP');framesOf(2);check(r.tick<g.tape.clip.tick&&!r.paused,'replay after end');
   g.ui.pauseGame();check(r.paused,'blur');
   r.key('Space');transition();framesOf(12);check(g.state.phase==='ready','button return');
   score({rejected:true});
   score({ot:true,team:1});
   for(let i=0;i<600&&r.angle==='tv';i++)r.frame(1/60,false);
   check(r.angle==='net'&&!r.paused&&before===snap(),'skip midway');
   check(g.tape.clip.period==='ОТ','overtime label');r.finish();transition();framesOf(14);
   check(g.state.phase==='end'&&g.state.score[1]===1,'OT winner');
   framesOf(160);check(!g.broadcast.active,'unexpected OT scene');
   check(g.view.screen==='end','OT results')
  });
  // Реальный эпизод 5×5 с обычным ходом физики и командных решений.
  await p.reload();await p.evaluate(prepare);
  const event=await p.evaluate(()=>{
   const g=Rink,s=g.state;
   g.controls.device('keyboard');g.ui.setLevel('normal',false);g.squad.setAuto(true);
   g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['aurora','wolves']});
   for(let i=0;i<27000&&s.phase!=='goal'&&g.view.screen==='play';i++){
    g.match.tick();
    if(!(i%4))g.camera.updateCam(1/30)
   }
   check(s.phase==='goal','5×5 did not score');
   for(let i=0;i<204;i++)g.match.tick();
   g.camera.updateCam(1);g.ui.showHUD();window.frame(0);
   const c=g.tape.clip,r=g.replay;
   check(r.active&&c&&c.tick>c.start,'natural goal');
   transition();const data=snap();
   for(let i=0;i<5;i++){
    // При добивании последние 90 тактов могут целиком приходиться на план над створом.
    if(r.angle==='eye')for(let t=c.start;t<c.tick;t+=24){
     r.jump(t);r.frame(0,true);if(views.has('mask'))break
    }
    for(const n of [-90,-35,-6,0,9]){r.jump(c.tick+n);r.frame(0,true)}
    r.change(1)
   }
   check(views.size===2,'both shots');check(data===snap(),'5×5 altered');r.finish();transition();framesOf(12);
   check(s.phase==='ready'&&s.score[0]+s.score[1]===1,'5×5 restart');
   return [c.team,c.author,c.tick-c.start,c.x,c.y,c.z,Object.keys(angles)]
  });
  console.log('5×5',event);
  await p.reload();await p.evaluate(prepare);
  await p.evaluate(()=>{
   Rink.view.reduce=true;Rink.tape.set(true);score({early:true});
   const r=Rink.replay;
   r.jump(Rink.tape.clip.end);framesOf(120);check(r.active&&r.paused,'reduced wait');
   r.key('Escape');check(!r.active&&!r.transitioning,'reduced exit');framesOf(12);
   Rink.ui.lobby();
   document.getElementById('graphics').click();document.querySelector('.replayEntry').click();
   check(!Rink.tape.enabled,'disable')
  });
  await p.reload();await p.evaluate(prepare);
  await p.evaluate(()=>{score();check(!Rink.tape.enabled&&!Rink.tape.bytes&&!Rink.tape.count&&!Rink.replay.active,'off persists')})
 }
 assert.deepEqual(errors,[]);await p.close();console.log(width+'×'+height+' OK')
}
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'},headless:true});
 try{for(const cfg of [[1280,720,false],[320,568,true],[375,690,true],[640,360,true]])await run(browser,...cfg)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
