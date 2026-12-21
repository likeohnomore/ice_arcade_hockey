// Проверка задач игровыми командами. Ни один результат не задаётся сценарием.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,actions:a,match:m,school:c,hooks}=Rink;
const step=n=>{while(n-->0)m.tick()},tap=()=>{a.actionDown();a.actionUp()};
const snapshot=()=>JSON.stringify([s.age,s.p.x,s.p.y,s.p.vy,s.men.map(m=>[m.x,m.y,m.side,m.stick.x,m.stick.y]),s.keepers.map(g=>[g.x,g.y,g.tx,g.ty])]);
const finish=q=>{
 for(let j=0;j<1900&&!q.done;j++)m.tick();
 assert.ok(q.done&&q.note,q.play.id);
 assert.equal(s.events.filter(e=>e.type==='lesson').length,1)
};
function skill(id,side,level,smart,style){
 s.difficulty=level;hooks.smartPass=()=>smart;s.profilesAI=[style,'balance'];
 const q=c.begin(id,side,!smart);
 const before=snapshot();step(240);assert.equal(before,snapshot());assert.equal(q.started,false);
 assert.equal(s.lines[0].style,style);
 if(['exit','pair','trio','five'].includes(id)){
  a.passKey();
  if(id==='exit')k.y=-1;
  else if(id==='five'){
   step(7);a.passKey();
   for(let x=0;x<100&&s.stats.pass[0]===1&&!q.over;x++)m.tick()
  }
 }
 if(!['exit','back','post'].includes(id))tap();
 for(let i=0;i<1900&&!q.done;i++){
  if(['back','post'].includes(id)){
   const t=c.target(q),dx=t.x-s.user.x,dy=t.y-s.user.y,d=Math.max(50,Math.hypot(dx,dy));
   k.x=dx/d;k.y=dy/d
  }
  m.tick()
 }
 assert.ok(q.done&&q.ok,[id,level,style,smart,side,q.note].join(' '));
 assert.equal(q.helped,!smart);
 if(id==='five')assert.ok(q.passes>=2&&s.men.length===10);
 if(id==='rebound')assert.ok(s.stats.followShots[0]&&s.stats.rebounds[0]);
 if(id==='screen')assert.ok(q.screen);
 if(id==='pair')assert.equal(s.stats.one[0],1);
 if(['screen','trio','five'].includes(id))assert.ok(s.score[0]||q.save.onTarget);
 c.begin(id,side,!smart);assert.equal(snapshot(),before)
}
let wins=0,misses=0;
for(const {id} of c.plays)for(const side of [-1,1]){
 for(const level of ['rookie','normal','pro'])for(const style of ['balance','control','press','counter'])for(const smart of [false,true]){
  skill(id,side,level,smart,style);wins++
 }
 s.difficulty='normal';s.profilesAI=['balance','balance'];hooks.smartPass=()=>false;
 const q=c.begin(id,side);k.x=side;finish(q);assert.ok(!q.ok,id);misses++;
 const after=snapshot();step(30);assert.equal(snapshot(),after)
}
for(const side of [-1,1]){
 // Ранний бросок, неверное число пасов, приём до замаха и незасчитанный заслон.
 let q=c.begin('five',side);a.passKey();tap();finish(q);
 assert.equal(q.passes,1);assert.equal(q.ok,false);
 q=c.begin('pair',side);a.passKey();step(52);tap();finish(q);assert.ok(!q.ok);
 q=c.begin('screen',side);s.men[1].x=143*side;tap();finish(q);assert.ok(!q.ok&&!q.screen);
 q=c.begin('exit',side);a.passKey();step(4);assert.equal(q.passes,0);assert.ok(!q.over);
 q=c.begin('five',side);q.elapsed=q.play.limit-Rink.dt;k.x=side;m.tick();
 assert.equal(q.ok,false);assert.match(q.note,/Время/);
 m.begin('match',false,5);assert.equal(s.lesson,null);assert.equal(s.phase,'ready');assert.equal(s.time,90);
 assert.equal(s.men.length,10);assert.ok(!s.events.length)
}
console.log('Командная игра ·',wins,'прохождений,',misses,'ошибок маршрута, повтор, таймер, критерии и возврат в матч');
