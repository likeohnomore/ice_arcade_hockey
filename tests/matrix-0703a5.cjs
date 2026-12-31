'use strict';
// Build both HTML files before starting. Compare the same input once per device,
// format and reaction mode in .4 against all 13 languages in .5.
const assert=require('node:assert/strict');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const locales=['ru','en','ja','de','fr','cs','tr','zh-Hans','ko','kk','sv','fi','sk'];
const tasks=[];
for(const reactions of [0,1])for(const device of ['keyboard','touch','pad'])for(const n of [3,5])tasks.push({device,n,reactions});
if(!isMainThread){
 const play=require('./input-0703a5.cjs');
 const {device,n,reactions}=workerData;
 const baseline=play('07.03a.4',device,n,reactions,'ru');
 for(const lang of locales){
  const current=play('07.03a.5',device,n,reactions,lang);
  assert.deepEqual(current,baseline,JSON.stringify({...workerData,lang}));
  parentPort.postMessage({...workerData,lang,...current})
 }
}else{
 let count=0;
 async function run(){
  while(tasks.length){
   const worker=new Worker(__filename,{workerData:tasks.shift()});
   worker.on('message',result=>{count++;console.log(JSON.stringify(result))});
   await new Promise((ok,fail)=>{
    worker.once('exit',code=>code===0?ok():fail(Error('worker '+code)));
    worker.once('error',fail)
   })
  }
 }
 Promise.all(Array.from({length:Math.max(1,Math.min(12,Number(process.env.JOBS)||4))},run))
 .then(()=>{assert.equal(count,locales.length*12);console.error('PASS',count,'comparisons')})
 .catch(e=>{console.error(e);process.exit(1)})
}
