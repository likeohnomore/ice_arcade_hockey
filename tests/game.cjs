// Проверка без браузера. Все тесты загружают рабочий код из index.html.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const files=[...read('index.html').matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
const limit=files.indexOf('js/view.js');
assert.ok(limit>0);
for(const [i,file] of files.entries()){
 const code=new vm.Script(read(file),{filename:file});
 if(i<limit)code.runInThisContext();
}
const game=vm.runInThisContext('Rink');
const {match,actions,keys,state:s,dt,speed,dist,tune}=game;
const step=n=>{for(let i=0;i<n;i++)match.tick()};
const tap=()=>{actions.actionDown();actions.actionUp()};
for(const sprint of [false,true]){
 match.begin('free');
 const start=s.user.y;
 keys.y=-1;keys.run=sprint;
 step(12);
 const first=speed(s.user);
 assert.ok(first>60&&first<(sprint?tune.sprint:tune.speed));
 if(sprint)assert.ok(first>96);
 step(60);
 const cap=sprint?tune.sprint:tune.speed;
 assert.ok(Math.abs(speed(s.user)-cap)<.01);
 assert.ok(s.user.y<start-100);
 keys.y=0;step(5);assert.ok(speed(s.user)>cap*.9);
 const before=s.user.y;
 keys.brake=true;step(48);
 assert.equal(speed(s.user),0);
 assert.ok(before-s.user.y>16&&before-s.user.y<46);
 assert.ok(s.marks.some(m=>m.cut));
}
match.begin('free');keys.y=-1;step(68);
keys.x=1;keys.y=0;step(5);
assert.ok(s.user.vy<0&&s.user.vx>0&&s.user.lean>0);
step(33);assert.ok(s.user.vx>220&&Math.abs(s.user.vy)<1);
for(const fast of [false,true]){
 match.begin('stop');
 for(let i=0;i<1800&&s.phase!=='end';i++){
  const t=s.trial;
  if(!t.wait){
   const a=game.angle(t.start,t.goal);
   keys.x=Math.cos(a);keys.y=Math.sin(a);keys.run=fast;
   keys.brake=dist(s.user,t.goal)<40;
  }
  match.tick();
 }
 assert.equal(s.phase,'end');
 assert.equal(s.trial.hits,5);
 assert.equal(s.trial.results.length,5);
}
match.begin('stop');keys.y=-1;step(155);
assert.equal(s.trial.hits,0);assert.equal(s.trial.results[0],false);
match.begin('match');step(136);keys.x=-1;actions.passKey();step(52);
assert.equal(s.phase,'live');assert.equal(s.user.i,1);assert.equal(s.p.target,s.user);
tap();step(52);assert.equal(s.shots[0],0,'Вбрасывание не должно запускать бросок с ходу');
match.begin('pair');keys.y=-1;step(104);actions.passKey();step(13);keys.y=0;step(6);tap();step(95);
assert.equal(s.stats.complete[0],1);assert.equal(s.stats.one[0],1);assert.equal(s.score[0],1);
assert.equal(s.phase,'goal');assert.equal(s.scorer.number,88);
step(230);assert.equal(s.phase,'live');assert.equal(s.p.holder,s.user);
match.begin('duel');keys.y=-1;step(90);tap();
for(let i=0;i<90&&!s.p.frozen;i++)match.tick();
assert.equal(s.saves[1],1);assert.equal(s.stats.catches[1],1);
assert.equal(s.p.frozen,s.keepers[0]);assert.equal(s.p.rebound,0);
step(110);assert.equal(s.serial,2);assert.equal(s.p.holder,s.user);
// Матчевый вратарь гасит слабый бросок по центру. Заряжаем бросок в угол.
match.begin('duel');keys.y=-1;step(62);keys.goalX=-1;actions.actionDown();step(39);actions.actionUp();keys.goalX=null;
for(let i=0;i<90&&!s.p.rebound;i++)match.tick();
assert.equal(s.saves[1],1);assert.ok(s.p.rebound>0);
step(10);keys.x=keys.y=-Math.SQRT1_2;tap();step(70);
assert.ok(s.stats.rebounds[0]>=1);assert.equal(s.stats.followShots[0],1);
// Вратарь успевает сместить щиток. Открытая штанга проверена в crease.cjs.
assert.equal(s.shots[0],2);assert.equal(s.saves[1],2);
assert.equal(s.stats.secondSaves[1],1);assert.equal(s.score[0],0);
match.begin('pair');actions.actionDown();step(50);actions.passKey();actions.actionUp();step(32);
assert.equal(s.stats.pass[0],1);assert.equal(s.shots[0],0);
match.begin('solo');actions.actionDown();step(55);actions.actionUp();step(20);
assert.equal(s.shots[0],1);assert.ok(speed(s.p)>800);
// При пересечении продольной оси звено сохраняет фланги и глубину атаки.
match.begin('match');s.phase='live';s.men=s.men.slice(0,3);game.tactics.reset();
Object.assign(s.user,{x:-2,y:game.M-9});actions.take(s.user);
game.skating.stickPos(s.user);Object.assign(s.p,s.user.stick);step(145);
const wing=s.lines[0].wing,point=s.men.find(m=>m.role==='point');
s.user.x=2;step(155);
assert.equal(s.lines[0].wing,wing);
assert.ok(Math.abs(wing.x-point.x)>150&&wing.y<s.user.y-60&&point.y>s.user.y+60);
// Упражнение не начинается само. Даже с зажатой стрелкой партнёр принимает пас.
match.begin('trio');step(160);
assert.equal(s.age,0);assert.ok(s.waiting);assert.equal(s.lines[0].wing.number,88);
assert.equal(actions.bestMate(s.user,0,1).number,17);
keys.y=-1;step(104);actions.passKey();
assert.equal(s.p.target,s.user);assert.equal(s.user.number,88);
step(12);tap();step(85);
assert.equal(s.stats.complete[0],1);assert.equal(s.stats.one[0],1);assert.equal(s.score[0],1);
// Бросок в створ, бросок мимо, защита ближней штанги и выход из зоны после ловли.
match.begin('match');s.phase='live';
const away=s.keepers[1],pathToNet={x:22,y:220,vx:-100,vy:-600};
assert.ok(game.goalies.forecast(away,pathToNet));
assert.equal(game.goalies.forecast(away,{...pathToNet,vx:460}),null);
Object.assign(s.p,{x:-91,y:game.G-20});game.goalies.guard(away);
assert.equal(away.mode,'post');assert.ok(away.tx<-game.N+6);
const g=s.keepers[0];
Object.assign(s.p,{x:g.x,y:g.y-9,vy:130,shot:true,last:s.men[3]});step(1);
assert.equal(s.p.frozen,g);assert.equal(s.saves[0],1);
step(90);assert.equal(s.stats.outlets[0],1);assert.equal(s.p.last,g);
assert.ok(!s.p.frozen&&s.p.target===s.user&&s.p.vy<0);
tap();step(40);assert.equal(s.p.holder,s.user);assert.equal(s.shots[0],0);
// В зеркальных эпизодах оба вратаря в одинаковой мере сокращают угол.
match.begin('match');
for(const keeper of s.keepers){
 const d=game.dir(keeper.t);
 Object.assign(s.p,{x:93*d,y:game.own(keeper.t)+d*212,vx:70*d,vy:-232*d});
 game.goalies.guard(keeper)
}
assert.ok(Math.abs(s.keepers[0].tx+s.keepers[1].tx)<1e-6);
assert.ok(Math.abs(s.keepers[0].ty+s.keepers[1].ty-game.H)<1e-6);
// Проверяем разные дистанции, а не только один удачный выход на ворота.
let caught=0,deflected=0;
for(let n=70;n<=160;n+=3)for(const charge of [0,39]){
 match.begin('duel');keys.y=-1;step(n-charge);keys.goalX=charge?-1:null;
 actions.actionDown();step(charge);actions.actionUp();keys.goalX=null;keys.y=0;
 for(let i=0;i<85&&!s.p.frozen&&!s.p.rebound;i++)match.tick();
 caught+=s.stats.catches[1];deflected+=Number(s.p.rebound>0);
}
assert.ok(caught>0&&deflected>0);console.log({caught,deflected});
match.begin('match');s.phase='live';s.time=dt;step(1);
assert.ok(s.ot);assert.equal(s.phase,'ready');
s.phase='live';game.physics.goalFor(0);step(220);assert.equal(s.phase,'end');
console.log('Проверены катание, остановки, вбрасывание, роли звена, пасы, броски, добивание, вратари, повтор и овертайм.');
// Пас и выход. Повторный пас возможен как после приёма, так и в одно касание.
for(const delay of [18,63]){
 match.begin('trio');
 const runner=s.user;
 actions.passKey(true);step(delay);
 assert.equal(s.run.runner,runner);assert.equal(runner.role,'cut');
 assert.equal(s.lines[0].all.filter(m=>m.role==='point').length,1);
 if(delay>50)assert.ok(runner.y<game.M-40&&s.user.number===88);
 actions.passKey();step(72);
 assert.equal(s.stats.complete[0],2);assert.equal(s.p.holder,runner);
 assert.equal(s.run,null);
}
match.begin('solo');keys.y=-1;step(35);
const forward=s.user.y;keys.goalX=-1;tap();
assert.equal(s.user.intent.x,-game.geo.aimLimit);assert.equal(keys.x,0);step(21);
assert.ok(s.user.y<forward&&s.p.vx<0&&s.p.vy<0);
match.begin('duel');actions.trick();step(19);
assert.ok(s.p.x<0&&s.user.deke>0);
step(29);actions.trick();assert.equal(s.user.deke,0,'Повторный финт требует восстановления');
match.begin('match');s.phase='live';
const shooter=s.men[0];Object.assign(s.p,{shot:true,last:shooter,y:210,vy:-700,x:12});
game.tactics.plan();
assert.equal(s.lines[0].all.filter(m=>m.role==='rebound').length,1);
assert.equal(s.lines[0].all.filter(m=>m.role==='cover').length,1);
console.log('Проверены независимый прицел, финт, игра в стенку, возврат в одно касание и подстраховка.');
const total={games:0,goals:0,shots:0,followShots:0,hits:0,ot:0};
const count=Number(process.argv[2]||8);
assert.ok(Number.isInteger(count)&&count>0);
for(let n=0;n<count;n++){
 match.begin('match',true);s.age=n*3.711;
 // Овертайм идёт до гола, поэтому отдельно проверяем непрерывность игры и общее время.
 let lastOwner=null,unchanged=0;
 for(let i=0;i<600/dt&&s.phase!=='end';i++){
  match.tick();
  if(i%12===0){
   for(const a of [s.p,...s.men,...s.keepers])assert.ok([a.x,a.y,a.vx,a.vy].every(Number.isFinite));
   assert.ok(s.p.loose<8,'Зависла свободная шайба, матч '+n);
   unchanged=lastOwner&&lastOwner===s.p.holder?unchanged+.1:0;
   lastOwner=s.p.holder;
   assert.ok(unchanged<8,'Один игрок слишком долго держит шайбу в матче '+n);
   assert.ok(s.marks.length<=540);
  }
 }
 assert.equal(s.phase,'end','Не завершился матч '+n);
 assert.notEqual(s.score[0],s.score[1]);
 total.games++;total.ot+=Number(s.ot);
 for(const team of [0,1]){
  total.goals+=s.score[team];total.shots+=s.shots[team];
  total.followShots+=s.stats.followShots[team];total.hits+=s.stats.hits[team];
 }
}
console.log(total);
