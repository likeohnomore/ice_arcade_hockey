// Run after node tools/build.cjs. Inject a browser contract only into the local Node fixture.
'use strict';
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const build=scripts('Led_Rev_07.02d.2.html');
const at=build.findIndex(x=>x.includes('Rink.mouseLock=(()=>'));assert(at>0);
build.splice(at,0,'window.install(document,Rink.view.can)');
function fixture(){
 const handlers={},register=(k,cb)=>(handlers[k]??=[]).push(cb);
 let lock=false,requests=0,stamp=1000;
 const send=(type,props={})=>(handlers[type]||[]).forEach(f=>f({type,preventDefault(){},timeStamp:stamp+=10,...props}));
 const window={requestAnimationFrame:()=>1,addEventListener:register,install(doc,canvas){
  doc.addEventListener=register;canvas.addEventListener=register;doc.elementFromPoint=()=>null;
  canvas.requestPointerLock=()=>{requests++;lock=true;doc.pointerLockElement=canvas;send('pointerlockchange')};
  doc.exitPointerLock=()=>{lock=false;doc.pointerLockElement=null;send('pointerlockchange')};
 }};
 const {g,canvas}=setup('pc','base','game',build,{window,navigator:{getGamepads:()=>[]}});
 const {view:v,state:s}=g;v.muted=true;g.ui.testMatch(5);g.controls.device('keyboard');
 s.phase='live';s.draw.done=true;s.p.holder=s.p.last=s.user;s.p.x=s.user.x;s.p.y=s.user.y;s.p.frozen=false;g.camera.updateCam(1);
 const down=(button,x,y)=>send('mousedown',{button,clientX:x,clientY:y,target:canvas}),up=button=>send('mouseup',{button});
 return {g,s,v,canvas,send,down,up,get locked(){return lock},get requests(){return requests}}
}
for(const side of [false,true])for(const scheme of ['standard','casual']){
 const f=fixture(),{g,s,v,canvas,send,down,up}=f;g.bind.select(scheme,'pc');g.profiles.switchTo(side);g.camera.updateCam(1);
 const point={x:850,y:570};
 down(0,point.x,point.y);assert(f.locked);assert(v.heldKeys.has('Mouse0'));assert(g.keys.held);
 send('mousemove',{movementX:32,movementY:-45});assert.deepEqual(v.mouse,{x:882,y:525});
 canvas.onpointermove({pointerType:'mouse',clientX:850,clientY:570});assert.deepEqual(v.mouse,{x:882,y:525});
 const goal=g.keys.goalX;assert(Number.isFinite(goal));assert(Math.hypot(g.keys.aimX,g.keys.aimY)>.99);
 send('mousemove',{movementX:5000,movementY:-3000});assert.deepEqual(v.mouse,{x:v.w-1,y:0});
 send('mousemove',{movementX:882-v.w+1,movementY:525});assert.deepEqual(v.mouse,{x:882,y:525});
 assert.equal(g.keys.goalX,goal);
 up(0);assert(!g.keys.held);assert.equal(v.heldKeys.size,0);
 g.controls.device('pad');assert(!f.locked);assert.equal(v.mouse,null);
 g.controls.device('keyboard');down(2,570,400);assert(f.locked);up(2);assert.equal(v.heldKeys.size,0);
 g.controls.device('touch');assert(!f.locked);
 console.log('OK ·',side?'TV':'goal',scheme,'press, aim, clamp, release, recapture, switch')
}
for(const side of [false,true])for(const speed of [25,75,100,115,250]){
 const f=fixture(),{g,s,v,canvas,send,down,up}=f;
 g.bind.select('standard','pc');g.profiles.switchTo(side);g.camera.updateCam(1);
 g.bind.setMouseSpeed(speed);
 down(0,480,368);assert(g.keys.held);up(0);
 send('mousemove',{movementX:35,movementY:-40});
 const expected={x:480+35*(speed/100),y:368-40*(speed/100)};
 assert.deepEqual(v.mouse,expected);
 send('mousemove',{movementX:-5000,movementY:5000});
 assert.deepEqual(v.mouse,{x:0,y:v.h-1});
 send('mousemove',{movementX:1,movementY:-1});
 assert.deepEqual(v.mouse,{x:speed/100,y:v.h-1-speed/100});
 g.mouseLock.release();g.bind.setMouseLock(false);
 canvas.onpointermove({pointerType:'mouse',clientX:852,clientY:460});
 assert.deepEqual(v.mouse,{x:852,y:460});assert(!f.locked)
}
{
 const f=fixture(),{g,v,down,up}=f;assert(g.bind.assignMouse('shoot','Mouse2').swap);g.bind.assignMouse('shoot','Mouse2',true);
 down(2,700,400);assert(g.keys.held);up(2);assert(!g.keys.held);assert.equal(v.heldKeys.size,0)
}
{
 const f=fixture(),{g,v,down,up}=f;g.bind.assignMouse('shoot','Mouse1');
 down(1,700,400);assert(f.locked);assert(g.keys.held);up(1);assert(!g.keys.held);assert.equal(v.heldKeys.size,0)
}
console.log('OK · 10 locked/free camera and speed cases, remapped right and middle shot')

for(const button of [3,4,5,6,7,8,9,10,11,12,15,31]){
 const f=fixture(),{g,v,down,up}=f;
 assert(g.bind.assignMouse('shoot','Mouse'+button).message);
 assert.equal(g.bind.lookupCode('pc','Mouse0','attack'),undefined);
 down(button,480,368);assert(f.locked);assert(g.keys.held);assert(v.heldKeys.has('Mouse'+button));
 up(button);assert(!g.keys.held);assert.equal(v.heldKeys.size,0)
}
{
 const f=fixture(),{g,send,down,up,v,canvas}=f;
 g.bind.assignMouse('run','Mouse3');g.bind.assignMouse('shoot','Mouse4');
 down(3,350,480);down(4,350,480);assert(g.keys.held&&g.keys.run);
 up(3);assert(!g.keys.run&&g.keys.held);
 canvas.onpointercancel({type:'pointercancel',pointerType:'mouse',timeStamp:1600});
 assert(!g.keys.held);assert(!v.heldKeys.size);
}
for(const code of ['Digit5','Numpad2','KeyV','Minus','Equal','F13','F24']){
 const f=fixture(),{g,v,send,canvas}=f;
 assert(g.bind.assignMouse('shoot','MouseKey:'+code).message);
 canvas.onpointermove({pointerType:'mouse',clientX:655,clientY:339});
 send('keydown',{code});assert(g.keys.held,code);assert.deepEqual(v.mouse,{x:655,y:339});
 send('keyup',{code});assert(!g.keys.held);assert(!v.heldKeys.size)
}
{
 const f=fixture(),{g,v,send}=f;
 assert(g.bind.assignMouse('run','MouseKey:Digit8').message);
 send('keydown',{code:'Digit8'});assert(g.keys.run);send('keyup',{code:'Digit8'});assert(!g.keys.run);
}
console.log('OK · side buttons, button 12, chords, cancelled click, driver keys including F13–F24 and aiming')
