// Матч 3 на 3. Все, кроме управляемого красного, принимают обычные игровые решения.
// Одна команда с одинаковым вводом, оценка за 0,65 с. Результат контакта считаем по конкретному игроку.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,actions:a,match,hooks,defense,skating}=Rink;
function trial(level,assist,side,x,d,vy,offset,i){
 s.difficulty=level;
 hooks.defenseAssist=()=>assist;hooks.checkHelp=()=>assist;
 match.begin();s.phase='live';s.age=3.12+i*.31;
 const u=s.user,h=s.men[3],heading=Math.atan2(vy,-side*150);
 Object.assign(h,{x:x*side,y:715+i*38,vx:-side*150,vy,face:heading,course:heading});
 Object.assign(u,{x:h.x-offset*side,y:h.y+d,vx:0,vy:-161});
 // Остальные идут своими маршрутами. Есть варианты для паса с обоих флангов.
 for(const [j,m]of s.men.entries()){
  if(m===u||m===h)continue;
  m.y=m.t===0?915:690;m.x=m.i===1?-130:130;
  if(Rink.dist(m,h)<75||Rink.dist(m,u)<75)m.y-=143;
  skating.stickPos(m)
 }
 a.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);h.aiDelay=i%2?.13:0;
 const stick=Rink.angle(u,h)+side*(i%3-1)*.34;
 k.run=true;k.x=Math.cos(stick);k.y=Math.sin(stick);
 let outcome='miss',hit=false,poke=false;
 if(assist)defense.press();else a.check(u);
 for(let step=0;step<78;step++){
  if(step===55)defense.release(false);
  const oldHits=s.stats.hits[0],oldPokes=s.stats.steals[0],wasRush=u.rush,wasPoke=u.poke;
  match.tick();
  assert.ok(Number.isFinite(u.x+u.y+h.x+h.y));
  hit ||= !!u.rush||!!wasRush;
  poke ||= !!u.poke||!!wasPoke;
  if(s.p.holder!==h){
   if(s.stats.hits[0]>oldHits&&hit&&h.stun>0&&!u.rush&&s.eventText==='СИЛОВОЙ'&&Rink.dist(u,h)<17)outcome='hit';
   else if(s.stats.steals[0]>oldPokes&&poke&&u.cool>1)outcome='poke';
   else if(s.stats.pass[1])outcome='pass';
   else outcome='other';
   assert.equal(k.defense,null);break
  }
  if(step===77&&assist&&!hit&&!poke)outcome='noCommit'
 }
 return outcome
}
for(const level of ['rookie','normal']){
 const results=[];
 for(const assist of [false,true]){
  const tally={hit:0,poke:0,miss:0,pass:0,other:0,noCommit:0};
  for(const side of [-1,1])for(const x of [51,224])for(const d of [38,67,103])
   for(const vy of [-30,120])for(const offset of [0,32])for(let i=0;i<4;i++)
    tally[trial(level,assist,side,x,d,vy,offset,i)]++;
  results.push(tally)
 }
 console.log(level,results);
 assert.ok(results[1].hit+results[1].poke>results[0].hit+results[0].poke);
 assert.ok(results[1].pass>0&&results[1].miss>0)
}
