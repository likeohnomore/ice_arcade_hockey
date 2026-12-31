'use strict';
// A fixed sequence of external inputs. No direct writes into simulation state.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const {createHash}=require('node:crypto');
function play(version,device,n=5,reactions=0,language=process.argv[3]||'ru'){
 const listeners={},window={requestAnimationFrame:()=>1,addEventListener:(k,fn)=>(listeners[k]??=[]).push(fn)};
 const pad={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
 const navigator={getGamepads:()=>device==='pad'?[pad]:[]};
 const touch=device==='touch';
 const sources=scripts('Led_Rev_'+version+'.html');
 // Exercise the language-specific paths without a DOM in the Node simulation.
 if(version==='08.04'&&language!=='ru'){
  assert(['en', 'ja', 'de', 'fr', 'cs', 'tr', 'zh-Hans', 'ko', 'kk', 'sv', 'fi', 'sk'].includes(language));
  const index=sources.findIndex(s=>s.includes('Rink.i18n=(()=>'));
  assert(index>=0);
  sources[index]=sources[index].replace('if(active)document.addEventListener',"use('"+language+"');if(active)document.addEventListener")
 }
 const {g,canvas}=setup(touch?'mobile':'pc','base','game',sources,{window,navigator});
 if(version==='08.04')assert.equal(g.i18n.language,language);
 const {state:s,view:v}=g;
 g.profiles.switchTo(process.env.TV!=='0');v.muted=true;g.quality.set('60');g.bind.select('casual');g.controls.device(device);
 g.ui.setLevel('normal',false);g.squad.setAuto(true);
 g.ui.startGame('match',false,n,null,{rulesetId:'standard',reactions,periods:3,length:1,clubs:['aurora','wolves']});
 // Match the exact input timeline of 08.03. Isolate cutscene time in broadcast-0610.cjs.
 if(g.broadcast)g.broadcast.stop=()=>{}
 v.playRate=.75;g.camera.render=()=>{};g.camera.replayFrame=()=>{};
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
 let replays=0;
 for(let i=1;i<=36000&&v.screen==='play';i++){
  // Воспроизводим запись до конца её собственным таймером. Шкала временных
  // меток игрового ввода должна побитно совпадать с 08.03.
  if(g.replay?.active){
   const tickBefore=s.tick;
   const c=g.tape.clip,order=['tv','net',...c.empty?[]:['eye'],...c.author==null?[]:['star'],'main'],seen=[];
   for(let j=0;j<2000&&g.replay.active&&!g.replay.paused;j++){
    g.replay.frame(1/60,true);
    if(g.replay.tick===c.tick)seen.push(g.replay.angle)
   }
   assert.deepEqual(seen,order);
   assert.ok(g.replay.active&&g.replay.paused);
   assert.equal(g.replay.tick,g.tape.clip.end);
   g.replay.key('Space');
   for(let k=0;k<60&&g.replay.active;k++)g.replay.frame(1/60,true)
   assert.ok(!g.replay.active);assert.equal(s.tick,tickBefore);replays++
  }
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
  if(g.replay?.transitioning&&!g.replay.active&&s.phase!=='goal'){
   const at=s.tick;
   for(let j=0;j<60&&g.replay.transitioning;j++)g.replay.reveal(1/60);
   assert.equal(s.tick,at);assert.ok(!g.replay.transitioning)
  }
 }
 assert.equal(v.screen,'end');assert.ok(draws&&actions);
 const review=g.review?.capture();
 assert.ok(review?.tracking);assert.equal(replays,s.score[0]+s.score[1])
 if(review){
  assert.equal(review.finished,true);
  assert.deepEqual(review.totals.score,s.score);
  assert.deepEqual(review.totals.draws,s.stats.draws);
  assert.deepEqual(review.totals.shots,s.shots);
  assert.equal(review.version,version);require('./diagnostics.cjs')(review,version)
 }
 digest.update(JSON.stringify([s.stats,s.rules.history,s.events],(k,v)=>(k==='source'||k==='profile')&&(v==='khl'||v==='standard')?'LEAGUE':v));
 return {ticks,draws,actions,score:s.score,shots:s.shots,drawWins:s.stats.draws,ot:s.ot,hash:digest.digest('hex')}
}
if(require.main!==module){module.exports=play;return}
// node tools/build.cjs first. Optionally compare to the 08.03 HTML from its branch.
const fs=require('node:fs'),path=require('node:path');
for(const reactions of process.argv[2]?[Number(process.argv[2])]:[0,1])for(const device of ['keyboard','touch','pad'])for(const n of [5,3]){
 const current=play('08.04',device,n,reactions);
 if(fs.existsSync(path.resolve(__dirname,'..','Led_Rev_08.03.html')))assert.deepEqual(current,play('08.03',device,n,reactions));
 console.log(reactions,n,device,JSON.stringify(current))
}
