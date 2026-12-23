'use strict';
// Проверяем матчевые пути (не подстановки из лаборатории).
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {boot,storage}=require('./fixture.cjs');
const {game:g,items,el,key}=boot(),{state:s,rosters:r,bench:b,match:m,official:o,actions:A,penalties:p}=g;
g.hooks.finish=()=>{};
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' != '+y);
function ready(clubs=['bears','wolves'],n=5,ai=false){
 m.begin('match',ai,n,null,{clubs,rulesetId:n===3?'simple':'khl',reactions:1,length:1})
}
function live(){
 s.phase='live';s.draw.done=true;s.tick++;o.before()
}
function check(){
 for(const x of [...s.men,...s.keepers]){
  const c=s.clubs[x.t].byNo.get(x.number);
  assert.ok(c&&x.card===c&&x.skill===c.skill);
  if(!x.keeper)assert.equal(x.side,c.hand);
  assert.ok(Number.isFinite(x.x+x.y+x.vx+x.vy))
 }
 for(const club of s.clubs){
  const avg=club.cards.reduce((sum,c)=>sum+c.v.reduce((n,x,i)=>n+x*r.weights[c.pos][i],0),0)/1700;
  near(club.average,avg)
 }
}
assert.equal(r.clubs.length,32);
for(const key of ['id','name','abbr'])assert.equal(new Set(r.clubs.map(c=>c[key])).size,32);
assert.equal(new Set(r.clubs.flatMap(c=>c.cards.map(m=>m.name))).size,544);
assert.equal(r.clubs.slice(0,4).map(c=>c.average.toFixed(1)).join('/'),'81.9/82.1/81.7/82.0');
const bands=Array(8).fill(0);
for(const [i,c] of r.ranked.entries()){
 if(i)assert.ok(r.ranked[i-1].average>=c.average);
 assert.ok(c.average>=55&&c.average<90);
 assert.ok(Number.isInteger(c.stars*2));
 bands[2*c.stars-3]++;
 for(const [j,test] of [m=>m.pos<2,m=>m.pos===2,m=>m.pos===3].entries()){
  const unit=c.cards.filter(test);
  assert.equal(unit.length,[9,6,2][j]);
  near(c.units[j],unit.reduce((sum,m)=>sum+m.grade,0)/unit.length)
 }
 for(const size of [16,32]){
  const draws=new Set();
  for(let seed=0;seed<32;seed++){
   const field=r.cupField(size,c.id,seed),ids=field.map(a=>a.id).join('/');
   assert.equal(field.length,size);assert.equal(new Set(field).size,size);assert.ok(field.includes(c));
   assert.equal(r.cupField(size,c.id,seed).map(a=>a.id).join('/'),ids);
   field.forEach((v,k)=>assert.equal(Math.floor(r.ranked.indexOf(v)/(32/size)),k));
   draws.add(ids)
  }
  assert.ok(size===16?draws.size>1:draws.size===1)
 }
}
assert.deepEqual(bands,[1,2,2,5,7,6,6,3]);
assert.throws(()=>r.cupField(20,'bears'));assert.throws(()=>r.cupField(16,'bad'));
const lab=Function(require('../tools/build-ratings.cjs').engine()+fs.readFileSync(path.join(__dirname,'../ratings/model.js'),'utf8')+';return Lab')();
for(const c of r.clubs){
 assert.equal(c.cards.length,17);assert.equal(c.byNo.size,17);
 assert.equal(c.cards.filter(a=>a.pos===3).length,2);
 for(const a of c.cards){
  assert.ok(a.name&&a.v.length===6&&a.v.every(x=>Number.isInteger(x)&&x>=1&&x<=99));
  if(a.pos!==3)assert.ok(a.traits.length===5&&Math.abs(a.hand)===1);
  const x=lab.blank();x[a.pos===3?'goal':'field']=a.v;
  for(const [k,v] of Object.entries(lab.factors(x)))near(a.skill[k],v);
  near(a.grade,lab.grade(a.v,a.pos));assert.equal(a.role,lab.role(a.v,a.pos))
 }
}
for(const a of r.clubs)for(const d of r.clubs)for(const n of [3,5]){
 ready([a.id,d.id],n);check();
 for(const t of [0,1]){
  assert.ok(b.choose(t,1));check();assert.ok(b.swap(t,b.base(t)[0].number,b.reserve(t)[0]));check();
  assert.ok(b.replaceGoalie(t));assert.equal(b.goalie(t).card.number,30);check();
  assert.ok(b.toggle(t,true));check();assert.ok(b.extra(t));
  assert.ok(b.toggle(t,false));assert.equal(b.goalie(t).card.number,30);check()
 }
 const victim=b.base(1)[1];
 g.penaltyShot.start({t:0,victim:victim.number});check();
 assert.equal(s.user.card,victim.card);assert.equal(s.keepers[0].number,30)
}
for(const t of [0,1]){
 ready(['lynx','falcons']);live();const penalized=b.base(t)[1];
 p.signal(penalized,'hook',null,{stop:true});o.restart();check();
 assert.ok(!b.reserve(t).includes(penalized.number));
 assert.ok(b.toggle(t,true));live();p.advance(120);check();
 assert.ok(b.base(t).some(x=>x.card===penalized.card))
}
function visit(text){
 const option=items.find(i=>i.innerHTML.includes(text));assert.ok(option,text);option.onclick()
}
for(const [w,h] of [[390,844],[844,390],[1280,720]]){
 storage.clear();
 const env=boot(w,h,w<1000),u=env.game;
 env.el('clubs').onclick();assert.equal(env.items.length,21);
 env.items[5].onclick();assert.match(env.el('panel').innerHTML,/Зорин.*Физика.*97.*Самообладание/);
 env.key('Escape');env.items.at(-1).onclick();
 assert.match(env.el('panel').innerHTML,/Запасной вратарь.*Восстановление/);
 const click=text=>{const btn=env.items.find(i=>i.innerHTML.includes(text));assert.ok(btn,text);btn.onclick()};
 const picks=()=>env.items.filter(i=>i.className.includes('teamPick'));
 env.items[0].onclick();click('Выбрать клуб');
 const catalog=new Set();
 for(let i=0;i<4;i++){
  assert.equal(picks().length,8);
  picks().forEach(b=>catalog.add(b.innerHTML));click('Следующие')
 }
 assert.equal(catalog.size,32);
 click('Близкие по силе');assert.equal(picks().length,8);
 assert.ok(picks().every(i=>!i.innerHTML.includes('Стальные Волки')));
 click('Участники Кубка');
 const pool=()=>env.el('panel').innerHTML;
 const count=()=>pool().split('<small>').length-1;
 const first=pool();assert.equal(count(),16);assert.ok(pool().includes('Северные Медведи ✓'));
 click('Другой состав');assert.notEqual(pool(),first);assert.equal(count(),16);
 click('32 клуба');assert.equal(count(),32);
 click('16 клубов');assert.equal(count(),16);env.key('Escape');
 assert.equal(picks().length,8);click('Все клубы');click('Предыдущие');click('Ручей');assert.equal(boot().game.rosterPanel.ids()[0],'brook');
 click('Выбрать клуб');click('Следующие');click('Горные Рыси');
 env.items[1].onclick();click('Выбрать клуб');click('Речные Соколы');click('Готово');
 env.el('playFive').onclick();assert.equal(u.state.clubs[0].id,'lynx');assert.equal(u.state.clubs[1].id,'falcons');
 assert.equal(env.el('red').textContent,'РЫС');assert.equal(env.el('blue').textContent,'СОК');
 u.ui.pauseGame();env.items.find(i=>i.className.includes('cardsBtn')).onclick();
 assert.equal(env.items.length,20);
 assert.ok(!env.items.some(i=>i.innerHTML.includes('Выбрать клуб')));
 env.key('Escape');assert.equal(u.view.screen,'pause');
 assert.equal(boot().game.rosterPanel.ids().join('/'),'lynx/falcons')
}
ready(['brook','comets']);b.choose(0,2);b.replaceGoalie(0);b.toggle(0,true);
const frozen=s.clubs[0].average;
g.checkpoint.saveOption()[0][1].call({});ready();
g.checkpoint.loadOption()[0][1]();check();
assert.ok(b.extra(0));assert.equal(b.entry(0).index,2);
b.toggle(0,false);assert.equal(b.goalie(0).number,30);check();
near(s.clubs[0].average,frozen);assert.equal(s.clubs[1].id,'comets');
g.ui.pauseGame();visit('Составы и карточки');key('Escape');
g.ui.startGame('shoulder');assert.ok(!s.clubs&&!s.user.skill);
g.ui.startGame('match',false,5,0);assert.ok(!s.clubs&&!s.user.skill);
console.log('OK · 544 карточки, 2048 сочетаний клубов и форматов, выборки 16 и 32, смены, штрафы, буллит, загрузка, меню и тренировки');
// Меняется только физика. Проверяем противоположные направления и реальное столкновение.
function hit(t,attack,body,v,offset=0){
 ready();live();
 const u=b.base(t)[1],h=b.base(1-t)[1],d=g.dir(t);
 const strength=n=>Math.exp(.014*(n-80));
 u.skill={...u.skill,strength:strength(attack)};h.skill={...h.skill,strength:strength(body)};
 Object.assign(u,{x:0,y:600,vx:0,vy:d*v,rush:.28,runIn:1,face:d*Math.PI/2});
 Object.assign(h,{x:offset,y:600+d*15,vx:0,vy:0,face:-d*Math.PI/2});
 s.men=[u,h];s.user=u;A.take(h);g.skating.stickPos(h);Object.assign(s.p,h.stick);
 for(let i=0;i<20;i++){
  u.y+=u.vy*g.dt;s.age+=g.dt;g.physics.collide();
  if(!u.rush)break
 }
 near(u.vy+h.vy,d*v);
 if(!offset)assert.equal(s.events.filter(e=>e.type==='shoulder').length,1);
 return [Number(!s.p.holder),Number(h.down>0),Math.abs(h.vy),Math.abs(s.p.vy)]
}
for(const t of [0,1]){
 const counts=[70,80,90].map(attack=>{
  const totals=[0,0,0];
  for(let i=0;i<40;i++){
   const v=126+i*9,result=hit(t,attack,80,v);
   result.slice(0,3).forEach((value,k)=>totals[k]+=value);
   if(result[0])near(result[3],result[2]*.14);
   assert.deepEqual(hit(t,attack,attack,v),hit(t,80,80,v));
   assert.ok(result[0]>=hit(t,attack,90,v)[0])
  }
  assert.equal(hit(t,attack,80,372,31)[0],0);
  return totals
 });
 for(let i=0;i<3;i++)assert.ok(counts[0][i]<counts[1][i]&&counts[1][i]<counts[2][i]);
 console.log('Сторона',t,'· 40 контактов против 80 · потери и падения',counts.map(x=>x.slice(0,2)))
}
// Одинаковые выпуски за обе стороны. Ошибку сравниваем по реальной скорости шайбы.
function launch(t,rating,kind,ai){
 ready(undefined,5,ai);live();
 const x=kind==='outlet'?b.goalie(t):b.base(t)[0],f=b.base(t)[1],d=g.dir(t);
 const z=lab.blank();z.field[2]=z.field[3]=z.goal[5]=rating;
 x.skill=r.factors(z);x.x=0;x.y=g.opp(t)-d*192;x.face=d*Math.PI/2;
 Object.assign(s.p,{x:0,y:x.y,holder:x.keeper?null:x,frozen:x.keeper?x:null});
 f.x=0;f.y=x.y+d*145;f.vx=f.vy=0;
 if(kind==='shot'){
  A.arm(x,'shot',.32,null,false,0);A.fire(x)
 }else A.sendPass(x,f,false,true);
 return [g.speed(s.p),Math.abs(s.p.vx/s.p.vy)]
}
for(const ai of [false,true])for(const t of [0,1])for(const k of ['shot','pass','outlet']){
 const a=launch(t,70,k,ai),d=launch(t,90,k,ai);
 if(k==='shot')assert.ok(d[0]>a[0]);else near(a[0],d[0]);
 assert.ok(a[1]>d[1]&&d[1]>0)
}
console.log('OK · сила и точность бросков, передачи, первый пас вратаря');
