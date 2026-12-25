'use strict';
// node tests/review.cjs [URL]
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true});
 try{
 for(const [w,h,file]of [[390,844,'Led_Rev_05.07a.html'],[844,390,'index.html'],[320,568,'Led_Rev_05.07a.html'],[1280,720,'index.html']]){
  const errors=[],touch=w<1000;
  const p=await browser.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,offline:!process.argv[2]});
  p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
  p.setDefaultTimeout(7500);
  await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f;localStorage.setItem('led.difficulty.v1','normal')});
  await p.goto(process.argv[2]||pathToFileURL(path.resolve(__dirname,'..',file)).href);
  await p.evaluate(()=>{frame(0);frame(25);frame(50)});
  const tap=async sel=>{const el=typeof sel==='string'?p.locator(sel):sel;await (touch?el.tap():el.click())};
  const btn=t=>tap(p.locator('#panel button').filter({hasText:t}).first());
  const screen=()=>p.evaluate(()=>Rink.view.screen);
  const inspect=async(finished=false,kind='match')=>{
   const before=await p.evaluate(()=>JSON.stringify([Rink.state.tick,Rink.state.score,Rink.state.time,localStorage.getItem('led.cup.0502')]));
   const prev=await screen();
   await tap('.matchReview');assert.equal(await screen(),'review');
   await p.evaluate(()=>frame(80));
   assert.equal(await p.locator('.reviewRow:visible').count(),13);
   assert.equal(await p.evaluate(()=>{let panel=document.querySelector('#panel');return panel.scrollWidth>panel.clientWidth+1||[...panel.querySelectorAll('.reviewRow b,button,.reviewRow span')].some(b=>b.scrollWidth>b.clientWidth+1)}),false);
   if(process.env.LED_SHOTS&&!finished)await p.screenshot({path:path.join(process.env.LED_SHOTS,w+'-review.png')});
   await tap('.reviewSwitch button:nth-child(2)');
   assert.ok(await p.locator('.shotMap svg').isVisible());
   const dots=await p.locator('.shotMap svg title').count();
   let subtotal=0;
   for(const i of [2,3]){
    await tap('.shotFilters button:nth-child('+i+')');
    subtotal+=await p.locator('.shotMap svg title').count()
   }
   assert.equal(dots,subtotal);
   await tap('.reviewSwitch button:nth-child(3)');
   assert.equal(await p.locator('.reviewRow:visible').count(),10);
   assert.ok(await p.locator('.who').isVisible());
   assert.equal(await p.evaluate(()=>{const root=document.querySelector('#panel');return root.scrollWidth>root.clientWidth+1}),false);
   const wait=p.waitForEvent('download');await tap('.reviewExport');const dl=await wait;
   assert.match(dl.suggestedFilename(),/^Led_05\.07a_match_/);
   const report=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
   assert.equal(report.finished,finished);assert.equal(report.mode,kind);
   assert.equal(report.version,'05.07a');
   assert.equal(report.shots.length,dots);
   assert.equal(report.tracking.partial,false);
   assert.ok(report.possession.liveSeconds>=0);
   assert.ok(report.controlled.shots<=report.totals.shots[0]);
   assert.equal(report.settings.difficulty,'normal');
   assert.equal(report.clubs.length,2);
   assert.deepEqual(report.totals.score,await p.evaluate(()=>Rink.state.score));
   assert.deepEqual(report.totals.pass,await p.evaluate(()=>Rink.state.stats.pass));
   assert.ok(report.recent.length<=24);
   assert.deepEqual(report.strength,await p.evaluate(()=>Rink.penalties.sizes()));
   assert.deepEqual(report.whistles.map(q=>q.reason),await p.evaluate(()=>Rink.state.rules.history.map(q=>q.reason)));
   if(report.whistles.length&&!finished)assert.equal(typeof report.whistles.at(-1).clockSeconds,'number');
   if(touch)await tap('.reviewBack');else await p.keyboard.press('Escape');
   assert.equal(await screen(),prev);
   assert.equal(await p.evaluate(()=>JSON.stringify([Rink.state.tick,Rink.state.score,Rink.state.time,localStorage.getItem('led.cup.0502')])),before);
   return report
  };
  const finish=()=>p.evaluate(()=>{let g=Rink,s=g.state;s.score=[3,1];s.rules.period=s.rules.periods;s.time=.001;s.phase='live';s.draw.done=true;s.tick++;g.official.before();g.match.tick()});
  await tap('#playFive');
  await p.evaluate(()=>{const g=Rink;for(let i=0;i<1300;i++)g.match.tick(g.dt/.75);g.ui.showHUD()});
  await tap('#pause');const result=await inspect();assert.equal(result.settings.players,5);
  await tap('.saveMatch');await btn('В главное меню');await tap('#resumeQuick');await tap('#pause');
  await tap('.matchReview');
  const loaded=await p.evaluate(()=>Rink.review.capture());
  for(const key of ['goals','shots','controlled','possession','whistles','faceoffs','fouls'])assert.deepEqual(loaded[key],result[key]);
  assert.equal(loaded.tracking.segments,2);assert.deepEqual(loaded.totals.score,result.totals.score);
  await tap('.reviewBack');
  await btn('Продолжить');await finish();await inspect(true);
  await btn('Реванш');await tap('#pause');assert.equal(await p.evaluate(()=>Rink.review.capture().totals.score.join()),'0,0');
  await btn('В главное меню');await tap('#cup');await btn('Жеребьёвка');await btn('Начать Кубок');await btn('Играть 5×5');await finish();await inspect(true,'cup');
  await btn('Играть 5×5');assert.equal(await screen(),'play');
  await tap('#pause');await tap('.matchReview');assert.equal(await screen(),'review');await tap('.reviewBack');
  await p.evaluate(()=>{Rink.cupPanel.leave();Rink.ui.lobby()});
  await tap('#play');await btn('3×3 · упрощённые');await tap('#pause');
  await tap('.matchReview');assert.equal(await p.evaluate(()=>Rink.review.capture().settings.players),3);
  assert.equal(await p.evaluate(()=>Rink.review.capture().settings.rules),'simple');
  await tap('.reviewBack');await btn('В главное меню');
  assert.equal(await p.evaluate(()=>Rink.review.capture()),undefined);
  assert.deepEqual(errors,[]);console.log('OK',w,h,file);await p.close()
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
