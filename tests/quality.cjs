'use strict';
// Проверки переключения, интерфейса и выгрузки. Время синтетическое.
const assert=require('node:assert/strict');
const {boot,storage}=require('./fixture.cjs');
const {setup,scripts}=require('./mesh-lab.cjs');
const bundle=scripts('Led_Rev_05.06d.3.html');
function menu(){
 storage.clear();
 const {game:g,el,key,items,ctx}=boot(375,690,true);
 const q=g.quality,v=g.view,s=g.state;
 ctx.devicePixelRatio=3;g.camera.resize();
 const click=t=>{const b=items.find(n=>n.innerHTML.includes(t));assert.ok(b,t);b.onclick()};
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
 click('Графика');click('Плавность');g.ui.resumeGame();
 assert.equal(v.screen,'play');assert.equal(q.choice,'120');assert.equal(snapshot(),old);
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
 const loop=win.gameFrame;
 loop(0);
 for(let j=1;j<=7000;j++)loop(j*10);
 g.main.perf.options()[0][1]();
 assert.match(link.download,/^Led_05\.06d\.3_/);
 const data=JSON.parse(await require('node:buffer').resolveObjectURL(link.href).text());
 URL.revokeObjectURL(link.href);
 assert.equal(data.status,'complete');assert.equal(data.live.frames,6000);
 const r=data.renderer;
 assert.equal(r.requested,g.renderer.id);assert.equal(r.frames,data.live.frames);
 assert.equal(Object.values(r.paths).reduce((a,b)=>a+b),r.frames);
 assert.ok(r.models>0);assert.equal(r.models,r.sprites+r.cpuModels+r.webglModels);
 if(r.requested==='webgl2'){assert.equal(r.reason,'unavailable');assert.equal(r.cpuModels,r.models)}
 else{assert.ok(r.sprites>0);assert.ok(r.peakSpriteBytes<=8*1024*1024)}
 assert.equal(data.live.rafHz,100);assert.equal(data.motion.zero,600);
 assert.equal(data.motion.eitherMoved,600);assert.equal(data.quality.choice,choice);
 assert.equal(data.quality.segments.length,1);const record=data.quality.segments[0];
 assert.equal(record.live,6000);assert.equal(record.id,choice==='auto'?'120':choice);
 assert.equal(record.scale,choice==='60'?1.5:choice==='full'?3:2);
 assert.deepEqual(data.canvas,choice==='60'?[563,1035]:[750,1380]);
 assert.equal(data.costs.samples,Math.floor(6000/11));
 assert.ok(data.costs.visibleModels.mean>0);assert.ok(data.costs.renderMs.mean>=data.costs.modelsMs.mean);
 console.log('OK · JSON',choice,record,data.costs.samples)
}
(async()=>{
 menu();for(const id of ['auto','60','120','full'])await recording(id)
})().catch(err=>{console.error(err);process.exitCode=1});
