'use strict';
// node tests/phone-0604a.cjs [optional screenshot directory]
// Real DOM and browser layout. The clock stands still for navigation checks.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 const errors=[],issues=[],screens={};
 try{
 const p=await b.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:1});
 p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 await p.addInitScript(()=>{window.requestAnimationFrame=fn=>{window.step=fn;return 1}});
 await p.goto(pathToFileURL(path.resolve('Led_Rev_06.04a.html')).href);
 const evaluate=f=>p.evaluate(f);
 const click=async selector=>p.evaluate(selector=>{
  const el=document.querySelector(selector);
  if(!el||!el.offsetHeight||el.disabled)throw Error(Rink.view.screen+' · '+selector);
  el.click()
 },selector);
 const home=()=>evaluate(()=>{Rink.ui.lobby();document.querySelector('[data-front=playA]').click()});
 let id='';
 const snap=async(name)=>{
  const report=await evaluate(()=>{
   const root=Rink.view.screen==='play'?document.querySelector('#hud'):Rink.view.screen==='home'?document.querySelector('#home'):document.querySelector('#panel');
   const rect=e=>e.getBoundingClientRect(),r=rect(root),found=[];
   const body=root.querySelector('.bodyC');if(body&&body.scrollWidth>body.clientWidth+3)found.push('body '+body.scrollWidth+'/'+body.clientWidth);
   const buttons=[...root.querySelectorAll('button')].filter(e=>e.offsetHeight);
   if(r.left< -2||r.right>innerWidth+2||root.scrollWidth>root.clientWidth+3)found.push('viewport '+[r.left,r.right,innerWidth,root.scrollWidth,root.clientWidth].join('/'));
   for(const e of buttons){
    const t=e.textContent.trim().slice(0,20);
    const x=rect(e);
    if(x.left<r.left-3||x.right>r.right+3||e.scrollWidth>e.clientWidth+3)found.push(t+' '+Math.round(x.left)+'..'+Math.round(x.right)+' '+e.scrollWidth+'/'+e.clientWidth);
    if(e.matches('.tabsA button,.reviewSwitch button')){
     for(const other of e.parentElement.children){
      if(other!==e&&other.offsetHeight&&rect(other).left<x.right-1&&rect(other).right>x.left+1&&rect(other).top<x.bottom-1&&rect(other).bottom>x.top+1)found.push('tabs '+t)
     }
    }
   }
   for(const block of root.querySelectorAll('.scoreboard,.gaugeC,.kitName,.targetClub,.dockC button')){
    if(block.offsetHeight&&(block.scrollHeight>block.clientHeight+3||block.scrollWidth>block.clientWidth+3))found.push('clip '+block.className)
   }
   if(root.id==='hud'){
    const box=rect(root.querySelector('.scorebox'));
    if(box.left<rect(root.querySelector('#benchB')).right||box.right>rect(root.querySelector('#pause')).left)found.push('scorebox')
   }
   return {found,screen:Rink.view.screen,buttons:buttons.length}
  });
  if(report.found.length)issues.push([id,name,report.found.slice(0,4)]);
  screens[id]=(screens[id]||0)+1;
  if(process.argv[2]&&['360','320','740','1280'].includes(id)){
   await p.screenshot({path:path.resolve(process.argv[2],id+name+'.png'),timeout:3000})
  }
 };
 for(const [width,height] of [[360,658],[320,568],[375,684],[390,844],[412,780],[658,360],[740,360],[844,390],[1280,720]]){
  id=String(width);await p.setViewportSize({width,height});
  await evaluate(()=>{Rink.controls.device('touch');Rink.view.muted=true;Rink.camera.resize()});
  await home();await snap('home');await click('#choose0');await snap('clubs');
  await click('#panel .tabsA button:nth-child(3)');
  await evaluate(()=>{const el=document.querySelector('#queryA');el.value='Волки';el.oninput()});
  assert.equal(await evaluate(()=>document.querySelectorAll('.clubA').length),1);
  await click('#resetA');assert.equal(await evaluate(()=>document.querySelectorAll('.clubA').length),32);
  await click('.clubA[data-id=wolves]');await click('#styleA');await snap('kits');
  const before=await evaluate(()=>Rink.rosterPanel.ids());
  await click('.pickClub');await click('.clubA[data-id=comets]');await click('#panel .dockC .backC');
  assert.deepEqual(await evaluate(()=>Rink.rosterPanel.ids()),before);
  await home();
  await click('#clubs');await snap('roster');await click('#panel .list button:nth-child(3)');await snap('playerCard');await click('#panel .list button:first-child');await snap('goalieCard');await home();await click('#cup');await snap('cup');await click('.dockC .nextC');await snap('drawCup');await click('.dockC .backC');await home();
  await click('#practice');for(let i=1;i<=4;i++){await click('#panel .tabsA button:nth-child('+i+')');await snap('drill'+i)}
  await home();await click('#help');await snap('guide');await click('#panel .dockC .nextC');await snap('mobile');await click('.dockC .backC');await click('.tabsA:first-child button:nth-child(2)');await click('.dockC .nextC');await snap('bindings');await click('#bindDone');await home();
  await click('[data-front=settingsA]');await snap('settings');await click('#pace');await snap('pace');await click('.dockC .backC');await click('#rules');await snap('rules');await home();
  await click('[data-front=settingsA]');await click('#teamPlan');await snap('plan');await click('.powerPlan');await snap('power');await home();
  await click('[data-front=settingsA]');await click('#graphics');await snap('graphics');await click('.limitB');
  assert.equal(await evaluate(()=>Rink.quality.capped),true);await click('#graphics');await click('.limitB');
  await p.evaluate(data=>Rink.design.result(data,'<p>Протокол</p>',null,Rink.ui.lobby),require('../prototype-e/sample.json'));await snap('end');await click('.matchReview');
  for(let i=1;i<=4;i++){await click('.reviewSwitch button:nth-child('+i+')');await snap('review'+i)}
  await click('.reviewBack');await home();
  await evaluate(()=>Rink.rosterPanel.apply(['comets','wolves']));
  await click('#playFive');await snap('play');await click('#benchB');await snap('bench');
  const first=await evaluate(()=>document.querySelector('#panel .note').innerText);
  await click('#panel .dockC .nextC');assert.equal(await evaluate(()=>Rink.view.screen),'play');
  await click('#pause');await snap('pause');await click('#panel .tabsA button:nth-child(2)');await snap('team');
  await click('#panel .tabsA button:nth-child(3)');await snap('options');await click('.benchBtn');
  assert.equal(await evaluate(()=>document.querySelector('#panel .note').innerText),first);
  await click('[data-tab=players]');await snap('players');await click('.linePick');await snap('reserve');
  await click('.reselectB');await click('[data-tab=net]');await snap('net');await click('#panel .dockC .backC');
  assert.equal(await evaluate(()=>document.querySelector('.tabsA [aria-pressed=true]').textContent),'Параметры');
  await click('#panel .dockC .nextC');await click('#benchB');await click('#panel .linePick:nth-child(2)');
  assert.equal(await evaluate(()=>Rink.bench.entry(0).index),1);
  await click('#benchB');await click('[data-tab=players]');await click('.linePick');await click('.linePick');
  assert.equal(await evaluate(()=>Rink.view.screen),'play');
  await click('#benchB');await click('[data-tab=net]');await click('.pullAction');
  assert(await evaluate(()=>Rink.bench.entry(0).pull));await click('#benchB');await snap('extra');
  await click('[data-tab=net]');await click('#panel .list .hot');
  assert(!await evaluate(()=>Rink.bench.entry(0).pull));await click('#pause');await click('#panel .list .muted');
  assert.equal(await evaluate(()=>Rink.view.screen),'pause');await click('#panel .list .muted');
  assert.equal(await evaluate(()=>Rink.view.screen),'home');
  await click('#playFive');
  await evaluate(()=>{
   let t=0;window.step(0);
   while(Rink.state.phase==='ready'&&t<250)window.step((++t)*1000/60);
   if(Rink.state.phase!=='live')throw Error('Live match required');
   Rink.penalties.signal(Rink.state.men.find(m=>m.t===1),'trip',null,{stop:true});Rink.ui.showHUD();
   while(Rink.state.phase!=='ready'&&t<540)window.step((++t)*1000/60);
   if(Rink.state.phase!=='ready'||Rink.view.$('strength').hidden)throw Error('No penalty on scoreboard')
  });
  await snap('penalty');await click('#pause');await snap('pausePenalty');
  assert(await evaluate(()=>document.querySelector('.ruleCard').textContent.includes('Подножка')));
  await click('.benchBtn');await click('[data-tab=net]');await click('.linePick');
  assert.equal(await evaluate(()=>Rink.bench.entry(0).goal),30);
  await evaluate(()=>{Rink.bench.entry(0).locked=true;Rink.ui.showHUD()});
  await click('#benchB');
  assert(await evaluate(()=>document.querySelector('.tipB').textContent.includes('проброса')&&!document.querySelector('.linePick')));
  await click('#panel .dockC .nextC');await evaluate(()=>{Rink.bench.entry(0).locked=false});
  await click('#pause');await click('.saveMatch');await click('#panel .dockC .nextC');await click('#pause');await click('.saveMatch');
  assert(await evaluate(()=>!!document.querySelector('.saveMatch').dataset.ask));await click('.saveMatch');
  assert(await evaluate(()=>document.querySelector('.saveMatch').textContent.includes('Сохранено')));
  await click('#panel .dockC .nextC');await p.keyboard.press('b');
  assert.equal(await evaluate(()=>Rink.view.screen),'bench');await p.keyboard.press('Escape');
  assert.equal(await evaluate(()=>Rink.view.screen),'play');
  await evaluate(()=>{
   const pad={index:0,connected:true,mapping:'standard',id:'Xbox',buttons:Array.from({length:17},()=>({pressed:false})),axes:[0,0,0,0]};
   Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
   let t=10000;
   function press(i){pad.buttons[i].pressed=true;Rink.pad.poll(t+=20);pad.buttons[i].pressed=false;Rink.pad.poll(t+=20)}
   press(10);
   if(Rink.view.screen!=='bench')throw Error('L3 should open the bench');
   press(1);
   if(Rink.view.screen!=='play')throw Error('Controller back');
   delete navigator.getGamepads;Rink.controls.device('touch');
   Rink.ui.lobby();localStorage.clear()
  })
 }
 await p.setViewportSize({width:360,height:658});
 await home();await evaluate(()=>{Rink.controls.device('touch');Rink.rosterPanel.apply(['comets','wolves'])});
 await click('#playFive');
 const sample=await evaluate(()=>{
  const g=Rink, saved=g.camera.render;g.camera.render=()=>{};
  for(let i=1;i<=1160;i++)window.step(100000+i*1000/120);
  g.camera.render=saved;
  return {phase:g.state.phase,stats:g.main.frameStats()}
 });
 assert.equal(sample.phase,'live');assert(sample.stats.frames>100);
 await click('#pause');await click('#panel .tabsA button:last-child');
 assert(await evaluate(()=>!!document.querySelector('.framesB')?.offsetHeight));
 if(process.argv[2])await p.screenshot({path:path.resolve(process.argv[2],'360live.png')});
 await click('.pauseGraphics');await click('.limitB');
 assert.equal(await evaluate(()=>Rink.main.frameStats()),null);
 await click('#panel .dockC .nextC');await click('#benchB');
 await click('#panel .linePick:nth-child(2)');
 assert(await evaluate(()=>Rink.bench.entry(0).queue.length>0));
 await click('#benchB');await click('.stopB');assert.equal(await evaluate(()=>Rink.bench.entry(0).queue.length),0);
 await p.reload();assert(await evaluate(()=>Rink.quality.capped));
 console.log('OK · live timing, cap persistence, queued shift, cancellation');
 console.log(JSON.stringify({screens,errors,issues}));assert.equal(errors.length,0);assert.equal(issues.length,0)
 }finally{await b.close()}
})()
