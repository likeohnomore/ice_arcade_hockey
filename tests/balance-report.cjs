'use strict';
// Supply the parent directory of series/ and control/. See Balance_Rev_05.07.md.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.argv[2];assert(root,'Specify the results directory');
const read=folder=>fs.readdirSync(path.join(root,folder)).filter(f=>f.endsWith('.json')).sort().map(f=>{
 const g=JSON.parse(fs.readFileSync(path.join(root,folder,f),'utf8'));
 assert.equal(g.id+'.json',f);
 return g
});
const main=read('series'),control=read('control');
const groups=['base','nhl','simple','three','rookie','pro','slow','turbo','long','careful','rough','react','clone'];
const subset=(k,list=main)=>list.filter(g=>g.group===k);
assert.equal(main.length,640);assert.equal(control.length,112);
const index=new Map(main.map(g=>[g.id,g]));
for(const key of groups){
 const list=subset(key);
 assert.equal(list.length,key==='clone'?64:48);
 assert.equal(new Set(list.flatMap(g=>g.clubs)).size,32);
 for(let i=0;i<list.length;i+=2){
  const [a,b]=list.slice(i,i+2);
  assert.equal(a.pair,i/2+1);assert.equal(b.pair,a.pair);
  assert.deepEqual(a.clubs,b.clubs.slice().reverse());
  if(key!=='clone')assert.deepEqual(a.first,b.first);
  else {assert.equal(a.clubs[0],a.clubs[1]);assert.equal(a.wing,-b.wing)}
 }
}
for(const g of control){
 assert.equal(g.control,'first0');assert.ok(['base','clone'].includes(g.group));
 assert.equal(g.firstChosen,0);assert.deepEqual(g.first,index.get(g.id).first);
 assert.deepEqual(g.clubs,index.get(g.id).clubs)
}
for(const g of [...main,...control]){
 assert.equal(g.live,180*g.length);
 assert.equal(g.tie,g.score[0]===g.score[1]);
 assert.equal(g.goals.length,g.score[0]+g.score[1]);
 assert.ok([0,1].includes(g.firstDraw));
 for(const i of [0,1]){
  assert.equal(g.score[i],g.goals.filter(e=>e[1]===i).length);
  assert.ok(g.complete[i]<=g.pass[i]&&g.followShots[i]<=g.shots[i]&&g.followGoals[i]<=g.score[i]);
  assert.ok(g.tired[i]<=g.samples[i]&&g.samples[i]>0);
 }
}
for(const folder of ['pilot','trace']){
 const extra=read(folder);
 assert.equal(extra.length,folder==='pilot'?16:6);
 for(const {log,...g}of extra){
  assert.deepEqual(g,index.get(g.id));
  if(folder==='trace')assert.ok(log.length>0)
 }
}
const detail=read('detail');
assert.equal(detail.length,112);
const details=new Map();
for(const {detail:d,...g}of detail){
 assert.deepEqual(g,index.get(g.id));
 assert.ok(['base','clone'].includes(g.group));
 assert.deepEqual(g.dislodged,d.lost);
 for(const i of [0,1]){
  assert.ok(d.controlled[i]<=g.entries[i]&&d.nearby[i]<=d.controlled[i]&&d.open[i]<=d.nearby[i]);
  assert.ok(d.open2[i]<=g.rush2[i]&&d.open2[i]<=d.open[i]);
  assert.ok(d.scored[i]<=d.close[i]&&d.scored[i]<=g.score[i]);
  assert.ok(d.won[i]+d.retained[i]<=d.lost[i])
 }
 details.set(g.id,d)
}
const extra=read('example');
assert.equal(extra.length,1);
const {log,...episode}=extra[0];
assert.ok(log.length);assert.deepEqual(episode,index.get('base-03-1'));
const detailCSV=[['id',...Object.keys(detail[0].detail).flatMap(k=>[k+'0',k+'1'])],
 ...detail.map(g=>[g.id,...Object.values(g.detail).flat()])].map(r=>r.join(',')).join('\n')+'\n';
