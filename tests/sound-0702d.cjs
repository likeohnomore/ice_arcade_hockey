// Headless Chrome. Check Web Audio calls and their timing against real game events.
// No device or microphone capture. Run from Rev_07.02d with Playwright.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve('Led_Rev_07.02d.html')).href;
const errs=[];
function observe(){
 window.requestAnimationFrame=f=>{window.frame=f;return 1};
 window.starts=[];window.decoded=[];window.buses=[];window.stops=[];
 const create=AudioContext.prototype.createGain;
 AudioContext.prototype.createGain=function(){const g=create.call(this);buses.push(g);return g};
 const names=new WeakMap(),decode=AudioContext.prototype.decodeAudioData;
 AudioContext.prototype.decodeAudioData=async function(data){
  const raw=new Uint8Array(data),sample=btoa(String.fromCharCode(...raw.subarray(0,12288)));
  const key=Object.keys(Rink.soundData).find(k=>Rink.soundData[k].data.startsWith(sample));
  const a=await decode.call(this,data);decoded.push(key);names.set(a,key);return a
 };
 const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
 AudioBufferSourceNode.prototype.start=function(at=0,offset=0,...rest){
  const bank=names.get(this.buffer)||'pads',o=Rink.soundData[bank]?.index;
  const name=o?Object.keys(o).find(k=>Math.abs(o[k][0]-offset)<.001):bank;
  starts.push([name,offset,rest[0],at-this.context.currentTime,bank]);
  return start.call(this,at,offset,...rest)
 };
 AudioBufferSourceNode.prototype.stop=function(...p){stops.push(names.get(this.buffer));return stop.apply(this,p)};
 window.events=()=>starts.splice(0);
 window.roundLive=(host=0)=>{
  const g=Rink,s=g.state;
  if(g.broadcast.active)g.broadcast.skip();
  g.ui.startGame('match',false,5,null,{rulesetId:'standard',periods:3,length:1,clubs:['bears','wolves']});
  g.match.resetRound(1,'offside');s.uniform.host=host;s.phase='live';s.tick++;s.age+=3;s.draw.done=true;
  s.p.last=s.user;g.audio.sync();g.official.before();
 };
}
(async()=>{
 const br=await chromium.launch({...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{channel:'chrome'}),headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
 const page=async(w,h,m=false)=>{
  const p=await br.newPage({viewport:{width:w,height:h},isMobile:m,hasTouch:m});
  p.on('pageerror',e=>{console.error(e.message);errs.push(e.message)});
  p.on('console',e=>{if(e.type()==='warning'&&e.text().includes('Лёд'))errs.push(e.text())});
  await p.addInitScript(observe);
  await p.goto(url);await p.evaluate(()=>frame(0));return p
 };
 const p=await page(1280,720);
 p.setDefaultTimeout(11000);
 const ev=()=>p.evaluate(()=>events()),names=arr=>arr.map(x=>x[0]);
 const ready=async()=>p.waitForFunction(()=>['rink','stands','power','menuStands'].every(k=>decoded.includes(k)),null,{polling:35});
 const menu=async()=>{await p.click('[data-front=settingsA]');await p.click('#sound');await p.waitForSelector('#mixPanel')};
 const adjust=async(k,v)=>p.evaluate(([k,v])=>{const el=document.getElementById('mx'+k);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},[k,v]);
 const shot=async(q,w)=>{if(process.env.LED_SHOTS)await q.locator('#mixPanel').screenshot({path:path.join(process.env.LED_SHOTS,'mix-'+w+'.png'),animations:'disabled'})};
 await p.evaluate(()=>localStorage.clear());await p.reload();await p.evaluate(()=>frame(0));
 await menu();await ready();await shot(p,1280);
 assert.deepEqual(await p.evaluate(()=>buses.slice(0,5).map(g=>+g.gain.value.toFixed(3))),[.95,.25,.5,.366,.84]);
 await p.keyboard.press('ArrowLeft');assert.equal(await p.locator('#mxB').inputValue(),'95');
 await p.evaluate(()=>{const a=Rink.audio,b=Array(17).fill(false);b[13]=true;a.pad(b,()=>false,0,0,1);b[13]=false;b[14]=true;a.pad(b,()=>false,0,0,2)});
 assert.equal(await p.locator('#mxU').inputValue(),'95');
 await adjust('B',50);await adjust('U',60);await adjust('A',75);await p.click('#mxAudio');
 await p.reload();await p.evaluate(()=>frame(0));await menu();
 assert.deepEqual(await p.evaluate(()=>[mxB.value,mxU.value,mxA.value,Rink.view.muted,starts.length]),['50','60','75',true,0]);
 await p.click('#mxAudio');await ready();await p.click('#mxFold');
 await p.evaluate(()=>Rink.audio.sync());await ev();
 const id=await p.evaluate(()=>{roundLive();return events()});
 console.log('menu + restore OK',names(id));
 await p.evaluate(()=>{Rink.ui.pauseGame();Rink.audio.sync()});
 await p.locator('#panel .tabsA button').last().click();await p.click('.pauseAudio');
 await p.keyboard.press('Escape');
 assert.equal(await p.evaluate(()=>Rink.view.screen),'pause');
 await p.click('.resumeMatch');
 await p.evaluate(()=>{Rink.audio.sync();events();Rink.official.blow('offside',0,1);Rink.audio.sync()});
 assert.deepEqual(names(await ev()),['whistle']);
 const again=await p.evaluate(()=>{Rink.post.skip();Rink.faceoff.drop();return events()});
 assert.ok(names(again).includes('drop'));assert.ok(!names(again).includes('whistle'));
 await p.evaluate(()=>{roundLive();Rink.official.horn();Rink.audio.sync()});
 let q=names(await ev());assert.equal(q.filter(k=>k==='end').length,1);assert.ok(q.includes('period')&&!q.includes('whistle'));
 await p.evaluate(()=>{roundLive();Rink.state.rules.period=3;Rink.state.score[0]=1;Rink.official.horn();Rink.audio.sync()});
 q=names(await ev());assert.equal(q.filter(k=>k==='final').length,1);assert.ok(q.includes('victory')&&!q.includes('whistle')&&!q.some(x=>/^dr\d+$/.test(x)));
 console.log('drop, whistle, period and final OK');
 for(const host of [0,1]){
  const list=await p.evaluate(h=>{roundLive(h);const g=Rink,s=g.state;events();
   const d=g.dir(0),y=g.opp(0)+g.geo.goalEdge*d;Object.assign(s.p,{last:s.user,x:4,y:y-2*d,z:2,holder:null,vy:480*d});
   for(let i=0;i<120;i++){s.tick++;s.age+=g.dt;g.tape.record()}
   s.tick++;s.age+=g.dt;s.p.y=y+2*d;g.official.segment(4,y-2*d,0,1,2);g.playSound('goal');g.audio.sync();return events()
  },host);
  const keys=names(list);console.log('goal, host',host,keys.join(','));
  assert.equal(keys.filter(x=>x==='home'||x==='away').length,1);
  assert.ok(keys.includes(host?'away':'home'));assert.equal(keys.filter(x=>x?.startsWith('dr')).length,0)
 }
 console.log('Open',await p.evaluate(()=>{const g=Rink;for(let i=0;i<204;i++)g.match.tick();g.replay.open();g.audio.sync();return [g.tape.enabled,!!g.tape.clip,g.post.active,g.replay.active,g.state.phase,g.view.screen]}));
 await p.waitForFunction(()=>decoded.includes('replay'),null,{polling:30});
 const replay=await p.evaluate(()=>{
  const g=Rink,r=g.replay;
  for(let i=0;i<60&&r.transitioning;i++){g.audio.sync();r.frame(.02,false)}
  for(let i=0;i<180&&!r.paused;i++){r.frame(.02,false);g.audio.sync()}
  r.change(1);r.pause(true);r.finish();
  for(let i=0;i<60&&r.active;i++){g.audio.sync();r.frame(.02,false)}
  return [events(),g.state.score,r.active]
 });
 assert.deepEqual(replay[1],[1,0]);assert.equal(replay[2],false);assert.ok(!names(replay[0]).some(x=>['home','away','final'].includes(x)));
 console.log('replay',names(replay[0]).join(','));
 await p.evaluate(()=>{let g=Rink;g.ui.lobby();g.audio.sync();for(let i=0;i<60&&g.replay.transitioning;i++)g.replay.reveal(.02);g.audio.sync()});
 const film=async(name,method,n)=>{
  await p.evaluate(([m,n])=>{events();Rink.broadcast[m](n);Rink.audio.sync()},[method,n]);
  await p.waitForFunction(k=>decoded.includes(k),name,{polling:40});
  const result=await p.evaluate(k=>{const g=Rink;g.audio.sync();g.broadcast.suspend();g.audio.sync();g.broadcast.skip();g.audio.sync();
   if(g.broadcast.canJump){g.broadcast.jump();g.audio.sync()}
   g.broadcast.skip();g.audio.sync();
   return [events().filter(e=>e[0]===k).map(e=>e[1]),stops.filter(x=>x===k).length,g.broadcast.active]},name);
  assert.ok(result[0].length>=2&&result[1]>=2&&!result[2],JSON.stringify(result));
  if(name==='cup')assert.ok(result[0].includes(24));
  console.log(name,result)
 };
 for(const [k,m,n] of [['entrance','preview',8],['final','preview',2],['show','preview',0],['semi','celebrate',4],['win','celebrate',8],['cup','celebrate',2]])await film(k,m,n);
 await p.evaluate(()=>{roundLive();const s=Rink.state;s.p.holder=s.user;s.p.y=125;s.p.x=20;events()});
 for(let i=0;i<23;i++){await p.waitForTimeout(70);await p.evaluate(()=>Rink.audio.sync())}
 const pressure=names(await ev());assert.ok(!pressure.some(x=>x?.startsWith('dr')),pressure.join(','));
 console.log('attack',pressure);
 await p.evaluate(()=>{Rink.ui.toggleSound();events()});
 await p.waitForTimeout(330);
 assert.ok(await p.evaluate(()=>buses[0].context.state==='suspended'));
 await p.evaluate(()=>{Rink.ui.toggleSound()});await p.waitForFunction(()=>buses[0].context.state==='running',null,{polling:30});
 await p.evaluate(()=>{Rink.ui.toggleSound();events();roundLive();Rink.physics.goalFor(0);Rink.audio.sync()});
 assert.equal((await ev()).length,0);
 await p.close();
 for(const [w,h] of [[320,560],[390,844],[812,375]]){
  const q=await page(w,h,true);
  await q.tap('[data-front=settingsA]');await q.tap('#sound');await shot(q,w);
  const bounds=await q.evaluate(()=>[...document.querySelectorAll('#mixPanel,.mxWrap,#mxFaders,#mxFaders label')].map(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]));
  assert.ok(bounds.every(([x,y])=>x<=1&&y<=1),JSON.stringify(bounds));
  await q.tap('#mxAudio');await q.tap('#mxFold');
  assert.equal(await q.evaluate(()=>Rink.view.muted),true);
  assert.equal(await q.evaluate(()=>document.getElementById('home').inert),false);
  await q.close()
 }
 assert.deepEqual(errs,[]);console.log('PASS')
 }finally{await br.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
