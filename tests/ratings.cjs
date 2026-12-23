'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {engine}=require('../tools/build-ratings.cjs');
const source=fs.readFileSync(path.join(__dirname,'../ratings/model.js'),'utf8');
const read=adapt=>Function(engine(adapt)+source+';return Lab')();
const L=read(true),raw=read(false),skills=['field','goal','mind'];
const fs80=L.factors(L.blank());
for(const [key,value] of Object.entries(fs80))assert.equal(value,key==='delay'?.1:1,key);
for(const [pos,w] of L.weights.entries()){
 assert.equal(w.reduce((a,b)=>a+b),100);
 for(const n of [1,70,80,99])assert.equal(L.grade(Array(6).fill(n),pos),n)
}
const html=fs.readFileSync(path.join(__dirname,'../Led_Ratings_05.01.html'),'utf8');
assert.equal((html.match(/<script>/g)||[]).length,1);
assert.ok(!html.includes('<script src='));
new Function(html.split('<script>')[1].split('</script>')[0]);
let tests=0;
for(const [g,group] of L.modes.entries())for(const [i,m] of group.entries()){
 const grip=g===0&&i===6;
 const pair=[L.blank(),L.blank()];
 if(grip)pair[1].hand=1;
 else pair.forEach((v,j)=>v[skills[g]][i]=j?90:70);
 const report=L.compare(pair,g,i,true,17);
 assert.equal(report.rows.length,!g&&!i?1:40);
 assert.ok(m.lower?report.values[0]>report.values[1]:report.values[0]<report.values[1],m.label+' '+report.values);
 const reverse=L.compare([...pair].reverse(),g,i,true,17);
 assert.deepEqual(report.values,[...reverse.values].reverse());
 if(g===1&&i===0)assert.ok(report.aux[0]<report.aux[1]&&report.aux[1]<1,'Ближний бросок должен проверять и пропущенные шайбы');
 assert.deepEqual(report.rows,reverse.rows.map(r=>r.reverse()));
 if(grip)assert.deepEqual(L.compare(pair,g,i,false,17).values,reverse.values);
 for(const hard of [false,true])for(const n of [1,80,99]){
  const v=L.blank();
  for(const name of skills)v[name].fill(n);
  const a=L.compare([v,v],g,i,hard,88,3);
  assert.equal(a.values[0],a.values[1]);
  assert.ok(a.values.every(Number.isFinite)&&a.aux.every(Number.isFinite));
  for(const [j,row] of a.rows.entries()){
   assert.deepEqual(row[0],row[1],m.label);
   const env=L.shotList(88,j);
   const film=L.run(v,g,i,hard,env,true);
   assert.ok(film.time>0&&film.frames.length>1);
   assert.deepEqual({...film,frames:null},row[0]);
   for(const f of film.frames)for(const p of f.p?[...f.pts,f.p]:f.pts)assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y),m.label);
   // У позиционирования есть специальная ошибка цели, а у силового — более сильный соперник.
   if(n===80&&!(g===1&&i===1)&&!(g===0&&i===4&&hard)){
    const ref=raw.run(v,g,i,hard,env);
    assert.deepEqual([film.value,film.caption],[ref.value,ref.caption],m.label)
   }
   tests++
  }
 }
 console.log(m.label,report.values.map(v=>v.toFixed(2)).join(' / '),m.unit)
}
assert.notDeepEqual(L.shotList(17,0),L.shotList(18,0));
// Регрессии 05.01a. Отделяем точность от скорости и проверяем,
// что после сигнала меняется траектория защитника.
const presets=[70,90].map(n=>{const c=L.blank();c.field[2]=n;return c});
for(const hard of [false,true])for(const seed of [17,21,65]){
 const normal=L.compare(presets,0,2,hard,seed);
 const fixed=L.compare(presets,0,2,hard,seed,40,true);
 assert.ok(normal.aux[1]>normal.aux[0]);
 assert.ok(Math.abs(fixed.aux[0]-fixed.aux[1])<1e-8);
 assert.ok(fixed.values[1]>fixed.values[0]);
 for(const [k,[a,b]] of fixed.rows.entries()){
  assert.ok(Math.abs(a.guide.cm)>Math.abs(b.guide.cm));
  for(const [j,z] of [a,b].entries()){
   const film=L.run(presets[j],0,2,hard,L.shotList(seed,k),true,true);
   assert.deepEqual({...film,frames:null},z);
   assert.ok(Math.abs(normal.rows[k][j].guide.cm-z.guide.cm)<1e-8);
   assert.equal(z.value,+(z.caption==='В мишень'));
   assert.ok(!z.value||Math.abs(z.guide.offset)<=z.guide.r);
   const p=film.frames[0].p,q=film.frames[1].p;
   const projected=p.x+(z.guide.y-p.y)*(q.x-p.x)/(q.y-p.y);
   assert.ok(Math.abs(projected-z.guide.x-z.guide.offset)<1e-7)
  }
  tests++
 }
}
for(const id of [1,4])for(const hard of [false,true])for(const side of [-1,1])for(const b of [0,.5,.999]){
 const event={...L.shotList(17,0),b,side};
 const movies=[1,99].map(n=>{
  const c=L.blank();c.mind[id]=n;
  const r=L.run(c,2,id,hard,event,true);
  assert.equal(r.value,+(n===99));
  assert.equal(r.guide.contact,id===4||n===1);
  assert.equal(r.guide.hasPuck,true);
  assert.ok(r.guide.cue>0&&r.time-r.guide.cue>.6);
  const pts=r.frames.filter(f=>f.time>=r.guide.cue).map(f=>f.pts[0]);
  const path=pts.slice(1).reduce((sum,p,k)=>sum+Math.hypot(p.x-pts[k].x,p.y-pts[k].y),0);
  assert.ok(path>L.metre,'Защитник остановился');
  const [u,rival,carrier]=r.frames.at(-1).pts;
  assert.ok(n===99?u.y>carrier.y:u.y<carrier.y);
  if(id===1)assert.ok(n===99?r.secondary<1.5:r.secondary>4);
  else assert.ok(n===99?r.secondary<.5:r.secondary>2);
  return r
 });
 const pre=r=>r.frames.filter(f=>f.time<r.guide.cue).map(f=>f.pts.map(m=>[m.x,m.y]));
 assert.deepEqual(pre(movies[0]),pre(movies[1]));
 tests++
}
// Агрессивность. На одной траектории до решения не должно быть разницы по цвету,
// а верхняя граница не должна давать усиленный удар или автоматический штраф.
const defence=n=>{const c=L.blank();c.mind[0]=n;return c};
for(const hard of [false,true])for(const side of [-1,1])for(let i=0;i<8;i++){
 const e={...L.shotList(17,0),b:(i+.5)/8,side,d:.1};
 const low=L.run(defence(1),2,0,hard,e,true);
 const high=L.run(defence(99),2,0,hard,e,true);
 const before=r=>r.frames.filter(f=>f.time<r.guide.cue).map(f=>f.pts.map(m=>[m.x,m.y]));
 assert.deepEqual(before(low),before(high));
 assert.equal(low.value,0);assert.equal(high.value,1);
 assert.ok(!low.guide.foul&&!low.guide.hit);
 assert.ok(low.frames.every(f=>!f.pts[0].rush));
 const path=low.frames.slice(1).reduce((sum,f,k)=>{
  const a=f.pts[0],b=low.frames[k].pts[0];
  return sum+Math.hypot(a.x-b.x,a.y-b.y)
 },0);
 const [d,h]=low.frames.at(-1).pts;
 assert.ok(path>3*L.metre&&Math.hypot(d.x-h.x,d.y-h.y)<1.6*L.metre);
 assert.ok(side*(h.x-d.x)>0,'Защитник должен оставаться со стороны центра');
 assert.equal(low.guide.stolen,!!low.guide.jab&&!low.guide.hasPuck);
 if(low.guide.stolen)assert.ok(low.guide.jab>0);
 const risky=i===3||i===4;
 assert.equal(high.guide.foul,risky?'board':null);
 assert.equal(high.secondary,+risky);
 if(risky)assert.ok(high.guide.minutes===2&&high.guide.impact>0);
 if(i===7)assert.ok(high.guide.hasPuck&&!high.guide.hit);
 const reference=raw.run(defence(99),2,0,hard,e);
 assert.deepEqual(high.guide,reference.guide);
 assert.deepEqual(L.run(defence(70),2,0,hard,e).guide,reference.guide);
 tests++
}
for(const hard of [false,true])for(const seed of [17,20,36,151]){
 const pair=[defence(20),defence(90)],r=L.compare(pair,2,0,hard,seed);
 assert.ok(r.values[0]<r.values[1]&&r.aux[0]<r.aux[1]);
 assert.ok(r.rows.some(row=>row[0].guide.stolen));
 assert.ok(r.rows.some(row=>row[1].guide.hit&&!row[1].guide.foul));
 for(const [k,row] of r.rows.entries()){
  assert.ok(row[0].value<=row[1].value&&row[0].secondary<=row[1].secondary);
  for(const [j,z] of row.entries()){
   const film=L.run(pair[j],2,0,hard,L.shotList(seed,k),true);
   assert.deepEqual({...film,frames:null},z)
  }
  tests++
 }
}
console.log('OK · парные проверки и повторы',tests);