const dtFile=path.join(__dirname,'results','Balance_05.07_detail.csv');
if(process.argv.includes('--write')&&!fs.existsSync(dtFile))fs.writeFileSync(dtFile,detailCSV,{flag:'wx'});
else assert.ok(fs.readFileSync(dtFile,'utf8').replaceAll('\r\n','\n')===detailCSV,'Detail differs from committed sample');
const pairKeys=Object.keys(main[0]).filter(k=>k!=='clubs'&&Array.isArray(main[0][k])&&main[0][k].length===2);
const whistles=['offside','icing','cover','out','injury','penalty','period'];
const penalties=['trip','interference','hook','slash','board','cross'];
function row(g){
 const data={run:g.control||'regular',id:g.id,club0:g.clubs[0],club1:g.clubs[1],players:g.n,
 rules:g.rulesetId,pace:g.pace,minutes:g.length,difficulty:g.difficulty,discipline:g.discipline,reactions:g.reactions,
 move:g.first.kind,side:g.first.side,timing:g.first.timing,chosen:g.firstChosen,first:g.firstDraw,
 ticks:g.steps,live:g.live,elapsed:g.wall};
 for(const k of pairKeys)for(const t of [0,1])data[k+t]=g[k][t];
 for(const k of whistles)data['stop_'+k]=g.whistles[k]||0;
 for(const k of penalties)data['foul_'+k]=g.penaltyTypes[k]||0;
 return data
}
const rows=[...main,...control].map(row);
const csv=[Object.keys(rows[0]),...rows.map(Object.values)].map(line=>line.map(v=>{
 assert.ok(typeof v==='number'?Number.isFinite(v):/^[a-z0-9_-]+$/i.test(v),String(v));return v
}).join(',')).join('\n')+'\n';
const target=path.join(__dirname,'results','Balance_05.07.csv');
if(process.argv.includes('--write')&&!fs.existsSync(target))fs.writeFileSync(target,csv,{flag:'wx'});
else assert.ok(fs.readFileSync(target,'utf8').replaceAll('\r\n','\n')===csv,'Results differ from the committed sample');
const total=(list,fn)=>list.reduce((a,g)=>a+fn(g),0);
function summary(list){
 const sum=fn=>total(list,fn);
 const data={n:list.length,wins:[0,1].map(t=>sum(g=>+(g.score[t]>g.score[1-t]))),
 ties:sum(g=>+g.tie),first0:sum(g=>+(g.firstDraw===0)),live:sum(g=>g.live),wall:+sum(g=>g.wall).toFixed(2),
 tension:sum(g=>+g.peak.some(v=>v>0)),max:Math.max(...list.flatMap(g=>g.peak)),
 noAttempt:sum(g=>g.goals.filter(e=>!e[4]).length)};
 for(const k of pairKeys)data[k]=[0,1].map(i=>+sum(g=>g[k][i]).toFixed(3));
 for(const k of whistles)data['stop_'+k]=sum(g=>g.whistles[k]||0);
 for(const k of penalties)data['foul_'+k]=sum(g=>g.penaltyTypes[k]||0);
 return data
}
const paired=(a,b)=>a.filter((g,i)=>require('node:util').isDeepStrictEqual(
 (({group,id,rulesetId,...d})=>d)(g),(({group,id,rulesetId,...d})=>d)(b[i]))).length;
const table={all:summary(main)};
for(const k of groups)table[k]=summary(subset(k));
for(const k of ['base','clone'])table[k+'0']=summary(subset(k,control));
for(const k of ['base','rookie','pro']){
 table[k+'Near']=summary(subset(k).filter(g=>g.pair<=16));
 const list=subset(k).filter(g=>g.pair>16);
 table[k+'Far']=summary(list);
 table[k+'Favorite']=[1,0,-1].map(d=>list.filter(g=>Math.sign(g.score[g.flip]-g.score[1-g.flip])===d).length)
}
for(const k of ['base','clone']){
 const list=subset(k);
 table[k].detail={};
 for(const name of Object.keys(detail[0].detail))table[k].detail[name]=[0,1].map(t=>total(list,g=>details.get(g.id)[name][t]));
}
table.same=paired(subset('base'),subset('nhl'));
console.log(JSON.stringify(table,null,process.argv.includes('--compact')?0:2));
