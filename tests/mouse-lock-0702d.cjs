// node tests/mouse-lock-0702d.cjs. Simulates ownership, including delayed browser decisions.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.join(__dirname,'../js/mouse-lock.js'),'utf8');
let changes={},requests=0,exits=0,paused=0,hit=0,now=1000;
const aimD={style:{}},mouseHintD={};
const doc={addEventListener:(k,fn)=>changes[k]=fn,hidden:false,pointerLockElement:null,
 exitPointerLock(){exits++;doc.pointerLockElement=null;changes.pointerlockchange()},
 elementFromPoint:()=>({closest:()=>({click(){hit++}})})};
const can={requestPointerLock(){requests++}};
const v={can,$:k=>({aimD,mouseHintD})[k],w:1280,h:720,screen:'play',device:'keyboard'};
const g={state:{phase:'live'},view:v,bind:{mouseLock:true},post:{},replay:{},broadcast:{},main:{},
 ui:{pauseGame(){paused++;g.mouseLock.release();v.screen='pause'}},clamp:(x,a,b)=>Math.max(a,Math.min(x,b))};
Function('Rink','document','window','performance','setTimeout','clearTimeout',code)(g,doc,doc,{now:()=>now},()=>1,()=>{});
const lock=g.mouseLock,click={button:0,clientX:240,clientY:120},grant=()=>{doc.pointerLockElement=can;changes.pointerlockchange()};
function capture(){
 const n=requests;lock.down(click);assert.equal(requests,n+1);grant();assert(lock.active);assert.equal(aimD.hidden,false)
}
for(const [target,key,value] of [[v,'device','pad'],[v,'touch',true],[v,'screen','pause'],[g.replay,'active',true],
 [g.replay,'transitioning',true],[g.broadcast,'active',true],[v,'demonstrating',true],[doc,'hidden',true],[g.bind,'mouseLock',false]]){
 const prev=target[key];capture();target[key]=value;lock.sync();assert(!lock.active);assert(aimD.hidden);
 const n=requests;lock.down(click);assert.equal(requests,n);target[key]=prev
}
assert.equal(paused,0);capture();
assert.deepEqual(lock.move({movementX:1400,movementY:-1000}),{x:1279,y:0});
assert.deepEqual(lock.move({movementX:-2100,movementY:2400}),{x:0,y:719});
assert.deepEqual(lock.down(click),{x:0,y:719});
assert(lock.hud(click));assert.equal(hit,1);
v.h=440;lock.resize();assert.equal(v.mouse.y,439);
doc.pointerLockElement=null;changes.pointerlockchange();assert.equal(paused,1);
assert(lock.consumeEscape({preventDefault(){}}));
now+=500;v.screen='play';capture();lock.consumeEscape({preventDefault(){}});assert.equal(paused,2);
v.screen='play';lock.down(click);lock.release();grant();assert(!lock.active);assert.equal(paused,2);
capture();changes.blur();assert(!lock.active);
const request=can.requestPointerLock;
let denied=0;
can.requestPointerLock=()=>{denied++;throw new Error('Unsupported')};
assert.deepEqual(lock.down(click),{x:240,y:120});assert(!lock.active);assert(!mouseHintD.hidden);
now+=6000;lock.down(click);assert.equal(denied,1);
can.requestPointerLock=request;
g.ui.pauseGame();v.screen='play';capture();lock.release();
lock.down(click);changes.pointerlockerror();const before=requests;
now+=6000;lock.down(click);assert.equal(requests,before);
lock.release();capture();lock.release();
console.log('OK · Pointer Lock ·',requests,'requests,',exits,'explicit releases,',paused,'pauses including 2 Escapes')
