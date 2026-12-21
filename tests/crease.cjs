// Игровые контакты на пятаке, блок, команда до подбора и вратарь.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,match,actions:A,physics:F,crease:C,goalies:G,dir,own,geo}=Rink;
const step=n=>{while(n-->0)match.tick()};
function drill(i){
 match.begin('crease');while(i-->0)match.resetRound();
 step(45);assert.equal(s.age,0);assert.equal(s.p.shot,true);assert.ok(!s.creaseDrill.done)
}
drill(0);assert.ok(C.start(s.user));assert.ok(!C.start(s.user));
step(12);assert.equal(C.stance(s.user),1);
assert.ok(Rink.contacts.parts(s.user).length===4);
const {stick}=s.user,heel=Rink.contacts.heel(s.user);
assert.ok(Math.abs(Rink.dist(stick,heel)-34*geo.modelUnit)<1e-5);
step(100);assert.equal(s.creaseDrill.result,'Бросок накрыт');
assert.deepEqual(s.stats.activeBlocks,[1,0]);assert.deepEqual(s.saves,[0,0]);
assert.ok(s.p.vy<0);
drill(0);s.user.x=55;assert.ok(!C.canBlock(s.user));k.x=1;step(100);
assert.equal(s.stats.blocks[0],0);assert.equal(s.saves[0],1);
for(const side of [-1,1]){
 drill(1);k.across=side;A.check(s.user);
 assert.equal(k.crease.team,1);step(200);
 assert.equal(s.creaseDrill.result,'Шайба вынесена');
 assert.equal(Math.sign(s.p.vx),side);assert.ok(s.p.vy<0);
 assert.equal(s.shots[0],0);assert.equal(s.stats.pass[0],0);assert.equal(s.stats.clears[0],1)
}
for(const side of [-1,0,1]){
 drill(2);k.goalX=side;A.actionDown();A.actionUp();step(150);
 assert.equal(s.stats.followShots[0],1);
 assert.equal(s.stats.secondSaves[1],Number(side<0));
 assert.equal(s.stats.followGoals[0],Number(side>=0));
 const events=s.events.filter(e=>e.round===3);
 assert.deepEqual(events.filter(e=>['shot','keeper','goal','control'].includes(e.type)).map(e=>e.type),
  ['shot','keeper','control','shot',side<0?'keeper':'goal']);
 assert.ok(!k.crease)
}
// Слева и справа, у обеих ворот. Борьба учитывается один раз за контакт.
for(const t of [0,1])for(const side of [-1,1]){
 match.begin();s.phase='live';const d=dir(t),y=own(t);
 const a=match.player(t,0,side*33,y+d*39),b=match.player(1-t,0,side*33,y+d*51);
 s.men=side===1?[a,b]:[b,a];s.user=a;
 b.vy=-d*150;Object.assign(s.p,{rebound:.4,attackSide:1-t,x:24*side,y:y+30*d});
 F.collide();F.collide();assert.equal(s.stats.boxes[t],1);
 assert.ok(Math.abs(a.y-y-d*39)<Math.abs(b.y-y-d*51));
 assert.ok(Rink.dist(a,b)>=2*geo.bodyR);
 match.begin();s.phase='live';const g=s.keepers[t];g.recover=.2;g.lastTouch=0;g.mode='recovery';
 Object.assign(s.p,{x:side*43,y:y+d*50,rebound:.7,attackSide:1-t});
 s.age=.02;G.guard(g);assert.equal(g.x,0);assert.equal(g.secondReach,0);
 for(let i=0;i<20;i++){s.age+=Rink.dt;const x=g.x;G.guard(g);assert.ok(Math.abs(g.x-x)<=1.4)}
 assert.ok(g.x*side>0&&g.secondReach>0&&g.secondReach<=1);
 assert.equal(G.touch(g,{x:g.x+36*side,y:g.y,shot:true}),null)
}
// Смена игрока, перехват, потерянный или устаревший запрос не вызывают бросок.
function queue(team=0){
 match.begin();s.phase='live';
 Object.assign(s.p,{x:0,y:own(1-team)+dir(1-team)*132,last:s.lines[team].all[0],shot:true,attempt:7});
 assert.ok(C.queue());assert.equal(k.crease.id,7);
 Object.assign(s.p,{shot:false,rebound:.8,attackSide:team})
}
for(const scenario of ['switch','lost','new','expired','noSave','valid']){
 queue();
 if(scenario==='switch')A.selectDefender();
 if(scenario==='new')s.p.attempt++;
 if(scenario==='expired')s.age+=.9;
 if(scenario==='noSave')s.p.rebound=0;
 const r=s.lines[scenario==='lost'?1:0].all[2];r.y=own(1)+50;A.take(r);
 assert.equal(r.intent?.kind,scenario==='valid'?'shot':undefined,scenario);assert.ok(!k.crease)
}
queue(1);k.crease=null;const u=s.user;u.y=own(0)-65;A.take(u);assert.ok(C.canClear(u));
A.actionDown();A.actionUp();assert.equal(u.intent.kind,'clear');
match.resetRound();assert.ok(!k.crease&&!s.slot&&!s.creaseDrill);
queue(1);s.p.shot=true;s.p.rebound=0;const g=s.keepers[0];
Object.assign(s.p,{x:g.x,y:g.y-5,vy:270});G.stop(g,'body');assert.equal(s.p.frozen,g);assert.ok(!k.crease);
console.log('OK · блок, подбор, вынос, команды, оба фланга, второй сейв и гол')
