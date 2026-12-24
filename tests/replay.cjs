'use strict';
// node tests/replay.cjs --mode=check --out=../qa-check
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto'),{chromium}=require('playwright');
const {install,play}=require('./replay-page.cjs'),probe=require('./replay-probe.cjs');
const options={};
for(const arg of process.argv.slice(2)){
 const m=arg.match(/^--(out|mode|file|base|scenes|profiles|hz|players|camera|tape)=(.+)$/);
 if(!m)throw Error(arg);
 options[m[1]]=m[2]
}
const mode=options.mode||'check',dir=path.resolve(options.out||('replay-'+Date.now()));
const tape=options.tape?JSON.parse(fs.readFileSync(options.tape)):require('./episodes.json');
const {scenes}=tape,verify=['check','screen','record'].includes(mode);
if(!['record','check','screen','ab','detail','trace','shots'].includes(mode))throw Error('Режим');
const files=[options.base||'Led_Rev_05.06d.5.html',options.file||'Led_Rev_05.06d.6.html'].map((f,i)=>
 (i?options.file:options.base)?path.resolve(f):path.join(__dirname,'..',f));
const presets={pc1080:[1920,1080,1],mob390:[390,844,3],mob844:[844,390,3]};
const list=(key,values,defaults)=>{
 const picked=options[key]?.split(',')||defaults;
 if(!picked.every(x=>values.includes(x)))throw Error(key);
 return picked
};
const names=list('scenes',Object.keys(scenes),verify?Object.keys(scenes):[mode==='trace'?'crease':'breakout']);
const profiles=list('profiles',Object.keys(presets),['record','trace','screen'].includes(mode)?['pc1080']:['pc1080','mob390']);
const rates=!options.hz&&['ab','trace'].includes(mode)?[0]:
 list('hz',['60','90','120','144'],['check','screen'].includes(mode)?['60','90','120','144']:['90']).map(Number);
