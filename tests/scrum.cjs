'use strict';
const assert=require('node:assert/strict'),eq=assert.equal;
const {boot}=require('./fixture.cjs');
const {game:g,poll}=boot(),{state:s,bench:b,match:m,scrum:a,reactions:r,official:o,penalties:p}=g;
g.hooks.finish=()=>{};
function live(){s.phase='live';s.draw.done=true;s.tick++;o.before()}
function start(cfg={},ai=true,n=5){
 m.begin('match',ai,n,null,{rulesetId:'nhl',length:5,reactions:1,...cfg});
 live()
}
const sk=(t,i=0)=>b.base(t)[i];
function lane(t){
 const d=g.dir(t),h=sk(1-t),u=sk(t);
 Object.assign(h,{x:0,y:600,face:-d*Math.PI/2,vy:-110});
 Object.assign(u,{x:0,y:600-d*80,drawLock:0});
 Object.assign(sk(t,1),{x:70,y:600-d*160});
 g.actions.take(h);s.lines[t].pressure=u;return [h,u]
}
function provoke(h,u){
 r.contact(h,u,'offPuck');s.reactions.time+=1;r.contact(h,u,'late')
}
function roster(red,blue){
 for(const [t,n] of [red,blue].entries()){
  eq(b.base(t).length,n);
  eq(new Set(b.base(t).map(m=>m.number)).size,n);
  for(const u of b.base(t))assert.ok(!p.box().calls.some(q=>q.t===t&&q.number===u.number))
 }
}
eq(o.config({}).reactions,0);
for(const t of [0,1]){
 start({reactions:0});
 let [h,u]=lane(t);
 provoke(h,u);eq(r.level(u,h),0);eq(r.response(u,h),null);
 start();[h,u]=lane(t);
 r.contact(h,u,'bump');r.contact(h,u,'clean');eq(s.reactions.pairs.length,0);
 r.contact(h,u,'offPuck');r.contact(h,u,'interference');
 eq(r.level(u,h),48);eq(r.response(u,h).kind,'press');eq(s.stats.responses[t],1);
 r.clear();eq(r.response(u,h),null);s.reactions.time+=5;
 r.contact(h,u,'late');eq(r.level(u,h),82);eq(r.level(sk(t,1),h),82*.55);
 eq(r.level(sk(t,1),sk(1-t,1)),0);
 eq(r.response(u,h).kind,'body');r.contact(u,h,'board');eq(r.level(h,u),0);
 s.reactions.time+=1;r.contact(h,u,'clean');eq(r.level(u,h),58);
 s.clockStep=.05;for(let i=0;i<1400;i++)r.tick();eq(r.level(u,h),0);
 start();[h,u]=lane(t);provoke(h,u);s.rules.period=s.rules.periods;s.time=20;s.score[t]=1;
 eq(r.response(u,h).kind,'hold');
 start({discipline:'careful'});[h,u]=lane(t);provoke(h,u);eq(r.response(u,h).kind,'press');
 start();[h,u]=lane(t);provoke(h,u);
 p.signal(sk(t,3),'trip',null,{stop:true});o.restart();live();[h,u]=lane(t);
 eq(r.response(u,h).kind,'hold');eq(s.contactLab,null)
}
console.log('OK · паритет, память пары, поддержка, спад, дисциплина, меньшинство, концовка и защита от цепочки');
start({},false);
provoke(sk(0),sk(1));o.blow('out',null,4);
assert.ok(!a.current());o.restart();
assert.ok(b.choose(1,1));assert.ok(b.choose(1,0));
eq(r.level(sk(1),sk(0)),82);
g.checkpoint.saveOption()[0][1].call({});
start({reactions:0},false);
g.checkpoint.loadOption()[0][1]();eq(s.rules.reactions,1);
eq(r.level(sk(1),sk(0)),82);assert.ok(!s.contactLab);
for(const [mode,count] of [['clean',0],['repeat',1]]){
 g.scrumPanel.start(mode);for(let i=0;i<180;i++)m.tick();
 eq(s.stats.responses[1],count);eq(s.stats.hits[1],count);
 eq(s.stats.pokes[1],1-count)
}
for(const choice of ['leave','mate','ref','accept']){
 g.scrumPanel.start(choice==='accept'?'refusal':'offer');eq(a.current().phase,'offer');
 eq(g.checkpoint.saveOption().length,0);
 assert.ok(a.choose(choice));eq(a.current().reason,choice==='accept'?'declined':choice);
 eq(p.box().calls.length,0);assert.ok(a.resume());eq(s.draw.index,2);roster(5,5)
}
for(const outcome of [0,1,2]){
 g.scrumPanel.start('offer');assert.ok(a.choose('accept'));assert.ok(!a.choose('accept'));
 const d=a.current(),time=s.time;eq(p.box().calls.length,2);
 for(let i=0;i<(outcome===0?3:2);i++){
  const move=(a.intention()+outcome)%3;
  assert.ok(a.play(move));assert.ok(!a.play(move));m.tick();o.restart();eq(s.phase,'whistle');
  a.advance(1)
 }
 eq(d.phase,'result');eq(d.score.join(','),['0,0','2,0','0,2'][outcome]);
 eq(s.time,time);eq(s.score.join(','),'0,0');assert.ok(p.box().calls.every(q=>q.left===300));
 a.resume();eq(s.draw.index,2);roster(5,5)
}
console.log('OK · сохранение, смены, сравнение эпизодов, три мирных исхода, отказ ИИ, победа, ничья, поражение');
start({},false);a.init('match');
const h=s.user,u=sk(1),owner=sk(1,1);
r.contact(h,u,'late');s.reactions.time+=1;
Object.assign(h,{x:0,y:600,vx:260,face:0,closeTarget:u,rush:.2,checkAt:s.age});
Object.assign(u,{x:20,y:600,vx:0});g.actions.take(owner);s.p.x=0;s.p.y=420;
g.shoulder.resolve(h,u,20);
eq(r.level(u,h),82);eq(p.box().pending[0].kind,'interference');
o.blow('out',null,4);const index=s.rules.last.index;eq(s.rules.last.reason,'penalty');
assert.ok(a.choose('accept'));eq(p.box().calls.length,3);assert.ok(a.back());a.resume();
eq(s.draw.index,index);roster(4,5);live();
p.advance(120);roster(5,5);eq(p.box().calls.length,2);
p.advance(180);roster(5,5);assert.ok(p.box().calls.every(q=>q.wait));
o.blow('out',null,4);o.restart();eq(p.box().calls.length,0);roster(5,5);
start({},false);a.init('match');
for(const [i,allowed] of [[0,true],[12,false],[36,true],[74,false]]){
 s.reactions.time=i;
 r.contact(sk(0),sk(1),'board');
 o.blow('out',null,4);eq(!!a.current(),allowed);
 if(allowed){a.choose('leave');a.resume()}else o.restart();
 live()
}
eq(s.contactLab.count,2);
for(const cfg of [{rulesetId:'khl'},{rulesetId:'simple'},{reactions:0}]){
 start(cfg,false);a.init('match');provoke(sk(0),sk(1));o.blow('out',null,4);assert.ok(!a.current())
}
console.log('OK · малая и две встречные, выход сменщика, возврат на свистке, интервал и лимит, изоляция профилей');
g.scrumPanel.start('offer');a.choose('accept');
for(let i=0;i<2;i++){
 poll(0,0);const move=(a.intention()+1)%3;poll(0,0,[2,0,3][move]);
 eq(a.current().phase,'motion');eq(a.current().log[i].move,move);a.advance(1)
}
eq(a.current().score[0],2);console.log('OK · виртуальный DualSense');
