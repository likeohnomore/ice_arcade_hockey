'use strict';
// Подлинные записи беты создаются в изолированном профиле Chromium.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
 try{
  const p=await browser.newPage({viewport:{width:375,height:690},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.testFrame=f});
  const boot=async(rev='07.01')=>{
   await p.goto(pathToFileURL(path.resolve('Led_Rev_'+rev+'.html')).href);
   await p.evaluate(()=>{window.testFrame(25);Rink.view.muted=true});
   assert.deepEqual(errors,[])
  };
  const tap=sel=>p.locator(sel).first().tap();
  const press=text=>p.locator('#panel button:visible').filter({hasText:text}).first().tap();
  const screen=async name=>assert.equal(await p.evaluate(()=>Rink.view.screen),name);
  const check=async()=>{
   assert.doesNotMatch(await p.locator('#panel').innerText(),/КХЛ|NHL|упрощённ|сравнить правила|профиль правил/i);
   assert.equal(await p.locator('[data-field=rulesetId],[data-field=periods]').count(),0);
   assert.deepEqual(errors,[])
  };
  const shot=async n=>{if(process.env.LED_SHOTS)await p.screenshot({path:path.join(process.env.LED_SHOTS,n+'.png')})};
  const status=()=>p.evaluate(()=>{const s=Rink.state,r=s.rules;return [s.skaterCount,r.rulesetId,r.hybrid,r.periods,r.length,r.stage]});
  await boot();await tap('[data-front=settingsA]');await shot('settings');await tap('#rules');await screen('rules');
  await check();await shot('rules');assert.equal(await p.locator('[data-field=length]').count(),6);
  await tap('#opt-length-5');await tap('#guideOpen');await screen('ruleGuide');await check();
  await tap('#panel .backC');await screen('rules');await tap('#panel .nextC');
  await boot();await tap('#play');await screen('play');
  assert.deepEqual(await status(),[3,'standard',true,3,5,'match']);
  await tap('#pause');await tap('.whyCall');await screen('ruleCall');await press(/Правила на льду/);
  await screen('ruleReference');await check();await tap('#panel .backC');await screen('ruleCall');
  await boot();await tap('#cup');await check();await shot('cup');
  await press(/Период ·/);await check();assert.match(await p.locator('#panel').innerText(),/Период · 10 мин/);
  await press(/Сложность ·/);await press(/Жеребьёвка/);await check();
  console.log('OK · match, six durations, 3x3, guide, cup settings and draw');
  await p.evaluate(()=>localStorage.clear());await boot('06.10');
  const source=await p.evaluate(()=>{
   const g=Rink,s=g.state,C=g.cup;
   const cfg={rulesetId:'simple',length:1,periods:1};
   g.ui.startGame('match',false,3,null,{...cfg,clubs:['bears','wolves']});
   s.phase='live';s.draw.done=true;s.tick++;g.official.before();
   g.penalties.signal(s.lines[0].all[0],'trip',null,{stop:true});g.official.restart();
   const v=g.checkpoint.snapshot();v.score=[3,2];v.time=21;
   const c=C.create(16,'bears',{...cfg,difficulty:'normal'},321),pair=C.pair(c);
   g.ui.startGame('match',false,5,null,{...c.cfg,clubs:pair,host:C.host(c),medical:{plans:pair.map(id=>C.plan(c,id))}});
   c.checkpoint=g.checkpoint.snapshot();c.checkpoint.score=[4,1];
   return {'led.match.rules.v1':v.cfg,'led.match.save.0501':v,'led.cup.0502':c,'led.ruleSchool.v1':{khl:['entry','clear'],nhl:['clear','race'],simple:['save','clear','bad']}}
  });
  assert.equal(source['led.match.save.0501'].box.calls.length,1);
  assert.equal(source['led.cup.0502'].cfg.periods,1);
  await boot();
  await p.evaluate(d=>{localStorage.clear();localStorage.setItem('led.0610.chosen','1');for(const [k,v]of Object.entries(d))localStorage.setItem('led.0610.'+k,JSON.stringify(v))},source);
  await boot();await screen('home');
  assert.deepEqual(await p.evaluate(()=>Rink.ruleSchool.completed().sort()),['clear','entry','race','save']);
  await p.evaluate(()=>{Rink.ui.practices();Rink.ruleSchool.menu()});
  await press(/Формат ·/);await check();assert.match(await p.locator('#panel').innerText(),/Формат · 3×3/);
  await press(/Гонка за шайбой/);await check();
  await boot();await tap('#resumeQuick');await screen('play');
  assert.deepEqual(await status(),[3,'standard',true,1,1,'match']);
  assert.deepEqual(await p.evaluate(()=>{const v=Rink.checkpoint.snapshot();return [v.score,v.time,v.box.calls.length,v.box.calls[0].left,v.cfg.periods]}),[[3,2],21,1,120,1]);
  await boot();await tap('#cup');await check();await tap('#panel .nextC');await screen('play');
  assert.deepEqual(await status(),[5,'standard',true,1,1,'cup']);
  assert.deepEqual(await p.evaluate(()=>Rink.state.score),[4,1]);
  await boot();await tap('#playFive');assert.deepEqual(await status(),[5,'standard',true,3,1,'match']);
  assert.ok(await p.evaluate(d=>Object.entries(d).every(([k,v])=>localStorage.getItem('led.0610.'+k)===JSON.stringify(v)),source));
  assert.deepEqual(errors,[]);
  console.log('OK · 06.10 single-period match with penalty, cup checkpoint, school union, fresh game, original slots untouched')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
