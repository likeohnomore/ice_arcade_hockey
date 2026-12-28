'use strict';
// Запуск из корня проекта. Кубки и сохранения существуют только в изолированном контексте.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'});
 const url=pathToFileURL(path.resolve(__dirname,'../Led_Rev_06.08c.html')).href;
 try{
  const errors=[];
  for(const [w,h]of [[320,568],[740,360],[1366,768]]){
   const touch=w<1000,p=await browser.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{
    window.requestAnimationFrame=f=>window.frame=f;
    window.check=(ok,what)=>{if(!ok)throw Error(what)};
   });
   await p.goto(url+'#final');
   await p.evaluate(()=>{
    const g=Rink,air=g.broadcast,v=g.view;
    check(air.kind==='entrance'&&air.duration===13,'direct link');
    air.frame(10.73);air.skip();check(v.screen==='home'&&!air.active,'preview return');
    const old=g.camera.replayFrame;g.camera.replayFrame=(f,c)=>{window.seen={f,c};old(f,c)};
    for(const side of [false,true])for(const mode of [0,1,2,3]){
     g.profiles.switchTo(side);g.profiles.preset(mode);g.quality.set(mode%2?'60':'120');
     const expected=g.camera.centerLens(),prefs=JSON.stringify(g.profiles.current());
     check(air.preview(2),'preview');
     air.frame(3.91);
     const {c,f}=seen;
     check(c.men.length===5&&c.keepers.length===1&&c.men.every(m=>m.t!==f.entrance.host),'guests first');
     air.frame(6.88);
     check(c.men.length===10&&c.keepers.length===2&&g.renderer.stats.models===12,'12 players');
     check(f.sideCam===side&&f.k===expected.k&&f.Y===expected.Y&&f.invD===expected.invD,'lens');
     check(c.men.every(m=>!g.state.men.includes(m)&&m.replayKit&&m.arrival===1),'cast');
     const card=document.querySelector('.airFoot').getBoundingClientRect(),button=v.$('airSkip').getBoundingClientRect();
     check(card.left>=0&&card.right<=innerWidth&&(card.bottom<=button.top||card.right<button.left),'title/skip');
     air.skip();check(JSON.stringify(g.profiles.current())===prefs,'changed camera')
    }
    air.setLights(false);air.preview(8);air.frame(6.2);
    check(!seen.f.fade&&!seen.f.entrance.final&&air.duration===8,'quarterfinal');
    air.skip();air.setLights(true)
   });
   console.log(w,h,'final and regular, 8 presets, both quality levels, both lineups OK');
   if(touch){await p.close();continue}
   await p.goto(url);await p.reload();
   for(const [field,size,mode,reduce]of [[32,32,'tv'],[16,16,'tv'],[32,8,'tv'],[16,4,'tv'],[32,2,'tv'],[16,2,'standard'],[16,4,'arcade'],[32,2,'tv',true]]){
    const fixture=await p.evaluate(({field,size,mode})=>{
     const g=Rink,c=g.cup;
     let q=c.create(field,'bears',{difficulty:'normal'},321);
     while(c.entrants(q).length>size)q=c.advance(q,c.pair(q),[2,1]);
     g.storage.setItem('led.cup.0502',JSON.stringify(q));g.broadcast.set(mode);
     return {host:c.host(q),clubs:c.pair(q),title:size===2?'ФИНАЛ КУБКА':c.title(size).toUpperCase()}
    },{field,size,mode});
    await p.reload();if(reduce)await p.evaluate(()=>Rink.view.reduce=true);
    await p.click('#cup');await p.click('.dockC .nextC');
    const yes=mode==='tv'&&!reduce;
    await p.evaluate(({fixture,yes})=>{
     const g=Rink,r=g.broadcast,s=g.state,v=g.view;
     check(v.screen==='play'&&r.active===yes,'mode');
     check(s.uniform.host===fixture.host&&s.clubs.map(c=>c.id).join()===fixture.clubs.join(),'teams');
     if(!yes)return;
     const snapshot=()=>JSON.stringify([s.tick,s.time,s.stageTime,s.score,g.storage.getItem('led.cup.0502'),s.men.map(m=>[m.x,m.y,m.face])]);
     const before=snapshot();r.frame(1.33);
     check(v.$('airStage').textContent===fixture.title,'round');
     check(v.$('airTitle').textContent===s.clubs[0].name&&v.$('airRival').textContent===s.clubs[1].name,'names');
     r.frame(r.duration-2.9);check(before===snapshot(),'changed match');
    },{fixture,yes});
    if(yes)await p.keyboard.press('Space');
    assert.equal(await p.evaluate(()=>!Rink.broadcast.active&&Rink.state.phase==='ready'&&!Rink.state.draw.early&&!Rink.state.draw.accepted&&Rink.state.tick===0),true);
   }
   await p.close()
  }
  assert.deepEqual(errors,[]);console.log('16 and 32 clubs, five rounds, reduced motion, three modes, fresh faceoff OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
