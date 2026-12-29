'use strict';
// node tests/integration-0702.cjs [каталог опубликованной сборки]
// Изолированные профили Chromium и локальный HTTP-сервер, без записей в профиль игрока.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),dist=path.resolve(process.argv[2]||root);
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),p=u.pathname.split('/');
 const folder=p[1]==='rev'?dist:root;
 const file=path.resolve(folder,p.slice(2).join('/')||'index.html');
 if(!file.startsWith(folder+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
  res.writeHead(404);res.end();return
 }
 const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.webmanifest':'application/manifest+json'};
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res)
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const b=await chromium.launch({...process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'},headless:true});
 const base='http://127.0.0.1:'+server.address().port,home=base+'/rev/';
 const errors=[];
 try{
 const p=await b.newPage({viewport:{width:375,height:690},isMobile:true,hasTouch:true,acceptDownloads:true});
 const context=p.context();
 p.on('pageerror',err=>errors.push(err.message));
 p.setDefaultTimeout(15000);
 await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.testFrame=f});
 const evalPage=(...args)=>p.evaluate(...args);
 const boot=async(url=home)=>{
  await p.goto(url);await evalPage(()=>{window.testFrame(25);Rink.view.muted=true});
  if(errors.length)throw Error(errors.join(', '))
 };
 const tap=selector=>p.locator(selector).first().tap();
 const check=async screen=>assert.equal(await evalPage(()=>Rink.view.screen),screen);
 const original=()=>evalPage(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith('led.0702.'))));
 const capture=async name=>{if(process.env.LED_SHOTS)await p.screenshot({path:path.join(process.env.LED_SHOTS,'save-'+name+'.png')})};
 const fixture=async rev=>{
  await boot(base+'/old/Led_Rev_'+rev+'.html');
  return evalPage(rev=>{
   const g=Rink,s=g.state,c=g.cup,legacy=rev==='05.06f',demo=rev==='06.01e',size=demo?32:16;
   g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:demo?['wolves','storm']:['bears','wolves']});
   s.phase='live';s.draw.done=true;s.p.holder=s.p.last=s.user;
   g.official.before();g.official.after();g.actions.arm(s.user,'shot',.9);g.actions.fire(s.user);
   g.physics.goalFor(0,.6,1.2);g.match.resetRound(0,'goal');
   const slot=g.checkpoint.snapshot();
   let tournament=c.create(size,demo?'wolves':'bears',{difficulty:'normal'},321);
   tournament=c.advance(tournament,c.pair(tournament),[3,1]);
   const pair=c.pair(tournament);
   g.ui.startGame('match',false,5,null,{...tournament.cfg,clubs:pair,host:c.host(tournament),medical:{plans:pair.map(id=>c.plan(tournament,id))}});
   tournament.checkpoint=g.checkpoint.snapshot();
   const prefix=rev==='07.01'?'led.0701.':rev==='06.10'?'led.0610.':rev==='06.09'?'led.0609.':rev==='06.08d'?'led.0608d.':rev==='06.08c'?'led.0608c.':rev==='06.08b'?'led.0608b.':rev==='06.08a'?'led.0608a.':rev==='06.08'?'led.0608.':rev==='06.07c'?'led.0607c.':rev==='06.07b'?'led.0607b.':rev==='06.07a'?'led.0607a.':rev==='06.07'?'led.0607.':rev==='06.06'?'led.0606.':rev==='06.05'?'led.0605.':rev==='06.04a'?'led.0604a.':rev==='06.04'?'led.0604.':rev==='06.02'?'led.0602.':demo?'led.0601e.':'';
   const put=(key,value)=>localStorage.setItem(prefix+key,JSON.stringify(value));
   put('led.match.save.0501',slot);put('led.cup.0502',tournament);put('led.clubs.0501',slot.clubs);
   g.bind.select('casual');
   if(demo){
    g.bind.show(false,'pad');
    document.querySelector('#bindRows [data-action="shoot"][data-idx="0"]').click();g.bind.capture('pad',0);
    document.querySelector('#bindRows [data-action="pass"][data-idx="1"]').click();document.querySelector('#emptyA').click();
    g.bind.setMobileDeke('button');g.profiles.switchTo(true)
   }
   localStorage.setItem(prefix+'led.pace.v1',demo?'slow':'regular');
   return {pair,clubs:slot.clubs,legacy,size,shots:slot.shots,score:slot.score,log:slot.matchLog?.shots}
  },rev)
 };
 await boot();await check('home');
 await p.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{polling:100});
 assert.equal(await evalPage(()=>document.querySelector('meta[name=version]').content),'Rev 07.02');
 assert.equal(await evalPage(()=>localStorage.length),0);
 assert.equal(await p.locator('#sampleA').count(),0);
 await tap('[data-front=settingsA]');await capture('settings');
 await tap('#install');await check('install');await capture('install');
 await tap('#panel .backC');await check('home');
 await context.setOffline(true);await boot();await check('home');
 const icons=await evalPage(async()=>{
  const data=await (await fetch('./manifest.webmanifest')).json();
  return Promise.all(data.icons.map(async icon=>(await fetch(icon.src)).ok))
 });
 assert.deepEqual(icons,[true,true,true]);
 await tap('#playFive');await check('play');await tap('#pause');await check('pause');
 await context.setOffline(false);
 console.log('PWA · offline restart, manifest, three icons and match OK');
 for(const rev of ['05.06f','05.07','05.07a','06.01e','06.02','06.04','06.04a','06.05','06.06','06.07','06.07a','06.07b','06.07c','06.08','06.08a','06.08b','06.08c','06.08d','06.09','06.10','07.01']){
  await evalPage(()=>localStorage.clear());
  const source=await fixture(rev),initial=await original();
  await boot();await check('home');
  assert.match(await p.locator('#cupStage').textContent(),source.size===16?/Четвертьфинал/:/1\/8 финала/);
  await tap('#resumeQuick');await check('play');await tap('#pause');
  const report=await evalPage(()=>Rink.review.capture());
  assert.deepEqual(report.totals.score,source.score);assert.deepEqual(report.totals.shots,source.shots);
  assert.deepEqual(report.clubs.map(c=>c.id),source.clubs);
  assert.equal(report.tracking.partial,!source.log);
  assert.deepEqual(report.shots,source.log||[]);
  await tap('.matchReview');
  assert.equal(await p.locator('.partial').count(),source.log?0:1);
  await tap('.reviewSwitch button:nth-child(2)');
  assert.doesNotMatch(await p.locator('.shotMap').innerText(),/undefined|NaN/);
  const [dl]=await Promise.all([p.waitForEvent('download'),tap('.reviewExport')]);
  assert.match(dl.suggestedFilename(),/^Led_07\.02_match_\d+\.json$/);
  assert.deepEqual(JSON.parse(fs.readFileSync(await dl.path(),'utf8')),report);
  await tap('.reviewBack');await tap('.saveMatch');await tap('.saveMatch');
  await boot();await check('home');await tap('#resumeQuick');await check('play');
  assert.deepEqual(await evalPage(()=>Rink.review.capture().shots),report.shots);
  await boot();await tap('#cup');await check('cup');await tap('.dockC .nextC');
  await check('play');
  assert.deepEqual(await evalPage(()=>Rink.state.clubs.map(c=>c.id)),source.pair);
  assert.equal(await evalPage(()=>Rink.broadcast.active),false,'no second entrance on restore');
  if(rev==='07.01'){
   const settled=await evalPage(()=>{
    const s=Rink.state;s.phase='live';s.draw.done=true;s.score=[2,1];s.rules.period=s.rules.periods;
    Rink.official.horn();for(let i=0;i<36;i++)Rink.match.tick();Rink.ui.showHUD();
    const cup=JSON.parse(localStorage.getItem('led.0702.led.cup.0502'));
    return [s.phase,Rink.view.screen,cup.rounds.length,cup.checkpoint??null]
   });
   assert.deepEqual(settled,['end','play',2,null]);
   await tap('#skipStop');await check('end');
   assert.equal(await evalPage(()=>JSON.parse(localStorage.getItem('led.0702.led.cup.0502')).rounds.length),2);
   console.log('Cup saved at buzzer, skip did not advance twice')
  }else{await tap('#pause');await check('pause')}
  await boot();await check('home');
  assert.deepEqual(await original(),initial);
  console.log(rev,'· resumed match, shots',report.shots.length,'partial',report.tracking.partial,'cup',source.size,source.pair,'JSON OK');
 }
 await evalPage(()=>localStorage.clear());
 const alpha=await fixture('05.07a'),demo=await fixture('06.01e'),initial=await original();
 await boot();await check('transfer');await capture('transfer');
 assert.equal(await p.locator('.sourceChoice').count(),4);
 const cycle=name=>p.locator('.sourceChoice').filter({hasText:name}).tap();
 await cycle('Кубок');await cycle('Управление');await cycle('Параметры');
 await capture('transfer2');
 await Promise.all([p.waitForEvent('load'),tap('.dockC .nextC')]);
 await check('home');
 assert.deepEqual(await original(),initial);
 const data=await evalPage(()=>[Rink.checkpoint.read().clubs,Rink.bind.hint('pass','pad'),Rink.bind.hint('shoot','pad'),
   Rink.bind.isSwapped("defense"),Rink.profiles.side,Rink.view.pace,Rink.rosterPanel.ids(),!!localStorage.getItem('led.0702.backup')]);
 assert.deepEqual(data,[alpha.clubs,'Не назначено','A',false,true,'slow',demo.clubs,true]);
 assert.match(await p.locator('#cupStage').textContent(),/1\/8 финала/);
 await tap('[data-front=settingsA]');await capture('combined');
 for(const [width,height]of [[320,568],[375,690],[844,390],[658,360],[1366,768]]){
  await p.setViewportSize({width,height});
  assert.deepEqual(await evalPage(()=>[...document.querySelectorAll('.returnC button')].filter(el=>el.offsetWidth===0||el.scrollWidth>el.clientWidth+1).map(el=>el.id)),[]);
 }
 await tap('#transfer');await check('transfer');await capture('copy');
 await tap('.dockC .backC');await check('home');
 await evalPage(()=>localStorage.clear());await fixture('05.06f');await fixture('06.01e');await boot();await check('transfer');
 const prior=await original();
 await evalPage(()=>{
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){if(k==='led.0702.led.cup.0502')throw Error('quota');return set.call(this,k,v)}
 });
 await cycle('Кубок');await tap('.dockC .nextC');await check('transfer');
 assert.equal(await p.locator('.transferWarn').count(),1);
 assert.deepEqual(await evalPage(()=>({...localStorage})),prior);

 await evalPage(()=>localStorage.clear());await boot();
 await tap('#play');await check('play');
 assert.equal(await evalPage(()=>Rink.state.skaterCount),3);
 await tap('#pause');await tap('#panel .tabsA button:nth-child(3)');
 await p.locator('#panel .list button').filter({hasText:'Управление'}).first().tap();
 await p.locator('#panel .tabsA').last().locator('button').filter({hasText:'Общее'}).tap();
 assert.match(await p.locator('#commandsA').innerText(),/четвёртый/);
 await tap('.backC');await check('pause');await tap('.benchBtn');await tap('[data-tab=net]');
 assert.match(await p.locator('.pullAction').innerText(),/четвёртый/);
 await tap('.pullAction');assert.equal(await evalPage(()=>!!Rink.bench.extra(0)),true);
 await evalPage(()=>{Rink.ui.lobby();document.querySelector('[data-front=playA]').click()});
 await tap('#practice');
 const titles=await evalPage(()=>{
  const names=[];
  for(const tab of document.querySelectorAll('#panel .tabsA button')){
   tab.click();
   names.push(...[...document.querySelectorAll('#panel .list button:not([hidden])')].map(e=>e.innerText.split('\n')[0]))
  }
  return names
 });
 assert.equal(new Set(titles).size,21);
 await boot();
 await tap('#playFive');await evalPage(()=>{Rink.review.options=()=>[]});await tap('#pause');
 assert.equal(await p.locator('#panel .tabsA button').count(),3);
 await boot();await tap('#playFive');
 await evalPage(()=>{
  const s=Rink.state;s.phase='live';s.draw.done=true;s.time=.001;s.score=[2,1];
  s.rules.period=s.rules.periods;Rink.official.before();Rink.match.tick();for(let i=0;i<250&&Rink.post.active;i++)Rink.match.tick()
 });
 await check('end');await tap('.matchReview');
 assert.equal(await p.locator('.reviewPage').count(),4);
 await tap('.reviewSwitch button:last-child');
 assert.match(await p.locator('.reviewPage').last().innerText(),/Замены игроков/);
 await tap('.reviewBack');await check('end');await tap('#panel .nextC');await check('play');
 assert.deepEqual(await evalPage(()=>Rink.review.capture().totals.score),[0,0]);
 console.log('3×3 · fourth skater, 21 training choices, independent pause, final protocol and rematch OK');

 assert.deepEqual(errors,[]);
 console.log('Mixed sources · independent selection, empty bindings, backup, rollback and old saves OK')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>server.close());
