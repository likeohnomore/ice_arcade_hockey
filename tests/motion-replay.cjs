'use strict';
// node tests/motion-replay.cjs [quick|all|shots] · Node.js и @napi-rs/canvas.
const {setup,scripts,source}=require('./mesh-lab.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const versions=['b','c'].map(s=>scripts('Led_Rev_05.06'+s+'.html'));
const digest=x=>require('node:crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex');
const mode=process.argv[2]||'quick';
async function run({scene,hz,rate,profile,n,side,raw},build){
 const {g,play,ctx,canvas,mobile}=setup(profile,'base','game',versions[build]);
 const tape=structuredClone(source),s=g.state,v=g.view,lens=g.camera;
 if(profile==='p60')Object.assign(tape.settings,{rulesetId:'nhl',clubs:['brook','wolves']});
 tape.pace=rate;
 const samples=[],hud=g.ui.showHUD,render=lens.render,shots=new Set(tape.scenes[scene].pictures);
 let active=0,stale=0,intermediate=0,zero=0,moved=0,focus=false,images=0,last;
 const actual=m=>g.motion?g.motion.at(m):m;
 g.ui.showHUD=()=>{
  hud();
  if(!s.rules||v.screen!=='play')return;
  if(!focus&&profile==='p60'){
   focus=true;Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
   lens.updateCam(1)
  }
  const p=actual(s.p),m=actual(s.user),o=lens.display?.()||v.optics;
  const point=[m.x,m.y,p.x,p.y,p.z];
  for(const z of [...point,o.worldX,o.worldY,o.cx,o.cy,o.k])assert.ok(Number.isFinite(z),'Координата');
  const live=s.phase==='live';
  if(live&&last?.live&&s.user===last.user&&s.p===last.p){
   const same=point.every((x,j)=>Math.abs(x-last.point[j])<1e-8);
   active++;if(same)stale++;
   if(s.tick===last.tick){zero++;if(!same)moved++}
   if(g.motion?.active)intermediate++
  }
  last={live,user:s.user,p:s.p,point,tick:s.tick};
  samples.push([s.tick,...Object.values(v.camera),...lens.vector(.75,.3),lens.mouse(v.w*.4,v.h*.45)]);
  if(mode==='shots'&&shots.delete(s.tick)){
   const view=v.optics,before=lens.project(s.p),body=digest([s.tick,s.time,s.p.x,s.p.y,s.p.z,s.men.map(m=>[m.x,m.y,m.face])]);
   render();images++;
   assert.equal(v.optics,view);assert.deepEqual(lens.project(s.p),before);
   assert.equal(digest([s.tick,s.time,s.p.x,s.p.y,s.p.z,s.men.map(m=>[m.x,m.y,m.face])]),body);
   assert.ok(ctx.getImageData(0,0,canvas.width,canvas.height).data.some(x=>x>0));
   if(process.env.LED_SHOTS)fs.writeFileSync(path.join(process.env.LED_SHOTS,[profile,n,scene,s.tick,build?'c':'b'].join('-')+'.png'),canvas.toBuffer('image/png'))
  }
 };
 const data=JSON.parse(await play({mode:raw?'screen':'check',scene,hz,tape,n,side,mobile}));
 const {states,events,final,accepted,stopped}=data;
 assert.equal(final.tick,tape.scenes[scene].ticks);
 if(mode==='shots')assert.equal(shots.size,0);
 return {world:digest([states,events,final,accepted,stopped]),input:digest(samples),ticks:states.length,
  commands:accepted.length,rejected:accepted.filter(x=>!x.ok).length,active,stale,zero,moved,intermediate,images}
}
async function pair(cfg){
 const a=await run(cfg,0),b=await run(cfg,1);
 assert.equal(a.world,b.world,'Изменилась симуляция '+JSON.stringify(cfg));
 assert.equal(a.input,b.input,'Изменилась проекция ввода '+JSON.stringify(cfg));
 assert.equal(a.zero,b.zero);
 assert.equal(a.moved,0);
 if(Number.isInteger(120*cfg.rate/cfg.hz))assert.equal(b.intermediate,0);
 else assert.ok(b.intermediate>0);
 if(b.zero)assert.ok(b.moved>0);
 if(cfg.n===5)assert.equal(b.rejected,0);
 console.log(JSON.stringify({...cfg,...b,staleBefore:a.stale}))
}
async function main(){
 const base={scene:'crease',profile:'pc',rate:.75,hz:144,n:5,side:false,raw:false};
 if(mode==='quick')return pair(base);
 if(mode==='shots'){
  for(const profile of ['pc','p60'])for(const scene of Object.keys(source.scenes))
   await pair({...base,scene,profile,hz:120,side:profile==='p60'});
  return
 }
 assert.equal(mode,'all');
 for(const hz of [60,90,120,144])for(const rate of [.5,.75,1]){
  await pair({...base,hz,rate});
  await pair({...base,hz,rate,profile:'p60',side:true});
 }
 for(const profile of ['pc','mobile'])for(const scene of Object.keys(source.scenes)){
  if(scene==='crease'&&profile==='pc')continue;
  await pair({...base,profile,scene})
 }
 for(const side of [true,false]){
  await pair({...base,side,n:3,hz:120});
  await pair({...base,side,scene:'diagonal',raw:true,profile:'mobile'})
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
