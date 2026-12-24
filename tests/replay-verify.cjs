'use strict';
// node tests/replay-verify.cjs <check> [shots] · для чтения PNG нужен pngjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const tape=require('./episodes.json');
const read=(dir,f)=>JSON.parse(fs.readFileSync(path.join(dir,f)));
const hash=x=>require('node:crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex');
const [checks,shots]=process.argv.slice(2);
const {meta,results}=read(checks,'summary.json');
assert.equal(meta.mode,'check');assert.equal(meta.tape,hash(tape));
assert.equal(results.length,meta.planned);
const profiles=['pc1080','mob390'];
const markers={
 breakout:[[224,'drawResult'],[359,'blueEntry'],[364,'pass'],[483,'whistle']],
 diagonal:[[259,'pass'],[303,'receive'],[548,'deke']],
 saucer:[[310,'saucer']],
 crease:[[807,'shot'],[822,'keeper'],[853,'shot'],[860,'secondSave']],
 bench:[[249,'checkTap'],[517,'pressureStart'],[533,'substitution']],
 power:[[280,'penaltySignal'],[602,'goalieOrder'],[865,'goalieOrder'],[968,'goalieReturn']],
 return:[[776,'goal'],[987,'lineup'],[1174,'faceoff']]
};
const delta={breakout:364,diagonal:259,saucer:310};
let ticks=0;
for(const [scene,s] of Object.entries(tape.scenes))for(const profile of profiles){
 const runs=results.filter(r=>r.profile===profile&&r.scene===scene);
 const ref=read(checks,scene+'-'+profile+'-reference.json');
 assert.equal(ref.states.length,s.ticks);assert.equal(runs.length,8);
 assert.equal(ref.initial.state.men.length,10);assert.equal(ref.initial.state.keepers.length,2);
 assert.equal(ref.final.tick,s.ticks);assert.equal(ref.final.events,ref.events.length);
 if(profile==='pc1080'||!delta[scene])for(const [i,name] of markers[scene])
  assert.ok(ref.events.some(([t,e])=>t===i&&e.type===name),scene+' '+i+' '+name);
 if(scene==='return')assert.deepEqual(ref.final.score,[0,1]);
 assert.equal(runs[0].profileDiff?.tick,profile==='mob390'?delta[scene]:undefined);
 const states=hash(ref.states),events=hash(ref.events);
 for(const hz of [60,90,120,144])for(const build of [0,1]){
  const r=runs.find(x=>x.hz===hz&&x.build===build);
  assert.equal(r.diff,null);assert.equal(r.stateHash,states);assert.equal(r.eventsHash,events);
  assert.equal(r.stopped,!!s.pauseAt);assert.equal(r.accepted.length,s.commands.length);
  assert.ok(r.accepted.every(a=>a.ok));assert.equal(r.all.rafHz,null);
  assert.equal(r.all.frames,Math.round(hz*s.ticks/(120*tape.pace)));
  const rows=read(checks,r.key+'.json');
  assert.equal(rows.reduce((n,x)=>n+x.steps,0),s.ticks);
  assert.equal(r.all.zero,Math.max(0,r.all.frames-s.ticks));
  ticks+=s.ticks
 }
 console.log(scene,profile,s.ticks,'x',runs.length,'OK')
}
console.log('ticks',ticks);
if(shots){
 const {PNG}=require('pngjs');
 const images=read(shots,'summary.json');
 assert.equal(images.meta.tape,meta.tape);assert.deepEqual(images.meta.sources,meta.sources);
 const list=images.results;
 assert.equal(list.length,images.meta.planned);
 let pairs=0;
 for(const [scene,s] of Object.entries(tape.scenes))for(const profile of profiles){
  const pair=list.filter(r=>r.profile===profile&&r.scene===scene);
  assert.equal(pair.length,2);
  assert.deepEqual(pair.map(r=>r.build),[0,1]);
  for(const tick of s.pictures){
   const [a,b]=pair.map(r=>{
    assert.equal(r.diff,null);
    const buf=fs.readFileSync(path.join(shots,r.key+'-'+tick+'.png'));
    assert.equal(require('node:crypto').createHash('sha256').update(buf).digest('hex'),r.images[tick]);
    return PNG.sync.read(buf)
   });
   assert.equal(a.width,b.width);assert.equal(a.height,b.height);
   let count=0,max=0,over4=0;
   for(let i=0;i<a.data.length;i+=4){
    let d=0;
    for(let j=i;j<i+4;j++)d=Math.max(d,Math.abs(a.data[j]-b.data[j]));
    if(d)count++;
    if(d>4)over4++;
    max=Math.max(max,d)
   }
   console.log('PNG',scene,profile,tick,'pixels',a.width*a.height,'different',count,'max',max,'over4',over4);
   pairs++
  }
 }
 console.log('pairs',pairs)
}
