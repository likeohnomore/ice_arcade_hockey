'use strict';
// Run with node tests/preferences-0703a5.cjs. No changes to browser storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const game=n=>fs.readFileSync(path.resolve(__dirname,'..','js',n+'.js'),'utf8');
const item='led.input.v3',d='led.0702d1.',next='led.0703a5.';
const prev={mouseLock:true,mouseSpeed:85,schemes:{pc:'standard',pad:'casual'},mobileSwap:{attack:true},
 profiles:{standard:{pc:{shoot:['KeyH','KeyX','Enter','Mouse0'],pass:['KeyT','Mouse2'],trick:['KeyE'],slap:[null],goalie:['KeyG','Mouse1']}}}};
const data=new Map([[d+item,JSON.stringify(prev)],[d+'chosen','1'],[d+'led.match.save.0501','match'],['led.0702c.led.cup.0502','archived']]);
const initial=[...data];
let writable=true;
const store={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(!writable)throw Error('quota');data.set(k,v)}};
function load(){
 const r={view:{$:()=>({}),device:'keyboard'},state:{},profiles:{side:false}};
 Function('Rink','localStorage','document','window','addEventListener',game('storage')+'\n'+game('bindings'))(r,store,{},{},()=>{});
 return r
}
const base=load(),b=base.bind;
assert.equal(base.storage.getItem('led.cup.0502'),null);
assert.equal(base.storage.getItem('led.match.save.0501'),'match');
assert.equal(b.mouseSpeed,85);assert(b.mouseLock);assert.equal(b.selected('pad'),'casual');
for(const [v,out] of [[0,25],[26,25],[98,100],[215,215],[300,250],[Infinity,100],['80',100],[75,75]]){
 assert(b.setMouseSpeed(v));assert.equal(load().bind.mouseSpeed,out)
}
const pcs=(b,c,k='attack')=>b.lookupCode('pc',c,k);
const all=(b)=>Array.from({length:5},(_,i)=>b.mouseRows(i));

const common=()=>b.mouseRows(3)[0].actions.map(a=>a.action);
assert.deepEqual(common(),['run','brake','bench','pause','goalie']);
assert.equal(pcs(b,'Mouse1'),'goalie');assert(b.assignMouse('goalie',null).message);
assert.deepEqual(common(),['run','brake','bench','pause']);
const original=all(b);
assert(b.assignMouse('pass','Mouse0').swap);
assert.deepEqual(all(b),original);
assert(b.assignMouse('pass','Mouse0',true).message);
assert(b.assignMouse('trick','Mouse11').message);
assert(b.assignMouse('slap','MouseKey:Digit9').message);
assert(b.assignMouse('cut','Mouse3').message);
assert(b.assignMouse('run','Mouse4').message);
assert(b.assignMouse('hit','Mouse11').message);
assert(b.assignMouse('finish','Mouse11').message);
assert(b.assignMouse('netPoke','Mouse11').message);
assert(b.assignMouse('trick','MouseKey:KeyT').error);assert(b.assignMouse('hit','MouseKey:KeyW').error);
assert(b.assignMouse('pause','Mouse11').error);assert(b.assignMouse('hit','Mouse4').error);
for(const c of ['Mouse-1','Mouse40','MouseKey:Escape','MouseKey:KeyABC','MouseKey:F12','KeyJ','Mouse01'])assert(b.assignMouse('hit',c).error);
const re=load().bind;
assert.equal(pcs(re,'KeyE'),'trick');assert.equal(pcs(re,'Mouse11'),'trick');assert.equal(pcs(re,'Digit9'),'slap');
assert.equal(pcs(re,'Mouse4','draw'),'run');assert.equal(pcs(re,'Mouse11','defense'),'hit');
assert.equal(pcs(re,'Mouse11','net'),'netPoke');assert.equal(pcs(re,'Mouse11','rebound'),'finish');
assert.equal(pcs(re,'Mouse0'),'pass');assert.equal(pcs(re,'Mouse2'),'shoot');
assert.equal(pcs(re,'KeyT'),'pass');assert.equal(pcs(re,'KeyH'),'shoot');assert.equal(pcs(re,'KeyL'),undefined);
assert.equal(pcs(re,'Mouse0','draw'),'drawTie');assert(re.isSwapped('attack'));
assert.equal(re.label('Mouse11','pc'),'Мышь 12');assert.equal(re.label('MouseKey:Digit9','pc'),'Клавиша 9');
const custom=all(re);
assert(re.assignMouse('trick','Mouse11').message);assert.deepEqual(all(re),custom);
re.select('casual','pc');assert.equal(pcs(re,'Mouse0'),'shoot');
re.assignMouse('hit','Mouse3');re.select('standard','pc');assert.deepEqual(all(re),custom);
re.setMouseLock(false);re.resetMouse();
const restored=load().bind;
assert.deepEqual(all(restored),original);
assert.equal(pcs(restored,'KeyH'),'shoot');assert.equal(pcs(restored,'KeyT'),'pass');
assert.equal(restored.mouseSpeed,75);assert(!restored.mouseLock);assert.equal(pcs(restored,'Digit9'),undefined);
restored.select('casual','pc');assert.equal(pcs(restored,'Mouse3','defense'),'hit');
assert(restored.assignMouse('hit',null).message);assert.equal(pcs(load().bind,'Mouse3','defense'),undefined);
for(const [k,v]of initial)assert.equal(data.get(k),v);
assert(data.has(next+item));writable=false;
assert(!restored.setMouseSpeed(125));assert.equal(restored.mouseSpeed,125);assert.equal(load().bind.mouseSpeed,75);
console.log('OK · 07.02d.1 import, old hidden action, keyboard, conflicts, clear, reset, two layouts, isolated storage');
