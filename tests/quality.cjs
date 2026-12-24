'use strict';
// Проверки переключения, интерфейса и выгрузки. Время синтетическое.
const assert=require('node:assert/strict');
const {boot,storage}=require('./fixture.cjs');
const {setup,scripts}=require('./mesh-lab.cjs');
const bundle=scripts('Led_Rev_05.06f.html');
function menu(){
 storage.clear();
 const {game:g,el,key,items,ctx}=boot(375,690,true);
 const q=g.quality,v=g.view,s=g.state;
 ctx.devicePixelRatio=3;g.camera.resize();
 const click=t=>{const b=items.find(n=>n.innerHTML.startsWith('<span>'+t));assert.ok(b,t);b.onclick()};
 assert.equal(q.choice,'auto');assert.equal(q.active,'120');assert.equal(v.can.width,750);
 el('graphics').onclick();assert.equal(v.screen,'graphics');
 key('Escape');assert.equal(v.screen,'home');
 el('graphics').onclick();click('Экономный');
 assert.equal(v.screen,'home');assert.equal(q.active,'60');assert.equal(v.can.width,563);
 assert.equal(boot().game.quality.choice,'60');
 el('playFive').onclick();g.ui.pauseGame();
 const snapshot=()=>JSON.stringify([s.tick,s.time,s.p.x,s.p.y,s.user.x,s.user.y,g.camera.vector(1,.5),g.camera.mouse(135,244)]);
 const old=snapshot();
 click('Графика');key('Escape',false);key('Escape');assert.equal(v.screen,'pause');
 click('Графика');click('Максимум');assert.equal(q.active,'full');assert.equal(v.screen,'pause');
 assert.equal(v.can.width,750);assert.equal(snapshot(),old);
 click('Графика');click('Высокие');g.ui.resumeGame();
 assert.equal(v.screen,'play');assert.equal(q.choice,'120');assert.equal(snapshot(),old);
 assert.equal(boot().game.quality.choice,'120');assert.equal(q.label,'Высокие');
 for(let i=0;i<500;i++)q.observe(36,true,s.events);
 assert.equal(q.active,'120');assert.equal(snapshot(),old);
 q.set('auto');
 const feed=(ms,n,active=true)=>{for(let i=0;i<n;i++)q.observe(ms,active,s.events)};
 feed(25,80);feed(10,200);feed(25,80);feed(25,120,false);
 assert.equal(q.active,'120');feed(25,80);assert.equal(q.active,'60');assert.equal(snapshot(),old);
 feed(10,1200);assert.equal(q.active,'60');feed(16,250);assert.equal(q.active,'60');
 feed(10,400);assert.equal(q.active,'120');feed(25,640);assert.equal(q.active,'60');
 feed(10,4000);assert.equal(q.active,'60');assert.equal(snapshot(),old);
 q.observe(10,true,[]);assert.equal(q.active,'120');
 storage.set('led.graphics.v1','unknown');assert.equal(boot().game.quality.choice,'auto');
 console.log('OK · меню, пауза, ввод, сохранение, ручной режим, пороги, защита от частых переключений')
}
async function recording(choice){
 const {g,doc,win}=setup('p60','base','game',bundle,{globalThis:{Math,location:{hash:'#perf',search:'?quality='+choice}},setTimeout(){}});
 const link={click(){}},create=doc.createElement;
 doc.createElement=tag=>tag==='a'?link:create(tag);
 const {state:s,view:v,quality:q,camera:l}=g;
 assert.equal(q.choice,choice);
 v.muted=true;g.profiles.switchTo(true);Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
 g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['brook','wolves'],periods:3,length:2});
 s.phase='live';s.draw.done=true;
 g.match.tick=()=>{s.tick++;s.age+=g.dt;s.user.x+=.001;s.p.x+=.001};
 const render=l.render;
 let painted=0;
 l.render=()=>{if(g.main.perf.measuring&&painted++<2)render()};
 let marked=false;
 doc.getElementById('pause').classList.toggle=(id,value)=>{if(id==='perfReady')marked=value};
 const loop=win.gameFrame;
 loop(0);
 for(let j=1;j<=7000;j++)loop(j*10);
 g.main.perf.options()[0][1]();
 assert.match(link.download,/^Led_05\.06f_/);
 const data=JSON.parse(await require('node:buffer').resolveObjectURL(link.href).text());
 URL.revokeObjectURL(link.href);
 assert.ok(marked);
 assert.equal(data.cadence.samples.length,data.costs.samples);
 assert.equal(data.cadence.samples[0].length,data.cadence.columns.length);
 assert.equal(data.cadence.samples[0].at(-1),10);
 assert.deepEqual(data.cadence.runsNear60,[]);
 assert.equal(data.status,'complete');assert.equal(data.live.frames,6000);
 const r=data.renderer,low=choice==='60',frames=low?3600:6000;
 assert.equal(data.render.frames,frames);assert.equal(data.render.hz,low?60:100);
 assert.equal(data.render.skipped,6000-frames);assert.equal(data.quality.segments[0].limitHz,low?60:null);
 assert.equal(data.rows.filter(r=>r[3]).length,frames);
 assert.equal(r.requested,g.renderer.id);assert.equal(r.frames,frames);
 assert.equal(Object.values(r.paths).reduce((a,b)=>a+b),r.frames);
 assert.ok(r.models>0);assert.equal(r.models,r.sprites+r.cpuModels+r.webglModels);
 if(r.requested==='webgl2'){assert.equal(r.reason,'unavailable');assert.equal(r.cpuModels,r.models)}
 else{assert.ok(r.sprites>0);assert.ok(r.peakSpriteBytes<=8*1024*1024)}
 assert.equal(data.live.rafHz,100);assert.equal(data.motion.zero,low?0:600);
 assert.equal(data.motion.eitherMoved,low?0:600);assert.equal(data.quality.choice,choice);
 assert.equal(data.quality.segments.length,1);const record=data.quality.segments[0];
 assert.equal(record.live,6000);assert.equal(record.id,choice==='auto'?'120':choice);
 assert.equal(record.scale,choice==='60'?1.5:choice==='full'?3:2);
 assert.deepEqual(data.canvas,choice==='60'?[563,1035]:[750,1380]);
 assert.equal(data.costs.samples,Math.floor(frames/11));
 assert.ok(data.costs.visibleModels.mean>0);assert.ok(data.costs.renderMs.mean>=data.costs.modelsMs.mean);
 const perf=g.main.perf;
 g.ui.resumeGame=()=>{};
 perf.options().at(-1)[1]();assert.equal(marked,false);
 perf.frame(0,1,true);perf.frame(10000,1,true);
 let t=10000;
 for(const n of [11,157]){
  for(let i=0;i<n;i++)perf.frame(t+=1000/60,1,true);
  perf.frame(t+=10,1,false);perf.frame(t+=10,1,true)
 }
 perf.options()[0][1]();
 const test=JSON.parse(await require('node:buffer').resolveObjectURL(link.href).text());
 URL.revokeObjectURL(link.href);
 assert.deepEqual(test.cadence.runsNear60.map(a=>[a.firstRow,a.frames]),[[13,157]]);
 assert.equal(marked,false);
 console.log('OK · JSON',choice,record,data.costs.samples)
}
async function glRecording(){
 const {g,doc,win}=setup('p60','base','game',bundle,{globalThis:{Math,location:{hash:'#perf',search:'?quality=120'}},setTimeout(){}});
 const trace=require('./gl-trace.cjs')(doc),create=doc.createElement,link={click(){}};
 doc.createElement=tag=>tag==='a'?link:create(tag);
 const {state:s,view:v}=g;
 v.muted=true;g.profiles.switchTo(true);Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
 g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['brook','wolves'],periods:3,length:2});
 s.phase='live';s.draw.done=true;
 g.match.tick=()=>{s.tick++;s.age+=g.dt};
 const loop=win.gameFrame;
 loop(0);loop(10000);
 for(let j=1;j<=33;j++)loop(10000+j*1000/60);
 g.main.perf.options()[0][1]();
 const data=JSON.parse(await require('node:buffer').resolveObjectURL(link.href).text());
 URL.revokeObjectURL(link.href);
 assert.equal(data.renderer.paths.webgl2,33);
 assert.equal(data.renderer.drawCalls,66);
 assert.ok(data.renderer.atlasPixels<data.renderer.fullPixels);
 assert.ok(data.renderer.rectPixels<=data.renderer.atlasPixels);
 assert.equal(data.renderer.cpuModels,0);assert.ok(data.renderer.uploadBytes>0);
 assert.equal(data.cadence.runsNear60[0].frames,33);
 assert.equal(data.cadence.samples.length,3);assert.equal(data.cadence.samples.at(-1).at(-1),null);
 assert.ok(data.cadence.samples.every(a=>a.at(-2)==='webgl2'));
 for(const name of ['geometryMs','submitMs','compositeMs','arenaMs','iceMs','standsMs','boardsMs','netsMs','surfaceMs','depthQueueMs','puckMs','overlayMs'])assert.ok(data.costs[name].mean>0);
 assert.ok(trace.sheet.width>0);
 console.log('OK · запись команд WebGL, привязка затрат к следующему интервалу')
}
(async()=>{
 menu();await glRecording();for(const id of ['auto','60','120','full'])await recording(id)
})().catch(err=>{console.error(err);process.exitCode=1});
