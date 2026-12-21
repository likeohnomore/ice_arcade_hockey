// Замеры времени в шагах симуляции. Запуск из каталога сборки.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {geo:{FT,postR,puckR},state:s,keys,match,actions:A,dt,goalies,physics,skating}=Rink;
const step=n=>{for(let i=0;i<n;i++)match.tick()};
const seconds=n=>Number((n*dt).toFixed(3));
const span=2*(Rink.N-postR);
assert.equal(span/(30*FT),.2);
assert.equal(2*puckR/FT,.25);
match.begin('free');s.user.y=155*FT;keys.y=-1;
let from,to;
for(let i=1;i<=360;i++){
 step(1);
 if(!from&&s.user.y<=125*FT)from=i;
 if(s.user.y<=75*FT){to=i;break}
}
assert.ok(to>from);
match.begin('match');
const g=s.keepers[1];g.x=-Rink.N+5;Object.assign(s.p,{x:40,y:Rink.G});
let slide=0;
while(g.x<Rink.N-6&&slide<150){goalies.guard(g);slide++}
assert.ok(slide<150);
console.log('От синей до синей на ходу, с',seconds(to-from),'Перекладка вратаря в стойке, с',seconds(slide));
for(const side of [-1,1]){
 const results={flank:side,entries:0,passes:0,oneTimers:0,goals:0,saves:0};
 // Сохраняем десять передач вблизи ворот, добавляем дальние броски.
 for(let i=-12;i<10;i++){
  match.begin('pair');
  if(side>0){
   for(const a of s.men){
    a.x*=-1;a.side*=-1;skating.stickPos(a)
   }
   Object.assign(s.p,s.user.stick)
  }
  keys.y=-1;step(88+i*4);A.passKey();step(13);keys.y=0;step(6);
  A.actionDown();A.actionUp();step(95);
  results.entries++;results.passes+=s.stats.complete[0];results.goals+=s.score[0];
  results.oneTimers+=s.stats.one[0];results.saves+=s.saves[1];
  if(side===-1&&i===4){
   const t=k=>s.events.find(e=>e.type===k).time;
   console.log('Поперечный пас, с',Number((t('receive')-t('pass')).toFixed(3)));
   assert.equal(s.events.find(e=>e.type==='goal').attempt,s.events.find(e=>e.type==='shot').id)
  }
 }
 console.log(results);assert.ok(results.passes&&results.oneTimers&&results.goals&&results.saves)
}
// Положение за линией ворот само по себе не даёт гола. Проверка обеих сторон.
for(const team of [0,1]){
 const y=Rink.opp(team),d=Rink.dir(team);
 for(const side of [-1,1]){
  match.begin('match');s.phase='live';s.men=[];s.keepers=[];
  Object.assign(s.p,{x:side*Rink.N,y:y-5*d,vx:0,vy:350*d});
  for(let i=0;i<4;i++)physics.puckStep();
  assert.ok(s.events.some(e=>e.type==='post'));
  assert.equal(s.score[team],0)
 }
 match.begin('match');s.phase='live';s.men=[];s.keepers=[];
 Object.assign(s.p,{x:-36,y:y+32*d,vx:222,vy:0});
 for(let i=0;i<45;i++)physics.puckStep();
 assert.ok(s.p.x>30&&s.phase==='live');
 Object.assign(s.p,{x:0,y:y-3*d,vx:0,vy:560*d});
 physics.puckStep();assert.equal(s.score[team],1)
}
console.log('Проверены четыре стойки, проходы за воротами и голы в обе стороны.');
