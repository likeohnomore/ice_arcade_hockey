'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path');
const root=path.join(__dirname,'..');
function synthetic(){
 const events={},on=(name,f)=>events[name]=f;
 const s={mode:'match',events:[],phase:'live',skaterCount:5,men:{length:10},keepers:{length:2}};
 const g={main:{},penalties:{short:t=>!t&&s.men.length<10},state:s,view:{screen:'play',can:{width:720,height:1400}},crowd:{mode:()=>'off'},quality:{active:'60',frameLimit:60},
  profiles:{current:()=>({}),key:()=>'end'},renderer:{},tape:{bytes:20},broadcast:{},replay:{}};
 const doc={hidden:false,addEventListener:on,querySelector:()=>null};
 vm.runInNewContext(fs.readFileSync(path.join(root,'js/session-perf.js'),'utf8'),{Rink:g,location:{hash:'#session'},performance:{now:()=>1},
  window:{addEventListener:on},document:doc,screen:{width:375,height:690},devicePixelRatio:2});
 const z=g.main.session,read=z.snapshot;
 let n=0;const frame=z.wrap(()=>{if(++n%2)z.draw();z.step()});
 for(let i=0;i<=432000;i++)frame(i*1000/120);
 const out=read(),t=out.phases.live;
 assert.equal(t.canvasFps,60);assert.equal(t.callbacksHz,120);assert.equal(t.stepsHz,120);
 assert.equal(t.drawIntervals.p95Ms,16.7);assert.equal(t.callbacks.p99Ms,8.3);assert.equal(t.drawIntervals.over25,0);
 assert.deepEqual([...out.marks.map(x=>x.live.durationMs)],[300000,900000,1800000,3600000]);
 assert.deepEqual([...out.marks.map(x=>x.interval.durationMs)],[300000,600000,900000,1800000]);
 doc.hidden=true;events.visibilitychange();frame(3800000);doc.hidden=false;events.visibilitychange();frame(4000000);
 g.view.screen='pause';frame(5000000);g.view.screen='play';frame(6000000);
 assert.equal(read().phases.live.durationMs,3600000);
 s.bench=[{queue:[1]}];s.men.length=9;s.keepers.length=1;
 frame(6000030);frame(6000050);frame(6000350);
 const jump=read();
 assert.equal(jump.phases.live.callbacks.maxMs,300);assert.equal(jump.phases.live.callbacks.over25,2);
 for(const id of ['emptyNet','shortHanded','lineChange'])assert.equal(jump.overlappingLiveSituations[id].callbacks.p99Ms,'>200');
 g.replay.active=true;frame(6000360);frame(6000370);g.replay.paused=true;frame(6100000);
 assert.equal(read().phases.replay.durationMs,10);
 g.replay.active=false;g.view.muted=true;s.events=[];frame(6100010);frame(6100020);
 assert.equal(read().liveByProfile.length,2);assert.equal(read().matches,2);
 for(let i=1;i<=200;i++){s.events=[];frame(6100020+20*i);frame(6100030+20*i)}
 assert.equal(read().liveByProfile.length,96);assert.equal(read().profilesTruncated,true);
 console.log('Synthetic 60 min, 120/60 Hz, checkpoint times, interruptions, stalls, special teams, replay and memory bound OK')
}
(async()=>{
 synthetic();
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  for(const mode of ['ordinary','perf','session','installed']){
   const p=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:360,height:674},deviceScaleFactor:2});
   const errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(installed=>{
    const mq=window.matchMedia.bind(window);
    if(installed)window.matchMedia=q=>q==='(display-mode: standalone)'?{matches:true}:mq(q);
    let elapsed=0;window.requestAnimationFrame=f=>window.frame=f;
    window.step=n=>{while(n-->0)frame(elapsed+=1000/60)};
   },mode==='installed');
   await p.goto(pathToFileURL(path.join(root,'Led_Rev_07.02.html')).href+(['perf','session'].includes(mode)?'#'+mode:''));
   await p.evaluate(()=>step(1));
   assert.deepEqual(await p.evaluate(()=>[!!Rink.main.session,!!Rink.main.perf]),[['session','installed'].includes(mode),mode==='perf']);
   if(['session','installed'].includes(mode)){
    if(mode==='installed'){
     await p.tap('[data-front=settingsA]');await p.tap('#pace');await p.tap('.sessionStart');await p.tap('.backC');
    }
    await p.evaluate(()=>{
     const g=Rink,s=g.state;g.controls.device('touch');g.quality.set('60');
     g.ui.startGame('match',false,5,null,{length:2,clubs:['aurora','wolves']});
     step(4);s.phase='live';s.tick++;s.age+=3;s.draw.done=true;g.official.before();step(11);
     window.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}));step(2);
     g.view.muted=!g.view.muted;step(5);
    });
    await p.tap('#pause');await p.locator('#panel .tabsA button').last().tap();await p.tap('.pausePace');
    const before=await p.evaluate(()=>Rink.main.session.snapshot().phases.live.durationMs);
    await p.evaluate(()=>step(12));
    const download=p.waitForEvent('download');await p.tap('.sessionSave');const file=await download;
    const out=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
    assert.equal(out.installed,mode==='installed');assert.equal(out.phases.live.durationMs,before);
    assert.ok(out.phases.live.draws>8&&out.phases.live.steps>8);assert.ok(out.phases.live.inputToDrawEnd.n>=1);
    assert.equal(out.liveByProfile.length,2);assert.equal(out.liveByProfile[0].info.rules,'standard');
    assert.equal(out.phases.live.canvasFps,60);assert.ok(out.phases.ready.draws>0);
    console.log(mode,file.suggestedFilename(),JSON.stringify(out.liveByProfile[0].info))
   }
   assert.deepEqual(errors,[]);await p.close()
  }
  console.log('Normal, #perf, #session, installed UI and JSON download OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
