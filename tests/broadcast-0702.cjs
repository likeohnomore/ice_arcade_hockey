'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'},headless:true});
 const errors=[],url=pathToFileURL(path.resolve(__dirname,'../Led_Rev_07.02.html')).href;
 try{
  const p=await browser.newPage({viewport:{width:375,height:690},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{
   let ms=0;
   window.requestAnimationFrame=f=>window.frame=f;
   window.step=(n=1)=>{while(n--)frame(ms+=1000/60)};
   window.check=(ok,label)=>{if(!ok)throw Error(label)};
   window.until=(fn,label,n=340)=>{while(!fn()&&n-->0)step();check(fn(),label+' '+[Rink.view.screen,Rink.state.phase,Rink.state.tick,Rink.broadcast.kind])};
   window.start=()=>{
    Rink.view.muted=true;
    Rink.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:20,clubs:['bears','wolves']})
   };
   window.live=()=>{const s=Rink.state;s.phase='live';s.tick++;s.age+=3;s.draw.done=true;Rink.official.before()};
   window.checkFreeze=()=>{
    const s=Rink.state;
    const snap=()=>JSON.stringify([s.tick,s.time,s.stageTime,s.score,s.stats,s.events,s.rules?.history,s.stamina,s.men.map(m=>[m.x,m.y,m.face])]);
    const before=snap();step(4);check(before===snap(),'scene affected game')
   };
   window.goal=()=>{
    const g=Rink,s=g.state;
    live();Object.assign(s.p,{last:s.user,x:4,y:73,z:2});
    for(let i=0;i<120;i++){s.tick++;s.age+=g.dt;g.tape.record()}
    g.physics.goalFor(0)
   }
  });
  const scene=()=>p.evaluate(()=>Rink.broadcast.kind);
  await p.goto(url+'#show');
  assert.equal(await scene(),'show');
  await p.evaluate(()=>{
   const g=Rink,air=g.broadcast,cam=g.camera,draw=cam.replayFrame;
   window.seenLens=null;
   cam.replayFrame=(f,c)=>{
    if(f.iceShow)window.seenLens=f;
    return draw(f,c)
   };
   checkFreeze();air.frame(10);
   check(seenLens.fade>0&&g.iceShow.cast.men.length===5&&g.renderer.stats.models===5,'cast');
   check(g.view.optics!==seenLens&&!g.view.optics.iceShow,'lens leaked');
   console.log(g.renderer.stats.path);
   g.ui.pauseGame();air.frame(50);check(air.active,'suspend')
  });
  await p.tap('#airResume');await p.tap('#airSkip');
  await p.tap('[data-front=settingsA]');await p.tap('#graphics');await p.tap('.airEntry');
  await p.tap('.airLights');await p.tap('.airTry');assert.equal(await scene(),'show');
  await p.evaluate(()=>{
   const g=Rink,air=g.broadcast;
   air.frame(9);check(!seenLens.fade,'lights off');air.frame(15.1);
   check(!air.active,'preview timed return')
  });
  assert.equal(await p.locator('.airTry').isVisible(),true);
  await p.tap('.air-arcade');await p.goto(url+'#session');await p.reload();
  await p.evaluate(()=>{
   const g=Rink,r=g.broadcast,s=g.state;
   check(!r.lights&&r.mode==='arcade'&&!g.tape.enabled&&g.tape.preference,'mode persistence');
   r.setLights(true);start();step();check(!r.active,'arcade intro');goal();
   until(()=>s.phase==='ready','arcade goal');check(!r.active&&!g.replay.active&&s.score[0]===1,'arcade');
   r.set('tv');check(g.tape.enabled,'replay preference');start();step();check(!r.active,'no intro');
   const cam=g.camera,draw=cam.replayFrame;
   cam.replayFrame=(f,c)=>{if(f.iceShow)window.seenLens=f;return draw(f,c)};
   window.intermission=(kind='show')=>{
    live();g.official.horn();until(()=>r.active,'intermission');
    check(r.kind===kind&&g.view.$('hud').hidden&&g.view.$('pad').hidden,'game overlay');
    checkFreeze()
   };
   intermission();r.frame(7);check(s.rules.period===1,'first period');
   check(g.view.$('airPeriod').textContent==='1-Й ПЕРЕРЫВ','period label');
   check(!seenLens.sideCam&&seenLens.W<1080,'end camera');
  });
  await p.setViewportSize({width:740,height:360});
  await p.waitForFunction(()=>Rink.view.w===740,null,{polling:25});
  await p.evaluate(()=>{step(3);check(seenLens.W>1080&&seenLens.beat>14,'rotation')});
  await p.tap('#airSkip');
  await p.evaluate(()=>{
   const g=Rink,s=g.state,r=g.broadcast;
   check(s.phase==='ready'&&s.rules.period===2&&!s.draw.early&&!s.draw.accepted&&!g.view.$('pad').hidden,'touch skip entered draw');
   g.profiles.switchTo(true);g.profiles.adjust('tilt',37);g.profiles.adjust('diag',17);
   g.profiles.adjust('zoom',112);g.profiles.adjust('persp',55);
   const profile=JSON.stringify(g.profiles.current());
   s.uniform=g.kits.resolve(s.clubs,1);
   intermission('stats');check(s.rules.showUsed,'only one dance');r.skip();
   start();step();s.uniform=g.kits.resolve(s.clubs,1);
   intermission();r.frame(9);
   check(g.iceShow.uniform===g.kits.get(s.clubs[1]),'cup host');
   check(seenLens.sideCam&&seenLens.diag===17&&Math.abs(seenLens.Y-Math.sin(37*Math.PI/180))<1e-8,'TV profile');
   check(seenLens.worldX===0&&seenLens.worldY===100&&Math.abs(seenLens.invD-.55/138)<1e-8,'TV optical axis');
   r.frame(14.55);check(r.active,'cut too early');r.frame(.5);
   check(s.phase==='ready'&&s.rules.period===2&&!r.active&&profile===JSON.stringify(g.profiles.current()),'end of show');
   intermission('stats');r.skip();intermission('stats');check(g.view.$('airPeriod').textContent==='ОВЕРТАЙМ','OT');
  });
  await p.keyboard.press('Space');
  await p.evaluate(()=>{
   const g=Rink,r=g.broadcast,s=g.state;
   check(!r.active&&s.phase==='ready'&&s.ot&&!s.draw.accepted&&!s.draw.early,'OT keyboard skip');
   r.set('standard');start();step();live();g.official.horn();
   until(()=>r.active||s.phase==='ready','standard intermission');
   check(r.kind==='stats','standard');r.frame(2.5);check(!r.active&&s.rules.period===2,'next');
   r.set('tv');start();step();
   live();s.saves[1]++;s.p.frozen=s.keepers.find(k=>k.t===1);s.p.frozen.coveredShot=true;
   g.official.blow('cover',1,2);
   until(()=>r.active||s.phase==='ready','save');
   check(!r.active,'old save overlay');
   for(const side of [true,false]){
    g.profiles.switchTo(side);
    for(const mode of [0,1,2,3]){
     g.profiles.preset(mode);
     const f=g.camera.display();
     r.preview();r.frame(9.4);
     for(const k of ['sideCam','k','Y','Z','diag','invD','W','H','wide','cx','cy']){
      check(seenLens[k]===f[k],'profile '+[mode,side,k,seenLens[k],f[k]])
     }
     check(g.renderer.stats.models===5,'missing figures');r.skip()
    }
   }
  });
  console.log('Show, menu, lights, rotation, 8 presets, TV tuning, pause, touch, OT, save and standard OK');
  for(const mode of ['tv','standard']){
   await p.evaluate(mode=>{
    const g=Rink,r=g.broadcast;
    r.set(mode);start();step();check(!r.active,'intro '+mode);
    goal();until(()=>r.active||g.replay.active,'goal scene');
    check(!r.active&&g.replay.active,'goal');checkFreeze()
   },mode);
   await p.evaluate(mode=>{
    const g=Rink,s=g.state,r=g.replay;
    check(r.active&&r.transitioning,'missing replay');until(()=>!r.transitioning,'wipe');
    const seen=new Set();
    for(let i=0;i<1400&&!r.paused;i++){seen.add(r.angle);r.frame(.02,false)}
    check([...seen].join()===(mode==='tv'?'tv,net,eye,star,main':'tv'),'camera order '+[...seen]);
    check(r.active&&r.paused&&s.score[0]===1,'manual exit');r.key('Space');
    until(()=>!r.transitioning&&!r.active&&s.phase==='ready','back');
    check(!g.broadcast.active&&!s.draw.early&&!s.draw.accepted&&s.score[0]===1,'back to draw')
   },mode);
   console.log(mode,'replay, score and return OK')
  }
  await p.evaluate(()=>{
   const g=Rink,s=g.state,r=g.broadcast;
   r.set('tv');start();step();intermission();
   const pad={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
   step();pad.buttons[0].pressed=true;step(5);
   check(!r.active&&s.phase==='ready'&&!s.draw.early&&!s.draw.accepted,'held gamepad');
   pad.buttons[0].pressed=false;step();
   g.tape.set(false);goal();until(()=>r.active||s.phase==='ready','no tape');
   check(!r.active&&!g.replay.active&&s.phase==='ready'&&!s.draw.accepted&&!s.draw.early,'no replay');
   g.view.reduce=true;start();step();live();g.official.horn();
   until(()=>r.active||s.phase==='ready','reduced motion');check(!r.active,'reduced motion');
   g.view.reduce=false;g.tape.set(true)
  });
  await p.evaluate(()=>{
   const {broadcast:r,state:s,checkpoint:c}=Rink;
   for(const [minutes,seconds]of [[1,0],[2,6],[3,6],[5,9],[10,14],[20,24]]){
    start();step();s.rules.length=minutes;intermission(seconds?'show':'stats');
    check(r.duration===(seconds||2.45),'duration '+minutes);
    r.frame(r.duration-.24);check(r.active&&s.phase==='ready','under wipe');step(18);
    check(!r.active&&!s.draw.early,'natural end')
   }
   start();step();s.score=[0,3];intermission('stats');r.skip();
   check(!s.rules.showUsed,'no dance when trailing');s.score=[2,3];intermission();r.skip();
   start();step();intermission();r.skip();
   const v=c.decode(JSON.parse(JSON.stringify(c.snapshot())));check(v.showUsed,'snapshot');
   c.restore(v);step();intermission('stats');r.skip();
   start();step();r.setDance(false);intermission('stats');r.skip();
   check(Rink.tape.enabled&&r.mode==='tv','independent toggle');r.setDance(true)
  });
  await p.setViewportSize({width:375,height:690});
  for(const [size,score] of [[8,[2,1]],[4,[1,3]],[2,[1,3]],[2,[3,1]],[2,[4,2]],[2,[5,3]]]){
   await p.evaluate(size=>{
    const c=Rink.cup;let q=c.create(16,'bears',{difficulty:'normal',length:1},321);
    while(c.entrants(q).length>size)q=c.advance(q,c.pair(q),[2,1]);
    localStorage.setItem('led.0702.led.cup.0502',JSON.stringify(q))
   },size);
   await p.reload();await p.tap('#cup');await p.tap('.dockC .nextC');
   await p.evaluate(({size,score})=>{
    const g=Rink,s=g.state,r=g.broadcast;
    check(r.kind==='entrance'&&r.duration===(size===2?13:8),'cup entrance '+size);
    checkFreeze();step(3);check(g.main.session.snapshot().phases['scene-entrance']?.draws>0,'entrance metrics');r.frame(r.duration-2);check(g.renderer.stats.models===12,'both starting lineups');
    check(g.view.$('airPeriod').textContent===(size===2?'ФИНАЛ КУБКА':g.cup.title(size).toUpperCase()),'round');
    if(score[0]>score[1])r.frame(2.1);else r.skip();
    check(!r.active&&s.phase==='ready'&&!s.draw.early&&!s.draw.accepted&&s.tick===0,'no early draw');
    check(s.rules.length===1,'bullet');
    if(score[0]===5)r.setDance(false);
    step();live();s.score=score;s.rules.period=s.rules.periods;
    g.official.horn();until(()=>g.post.shot?.done||r.active,'cup final');
    const stored=()=>JSON.parse(localStorage.getItem('led.0702.led.cup.0502'));
    const q=stored(),winner=s.clubs[Number(score[1]>score[0])];
    check(!q.checkpoint&&q.rounds.length===(size===8?2:4),'cup save');
    if(size===2)check(g.cup.champion(q)===winner.id,'champion');
    until(()=>g.view.screen==='end'||r.active,'cup results');
    const duration=size===8?6:size===4?9:score[0]===5?24.5:48.5;
    check(r.kind==='victory'&&r.duration===duration,'victory '+[size,r.kind,r.duration]);
    check(g.view.$('airTitle').textContent===winner.name&&g.iceShow.uniform.main===g.kits.get(winner).main,'wrong winner');
    checkFreeze();r.frame(1);
    check(g.post.shot.cupSize===size,'stage changed');
    if(size===2&&score[0]!==4){
     if(score[0]!==5){check(r.canJump,'jump');r.jump();r.frame(.56)}
     check(!r.canJump&&g.view.$('airLabel').textContent==='ВРУЧЕНИЕ','award only');
     r.frame(4);checkFreeze();
     check(g.view.$('airShots').textContent.includes(winner.cards.filter(m=>m.pos!==3).sort((a,b)=>b.grade-a.grade)[0].name),'wrong captain');
     if(score[0]===3){
      r.frame(19.62);check(g.view.screen==='end'&&r.active,'under wipe');step(20)
     }else r.skip()
    }else if(size===8)r.frame(duration);
    else r.skip();
    check(!r.active&&g.view.screen==='end'&&JSON.stringify(stored())===JSON.stringify(q),'double advance or missing result')
   },{size,score})
  }
  // Решающий гол в овертайме. Перед награждением пользователь закрывает ТВ-повтор.
  await p.evaluate(()=>{
   const c=Rink.cup;let q=c.create(32,'bears',{difficulty:'normal',length:1},943);
   while(c.entrants(q).length>2)q=c.advance(q,c.pair(q),[3,1]);
   Rink.broadcast.setDance(true);Rink.tape.set(true);
   Rink.storage.setItem('led.cup.0502',JSON.stringify(q))
  });
  await p.reload();await p.tap('#cup');await p.tap('.dockC .nextC');
  await p.evaluate(()=>{
   const g=Rink,s=g.state,r=g.broadcast;
   r.skip();step();live();s.score=[2,2];s.rules.period=s.rules.periods;g.official.horn();
   until(()=>r.active,'tied game');check(r.kind==='stats','dance before OT');r.skip();
   check(s.ot&&s.phase==='ready','OT start');step();goal();
   until(()=>g.replay.active&&!g.replay.transitioning,'OT replay');
   check(!r.active,'ceremony over replay');g.replay.key('Space');
   until(()=>r.active||g.view.screen==='end','after OT replay');
   check(r.kind==='victory'&&r.duration===48.5,'missing award after OT');
   const saved=()=>g.storage.getItem('led.cup.0502'),cup=saved();
   check(g.cup.champion(JSON.parse(cup))===s.clubs[0].id,'OT champion');
   r.frame(24.61);check(!r.canJump,'automatic award');r.frame(24.1);
   check(!r.active&&g.view.screen==='end'&&saved()===cup,'OT finish')
  });
  console.log('Overtime, replay, full automatic ceremony, 32 clubs OK');
  console.log('Gamepad, no replay, reduced motion, semifinal loss, both Cup winners OK');
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
