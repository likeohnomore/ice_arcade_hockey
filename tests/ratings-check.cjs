'use strict';
// Запуск из корня ветки: node tests/ratings-check.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {engine}=require('../tools/build-ratings.cjs');
const source=fs.readFileSync('ratings/model.js','utf8');
const read=adapt=>Function(engine(adapt)+source+';return [Lab,Rink]')();
const [L,R]=read(true),[raw]=read(false);
const profile=n=>{const c=L.blank();c.field[4]=n;return c};
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
const seed17=[70,80,90,99].map(profile);
const count=(rows,fn)=>rows.filter(fn).length;
const framesBefore=r=>r.frames.filter(f=>!r.guide.impact||f.time<r.guide.impact).map(f=>
 [f.time,...f.pts.map(m=>[m.x,m.y,m.vx,m.vy]),f.p]);
let films=0;
for(const hard of [false,true]){
 for(const seed of [17,38,151,758]){
  const report=L.compare(seed17,0,4,hard,seed);
  const hits=report.rows.map(r=>r.map(a=>a.value));
  for(const row of hits)assert.deepEqual(row,[...row].sort());
  assert.ok(report.values[2]-report.values[0]>=15);
  for(const [k,row] of report.rows.entries()){
   const env=L.shotList(seed,k);
   const replays=seed17.map((p,j)=>{
    const a=L.run(p,0,4,hard,env,true);
    assert.deepEqual({...a,frames:null},row[j]);
    const g=a.guide,m=g.mark,final=a.frames.at(-1),s=R.state;
    const event=s.events.find(e=>e.type==='shoulder');
    assert.equal(a.value,s.stats.dislodged[0]);
    assert.equal(g.kind,event?.kind||'miss');
    assert.equal(g.kind==='fall',!!s.stats.falls[0]);
    assert.equal(g.owner,s.p.holder===s.men[0]?'checker':s.p.holder?'carrier':'loose');
    assert.equal(!!g.pickup,!!a.value&&!!s.p.holder);
    if(!a.value)assert.equal(g.owner,'carrier');
    if(g.pickup)assert.ok(g.pickup>g.impact&&a.frames.some(f=>f.time===g.pickup));
    if(!event){
     assert.equal(a.secondary,0);assert.equal(g.impact,0);assert.equal(m,null)
    }else{
     assert.equal(event.force,a.secondary);
     const impact=a.frames.find(f=>f.time===g.impact).pts[1];
     const observed=a.frames.find(f=>f.time===m.time).pts[1];
     assert.equal(g.kind==='fall',impact.down>0);
     near(g.stun,impact.stun);
     near(m.time-g.impact,.2);
     near(m.x,impact.x);near(m.y,impact.y);
     near(m.x0,impact.x+.2*a.frames[0].pts[1].vx);
     near(m.y0,impact.y+.2*a.frames[0].pts[1].vy);
     near(m.x1,observed.x);near(m.y1,observed.y);
     near(m.cm,100*Math.hypot(m.x0-m.x1,m.y0-m.y1)/L.metre)
    }
    near(final.time,.6);near(final.p.x,s.p.x);near(final.p.y,s.p.y);
    films++;return a
   });
   for(const a of replays.slice(1)){
    assert.equal(a.guide.impact,replays[0].guide.impact);
    assert.equal(a.guide.closing,replays[0].guide.closing);
    assert.deepEqual(framesBefore(a),framesBefore(replays[0]))
   }
   // При равенстве силы повторяем результат контакта матча. Подбор проверяется выше.
   const base=raw.run(profile(80),0,4,false,env);
   const neutral=row[hard?2:1];
   assert.deepEqual([neutral.value,neutral.secondary,neutral.caption],[base.value,base.secondary,base.caption]);
   // Характер, катание и меткость не меняют наш разбег.
   const other=profile(70);other.field[0]=1;other.field[2]=99;other.mind[0]=99;
   assert.deepEqual(L.run(other,0,4,hard,env),row[0]);
   // Отражаем движение вместе с хватом защитника.
   const mirror=profile(90);mirror.hand=1;
   const flipped=L.run(mirror,0,4,hard,{...env,side:-env.side});
   assert.deepEqual([flipped.secondary,flipped.caption],[row[2].secondary,row[2].caption])
  }
  if(seed!==17)continue;
  const summary=seed17.map((c,j)=>{
   const rows=report.rows.map(r=>r[j]);
   const contacts=rows.filter(a=>a.guide.mark);
   const cm=contacts.reduce((v,r)=>v+r.guide.mark.cm,0)/contacts.length;
   return [c.field[4],count(rows,r=>r.value),count(rows,r=>r.guide.owner==='checker'),
    count(rows,r=>r.guide.kind==='fall'),Math.round(cm)]
  });
  for(let i=1;i<summary.length;i++)for(let k=1;k<summary[i].length;k++)
   assert.ok(summary[i][k]>summary[i-1][k],JSON.stringify(summary));
  const [first,second]=report.rows;
  assert.equal(first[0].guide.owner,'carrier');
  assert.equal(first[2].guide.owner,'checker');
  assert.ok(first[2].guide.mark.cm>first[0].guide.mark.cm+25);
  assert.equal(second[0].guide.kind,'knock');assert.equal(second[2].guide.kind,'fall');
  assert.ok(report.rows.some(r=>r.every(a=>a.guide.kind==='miss')));
  assert.ok(report.rows.some(r=>r.some(a=>a.guide.owner==='loose')));
  assert.ok(report.rows.some(r=>r.some(a=>a.value&&a.guide.owner==='carrier')));
  console.log('Соперник',hard?90:80,'· физика, выбил, подобрал, сбил с ног, среднее смещение в см',summary)
 }
}
console.log('OK · проверено повторов силовых',films)
