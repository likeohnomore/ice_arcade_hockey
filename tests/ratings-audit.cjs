'use strict';
// Проверяем фактические кадры и результат всего упражнения отдельно.
// Запуск из корня ветки: node tests/ratings-audit.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {engine}=require('../tools/build-ratings.cjs');
const [L,R]=Function(engine()+fs.readFileSync('ratings/model.js','utf8')+';return [Lab,Rink]')();
const html=fs.readFileSync('Led_Ratings_05.01.html','utf8').split('<script>')[0];
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'Дублируется идентификатор элемента управления');
const skills=['field','goal','mind'];
function profile(g,i,n,hand=-1){
 const c=L.blank();c.hand=hand;
 if(g||i!==6)c[skills[g]][i]=n;
 return c
}
const grip=(g,i)=>g===0&&i===6;
const span=(r,j)=>{
 const path=r.frames.map(f=>f.pts[j]);
 return path.slice(1).reduce((sum,m,k)=>sum+R.dist(m,path[k]),0)/L.metre
};
function testFilm(r,g,i,h,label){
 const a=r.frames[0],z=r.frames.at(-1),v=r.guide;
 assert.ok(r.time>0&&Number.isFinite(r.value)&&Number.isFinite(r.secondary),label);
 assert.equal(a.time,0,label);assert.equal(z.time,r.time,label);
 let prev=-1;
 for(const f of r.frames){
  assert.ok(f.time>prev,label);prev=f.time;
  for(const u of f.pts){
   for(const k of ['x','y','vx','vy','glance'])assert.ok(Number.isFinite(u[k]),label+' '+k);
   if(u.stick)assert.ok(Number.isFinite(u.stick.x+u.stick.y+u.face),label)
  }
  if(f.p)assert.ok(Number.isFinite(f.p.x+f.p.y+f.p.z)&&f.p.z>=0,label)
 }
 if(!g){
  if(i===0)assert.ok(span(r,0)>=20&&r.value>r.secondary&&r.secondary>0,label);
  if(i===1||i===3){
   assert.ok(span(r,1)>.25&&span(r,0)>.2,label);
   assert.equal(r.value,+v.received);
   if(v.received)assert.ok(R.dist(z.pts[1].stick,z.p)<.001,label)
  }
  if(i===2||i===6){
   assert.ok(r.secondary>0&&Number.isFinite(v.cm),label);
   assert.ok(R.dist(a.p,a.pts[0].stick)<.001,label);
   assert.ok(R.dist(a.p,z.p)>L.metre*6,label);
   if(i===2&&h)assert.ok(span(r,0)>.4,label)
  }
  if(i===4){
   assert.ok(span(r,0)>1&&span(r,1)>1,label);
   assert.equal(+['Сбит с ног','Потеря'].includes(r.caption),r.value,label)
  }
  if(i===5){
   assert.ok(span(r,0)>.2&&span(r,1)>2,label);
   assert.equal(r.secondary,v.jab*1000,label);
   assert.equal(r.value,+(v.steal!==null),label);
   assert.ok(v.jab>0&&(v.steal===null||v.steal>=v.jab),label);
   assert.equal(R.state.events.filter(a=>a.type==='pokeStart').length,1,label)
  }
 }else if(g===1){
  const u=z.pts[0];
  if(i===0||i===4){
   // Тихий подкат к углу до распознавания броска не является реакцией.
   const f=r.frames.find(f=>f.time<=v.stop&&f.pts[0].vx*v.side>.2&&
    (f.pts[0].shooting||f.time===v.stop&&v.save));
   assert.equal(v.moved,!!f,label);
   assert.equal(r.secondary,+v.save,label);
   assert.equal(v.save,['Отбил','Сейв','Поймал'].includes(r.caption),label);
   if(!f)assert.equal(r.value,v.stop*1000,label);
   else assert.equal(f.time*1000,r.value,label)
  }
  if(i===1)assert.ok(Math.abs(r.value-Math.abs(u.x-v.x)*100/L.metre)<.00001,label);
  if(i===2)assert.ok(Math.abs(u.x-v.x)<.1*L.metre&&span(r,0)>.6,label);
  if(i===3)assert.equal(r.value,+z.p.held,label);
  if(i===5){
   assert.ok(span(r,0)>.25&&a.pts[1].poke>0&&z.pts[1].poke<a.pts[1].poke,label);
   assert.equal(r.value,+v.received,label);
   assert.ok(!R.state.events.some(e=>e.type==='keeper'),label)
  }
 }else{
  assert.ok(span(r,0)>1&&v.cue>0&&v.cue<r.time,label);
  assert.equal(+v.choice,r.value,label);
  if(i===2||i===3){
   for(const j of i===2?[1,2]:[1,2,3])assert.ok(span(r,j)>.45,label);
   assert.equal(v.covered,i===2?!h:h);
   assert.ok(v.finish>v.cue&&v.finish<=r.time&&v.note,label);
   const pass=i===3||!!r.value;
   assert.equal(v.receiver,pass?r.value?2:3:null);
   assert.equal(r.secondary,+(v.note==='Пас принят'));
   assert.equal(R.state.events.filter(e=>e.type===(pass?'pass':'shot')).length,1,label);
   if(v.note==='Перехват')assert.equal(R.state.p.holder?.t,1,label);
   if(r.secondary)assert.equal(R.state.p.holder?.number,z.pts[v.receiver].number,label)
  }
 }
}
let films=0,pairs=0;
for(const [g,modes] of L.modes.entries())for(const [i,mode] of modes.entries()){
 for(const h of [false,true]){
  const hand=grip(g,i);
  for(const n of hand?[1,99]:Array.from({length:99},(_,j)=>j+1)){
   const c=profile(g,i,n,n%2===0||hand&&n===99?1:-1);
   const r=L.run(c,g,i,h,L.shotList(17,(n-1)%40),true);
   testFilm(r,g,i,h,mode.label+' '+n+' '+h);films++
  }
  for(const seed of [17,38]){
   const pair=[1,99].map((n,j)=>profile(g,i,n,hand?(j?1:-1):seed===17?-1:1));
   const a=L.compare(pair,g,i,h,seed),b=L.compare(pair.slice().reverse(),g,i,h,seed);
   assert.deepEqual(a.values,b.values.reverse());
   assert.deepEqual(a.rows,b.rows.map(row=>row.reverse()));
   const lower=hand?!h:mode.lower;
   assert.ok(lower?a.values[0]>a.values[1]:a.values[1]>a.values[0],mode.label+' '+a.values);
   for(const [k,row] of a.rows.entries()){
    if(g===2)assert.ok(row[0].value<=row[1].value);
    for(const [j,z] of row.entries()){
     const r=L.run(pair[j],g,i,h,L.shotList(seed,k),true);
     assert.deepEqual({...r,frames:null},z);
     testFilm(r,g,i,h,mode.label+' '+seed+' '+h+' '+k+' '+j);
     films++
    }
    pairs++
   }
  }
  const normal=[70,90].map((n,j)=>profile(g,i,n,hand&&j?1:-1));
  const series=L.compare(normal,g,i,h,17);
  assert.ok((hand?!h:mode.lower)?series.values[0]>series.values[1]:series.values[1]>series.values[0],mode.label);
  if(!g&&i===4){
   const r=L.compare([profile(g,i,1),profile(g,i,99)],g,i,h,17);
   assert.ok(r.values[0]>0&&r.values[1]<100)
  }
 }
 console.log('OK',mode.label)
}
for(const i of [2,3])for(const side of [-1,1])for(const hard of [false,true]){
 const data=[0,1].map(d=>{
  const e={...L.shotList(17,0),side,d};
  return L.run(L.blank(),2,i,hard,e,true)
 });
 const start=r=>r.frames.filter(f=>f.time<r.guide.cue).map(f=>f.pts.map(m=>[m.x,m.y]));
 assert.deepEqual(start(data[0]),start(data[1]));
 assert.notEqual(data[0].caption,data[1].caption);
 const open=i===2?hard:!hard;
 const results=new Set(Array.from({length:40},(_,k)=>L.run(L.blank(),2,i,hard,{...L.shotList(17,k),side,d:0}).guide.note));
 assert.ok(results.has('Пас принят'));
 if(!open)assert.ok(results.has('Перехват'))
}
console.log('OK · проверено повторов',films,'· пар со сменой сторон',pairs)
