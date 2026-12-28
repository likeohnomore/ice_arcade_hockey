'use strict';
// Проверяем отрисовку, жесты и независимость состава и повтора от судьи.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'});
 const url=pathToFileURL(path.resolve(__dirname,'../Led_Rev_06.08d.html')).href;
 try{
  const errors=[];
  for(const [w,h] of [[960,520],[375,690],[740,360]]){
   const touch=w<800,p=await browser.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f);
   await p.goto(url);
   const max=await p.evaluate(()=>{
    const g=Rink,s=g.state,stats=g.renderer.stats,FT=g.geo.FT,official=g.referee;
    const original=official.onIce,check=(ok,what)=>{if(!ok)throw Error(what)};
    let ref,peak=0;
    official.onIce=(...args)=>ref=original(...args);
    g.view.muted=true;
    const render=()=>{
     g.camera.updateCam(1);g.camera.render();
     check(stats.path==='webgl2'&&!stats.reason,'GPU '+stats.reason);
     peak=Math.max(peak,stats.models);
     check(stats.models===stats.webglModels,'model lost');
     return ref
    };
    const game=n=>g.ui.startGame('match',false,n,null,{rulesetId:n===3?'simple':'khl',periods:3,length:1,clubs:['bears','wolves']});
    const ticks=n=>{while(n-->0)g.match.tick()};
    for(const n of [3,5]){
     game(n);
     for(const side of [false,true]){
      g.profiles.switchTo(side);
      for(let index=0;index<g.faceoff.spots.length;index++){
       g.quality.set(index%2?'60':'120');g.profiles.preset((index+3)%4);g.camera.resize();
       g.match.resetRound(index);render();
       check(ref?.referee&&ref.give===1&&ref.puckHeight>3&&ref.opacity===1,'ready '+[side,n,index]);
       check(s.men.length===2*n&&s.keepers.length===2&&!s.men.includes(ref),'roster');
       const start=ref.x;
       s.stageTime=.115;render();
       check(ref.puckHeight>0&&ref.puckHeight<3&&s.p.z===0,'drop');
       ticks(94);render();
       check(s.phase==='live'&&s.draw.released,'release');
       const buf=new Float32Array(12);official.write(buf,0);
       check(buf.every(Number.isFinite)&&Math.abs(buf[0]-start)>5*FT&&buf[10]===0&&buf[11]===0,'depart');
      }
     }
    }
    game(5);g.profiles.switchTo(true);g.profiles.preset(3);g.camera.resize();render();
    s.stageTime=.01;ticks(89);render();
    check(ref&&ref.puckHeight===null,'no extra puck');
    s.rules.box.pending.push({});
    for(let i=0;i<32;i++)official.advance(g.dt);
    s.rules.box.pending.pop();render();check(ref.signal>.98,'penalty');
    Object.assign(s.p,{holder:null,x:ref.x,y:ref.y,z:0});g.camera.render();
    check(ref.opacity<.21,'puck occlusion');
    g.official.blow('offside',0,3,'Контроль');ticks(32);render();
    check(ref.whistle>.98&&ref.signal<.02,'whistle');
    g.renderer.toggle();g.camera.render();check(stats.path==='cpu'&&ref,'fallback');g.renderer.toggle();
    game(5);g.match.resetRound(1);render();s.draw.done=true;s.phase='live';s.age=4;s.tick++;
    for(let i=180;i>0;i--){
     s.tick++;s.age+=g.dt;
     Object.assign(s.p,{x:10,y:g.opp(0)+i,z:0,vy:-120,last:s.user,holder:null});
     official.advance(g.dt);g.tape.record()
    }
    g.physics.goalFor(0);ticks(38);render();
    const tape=g.tape,c=tape.clip;
    check(c&&ref?.point>.9&&s.score[0]===1,'goal gesture');
    const end=tape.sample(c.end),x=end.referee.x;
    check(end.men.length===10&&end.keepers.length===2&&end.referee.point>.9,'replay roster');
    check(Math.abs(tape.sample(c.start).referee.x-x)>FT&&tape.sample(c.end).referee.x===x,'rewind');
    g.ui.startGame('match',false,3,2);render();check(ref?.puckHeight>3,'practice');
    g.ui.startGame('free');render();check(!ref,'free skate');
    return peak
   });
   if(w===960)assert.equal(max,13);
   console.log(w,h,'3×3 + 5×5, 9 dots, both cameras, gestures, CPU, replay OK. Peak',max);
   await p.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
