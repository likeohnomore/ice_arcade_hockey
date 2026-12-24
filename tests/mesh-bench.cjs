'use strict';
// node tests/mesh-bench.cjs [time|canvas|repeat|check|count]
const {trial,source}=require('./mesh-lab.cjs'),assert=require('node:assert/strict');
const configs=[
 {profile:'pc',n:5,side:false},{profile:'pc',n:5,side:true},
 {profile:'pc',n:3,side:false},{profile:'pc',n:3,side:true},
 {profile:'p60',n:5,side:true}
];
const report=data=>console.log(JSON.stringify(data));
function stats(rows){
 const sorted=[...rows].sort((a,b)=>a-b);
 const q=f=>sorted[Math.ceil(f*sorted.length)-1];
 return {ms:rows.reduce((s,n)=>s+n,0)/rows.length,p50:q(.5),p95:q(.95)}
}
async function time(config,mode,reverse=false){
 // Порядок меняется на каждой модели или на каждой паре полных отрисовок.
 const opts=mode==='time'?{mode:'pair',repeat:3}:{mode:'canvas',repeat:2,stride:36};
 const names=reverse?['candidate','base']:['base','candidate'];
 const a=await trial({...config,...opts,names});
 const rows=a.rows.filter(r=>r[0]>=210);
 if(reverse)for(const r of rows)[r[2],r[3]]=[r[3],r[2]];
 const base=stats(rows.map(r=>r[2])),candidate=stats(rows.map(r=>r[3]));
 report({...config,reverse,frames:rows.length,models:rows.reduce((s,r)=>s+r[1],0),base,candidate,
  saved:1-candidate.ms/base.ms,wins:rows.filter(r=>r[3]<r[2]).length,rows})
}
async function check(config){
 const opts={...config,mode:'verify',stride:9999};
 const a=await trial(opts),b=await trial({...opts,variant:'candidate'});
 assert.equal(b.hash,a.hash,'Состояния, события и итог');
 assert.deepEqual(b.frames,a.frames,'Изображение площадки');
 assert.equal(a.pixelsHash,b.pixelsHash,'Буфер и границы каждой модели');
 const r=await trial({...config,mode:'pixels',stride:config.scene==='crease'?18:45});
 assert.equal(r.hash,a.hash);
 report({...config,hash:a.hash,images:a.frames.length,frames:r.rows.length,models:r.counts.models,
   compared:r.counts.compared,goalies:r.counts.goalies})
}
async function main(mode='time'){
 if(mode==='time'||mode==='canvas')for(const cfg of configs)await time(cfg,mode);
 else if(mode==='repeat'){
  for(const swap of [true,false,true])await time(configs.at(-1),'canvas',swap)
 }
 else if(mode==='count'){
  let base;
  for(const variant of ['base','candidate']){
   const {counts,rows}=await trial({mode,variant});
   if(!base)base=counts;
   else{
    for(const key of ['models','goalies','forms','triangles','area','inside','writes','contour']){
     assert.ok(base[key]>0);
     assert.equal(counts[key],base[key],key)
    }
    for(const key of ['tested','cleared'])assert.ok(counts[key]>0&&counts[key]<base[key])
   }
   report({variant,frames:rows.length,...counts})
  }
 }else if(mode==='check'){
  for(const cfg of configs)await check({...cfg,scene:'crease'});
  for(const scene of Object.keys(source.scenes))if(scene!=='crease')await check({...configs[0],scene})
 }else throw Error(mode)
}
main(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1});
