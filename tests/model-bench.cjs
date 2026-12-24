'use strict';
// node tests/model-bench.cjs [check|time|scene|paired|matrix|pixels]
// Одинаковая последовательность ввода, синтетические часы. Время вызова не равно FPS.
const {setup,scripts,variants,source}=require('./mesh-lab.cjs');
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const builds=['05.06d','05.06d.1'].map(id=>scripts('Led_Rev_'+id+'.html'));
const mode=process.argv[2]||'check',hash=x=>createHash('sha256').update(x).digest('hex');
assert.ok(['check','time','scene','paired','matrix','pixels'].includes(mode));
for(const [i,b] of builds.entries())variants['models'+i]=['mesh','players'].map(key=>b.find(t=>t.includes('Rink.'+key+'=(()=>')));
async function trial(build,{profile='p60',side=true,n=5,scene='crease',quality='120',rate=.75,hz=120}){
 const pixels=mode==='pixels',time=mode==='time';
 const {g,play,ctx,canvas,mobile,extra,mark,pending,counts}=setup(profile,'base',pixels?'pixels':time?'pair':'game',builds[build]);
 const tape=structuredClone(source),s=g.state,v=g.view,lens=g.camera;
 if(profile==='p60')Object.assign(tape.settings,{rulesetId:'nhl',clubs:['brook','wolves']});
 tape.pace=rate;g.quality.set(quality);
 const pics=new Set(tape.scenes[scene].pictures),hud=g.ui.showHUD,render=lens.render;
 const frames=[],rows=[],positions=[];
 const both=(time||pixels)?['models0','models1'].map(k=>extra(k).players.draw):[];
 let prev=-1,ready=false,order=0,ms,num=0,keepers=0;
 // Для парного прохода обе реализации получают одну камеру и одну позу.
 // Остальной код сцены идентичен в 05.06d и 05.06d.1.
 const pair=mode==='paired'&&builds.map((bundle,i)=>{
  const local=extra('models'+i);
  local.actors={};
  Function('Rink',bundle.find(t=>t.includes('Object.assign(Rink.actors,{draw,surface,overlay})')))(local);
  const player=local.players.draw;
  local.players.draw=(body,model,origin,zoom)=>{
   const start=performance.now();player(body,model,origin,zoom);
   ms+=performance.now()-start;num++;if(body.keeper)keepers++
  };
  return local.actors.draw
 });
 if(mode==='scene'){
  const player=g.players.draw;
  g.players.draw=(body,model,origin,zoom)=>{
   const start=performance.now();player(body,model,origin,zoom);
   ms+=performance.now()-start;num++;if(body.keeper)keepers++
  }
 }
 if(pixels||time)g.players.draw=(body,model,origin,zoom)=>{
  num++;if(body.keeper)keepers++;
  if(pixels){
   // Проверка всего буфера вместе с невидимой частью, без экранного отсечения.
   mark(0);both[0](body,model);mark(1);both[1](body,model);assert.ok(!pending());return
  }
  const first=order++%2;
  for(let j=0;j<2;j++){
   const k=first^j,t=performance.now();
   both[k](body,model,origin,zoom);
   ms[k]+=performance.now()-t
  }
 };
 g.ui.showHUD=()=>{
  hud();
  if(!s.rules||v.screen!=='play')return;
  if(!ready&&profile==='p60'){
   ready=true;Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});lens.updateCam(1)
  }
  const m=g.motion.at(s.user),p=g.motion.at(s.p),o=lens.display();
  positions.push([s.tick,m.x,m.y,p.x,p.y,p.z,o.k,o.cx,o.cy,o.worldX,o.worldY,...lens.vector(.75,.3),lens.mouse(v.w*.4,v.h*.45)]);
  if(prev===s.tick||mode==='matrix')return;
  prev=s.tick;
  if(pixels||time){
   if(prev%(pixels?30:9))return;
   const before=num;ms=[0,0];
   for(const man of [...s.men,...s.keepers])g.actors.draw(man);
   if(pixels||prev>=216)rows.push([prev,num-before,...ms]);
   return
  }
  if(pair){
   if(prev%27)return;
   const first=(order++ + build)%2,results=[];
   for(let j=0;j<2;j++){
    const i=first^j,before=num;ms=0;
    g.actors.draw=pair[i];
    const start=performance.now();render();const end=performance.now();
    ctx.getImageData(0,0,1,1);
    results[i]=[num-before,ms,end-start,performance.now()-start]
   }
   if(prev>=216)rows.push([prev,...results]);
   return
  }
  if(mode==='scene'){
   if(prev%27)return;
   const before=num;ms=0;
   const start=performance.now();render();const end=performance.now();
   ctx.getImageData(0,0,1,1);
   if(prev>=216)rows.push([prev,num-before,ms,end-start,performance.now()-start]);
   return
  }
  if(!pics.delete(prev))return;
  render();
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  frames.push([prev,canvas.width,canvas.height,hash(data)])
 };
 const {states,events,final,accepted,stopped}=JSON.parse(await play({mode:'check',scene,hz,tape,n,side,mobile}));
 assert.equal(final.tick,tape.scenes[scene].ticks);
 if(n===5)assert.equal(accepted.filter(a=>!a.ok).length,0);
 if(mode==='check'){assert.equal(pics.size,0);assert.ok(frames.length)}
 const key=hash(JSON.stringify([states,events,final,accepted,stopped,positions]));
 return {key,ticks:states.length,commands:accepted.length,frames,rows,num,keepers,compared:counts.compared}
}
async function test(cfg){
 const a=await trial(1,cfg);
 if(mode==='check'||mode==='matrix'){
  const b=await trial(0,cfg);
  assert.equal(a.key,b.key,JSON.stringify(cfg));
  assert.deepEqual(a.frames,b.frames,JSON.stringify(cfg))
 }else if(mode==='pixels'){
  assert.equal(a.compared,a.num);assert.ok(a.compared>0)
 }else{
  assert.ok(a.rows.length&&a.num);
  for(const i of [2,3]){
   const t=a.rows.map(r=>r[i]).sort((a,b)=>a-b);
   a[i===2?'old':'current']={mean:t.reduce((x,y)=>x+y)/t.length,p50:t[Math.floor(t.length/2)],p95:t[Math.ceil(t.length*.95)-1]}
  }
  a.wins=a.rows.filter(r=>r[2]>r[3]).length
 }
 console.log(JSON.stringify({...cfg,...a}))
}
(async()=>{
 if(mode==='scene'){
  let first;
  for(const build of [0,1,1,0,0,1,1,0]){
   const a=await trial(build,{});
   assert.ok(a.rows.length&&a.num);
   const id=JSON.stringify([a.key,a.rows.map(r=>r[0])]);
   if(first)assert.equal(first,id);else first=id;
   console.log(JSON.stringify({build,...a}))
  }
  return
 }
 if(mode==='paired'){
  for(let i=0;i<4;i++){
   const a=await trial(i%2,{});
   assert.ok(a.rows.length&&a.num);console.log(JSON.stringify(a))
  }
  return
 }
 if(mode==='time'){
  for(let i=0;i<4;i++)await test({pass:i,quality:'120'});
  return
 }
 if(mode==='matrix'){
  for(const scene of Object.keys(source.scenes))for(const profile of ['p60','pc'])await test({scene,profile,side:profile==='p60'});
  for(const hz of [60,90,120,144])for(const rate of [.5,.75,1])await test({hz,rate,quality:'auto'});
  return
 }
 for(const quality of ['120','full','60']){
  for(const scene of Object.keys(source.scenes))await test({scene,quality});
  if(mode==='check')for(const side of [true,false])for(const n of [3,5])await test({profile:'pc',side,n,quality})
 }
})().catch(err=>{console.error(err);process.exitCode=1});
