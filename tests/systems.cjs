// Игровые снимки по приложениям А и Б. Установлены позиции крюков до выбора решения.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,systems:ai,tactics,actions:a,match,keys:k,dir,along,dist,speed,goalies}=Rink;
const positions=require('./positions.json');
const step=n=>{while(n-->0)match.tick()};
function place(m,x,y){
 Object.assign(m,{x,y});Object.assign(m.stick,{x,y})
}
function pose(id,n,t=0,sign=1,control=true){
 match.begin('match',control,n);s.phase='live';s.age=4;
 const line=s.lines[t],back=s.lines[1-t],y=u=>t?u:1200-u;
 for(const [j,team] of [line,back].entries())for(const m of team.all){
  const [x,u]=positions[id][j][m.i];
  place(m,x*sign,y(u));m.side*=sign*dir(t)
 }
 const [h,f,b]=line.all;
 Object.assign(s.p,h.stick);a.take(h);tactics.plan();
 return {line,back,h,f,b,y}
}
const report=[];
for(const n of [3,5])for(const id of Object.keys(positions)){
 if(id==='A5'&&n===5)continue;
 for(const t of [0,1])for(const side of [-1,1]){
  const {h,f,b,line,back,y}=pose(id,n,t,side);
  if(id==='B4'){a.take(back.all[1]);Object.assign(s.p,back.all[1].stick);tactics.plan()}
  if(id==='B5'){a.release(h,0,0);Object.assign(s.p,{x:17*side,y:y(955)});tactics.plan()}
  report.push({id,n,t,side,card:line.card,reply:back.card,option:line.call?.choice,
   pass:line.call?.pass?.i,pursuit:[line.pressure?.i,back.pressure?.i]});
  const context=[id,n,t,side].join(' ');
  const card={A1:'B01',A2:'B02',A3:n===5?'B03':'B06',A4:'B06',A5:'B03',
   B1:'R03',B2:'R03',B3:'O01',B4:'T02',B5:'T01'}[id];
  assert.equal(line.card,card,context);
  if(['B1','B2','B3'].includes(id)){
   assert.equal(back.card,'D02',context);
   const covered=back.all.map(m=>m.task.opponent).filter(i=>i!=null);
   assert.ok(covered.includes(1)&&covered.includes(2),context);
   assert.equal(covered.length,new Set(covered).size,context);
   assert.notEqual(back.anchor,back.pressure)
  }
  if(id==='B4'){
   assert.equal(s.control.lost,t);assert.equal(s.control.team,1-t);
   assert.equal(back.owner,back.all[1]);assert.ok(line.pressure&&line.anchor)
  }else if(id==='B5'){
   assert.equal(back.card,'T01');assert.deepEqual(report.at(-1).pursuit,[2,1],context);
   assert.ok(!s.p.holder&&s.control.team===t)
  }else{
   const expected={A1:1,A2:2,B1:2,B2:1}[id];
   h.think=h.aiDelay=0;
   ai.carry(h,line,false);
   if(expected){
    assert.equal(line.call.pass?.i,expected,context);
    assert.equal(h.intent?.to?.i,expected,context);
    a.fire(h);
    assert.equal(s.p.target,line.all[expected],context);
    assert.ok(speed(s.p)>285&&s.p.holder===null)
   }
   if(id==='A3'||id==='A4')assert.ok(!h.intent,context)
  }
 }
}
console.log('Зеркальные эпизоды А и Б, решение и выпуск',report.length);
const jobs=team=>team.all.map(m=>[m.i,m.role,m.task.x,m.task.y,m.task.opponent]);
for(const n of [3,5]){
 const {line,back,h,f,b,y}=pose('B1',n);
 const original=jobs(back);
 s.men.reverse();tactics.reset();tactics.plan();
 assert.deepEqual(jobs(s.lines[1]),original);
 const rivals=s.lines[1];
 rivals.anchor.down=1;tactics.plan();
 assert.equal(rivals.all.filter(m=>m.role==='busy').length,1);
 assert.ok(rivals.anchor&&!rivals.anchor.down);
 s.p.still=.63;s.age+=.25;tactics.plan();
 assert.equal(rivals.card,'W01');
 assert.equal(rivals.all.filter(m=>m.role==='press').length,1);
 a.take(f);assert.equal(s.p.still,0);
 // Одинаковая физика и разные скрытые команды не меняют реакцию обороны.
 function observe(alternate){
  const {h,f,b,back}=pose('B2',n);
  a.sendPass(h,f);
  if(alternate){
   s.p.target=b;s.p.route={x:210,y:650};k.queuedAim=17;k.x=-1;k.y=1;
   s.p.chip={owner:h,target:{x:222,y:373},until:s.age+.6}
  }
  const g=s.keepers[1];
  tactics.plan();goalies.guard(g);
  assert.equal(back.card,'READ');
  const held=jobs(back);
  s.age+=.16;tactics.plan();goalies.guard(g);
  assert.equal(back.card,'T01');
  return [held,jobs(back),g.tx,g.ty,g.x,g.y]
 }
 assert.deepEqual(observe(false),observe(true));
 for(const [u,card]of [[1120,'S02'],[793,'S03']]){
  const {h,line,back,y}=pose('B1',n);a.release(h,0,0);
  Object.assign(s.p,{attempt:1,attackSide:0,rebound:.4,x:12,y:y(u)});
  tactics.plan();Rink.crease.prepare();
  for(const team of [line,back]){
   assert.equal(team.card,card);
   assert.equal(team.all.filter(m=>m.role==='chase').length,1);
   assert.ok(team.anchor&&team.anchor!==team.pressure)
  }
  if(u===1120)assert.equal(s.slot.chase,back.pressure)
 }
 // Пользователь давит сам, прикрывает дальнюю штангу, уезжает или догоняет.
 for(const type of ['forecheck','guard','leave','late']){
  const {back,h,f}=pose('B1',n,1,1,false);
  const u=s.user=back.all[0];
  if(type==='forecheck'){k.x=.4;k.y=-.9}
  if(type==='guard')place(u,f.x,f.y+5);
  if(type==='leave')place(u,180,1120);
  if(type==='late'){place(u,h.x,h.y-94);h.vy=160;k.y=1}
  s.age+=.22;tactics.plan();
  assert.equal(s.user,u);
  assert.equal(back.pressure===u,type==='forecheck',type);
  if(type==='guard')assert.ok(!back.all.some(m=>m.task.opponent===1));
  assert.ok(back.pressure&&back.pressure.task.id==='press')
 }
 for(const style of Object.keys(ai.styles)){
  s.profilesAI=[style,style];
  const {line,back}=pose('A2',n);
  assert.equal(line.style,style);assert.equal(back.style,style);
  step(120);
  assert.ok(s.men.every(m=>Number.isFinite(m.x+m.y)));
  delete s.profilesAI
 }
}
console.log('OK · передача опеки, остановка, отскок, скрытые цели, ручная защита и профили');

// Одинаковая ситуация. Схема влияет на партнёров, уровень только на соперника.
for(const n of [3,5])for(const side of [-1,1]){
 const shapes=new Set();
 for(const style of ['balance','control','counter','press']){
  s.profilesAI=[style,'balance'];
  let initial;
  for(const [level,delay]of [['normal',.10],['rookie',.225],['pro',.064]]){
   s.difficulty=level;
   const {h,f,line,back}=pose('B2',n,0,side,false);
   const shape=jobs(line);
   assert.equal(line.style,style);assert.equal(back.style,'balance');
   assert.equal(line.skill.read,.10);assert.equal(back.skill.read,delay);
   if(initial)assert.deepEqual(shape,initial);else initial=shape;
   shapes.add(JSON.stringify(shape));
   a.sendPass(h,f);tactics.plan();assert.equal(back.card,'READ');
   s.age+=delay-.001;tactics.plan();assert.equal(back.card,'READ');
   s.age+=.002;tactics.plan();assert.equal(back.card,'T01')
  }
 }
 assert.equal(shapes.size,4,'B2 '+n+' '+side)
}
console.log('OK · 4 схемы × 3 уровня × 2 фланга × 2 формата и время чтения паса')
