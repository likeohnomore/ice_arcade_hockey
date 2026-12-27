'use strict';
// Клавиатурные события проходят через штатный обработчик. Раскладка намеренно
// повторяет одну физическую клавишу в пяти разных игровых ситуациях.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const bundle=scripts('Led_Rev_06.04a.html');
const storage=new Map(),listeners={};
const mock={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
function boot(){
 const window={requestAnimationFrame:()=>1,addEventListener:(k,fn)=>(listeners[k]??=[]).push(fn)};
 return setup('pc','base','game',bundle,{window,localStorage:mock}).g
}
const original=boot();original.bind.select('standard');
const slot='led.0604a.led.input.v3',data=JSON.parse(storage.get(slot));
const map=data.profiles.standard.pc;
Object.assign(map,{shoot:['KeyF',null,null,null],hit:['KeyF',null,null],poke:['KeyY',null,null,null],
 drawTie:['KeyF',null,null,null],finish:['KeyF',null,null,null,null],cover:['KeyF',null,null],switch:['KeyT',null,null,null]});
storage.set(slot,JSON.stringify(data));
for(const k in listeners)delete listeners[k];
const g=boot(),{state:s,view:v,keys:k,actions:a,controls:c}=g;
v.muted=true;c.device('keyboard');
let time=100;
function key(code,on,ms=20){
 time+=ms;
 const e={code,timeStamp:time,preventDefault(){}};
 for(const fn of listeners[on?'keydown':'keyup'])fn(e)
}
const down=(code='KeyF')=>key(code,true),up=(code='KeyF',ms)=>key(code,false,ms);
function start(side){
 g.ui.startGame('match',false,5);
 if(side==='draw'){s.stageTime=.13;return}
 s.draw.done=true;s.phase='live';s.age=3;
 const h=s.lines[1].all[0],u=s.user;
 Object.assign(u,{x:10,y:610,drawLock:0,face:-Math.PI/2});
 Object.assign(h,{x:10,y:528,drawLock:0});
 if(side!=='loose')a.take(side==='us'?u:h);
 return h
}
const count=type=>s.events.filter(e=>e.type===type).length;
start('draw');down();assert.equal(s.draw.accepted.kind,'tie');s.phase='live';s.draw.done=true;up();
assert.ok(!k.held&&!k.contest);assert.equal(count('checkTap'),0);
let opponent=start('us');down();assert.equal(k.held,true);a.take(opponent);
assert.equal(k.held,false);up();assert.equal(count('pokeStart')+count('defenseDown')+count('shot'),0);
start('them');down();assert.ok(k.contest);up();assert.equal(count('checkTap'),1);
start('them');down();up('KeyF',185);assert.equal(count('pressureStart'),1);assert.equal(count('checkTap'),0);
start('them');down();down('KeyT');up('KeyT');up();assert.equal(count('checkTap'),0);assert.ok(!k.contest);
start('them');down('KeyY');up('KeyY');assert.equal(count('pokeStart'),1);
start('them');down('KeyY');a.take(s.user);up('KeyY');assert.ok(!k.held&&!s.user.intent);assert.equal(count('pokeStart'),0);
start('loose');assert.equal(c.context(),'defense');
const prev=s.user;down('KeyT');up('KeyT');assert.notEqual(s.user,prev);
start('loose');Object.assign(s.p,{target:s.user,flight:.54,last:s.lines[0].all.find(m=>m!==s.user)});
assert.equal(c.context(),'attack');down();assert.ok(k.queue>0&&!k.held);a.take(s.user);up();
assert.equal(count('defenseDown'),0);assert.equal(s.user.intent?.kind,'shot');
start('loose');Object.assign(s.p,{target:s.user,flight:.54,last:s.lines[0].all.find(m=>m!==s.user)});
down('KeyJ');assert.equal(k.returnPass.receiver,s.user);up('KeyJ');
start('us');down();s.phase='whistle';up();assert.ok(!k.held&&!s.user.intent);
start('us');down();g.ui.pauseGame();up();g.ui.resumeGame();assert.ok(!k.held&&!s.user.intent);
start('them');down();s.phase='goal';g.clearKeys();g.match.resetRound();up();s.stageTime=.12;down();up();
assert.equal(s.draw.accepted.kind,'tie');
for(let i=0;i<3;i++){
 g.ui.startGame('crease');
 for(let n=0;n<i;n++)g.ui.redo();
 assert.equal(s.creaseDrill.index,i);assert.equal(c.context(),i===2?'rebound':'net');
 g.ui.showHUD();assert.ok(v.$('keys').textContent.includes('F · '),v.$('keys').textContent);
 down();up();
 if(i===0)assert.ok(s.user.block>0);else assert.equal(k.crease?.team,i===2?0:1);
 assert.equal(count('checkTap'),0)
}
console.log('OK · independent draw, attack, hit, pressing, poke, switches, loose puck, one-timer, return pass, whistle, pause, goal, block, clearance and rebound');
