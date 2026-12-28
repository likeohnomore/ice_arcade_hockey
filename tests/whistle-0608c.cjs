'use strict';
// node tests/whistle-0608c.cjs [папка кадров]
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'},headless:true});
 const errors=[];
 try{
  const p=await browser.newPage({viewport:{width:375,height:690},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f});
  await p.goto(pathToFileURL(path.resolve('Led_Rev_06.08c.html')).href);
  const simulate=async(kind,pace,skip,device='touch')=>{
   const scene=await p.evaluate(({kind,pace,device})=>{
    const g=Rink,s=g.state,v=g.view;
    v.muted=true;g.controls.device(device);v.playRate=pace;
    g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['aurora','wolves']});
    s.phase='live';s.tick++;s.age=3;s.draw.done=true;s.rules.helpLevel=1;g.official.before();
    const u=s.user,h=s.lines[1].all[0],partner=s.lines[0].all[1],goalie=g.bench.goalie(1);
    const zoned=['goal','cover','ot'].includes(kind),y=zoned?155:610;
    Object.assign(u,{x:26,y,face:-Math.PI/2,course:-Math.PI/2,vx:46,vy:-116});
    Object.assign(h,{x:-90,y:y+8,vx:35,vy:0});
    Object.assign(partner,{x:-118,y:y+33,vx:40,vy:-26});
    Object.assign(s.p,{x:u.x,y:u.y-13,last:u,vx:110,vy:-218});
    if(kind==='cover')Object.assign(s.p,{x:0,y:goalie.y,frozen:goalie,vx:0,vy:0});
    if(kind==='icing')Object.assign(s.p,{x:245,y:370,vx:550,vy:0});
    if(kind==='ot')s.ot=true;
    if(kind==='tie')s.rules.period=s.rules.periods;
    if(kind==='final'||kind==='empty'){
     if(kind==='empty')s.keepers=s.keepers.filter(m=>m.t!==0);
     s.rules.period=s.rules.periods;s.score=[2,1]
    }
    g.camera.updateCam(1);
    if(kind==='penalty')g.penalties.signal(u,'trip',null,{stop:true});
    else if(kind==='goal'||kind==='ot'){
     Object.assign(s.p,{x:4,y:65,z:16,vz:12});
     g.physics.goalFor(0);g.physics.goalFor(0)
    }else if(['period','tie','final','empty'].includes(kind))g.official.horn();
    else g.official.blow(kind,kind==='cover'?1:0,kind==='cover'?2:kind==='icing'?7:4,'Контроль');
    if(!g.post.active)throw Error('Missing '+kind);
    const point=m=>[m.t,m.number,m.x,m.y,m.vx,m.vy,m.z,m.vz,m.drop,m.face,m.stick?.x,m.stick?.y];
    const state=()=>JSON.stringify([s.time,s.rules.period,s.score,s.stats,s.events,s.rules.history,s.rules.box.calls,
     s.stamina,s.medical,s.men.map(point),s.keepers.map(point),point(s.p)]);
    const control=state();
    const tick=()=>{g.match.tick(g.dt/pace,g.dt/pace);g.camera.updateCam(g.dt/pace)};
    const paint=()=>{g.ui.showHUD();g.camera.render()};
    const advance=n=>{for(let i=0;i<n;i++)tick();paint()};
    const check=()=>{if(control!==state())throw Error('Match changed during '+kind)};
    window.test={tick,paint,advance,check,point};
    if([s.p,...s.keepers,...s.men].some(m=>g.motion.at(m)===m))throw Error('Shared body');
    const duration=s.stageTime;
    advance(kind==='final'||kind==='empty'?Math.round(1.34*pace/g.dt):100);check();
    const a=g.motion.at(u),b=g.motion.at(h),c=g.motion.at(partner);
    const all=[...s.men,...s.keepers,s.p].map(g.motion.at);
    if(all.some(m=>!Number.isFinite(m.x+m.y+m.vx+m.vy+(m.stick?m.stick.x+m.stick.y+m.face:0))))throw Error('Invalid pose');
    if(kind==='cover'&&!(a.x>62&&a.y<goalie.y+40&&g.dist(b,goalie)<g.dist(h,goalie)))throw Error('Slot');
    if(kind==='penalty'&&!(a.x<u.x-25&&s.rules.box.calls.length===1))throw Error('Box');
    if(kind==='period'&&!(g.dist(a,g.bench.gate(u.t))<g.dist(u,g.bench.gate(u.t))-30&&a.vy>0))throw Error('Gate');
    if(kind==='offside'&&!(g.speed(a)<10&&Math.abs(g.diff(a.face,g.angle(a,g.faceoff.spots[4])))<.1))throw Error('Brake');
    if(kind==='goal'||kind==='ot'){
     if(!(s.score[0]===1&&a.goalPose>.9&&b.goalPose<0&&g.dist(c,a)<g.dist(partner,u)))throw Error('Goal group')
    }
    if(kind==='final'||kind==='empty'){
     if(!(a.goalPose>0&&b.goalPose<0&&(kind==='empty'||a.y>u.y)&&g.review.capture().finished))throw Error('Final group')
    }
    if(!(g.dist(a,u)>3)||v.$('skipStop').hidden||!v.$('pad').hidden)throw Error('Static '+kind);
    return {duration,banner:v.$('banner').innerText}
   },{kind,pace,device});
   if(!skip&&pace===.75&&process.argv[2])await p.screenshot({path:path.join(process.argv[2],kind+'.png')});
   if(['period','icing','offside','cover','penalty'].includes(kind)){
    assert.equal(scene.duration,kind==='period'?1.9:kind==='penalty'?2.15:1.35);
    assert.ok(scene.banner.length)
   }
   if(kind==='offside'&&skip&&device==='touch'&&pace===.75){
    await p.locator('#pause').tap();
    assert.equal(await p.evaluate(()=>Rink.view.screen),'pause');
    await p.evaluate(()=>document.querySelector('.whyCall').click());
    assert.equal(await p.evaluate(()=>Rink.view.screen),'ruleCall');
    await p.evaluate(()=>{Rink.ui.resumeGame();test.check()})
   }
   if(skip){
    if(device==='keyboard')await p.keyboard.down('Space');
    else if(device==='pad')await p.evaluate(()=>{
     const pad={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
     Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
     Rink.pad.poll(2000);pad.buttons[0].pressed=true;Rink.pad.poll(2020);Rink.pad.poll(2040)
    });
    else await p.locator('#skipStop').tap()
   }else await p.evaluate(()=>{
    for(let i=0;i<300&&Rink.post.active&&Rink.state.phase!=='end';i++){test.check();test.tick()}
    if(Rink.state.phase==='end')for(let i=0;i<300&&Rink.post.active;i++)test.tick()
   });
   if(kind==='ot'&&skip)await p.evaluate(()=>{
    if(!Rink.post.shot?.done||Rink.state.phase!=='end')throw Error('Missing OT final');
    test.advance(30);Rink.post.skip()
   });
   const result=await p.evaluate(()=>{
    const g=Rink,s=g.state,v=g.view;
    if(g.post.active)throw Error('Stop not exited');
    if(s.phase==='end')return {screen:v.screen,score:s.score,phase:s.phase};
    test.paint();
    if(s.draw.accepted||s.draw.early||!v.$('skipStop').hidden)throw Error('Skip entered draw');
    const {worldX,worldY,cx,cy,k}=v.optics;
    const start={phase:s.phase,time:s.time,score:s.score,period:s.rules.period,ot:s.ot,spot:s.draw.index,tick:s.tick,age:s.age,
     camera:[worldX,worldY,cx,cy,k],men:s.men.map(test.point),keepers:s.keepers.map(test.point),stamina:s.stamina};
    while(s.stageTime>.135)test.tick();
    if(s.draw.accepted||s.draw.early)throw Error('Held skip entered draw');
    g.actions.passKey();
    start.input=s.draw.accepted?.kind;
    return start
   });
   if(skip&&device==='keyboard')await p.keyboard.up('Space');
   if(['ot','final','empty'].includes(kind)){
    assert.equal(result.screen,'end');assert.equal(result.phase,'end')
   }else{
    if(kind==='tie'){assert.equal(result.ot,true);assert.match(scene.banner,/овертайм/)}
    assert.equal(result.phase,'ready');assert.equal(result.input,'back')
   }
   return result
  };
  for(const pace of [.5,.75,1]){
   for(const kind of ['offside','icing','cover','penalty','period','tie','goal','final','empty','ot']){
    const natural=await simulate(kind,pace,false),skip=await simulate(kind,pace,true);
    assert.deepEqual(skip,natural,kind+' '+pace)
   }
   console.log(pace,'· 10 stops × wait / tap, poses, frozen stats, camera, next input OK')
  }
  for(const device of ['keyboard','pad']){
   await simulate('offside',.75,true,device);
   await simulate('final',.75,true,device)
  }
  await p.evaluate(()=>{
   const g=Rink,s=g.state,v=g.view;
   g.controls.device('touch');
   g.ui.startGame('match',false,3,null,{rulesetId:'simple',periods:1});
   s.phase='live';s.tick++;s.age=3;s.draw.done=true;
   s.rules.award={t:1,victim:s.user.number};
   g.official.blow('penaltyShot',1,0,'Попытка',s.men.at(-1).number);
   for(let i=0;i<36;i++)g.match.tick();
   g.post.skip();
   if(s.phase!=='live'||s.men.length!==1||!s.penaltyShot||g.post.active||v.$('pad').hidden)throw Error('Penalty shot');
   g.penaltyShot.miss('Мимо');
   for(let i=0;i<36;i++)g.match.tick();
   g.post.skip();
   if(s.phase!=='ready'||s.men.length!==6||s.penaltyShot||g.post.active)throw Error('Return to 3v3');
   s.phase='live';s.draw.done=true;s.score=[0,1];v.reduce=true;g.official.horn();
   if(v.screen!=='end'||g.post.active)throw Error('Reduced motion')
  });
  assert.deepEqual(errors,[]);
  console.log('Keyboard and simulated gamepad skip, no repeat input OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
