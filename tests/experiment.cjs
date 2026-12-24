'use strict';
// Общая лента для 05.06e.1 и экспериментальной сборки. node tests/experiment.cjs [time|frames|logic]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {setup,scripts,source}=require('./mesh-lab.cjs');
const mode=process.argv[2]||'logic',out=process.env.LED_SHOTS;
const current=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').match(/name="version" content="Rev ([^"]+)/)[1];
const builds=['05.06e.1',current].map(id=>scripts('Led_Rev_'+id+'.html'));
if(mode==='frames')builds[0]=require('./arena-reference.cjs')(builds[0]);
const hash=x=>require('node:crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex');
async function trial(build,{scene='crease',profile='p60',side=true,n=5,hz=120,rate=.75,quality='120',off=false}={}){
 const {g,play,ctx,canvas,mobile}=setup(profile,'base',mode==='time'?'math':'game',builds[build]);
 const tape=structuredClone(source),s=g.state,v=g.view,lens=g.camera;
 if(profile==='p60')Object.assign(tape.settings,{rulesetId:'nhl',clubs:['brook','wolves']});
 tape.pace=rate;g.quality.set(quality);if(off&&g.renderer)g.renderer.toggle();
 // Между снимками проверяем модели без очереди переноса на большой холст.
 const blit=ctx.drawImage.bind(ctx),skip=()=>{};
 const hud=g.ui.showHUD,render=lens.render,draw=g.players.draw;
 let prev=-1,ready=false,ms=0,num=0;
 const metrics={frames:0,models:0,bakes:0,sprites:0,webglModels:0,bytes:0},positions=[],rows=[],pics=[];
 if(mode==='time')g.players.draw=(...args)=>{const start=performance.now();draw(...args);ms+=performance.now()-start;num++};
 g.ui.showHUD=()=>{
  hud();if(!s.rules||v.screen!=='play')return;
  if(!ready&&profile==='p60'){ready=true;Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});lens.updateCam(1)}
  const m=g.motion.at(s.user),p=g.motion.at(s.p),o=lens.display();
  positions.push([s.tick,m.x,m.y,p.x,p.y,p.z,o.k,o.cx,o.cy,o.worldX,o.worldY,...lens.vector(.75,.3)]);
  if(mode==='logic'||s.phase!=='live')return;
  const shot=prev!==s.tick&&s.tick%60===0;prev=s.tick;
  const all=mode==='frames'&&shot;
  ms=num=0;
  if(mode==='frames')ctx.drawImage=all?blit:skip;
  if(all)render();
  else{
   const f=v.optics;v.optics=o;g.scene.frame(o);
   g.renderer?.prepare(o);
   for(const man of [...s.men,...s.keepers])g.actors.draw(man);
   v.optics=f;g.scene.frame(f)
  }
  if(s.tick<216)return;
  const q=g.renderer?.stats;
  metrics.frames++;metrics.models+=q?.models??num;
  if(q){metrics.bakes+=q.bakes;metrics.sprites+=q.sprites;metrics.webglModels+=q.webglModels;metrics.bytes=Math.max(metrics.bytes,q.bytes)}
  if(mode==='time')rows.push(ms);
  if(all){
   const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   pics.push([prev,data]);
   if(out)fs.writeFileSync(path.join(out,[current,build,off,prev].join('-')+'.png'),canvas.toBuffer('image/png'))
  }
 };
 const {states,events,final,accepted,stopped}=JSON.parse(await play({mode:'check',scene,hz,tape,n,side,mobile}));
 assert.equal(final.tick,tape.scenes[scene].ticks);
 if(n===5)assert.equal(accepted.filter(a=>!a.ok).length,0);
 const key=hash([states,events,final,accepted,stopped,positions]);
 return {key,ticks:states.length,commands:accepted.length,metrics,pics,rows}
}
(async()=>{
 if(mode==='time'){
  let first;
  for(const build of [0,1,1,0]){
   const {key,metrics,rows}=await trial(build);
   if(first)assert.equal(first,key);else first=key;
   rows.sort((a,b)=>a-b);
   console.log(JSON.stringify({build,metrics,mean:rows.reduce((x,y)=>x+y)/rows.length,median:rows[Math.floor(rows.length/2)],p95:rows[Math.ceil(.95*rows.length)-1]}))
  }
 }else if(mode==='frames'){
  const a=await trial(0);
  for(const off of [false,true]){
   const b=await trial(1,{off});
   assert.equal(a.key,b.key);assert.equal(a.pics.length,b.pics.length);
   assert.ok(b.pics.length>0);
   let count=0,large=0,total=0;
   for(const [i,[tick,p]] of a.pics.entries()){
    const [t,q]=b.pics[i];assert.equal(tick,t);assert.equal(p.length,q.length);
    for(let j=0;j<p.length;j+=4){
     const x=Math.max(...[0,1,2,3].map(k=>Math.abs(p[j+k]-q[j+k])));
     if(x)count++;if(x>32)large++;total++
    }
   }
   assert.equal(b.metrics.sprites+b.metrics.webglModels,0);
   assert.ok(large/total<.005,large+' / '+total);
   console.log(JSON.stringify({off,frames:b.pics.length,count,large,total,metrics:b.metrics}))
  }
 }else{
  assert.equal(mode,'logic');
  const cfg=[];
  for(const scene of Object.keys(source.scenes))for(const profile of ['p60','pc'])cfg.push({scene,profile,side:profile==='p60'});
  for(const hz of [60,90,120,144])for(const rate of [.5,.75,1])cfg.push({hz,rate,quality:'auto'});
  for(const side of [true,false])cfg.push({profile:'pc',side,n:3});
  for(const opt of cfg){
   const a=await trial(0,opt),b=await trial(1,opt);assert.equal(a.key,b.key);
   console.log(JSON.stringify({opt,key:a.key,ticks:a.ticks,commands:a.commands}))
  }
 }
})().catch(err=>{console.error(err);process.exitCode=1});
