'use strict';
// A fixed sequence of external inputs. No direct writes into simulation state.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const {createHash}=require('node:crypto');
function play(version,device){
 const listeners={},window={requestAnimationFrame:()=>1,addEventListener:(k,fn)=>(listeners[k]??=[]).push(fn)};
 const pad={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
 const navigator={getGamepads:()=>device==='pad'?[pad]:[]};
 const touch=device==='touch';
 const {g,canvas}=setup(touch?'mobile':'pc','base','game',scripts('Led_Rev_'+version+'.html'),{window,navigator});
 const {state:s,view:v}=g;
 v.muted=true;g.quality.set('60');g.bind.select('casual');g.controls.device(device);
 g.ui.setLevel('normal',false);g.squad.setAuto(true);
 g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['aurora','wolves']});
 v.playRate=.75;g.camera.render=()=>{};
 const frame=window.gameFrame,digest=createHash('sha256');
 const press=(code,on,timeStamp)=>listeners[on?'keydown':'keyup'].forEach(f=>f({code,timeStamp,preventDefault(){}}));
 const evt=(id,ms,x=0,y=0)=>({pointerType:'touch',pointerId:id,clientX:91+x*54,clientY:600+y*54,timeStamp:ms,preventDefault(){}});
 const buttons=[false,false],moving=[0,0],tick=g.match.tick;
 let ticks=0,draws=0,actions=0;
 const point=a=>[a.x,a.y,a.vx,a.vy,a.number];
 g.match.tick=(...args)=>{
  if(s.phase==='end')return tick(...args);
  tick(...args);ticks++;
  if(s.phase==='goal'||s.phase==='whistle'||s.phase==='end')return;
  digest.update(JSON.stringify([s.phase,s.time,s.score,s.serial,s.user?.number,point(s.p),s.p.z,s.p.holder?.number,s.men.map(point),s.keepers.map(point)]))
 };
 frame(0);
 for(let i=1;i<=36000&&v.screen==='play';i++){
  const ms=i*1000/60,step=i%240;
  const [x,y]=s.phase==='live'?[[0,-1],[1,-1],[-1,-1],[0,1],[0,0]][Math.floor(step/48)]:[0,0];
  const draw=s.phase==='ready'&&s.stageTime<=.17&&!s.draw.accepted;
  const want=[draw||s.phase==='live'&&step%80<9,s.phase==='live'&&step>=105&&step<126];
  if(device==='keyboard'){
   for(const [j,key,d]of [[0,'KeyA',-1],[0,'KeyD',1],[1,'KeyW',-1],[1,'KeyS',1]]){
    const val=[x,y][j];
    if((moving[j]===d)!==(val===d))press(key,val===d,ms)
   }
  }else if(touch){
   if(i===1)canvas.onpointerdown(evt(5,ms));
   if(x!==moving[0]||y!==moving[1])canvas.onpointermove(evt(5,ms,x,y))
  }else pad.axes=[x,y,0,0];
  moving[0]=x;moving[1]=y;
  for(let j=0;j<2;j++)if(want[j]!==buttons[j]){
   const down=buttons[j]=want[j];
   if(down){if(draw)draws++;else actions++}
   if(touch){
    const type=down?'pointerdown':'pointerup';
    v.$(j?'main':'pass')['on'+type]({...evt(10+j,ms),type})
   }else if(device==='pad')pad.buttons[j?2:0].pressed=down;
   else press(j?'KeyK':'KeyJ',down,ms)
  }
  frame(ms)
 }
 assert.equal(v.screen,'end');assert.ok(draws&&actions);
 const review=g.review?.capture();
 if(version==='06.05')assert.ok(review?.tracking);
 if(review){
  assert.equal(review.finished,true);
  assert.deepEqual(review.totals.score,s.score);
  assert.deepEqual(review.totals.draws,s.stats.draws);
  assert.deepEqual(review.totals.shots,s.shots);
  assert.equal(review.version,version);require('./diagnostics.cjs')(review,version)
 }
 // 06.04a фиксировала падение шайбы на лёд уже внутри ворот во время празднования.
 const scored=new Set();
 const events=s.events.filter(e=>{
  if(e.type==='goal')scored.add(e.round);
  return !(version==='06.04a'&&e.type==='land'&&scored.has(e.round))
 });
 digest.update(JSON.stringify([s.stats,s.rules.history,events]));
 return {ticks,draws,actions,score:s.score,shots:s.shots,drawWins:s.stats.draws,ot:s.ot,hash:digest.digest('hex')}
}
for(const device of ['keyboard','touch','pad']){
 const reference=play('06.04a',device),current=play('06.05',device);
 assert.deepEqual(current,reference);
 console.log(device,JSON.stringify(current))
}
