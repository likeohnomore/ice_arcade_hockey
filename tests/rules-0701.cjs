// Запуск из Rev_07.01. Нужен @napi-rs/canvas, как в tests/input-0701.cjs.
'use strict';
const assert=require('node:assert/strict');
const {game:g}=require('./stick-0701.cjs').boot();
const {state:s,penalties:b,official:o,match:m,geo:{FT},M,dir,opp}=g;
g.hooks.finish=()=>{};
const guy=(t,i=0)=>s.lines[t].all[i];
function live(){s.phase='live';s.draw.done=true;s.tick++;o.before()}
function begin(id,n=5,stage='match',periods=3){
 m.begin('match',false,n,null,{rulesetId:id,length:2,clubs:['bears','wolves'],periods,stage});live();return s.rules
}
function resume(){o.restart();live()}
function kick(t){
 const p=s.p,h=guy(t),d=dir(t);
 Object.assign(p,{x:108,y:M-44*FT*d,vy:d*620,vx:0,holder:null,last:h,deflected:false});
 o.directed(h,'clear')
}
function go(y){
 const p=s.p,from=p.y;p.y=y;o.segment(p.x,from)
}
function test(id,t,stage,n){
 const d=dir(t),data={};
 const start=()=>begin(id,n,stage);
 const r=begin(id,n,stage,1);data.periods=r.periods;
 assert.equal(r.periods,3);assert.equal(r.rulesetId,'standard');assert.equal(r.hybrid,true);
 start();b.signal(guy(t),'board',null,{major:true,stop:true});
 data.severe=s.rules.box.calls[0].left/60;assert.equal(data.severe,5);
 start();b.signal(guy(t),'hook');b.signal(guy(1-t),'interference');resume();
 data.pair=s.lines.map(e=>e.all.length).join('x');assert.equal(data.pair,n===5?'4x4':'3x3');
 start();kick(t);if(!b.out(t))o.airStop('out',t,'glass',guy(t).number);
 data.glass=s.rules.last.reason;assert.equal(data.glass,'penalty');
 start();b.signal(guy(t),'trip',null,{stop:true});resume();kick(t);data.exempt=s.rules.source.exempt;
 assert.equal(data.exempt,true);
 start();kick(t);go(o.line(t)+8*d);go(opp(t)+d*4);
 data.icing=s.rules.last?.reason;assert.equal(data.icing,'icing');data.locked=!!g.bench.blocked(t);assert.equal(data.locked,true);
 start();kick(t);go(o.line(t)+8*d);
 Object.assign(guy(t,1),{x:108,y:opp(t)-d*8,vy:d*144,drawLock:0});
 go(opp(t)-d*10*FT);go(opp(t)+d*4);
 data.attackFirst=s.rules.last?.reason||'play';assert.equal(data.attackFirst,'play');
 start();kick(t);Object.assign(guy(t,1),{x:145,y:o.line(t)+d*45});o.before();go(o.line(t)+d*10);o.touch(guy(t,1),'control');
 data.offside=s.rules.last?.reason;assert.equal(data.offside,'offside');
 data.spot=s.rules.last.index===o.endSpot(t,1)?'own':'neutral';assert.equal(data.spot,'own');
 start();const h=guy(1-t),a=guy(t),v=dir(1-t);
 Object.assign(h,{y:M+320*v,vy:175*v,x:0});Object.assign(a,{y:h.y-21*v,x:0});s.p.holder=h;
 b.signal(a,'hook',h,{lost:true});data.breakaway=s.rules.last.reason;assert.equal(data.breakaway,'penaltyShot');
 start();s.rules.period=3;s.score=[1,1];o.horn();if(!s.ot)o.restart();assert.ok(s.ot);data.ot=s.skaterCount;
 return data
}
assert.deepEqual(Object.keys(o.profiles),['standard']);
for(const [stage,n] of [['match',5],['match',3],['cup',5]])for(const t of [0,1]){
 const expected=test('standard',t,stage,n);
 for(const id of ['nhl','khl','simple',undefined])assert.deepEqual(test(id,t,stage,n),expected);
 console.log(stage,n,t,JSON.stringify(expected))
}
for(const id of ['standard','nhl','khl','simple']){
 begin(id,3);b.signal(guy(0),'trip',null,{stop:true});resume();
 assert.equal(s.lines.map(l=>l.all.length).join('x'),'3x4')
}
for(const n of [3,5])for(const id of g.ruleDrills.ids)for(const side of [-1,1]){
 g.ruleDrills.begin(id,'standard',side,0,n);
 assert.equal(s.skaterCount,n);assert.equal(s.rules.rulesetId,'standard')
}
console.log('PASS standard + legacy inputs, both sides, 5x5 and 3x3');
