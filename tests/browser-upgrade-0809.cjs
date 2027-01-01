'use strict';
// CHROMIUM=/path/to/chromium node tests/browser-upgrade-0809.cjs ../Rev_07.03a.5
// LED_TEST_BANK=1 substitutes only the sound bank in both local checkouts.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const fs=require('node:fs'),crypto=require('node:crypto'),{chromium}=require('playwright');
const pack=require('../tools/cache.cjs');
const bank=process.env.LED_TEST_BANK==='1'?Buffer.from('Rink.soundData={};'):null;
const opts=bank?{bank:crypto.createHash('sha1').update('blob '+bank.length+'\0').update(bank).digest('hex')}:{};
const dirs=[path.resolve(process.argv[2]||'../Rev_07.03a.5'),path.resolve(__dirname,'..')];
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const builds=dirs.map((dir,i)=>{
 const source=fs.readFileSync(path.join(dir,'sw.js'),'utf8'),result=pack(dir,source,opts);
 if(!bank)assert.equal(source,result.worker);
 assert(result.worker.includes(['07.03a.5','08.09'][i]));
 return {dir,...result}
});
let current=0,offline=false;
const server=http.createServer((request,res)=>{
 if(offline){res.writeHead(503);res.end();return}
 if(request.url==='/observe.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<title>QA</title>');return}
 if(!request.url.startsWith('/play/')){res.writeHead(404);res.end();return}
 const file=new URL(request.url,'http://localhost').pathname.slice('/play/'.length)||'index.html';
 const {dir,worker,files}=builds[current];
 if(file!=='sw.js'&&!Object.hasOwn(files,file)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
 res.end(file==='sw.js'?worker:bank&&file==='js/sound-data.js'?bank:fs.readFileSync(path.join(dir,file)))
});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/play/';
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
  const ctx=await browser.newContext({locale:'ru-RU',viewport:{width:390,height:844}});
  // Freeze the animation clock while switching workers. The other tests cover live play.
  await ctx.addInitScript(()=>{window.requestAnimationFrame=f=>window.savedCallback=f});
  const errors=[];
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  const p=await ctx.newPage();
  const ready=async p=>p.waitForFunction(()=>navigator.serviceWorker.controller&&window.savedCallback,null,{polling:200,timeout:90000});
  const verify=async(p,i)=>{
   const q=await p.evaluate(()=>new Promise((resolve,reject)=>{
    const channel=new MessageChannel(),id=setTimeout(()=>reject(Error('worker timeout')),45000);
    channel.port1.onmessage=e=>{clearTimeout(id);resolve(e.data)};
    navigator.serviceWorker.controller.postMessage({type:'VERIFY'},[channel.port2])
   }));
   assert(q.ready&&q.files===q.total&&q.id===builds[i].id,JSON.stringify(q));
   console.log('verified',q.revision,q.files,q.id)
  };
  await p.goto(url);await ready(p);await verify(p,0);
  const old=await p.evaluate(()=>{
   const g=Rink,s=g.state;
   g.view.muted=true;
   const el=document.querySelector('#langChoice');el.value='ja';el.dispatchEvent(new Event('change'));
   document.querySelector('#playFive').click();s.score=[2,1];s.rules.period=3;s.time=28;
   if(!g.checkpoint.save())throw Error('manual slot unavailable');
   s.time=12;window.dispatchEvent(new Event('blur'));
   if(g.checkpoint.interrupted()?.time!==12)throw Error('automatic slot unavailable');
   return Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('led.0703a5.')))
  });
  current=1;
  await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()});
  await p.evaluate(async()=>{
   const r=await navigator.serviceWorker.ready;
   if(r.waiting?.state==='installed')return;
   await new Promise((ok,fail)=>{
    const deadline=Date.now()+90000;
    const id=setInterval(()=>{
     if(r.waiting?.state==='installed'){clearInterval(id);ok()}
     else if(Date.now()>deadline||!r.installing&&!r.waiting){
      clearInterval(id);fail(Error('update not installed, active='+r.active?.state+', waiting='+r.waiting?.state))
     }
    },150)
   })
  });
  await verify(p,0);
  assert.match(await p.title(),/07\.03a\.5/);
  // Inspect the specific waiting registration outside /play/. An old active
  // worker can still report 'activated' while its successor starts taking over.
  const watcher=await ctx.newPage();
  await watcher.goto(new URL('/observe.html',url).href);
  await watcher.evaluate(async url=>{
   const reg=await navigator.serviceWorker.getRegistration(url);
   window.candidate=reg.waiting;
   if(!window.candidate)throw Error('missing waiting update')
  },url);
  await p.close();
  await watcher.waitForFunction(()=>window.candidate.state==='activated',null,{polling:100,timeout:60000});
  await watcher.close();
  offline=true;await ctx.setOffline(true);
  const q=await ctx.newPage();
  await q.goto(url);await ready(q);await verify(q,1);
  assert.match(await q.title(),/08\.09/);
  assert.equal(await q.evaluate(()=>Rink.i18n.language),'ja');
  const locales=await q.evaluate(()=>Rink.i18n.codes);
  assert.equal(new Set(locales).size,13);
  for(const lang of locales){
   await q.goto(url+'?lang='+lang);await ready(q);
   const screen=await q.evaluate(()=>{
    const g=Rink,play=document.querySelector('#playFive');
    return [document.documentElement.lang,g.i18n.language,play.offsetHeight>0,
     play.textContent.includes(g.i18n.t('Играть 5×5')),g.checkpoint.read()?.time,g.checkpoint.interrupted()?.time]
   });
   assert.deepEqual(screen,[lang,lang,true,true,28,12])
  }
  console.log('Offline launch',locales.join(' '));
  await q.goto(url);await ready(q);
  const result=await q.evaluate(old=>{
   const g=Rink,c=g.checkpoint;
   const manual=c.read(),auto=c.interrupted();
   const intact=Object.keys(old).every(k=>localStorage.getItem(k)===old[k]);
   if(!c.resumeBackup())throw Error('resume failed');
   return [g.i18n.language,manual.time,auto.time,g.state.rules.period,g.state.score,g.state.skaterCount,g.view.screen,intact]
  },old);
  assert.deepEqual(result,['ja',28,12,3,[2,1],5,'play',true]);
  assert.deepEqual(errors,[]);
  console.log('PASS waiting update, offline reload, Japanese, manual and automatic slots, resumed 5v5, old source intact',bank?'(test audio)':'(full bank)')
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