const n=Number(options.players||5),side=options.camera==='side';
if(![3,5].includes(n)||options.camera&&!['side','end'].includes(options.camera))throw Error('Конфигурация');
if(mode==='trace'&&(profiles.length!==1||names.length!==1||rates[0]))throw Error('Одна нативная запись');
if(!rates[0]&&names.some(x=>scenes[x].pauseAt))throw Error('Для паузы нужен фиксированный ритм');
const write=(name,body)=>fs.writeFileSync(path.join(dir,name),body,{flag:'wx'});
const json=(name,x)=>write(name,JSON.stringify(x)+'\n');
const digest=x=>createHash('sha256').update(Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const sources=files.map(f=>({name:path.basename(f),sha256:digest(fs.readFileSync(f))}));
const round=x=>+x.toFixed(4);
function summary(rows,live,hz,skip){
 const active=rows.filter(r=>r.time>=1000+skip&&(!live||r.live));
 const m=active.length;if(!m)return null;
 const sum=f=>active.reduce((a,r)=>a+f(r),0);
 const total=sum(r=>r.ms);
 function stats(key){
  const values=active.map(r=>r[key]).sort((a,b)=>a-b);
  return {mean:round(sum(r=>r[key])/m),p95:round(values[Math.ceil(m*.95)-1]),p99:round(values[Math.ceil(m*.99)-1]),max:round(values[m-1])}
 }
 const signals={};
 if(!verify&&mode!=='shots'){
  for(const key of ['js','poll','commands','sim','camera','hud','render','actors','ice','skater','keeper','skaterN','keeperN',
    ...mode==='detail'?['begin','build','outline','put','copy','pixels']:[]])signals[key]=stats(key)
 }
 const late={};
 if(!hz)for(const h of [60,120,144]){
  let count=0,current=0,longest=0;
  for(const r of rows){
   if(r.time<1000+skip||live&&!r.live||r.ms<=1500/h){current=0;continue}
   count++;longest=Math.max(longest,++current)
  }
  late[h]={pct:round(count*100/m),longest}
 }
 return {frames:m,ms:round(total),rafHz:hz?null:round(m*1000/total),interval:stats('ms'),...signals,
  zero:sum(r=>+(r.steps===0)),sameWorld:sum(r=>+r.sameWorld),sameScreen:sum(r=>+r.sameScreen),
  cameraOnly:sum(r=>+(r.sameWorld&&!r.sameCam)),late,over50:sum(r=>+(r.ms>50)),clamp:round(sum(r=>Math.max(0,r.ms-80)))}
}
function compare(a,b){
 for(const group of ['initial','states','events','final']){
  if(digest(a[group])===digest(b[group]))continue;
  const array=Array.isArray(a[group]);
  const i=array?a[group].findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(b[group][i])):-1;
  const l=array?a[group][i]:a[group],r=array?b[group][i]:b[group];
  const field=Object.keys(l||{}).find(k=>JSON.stringify(l[k])!==JSON.stringify(r?.[k]));
  return {group,tick:l?.tick??l?.[0]??0,field,expected:l?.[field],actual:r?.[field]}
 }
 return null
}
fs.mkdirSync(dir);
async function run(browser,job){
 const {build,profile}=job,file=files[build],url=pathToFileURL(file).href;
 const [width,height,deviceScaleFactor]=presets[profile],mobile=profile.startsWith('mob');
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor,isMobile:mobile,hasTouch:mobile,offline:true});
 const errors=[];
 try{
  page.on('pageerror',e=>errors.push(e.message));
  if(mode==='detail'){
   const body=probe.mark(fs.readFileSync(file,'utf8'));
   await page.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body}))
  }
  await page.addInitScript(install,tape.seed);
  await page.goto(url);
  const end=mode==='trace'?await probe.trace(await page.context().newCDPSession(page),write):null;
  const result=JSON.parse(await page.evaluate(play,{...job,mobile,mode,tape,n,side}));
  if(end)result.trace=await end();
  if(errors.length)throw Error(errors.join(' / '));
  if(mode==='detail'&&!result.rows.some(r=>r.pixels>0))throw Error('Нет данных буфера');
  if(job.hz&&result.rows.length!==Math.round(scenes[job.scene].ticks*job.hz/(120*tape.pace)))throw Error('Длина');
  return result
 }finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
 const results=[],jobs=[];
 try{
  for(const scene of names)for(const profile of profiles)for(const hz of rates)
   for(const build of mode==='ab'?[0,1,1,0]:mode==='record'?[0]:mode==='check'||mode==='shots'?[0,1]:[1])
    jobs.push({scene,profile,hz,build});
  const meta={mode,sources,n,side,tape:digest(tape),planned:jobs.length,browser:browser.version(),playwright:require('playwright/package.json').version};
  json('meta.json',meta);json('commands.json',tape);
  let ref,refName,firstProfile,fail=0;
  for(const [index,job] of jobs.entries()){
   const {scene,profile,hz,build}=job;
   const key=[index,scene,profile,hz,build].join('-');
   const {rows,images,states,initial,events,final,accepted,stats,canvas,version,stopped,trace}=await run(browser,job);
   const full={initial,states,events,final};
   if(refName!==scene+'-'+profile){
    if(refName?.split('-')[0]!==scene)firstProfile=full;
    ref=full;refName=scene+'-'+profile;json(refName+'-reference.json',full)
   }
   const diff=ref===full?null:compare(ref,full);
   const profileDiff=ref===full&&ref!==firstProfile?compare(firstProfile,full):null;
   const skip=verify||mode==='shots'?0:2000;
   const record={key,...job,version,canvas,skip,accepted,stopped,stats,final,events,diff,profileDiff,trace,
    stateHash:states.length?digest(states):null,eventsHash:digest(events),
    all:summary(rows,false,hz,skip),live:summary(rows,true,hz,skip)};
   if(diff&&mode!=='screen'){fail++;json(key+'-difference.json',full)}
   if(accepted.some(a=>!a.ok)&&n===5){fail++;console.error('Команда не принята',accepted.filter(a=>!a.ok))}
   if(mode==='shots'){
    if(!Object.keys(images).length)throw Error('Не указаны такты контрольных кадров');
    record.images={};
    for(const [tick,data] of Object.entries(images)){
     const png=Buffer.from(data.split(',')[1],'base64');
     write(key+'-'+tick+'.png',png);record.images[tick]=digest(png)
    }
   }
   json(key+'.json',rows);results.push(record);
   const q=record.live;
   console.log(key,'rAF',q?.rafHz,'live',q?.frames,'p95',q?.interval.p95,'events',events.length,'diff',diff?.tick??'-');
   fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify({meta,results},null,1))
  }
  if(fail)throw Error('Расхождения или отклонённые команды: '+fail)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
