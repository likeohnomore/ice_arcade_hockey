'use strict';
// node tests/performance.cjs --suite=pilot --out=../run.json
// Изолированные контексты Chrome. Изменения действуют только на время теста.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const {chromium}=require('playwright');
const argv={};
for(const arg of process.argv.slice(2)){
 const m=arg.match(/^--(suite|seconds|warm|repeat|out|only|camera|players|pace|hz|file|raw|models|probe)=(.+)$/);
 if(!m)throw Error('Неизвестный параметр '+arg);
 argv[m[1]]=m[2]
}
const pick=(name,allowed,byDefault)=>{
 const value=argv[name]??byDefault;
 if(!allowed.includes(value))throw Error(name+' = '+value);
 return value
};
function integer(name,fallback,min,max){
 const v=Number(argv[name]??fallback);
 if(!Number.isInteger(v)||v<min||v>max)throw Error(name+' = '+v);
 return v
}
const suite=pick('suite',['pilot','native','clock','budget'],'pilot');
const seconds=integer('seconds',suite==='native'?30:5,1,100),warm=integer('warm',3,1,12),repeat=integer('repeat',1,1,10);
const file=path.resolve(argv.file||path.join(__dirname,'../Led_Rev_05.06d.3.html'));
const dest=path.resolve(argv.out||('perf-'+Date.now()+'.json'));
if(fs.existsSync(dest))throw Error('Укажи новый --out, файл уже есть: '+dest);
const presets={
 'pc720':[1280,720,1,1], 'pc1080':[1920,1080,1,1], 'pc1440':[2560,1440,1,1],
 'pc720x4':[1280,720,1,4], 'pc1080x2':[1920,1080,1,2],
 'mob360':[360,800,2,1], 'mob390':[390,844,3,1], 'mob844':[844,390,3,1],
 'mob360x4':[360,800,2,4], 'mob390x2':[390,844,3,2], 'mob844x2':[844,390,3,2],
 'mob360d1':[360,800,1,1], 'mob360d1x4':[360,800,1,4]
};
const pilot=['pc720','pc1080','pc1440','mob360','mob390','mob844','pc720x4','mob360x4','pc1080x2','mob390x2','mob844x2','mob360d1x4'];
const select=(key,values,defaultList)=>{
 const list=argv[key]?argv[key].split(','):defaultList;
 if(!list.every(x=>values.includes(x)))throw Error(key+' = '+list+' / '+values);
 return list
};
const ids=select('only',Object.keys(presets),suite==='pilot'?pilot:['pc1080','mob390']);
const cameras=select('camera',['end','side','wide'],['end']);
const players=select('players',['3','5'],['5']).map(Number);
const probe=pick('probe',['full','light'],'full');
if(probe==='light'&&suite!=='native')throw Error('Для --probe=light выбери --suite=native');
const models=select('models',['on','off'],['on']);
if(suite==='clock'&&argv.models)throw Error('clock работает без отрисовки');
const paces=select('pace',['0.5','0.75','1'],suite==='clock'?['0.5','0.75','1']:['0.75']).map(Number);
const rates=suite==='native'||suite==='pilot'?[0]:select('hz',['30','60','90','120','144','165','240'],['60','90','120','144']).map(Number);
if(!rates[0]&&argv.hz)throw Error('Применяй --hz только в clock или budget');
const raw=pick('raw',['yes','no'],'no')==='yes';
const hash=createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const jobs=[];
for(const id of ids)for(const camera of cameras)for(const n of players)for(const pace of paces)for(const hz of rates)for(const model of models){
 const [width,height,dpr,cpu]=presets[id];
 jobs.push({id,model,probe,width,height,dpr,cpu,touch:id.startsWith('mob'),camera,n,pace,hz,draw:suite!=='clock'})
}
const round=x=>+x.toFixed(3);
function describe(list){
 const a=list.slice().sort((x,y)=>x-y),sum=a.reduce((s,n)=>s+n,0);
 if(!a.length)return null;
 const q=v=>round(a[Math.ceil(a.length*v)-1]);
 return {mean:round(sum/a.length),p50:q(.5),p95:q(.95),p99:q(.99),max:q(1)}
}
function summarize(rows,hz){
 const m=rows.length;if(!m)throw Error('Нет кадров');
 // [timestamp interval, JS total, tick, render, hud, camera, steps, phase, actors, ice]
 const col=i=>rows.map(r=>r[i]),int=col(0),ms=int.reduce((a,b)=>a+b,0);
 const map={};
 for(const r of rows)map[r[6]]=(map[r[6]]||0)+1;
 const deadlines={};
 for(const target of new Set(hz?[60,120,144,hz]:[60,120,144])){
  const T=1000/target;
  deadlines[target]={jsOverPct:round(100*rows.filter(r=>r[1]>T).length/m)};
  if(!hz){
   let run=0,longest=0,count=0;
   for(const d of int){run=d>1.5*T?run+1:0;longest=Math.max(longest,run);if(run)count++}
   Object.assign(deadlines[target],{latePct:round(100*count/m),longest})
  }
 }
 return {frames:m,ms:round(ms),rafHz:hz?null:round(m*1000/ms),interval:describe(int),
  js:describe(col(1)),tick:describe(col(2)),render:describe(col(3)),hud:describe(col(4)),camera:describe(col(5)),
  actorsInRender:describe(col(8)),iceInRender:describe(col(9)),steps:map,zeroPct:round((map[0]||0)*100/m),
  over50ms:int.filter(v=>v>50).length,clampedMs:round(int.reduce((a,v)=>a+Math.max(0,v-80),0)),deadlines}
}
// Фаза разминки и измерение идут в одном цикле. В режиме budget время игры задано,
// но вызовы canvas выполняются по одному за настоящий кадр браузера.
function instrument(){
 const next=window.requestAnimationFrame.bind(window);
 let gameLoop;
 window.requestAnimationFrame=f=>{gameLoop=f;return 1};
 window.benchRun=async cfg=>{
  const {draw,hz,seconds,warm,pace,touch,n,camera}=cfg;
  const g=Rink,s=g.state,v=g.view;
  const run=gameLoop;
  if(!run||!document.querySelector('.revision'))throw Error('Нет игрового цикла');
  v.muted=true;
  g.controls.device(touch?'touch':'keyboard');
  g.profiles.switchTo(camera==='side');g.profiles.preset(camera==='wide'?3:1);
  g.ui.setLevel('normal',false);g.squad.setAuto(true);
  g.ui.startGame('match',false,n,null,{rulesetId:n===3?'simple':'khl',periods:3,length:2,clubs:['bears','wolves'],reactions:0});
  v.playRate=pace;
  if(!s.rules||v.screen!=='play'||s.men.length!==n*2||s.keepers.length!==2)throw Error('Состав');
  // Одинаковый старт. Игрок без команд, остальные действуют самостоятельно.
  s.stageTime=g.dt;g.match.tick();g.camera.updateCam(1);
  const perf=()=>performance.now();
  let tick=0,render=0,hud=0,cam=0,steps=0,actors=0,ice=0;
  function hook(owner,method,done){
   const fn=owner[method];
   if(typeof fn!=='function')throw Error(method);
   owner[method]=function(...args){
    const t=perf(),res=fn.apply(this,args);done(perf()-t);return res
   }
  }
  if(cfg.model==='off')g.players.draw=()=>{}; // Только контрольный опыт без моделей
  if(cfg.probe==='full'){
   hook(g.match,'tick',v=>{tick+=v;steps++});
   hook(g.ui,'showHUD',v=>hud+=v);
   hook(g.camera,'updateCam',v=>cam+=v);
   if(draw){
    hook(g.actors,'draw',v=>actors+=v);
    hook(g.scene,'drawIceAndMarkings',v=>ice+=v);
    hook(g.camera,'render',v=>render+=v)
   }else g.camera.render=()=>{};
  }
  const rows=[];
  let start,prev,k=0,measured=false,prevPhase,firstStamp;
  return new Promise((resolve,reject)=>{
   function go(stamp){
    try{
     if(document.hidden||v.screen!=='play')throw Error('Прогон прерван: '+v.screen);
     const now=hz?1000+k*1000/hz:stamp;
     if(start===undefined)start=now;
     const before=s.phase,oldTick=s.tick;
     tick=render=hud=cam=steps=actors=ice=0;
     const a=perf();run(now);const cost=perf()-a;
     if(cfg.probe==='light')steps=s.tick-oldTick;
     if(v.screen!=='play'||gameLoop!==run)throw Error('Смена режима или цикла');
     if(measured&&now>prev)rows.push([now-prev,cost,tick,render,hud,cam,steps,before==='live'&&s.phase==='live'&&prevPhase==='live'?'live':'other',actors,ice]);
     if(!measured&&(hz?k>=warm*hz:now-start>=warm*1000)){
      measured=true;firstStamp=now
     }
     if(measured&&(hz?k>=(warm+seconds)*hz:now-firstStamp>=seconds*1000)){
      resolve({canvas:[v.can.width,v.can.height],dprUsed:v.dpr,mode:g.profiles.current().mode,score:s.score,shots:s.shots,
       simulatedTicks:s.tick,device:v.device,version:document.querySelector('.revision').innerText,rows});return true
     }
     prev=now;prevPhase=s.phase;k++;
     if(draw)next(go)
    }catch(err){reject(err);return true}
   }
   if(draw)next(go);else while(!go()){}
  })
 }
}
async function run(browser,job){
 const {width,height,dpr,cpu,touch,hz}=job;
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,isMobile:touch,hasTouch:touch,offline:true});
 try{
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(instrument);
  await page.goto(pathToFileURL(file).href);
  const cdp=await page.context().newCDPSession(page);
  if(cpu!==1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
  const result=await page.evaluate(opts=>window.benchRun(opts),{...job,seconds,warm});
  if(errors.length)throw Error(errors.join('; '));
  const {rows,...info}=result,live=rows.filter(r=>r[7]==='live');
  if(hz&&rows.length!==seconds*hz)throw Error('Длина серии');
  if(hz&&rows.reduce((s,r)=>s+r[6],0)!==Math.round(seconds*job.pace*120))throw Error('Число шагов');
  if(!live.length||!rows.length)throw Error('Нет активной игры');
  const stats=list=>{
   const summary=summarize(list,hz);
   if(job.probe==='light')for(const k of ['tick','render','hud','camera','actorsInRender','iceInRender'])delete summary[k];
   return summary
  };
  return {...job,...info,all:stats(rows),live:stats(live),...(raw?{rows}:{})}
 }finally{await page.close()}
}
(async()=>{
 const options=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'};
 const browser=await chromium.launch({...options,headless:true});
 try{
  const cdp=await browser.newBrowserCDPSession();
  const system=await cdp.send('SystemInfo.getInfo').catch(()=>null);
  const meta={suite,seconds,warm,repeat,source:path.basename(file),sha256:hash,
   platform:process.platform,arch:process.arch,model:os.cpus()[0].model.trim(),threads:os.availableParallelism(),
   node:process.version,browser:browser.version(),playwright:require('playwright/package.json').version,
   headless:true,canvas:system?.gpu?.featureStatus?.canvas,renderer:system?.gpu?.auxAttributes?.glRenderer,
   clock:rates[0]?'synthetic timestamps':'native requestAnimationFrame',draw:suite!=='clock'};
  meta.planned=jobs.length*repeat;
  const data={meta,runs:[]};console.log(meta);
  for(let trial=1;trial<=repeat;trial++)for(const job of (trial%2?jobs:jobs.slice().reverse())){
   const row={trial,...await run(browser,job)};data.runs.push(row);
   console.log(trial,row.id,row.camera,row.model,row.n,row.pace,row.hz||'native',row.canvas.join('x'),row.live.frames,'raf',row.live.rafHz,'p95',row.live.interval.p95,'JS',row.live.js.p95,'draw',row.live.render?.p95??null);
   fs.writeFileSync(dest,JSON.stringify(data,null,1)+'\n',{flag:data.runs.length===1?'wx':'w'})
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
