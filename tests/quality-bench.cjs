'use strict';
// Пары одинаковых матчей 05.06c / 05.06d на программном холсте, без ожидания экрана.
const {setup,scripts,source}=require('./mesh-lab.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const hash=x=>require('node:crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex');
const builds={c:scripts('Led_Rev_05.06c.html'),d:scripts('Led_Rev_05.06d.html')};
const mode=process.argv[2]||'time',out=process.env.LED_SHOTS;
async function trial(id,{profile='p60',side=true,n=5,scene='crease',hz=120,rate=.75}={}){
 const {g,play,ctx,canvas,mobile}=setup(profile,'base','game',builds[id==='c'?'c':'d']);
 const tape=structuredClone(source),s=g.state,v=g.view,lens=g.camera;
 if(profile==='p60')Object.assign(tape.settings,{rulesetId:'nhl',clubs:['brook','wolves']});
 tape.pace=rate;
 g.quality?.set(id);
 const pics=new Set(tape.scenes[scene].pictures),hud=g.ui.showHUD,render=lens.render;
 const frames=[],rows=[],positions=[];
 let prev=-1,ready=false,boards=0,models=0,scale;
 if(mode==='count'){
  const board=g.scene.drawBoardSegment,player=g.players.draw;
  g.scene.drawBoardSegment=(...args)=>{boards++;board(...args)};
  g.players.draw=(...args)=>{models++;player(...args)}
 }
 g.ui.showHUD=()=>{
  hud();
  if(!s.rules||v.screen!=='play')return;
  if(!ready&&profile==='p60'){
   ready=true;Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
   lens.updateCam(1)
  }
  const m=g.motion.at(s.user),p=g.motion.at(s.p),o=lens.display();
  positions.push([s.tick,m.x,m.y,p.x,p.y,p.z,o.k,o.cx,o.cy,o.worldX,o.worldY,...lens.vector(.75,.3),lens.mouse(v.w*.4,v.h*.45)]);
  if(prev===s.tick||mode==='matrix')return;
  prev=s.tick;
  if(mode==='shots'?!pics.delete(prev):prev%27!==0)return;
  scale=g.quality?.scale(lens.display())??3;
  const t0=performance.now();
  render();
  const t1=performance.now();
  if(mode==='shots'){
   const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   frames.push({tick:prev,data});
   if(out)fs.writeFileSync(path.join(out,[profile,n,side?'side':'end',scene,prev,id].join('-')+'.png'),canvas.toBuffer('image/png'))
  }else{
   ctx.getImageData(0,0,1,1);
   const t2=performance.now();
   if(prev>=216)rows.push([prev,t1-t0,t2-t0])
  }
 };
 const {states,events,final,accepted,stopped}=JSON.parse(await play({mode:'check',scene,hz,tape,n,side,mobile}));
 assert.equal(final.tick,tape.scenes[scene].ticks);
 if(n===5)assert.equal(accepted.filter(a=>!a.ok).length,0);
 if(mode==='shots')assert.equal(pics.size,0);
 const key=hash([states,events,final,accepted,stopped,positions]);
 return {key,id,scale,canvas:[canvas.width,canvas.height],ticks:states.length,commands:accepted.length,frames,rows,boards,models}
}
function stats(rows,i){
 const a=rows.map(r=>r[i]).sort((a,b)=>a-b);
 return [a.reduce((x,y)=>x+y)/a.length,a[Math.floor(a.length/2)],a[Math.ceil(a.length*.95)-1]].map(x=>+x.toFixed(3))
}
const log=x=>console.log(JSON.stringify(x));
async function compare(cfg,ids){
 let base;
 for(const id of ids){
  const cur=await trial(id,cfg);
  if(!base)base=cur;
  assert.equal(cur.key,base.key,JSON.stringify(cfg)+' '+id);
  const {frames,rows,...info}=cur;
  if(mode==='time'||mode==='count'){
   assert.deepEqual(rows.map(r=>r[0]),base.rows.map(r=>r[0]));
   if(mode==='count')assert.equal(cur.models,base.models);
   log({...cfg,...info,nFrames:rows.length,render:stats(rows,1),readback:stats(rows,2),rows});
   continue
  }
  let changed=0,pixels=0,over32=0,total=0;
  if(mode==='shots'&&id!=='60')for(const [i,{tick,data}] of frames.entries()){
   const ref=base.frames[i];
   assert.equal(tick,ref.tick);
   assert.equal(data.length,ref.data.length);
   for(let j=0;j<data.length;j+=4){
    let delta=0;
    for(let k=j;k<j+3;k++)delta=Math.max(delta,Math.abs(ref.data[k]-data[k]));
    if(delta)changed++;
    if(delta>32)over32++;
    pixels++;total+=delta
   }
  }
  log({...cfg,...info,pictures:frames.length,pixels,changed,over32,total});
  if(mode==='shots'&&id==='full')assert.equal(changed,0,'Полное качество '+JSON.stringify(cfg))
 }
}
(async()=>{
 if(mode==='time')return compare({},['c','120','120','c','c','120','120','c']);
 if(mode==='count')return compare({},['c','full','120','60']);
 if(mode==='shots'){
  for(const scene of Object.keys(source.scenes))await compare({scene},['c','full','120','60']);
  for(const side of [true,false])for(const n of [3,5])await compare({profile:'pc',side,n},['c','full','120']);
  return
 }
 assert.equal(mode,'matrix');
 for(const scene of Object.keys(source.scenes))for(const profile of ['p60','pc'])
  await compare({scene,profile,side:profile==='p60'},['c','120','60']);
 for(const hz of [60,90,120,144])for(const rate of [.5,.75,1]){
  if(hz===120&&rate===.75)continue;
  await compare({hz,rate},['c','auto'])
 }
 for(const side of [true,false])await compare({side,n:3,profile:'mobile'},['c','60','120'])
})().catch(err=>{console.error(err);process.exitCode=1});
