'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 const errors=[],url=pathToFileURL(path.resolve(__dirname,'../Led_Rev_06.08.html')).href;
 try{
  const p=await browser.newPage({viewport:{width:375,height:690},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(4000);
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{
   let ms=0;
   window.requestAnimationFrame=f=>window.frame=f;
   window.step=(n=1)=>{while(n--)frame(ms+=1000/60)};
   window.check=(ok,label)=>{if(!ok)throw Error(label)};
   window.until=(fn,label,n=140)=>{while(!fn()&&n-->0)step();check(fn(),label+' '+[Rink.view.screen,Rink.state.phase,Rink.state.tick,Rink.broadcast.kind])};
   window.start=()=>{
    Rink.view.muted=true;
    Rink.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['bears','wolves']})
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
  assert.equal(await scene(),'show');await p.tap('#airSkip');
  await p.tap('[data-front=settingsA]');await p.tap('#graphics');await p.tap('.airEntry');
  await p.tap('.airTry');assert.equal(await scene(),'show');
  await p.evaluate(()=>{checkFreeze();Rink.broadcast.frame(5.7)});
  assert.equal(await p.locator('.airTry').isVisible(),true);
  await p.tap('.air-arcade');await p.goto(url);await p.reload();
  await p.evaluate(()=>{
   const g=Rink,r=g.broadcast,s=g.state;
   check(r.mode==='arcade'&&!g.tape.enabled&&g.tape.preference,'mode persistence');
   start();step();check(!r.active,'arcade intro');goal();
   until(()=>s.phase==='ready','arcade goal');check(!r.active&&!g.replay.active&&s.score[0]===1,'arcade');
   r.set('tv');check(g.tape.enabled,'replay preference');start();step();
   check(r.kind==='intro'&&s.tick===0,'intro');
   checkFreeze();r.frame(1.7);check(document.querySelectorAll('#airLines i').length===12,'rosters');
   g.ui.pauseGame();r.frame(9);check(r.active,'suspend')
  });
  await p.tap('#airResume');await p.tap('#airSkip');
  await p.evaluate(()=>{
   const g=Rink,s=g.state,r=g.broadcast;
   check(!r.active&&!s.draw.accepted&&!s.draw.early&&s.tick===0,'skip entered draw');
   step();check(!r.active,'duplicate intro');
   for(let i=1;i<=3;i++){
    live();g.official.horn();until(()=>r.active,'intermission');
    check(r.kind==='show'&&s.rules.period===i,'wrong period');checkFreeze();
    check(g.view.$('airPeriod').textContent===(i===3?'ПЕРЕД ОТ':i+'-Й ПЕРЕРЫВ'),'break label');
    r.frame(2.4);r.frame(3.3);
    check(s.phase==='ready'&&s.rules.period===Math.min(i+1,3)&&s.ot===(i===3),'restart '+i)
   }
   start();step();r.skip();
   for(let i=0;i<2;i++){
    live();s.saves[1]++;s.p.frozen=s.keepers.find(k=>k.t===1);s.p.frozen.coveredShot=true;
    g.official.blow('cover',1,2);
    until(()=>r.active||s.phase==='ready','save');
    if(!i){check(r.kind==='save','first save');checkFreeze();r.skip()}
    else check(!r.active,'repeated save')
   }
  });
  console.log('Show, menu, persistence, arcade, intro, pause, touch, intermissions, OT and save OK');
  for(const mode of ['tv','standard']){
   await p.evaluate(mode=>{
    const g=Rink,r=g.broadcast;
    r.set(mode);start();step();check(r.active===(mode==='tv'),'intro '+mode);
    if(r.active)r.skip();goal();until(()=>r.active,'goal scene');
    check(r.kind==='goal'&&g.tape.pending,'goal');checkFreeze()
   },mode);
   if(mode==='tv')await p.keyboard.press('Space');else await p.evaluate(()=>Rink.broadcast.frame(1.4));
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
   console.log(mode,'celebration, replay, score and return OK')
  }
  await p.evaluate(()=>{
   const g=Rink,s=g.state,r=g.broadcast;
   r.set('tv');start();step();
   const pad={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
   step();pad.buttons[0].pressed=true;step(5);
   check(!r.active&&!s.draw.early&&!s.draw.accepted,'held gamepad');
   pad.buttons[0].pressed=false;step();
   g.tape.set(false);goal();until(()=>r.active,'no tape');
   pad.buttons[1].pressed=true;step(4);
   check(!r.active&&!g.replay.active&&s.phase==='ready'&&!s.draw.accepted&&!s.draw.early,'no replay');
   g.view.reduce=true;start();step();check(!r.active,'reduced motion');
   g.view.reduce=false;g.tape.set(true)
  });
  for(const [size,score] of [[4,[1,3]],[2,[1,3]],[2,[3,1]]]){
   await p.evaluate(size=>{
    const c=Rink.cup;let q=c.create(16,'bears',{difficulty:'normal'},321);
    while(c.entrants(q).length>size)q=c.advance(q,c.pair(q),[2,1]);
    localStorage.setItem('led.0608.led.cup.0502',JSON.stringify(q))
   },size);
   await p.reload();await p.tap('#cup');await p.tap('.dockC .nextC');
   await p.evaluate(({size,score})=>{
    const g=Rink,s=g.state,r=g.broadcast;
    step();if(r.active)r.skip();live();s.score=score;s.rules.period=s.rules.periods;
    g.official.horn();until(()=>r.active,'cup final');
    const stored=()=>JSON.parse(localStorage.getItem('led.0608.led.cup.0502'));
    const q=stored(),winner=s.clubs[Number(score[1]>score[0])];
    check(!q.checkpoint&&q.rounds.length===4,'cup save');
    check(r.kind===(size===2?'cup':'win'),'incorrect trophy');
    if(size===2)check(g.cup.champion(q)===winner.id,'champion');
    check(g.view.$('airTitle').textContent===winner.name,'winner title');
    checkFreeze();if(size===2)r.frame(4.1);r.skip();
    check(g.view.screen==='end'&&JSON.stringify(stored())===JSON.stringify(q),'double advance')
   },{size,score})
  }
  console.log('Gamepad, no replay, reduced motion, semifinal loss, both Cup winners OK');
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
