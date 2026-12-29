'use strict';
// Run with node tests/preferences-0702d1.cjs. No changes to browser storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const game=n=>fs.readFileSync(path.resolve(__dirname,'..','js',n+'.js'),'utf8');
const item='led.input.v3',d='led.0702d.',next='led.0702d1.';
const prev={mouseLock:true,schemes:{pc:'standard',pad:'casual'},mobileSwap:{attack:true},
 profiles:{standard:{pc:{shoot:['KeyH','KeyX','Enter','Mouse0'],pass:['KeyT','Mouse2'],trick:['KeyE'],slap:[null]}}}};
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
assert.equal(b.mouseSpeed,100);assert(b.mouseLock);assert.equal(b.selected('pad'),'casual');
for(const [v,out] of [[0,25],[26,25],[98,100],[215,215],[300,250],[Infinity,100],['80',100],[75,75]]){
 assert(b.setMouseSpeed(v));assert.equal(load().bind.mouseSpeed,out)
}
const pcs=(b,c,k='attack')=>b.lookupCode('pc',c,k);
const all=(b)=>Array.from({length:5},(_,i)=>b.mouseRows(i));
const original=all(b);
b.assignMouse('trick','Mouse1');b.swapMouse(0);
const re=load().bind;
assert.equal(pcs(re,'KeyE'),'trick');assert.equal(pcs(re,'Mouse1'),'trick');
assert.equal(pcs(re,'Mouse0'),'pass');assert.equal(pcs(re,'Mouse2'),'shoot');
assert.equal(pcs(re,'KeyT'),'pass');assert.equal(pcs(re,'KeyH'),'shoot');assert.equal(pcs(re,'KeyL'),undefined);
assert.deepEqual(all(re).slice(1),original.slice(1));assert(re.isSwapped('attack'));
assert.match(re.assignMouse('run','Mouse1'),/Сначала/);assert.equal(pcs(re,'Mouse1'),'trick');
re.assignMouse('trick','Mouse1');re.assignMouse('run','Mouse1');
assert.match(re.assignMouse('shoot','Mouse1'),/Сначала/);
assert.equal(pcs(load().bind,'Mouse1','defense'),'run');
assert.equal(pcs(re,'ShiftLeft'),'run');assert.equal(pcs(re,'ShiftRight'),'run');
const custom=all(re);
re.select('casual','pc');assert.equal(pcs(re,'Mouse0'),'shoot');
re.assignMouse('hit','Mouse1');assert.equal(pcs(re,'Mouse1','net'),undefined);
re.select('standard','pc');assert.deepEqual(all(re),custom);
re.setMouseLock(false);re.resetMouse();
const restored=load().bind;
assert.deepEqual(all(restored),original);
assert.equal(pcs(restored,'KeyH'),'shoot');assert.equal(pcs(restored,'KeyT'),'pass');
assert.equal(restored.mouseSpeed,75);assert(!restored.mouseLock);
restored.select('casual','pc');assert.equal(pcs(restored,'Mouse1','defense'),'hit');
restored.resetMouse();restored.assignMouse('finish','Mouse1');restored.assignMouse('netPoke','Mouse1');
assert.equal(pcs(load().bind,'Mouse1','net'),'netPoke');assert.equal(pcs(load().bind,'Mouse1','rebound'),'finish');
assert.equal(pcs(load().bind,'Mouse1','attack'),undefined);
for(const [k,v]of initial)assert.equal(data.get(k),v);
assert(data.has(next+item));writable=false;
assert(!restored.setMouseSpeed(125));assert.equal(restored.mouseSpeed,125);assert.equal(load().bind.mouseSpeed,75);
console.log('OK · Import d, custom keyboard/empty slots, speed limits, swaps, conflicts, reset, controls, storage failure');
