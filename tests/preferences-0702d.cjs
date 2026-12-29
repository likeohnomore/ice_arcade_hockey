// Check read-through, version isolation and the saved input profile, without a browser.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const game=f=>fs.readFileSync(path.resolve(__dirname,'..','js',f+'.js'),'utf8');
const item='led.input.v3',a='led.0702.',c='led.0702c.',d='led.0702d.';
const values=new Map([[a+item,'{"mobileAssist":true}'],[c+item,'{"mobileAssist":false}'],
 [a+'led.cup.0502','archived'],[c+'chosen','1'],[c+'led.match.save.0501','previous']]);
const initial=[...values];
const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
function setup(){
 const el=()=>({addEventListener(){},classList:{add(){},remove(){}},querySelectorAll:()=>[]});
 const r={view:{$:el,device:'keyboard'},state:{},ui:{},keys:{},cancelContest(){}};
 Function('Rink','localStorage','document','window','addEventListener',game('storage')+'\n'+game('bindings'))(r,storage,{addEventListener(){}},{addEventListener(){}},()=>{});
 return r
}
const r=setup();
assert.equal(r.storage.getItem('led.cup.0502'),null);
assert.equal(r.storage.getItem('led.match.save.0501'),'previous');
assert.equal(r.bind.mobileAssist,false);assert.equal(r.bind.mouseLock,true);
for(const scheme of ['standard','casual']){
 r.bind.select(scheme,'pc');
 for(const [key,action]of [['Mouse0','shoot'],['Mouse2','pass']])assert.equal(r.bind.lookupCode('pc',key,'attack'),action);
 assert.equal(r.bind.lookupCode('pc','Mouse2','draw'),'drawPass');
 assert.equal(r.bind.lookupCode('pc','Mouse0','draw'),'drawTie');
}
r.bind.swapMobile('attack');r.bind.setMouseLock(false);
const again=setup();assert(!again.bind.mouseLock);assert(!again.bind.mobileAssist);assert(again.bind.isSwapped('attack'));
assert(values.has(d+item));for(const [k,v]of initial)assert.equal(values.get(k),v);
console.log('OK · 07.02c import, isolated writes, two PC layouts, touch swap and mouse capture preference')
