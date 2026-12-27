// Сравнение времени одного и того же фрагмента с пятью настройками трибун.
// node tests/crowd-perf-0606.cjs [число измеряемых кадров]
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const file=pathToFileURL(path.resolve(__dirname,'../Led_Rev_06.06.html')).href;
const frames=Number(process.argv[2]||120);
async function run(browser,touch,mode){
 const page=await browser.newPage({viewport:touch?{width:375,height:690}:{width:1280,height:720},
  deviceScaleFactor:touch?2:1,isMobile:touch,hasTouch:touch});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.addInitScript(()=>{
   let seed=606;
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   window.requestAnimationFrame=f=>window.frame=f
  });
  await page.goto(file);
  const out=await page.evaluate(({touch,mode,frames})=>{
   const g=Rink,v=g.view,s=g.state;
   g.controls.device(touch?'touch':'keyboard');v.muted=true;
   g.quality.set('120');g.crowd.set(mode);
   g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['bears','wolves']});
   g.profiles.switchTo(!touch);g.profiles.reset();g.profiles.preset(1);
   g.match.resetRound(1,'offside');s.draw.done=true;s.phase='live';s.age=4;s.tick++;
   g.actions.take(s.user);g.camera.updateCam(1);
   const costs=[],commands=[],bg=[],trace=[],backdrop=g.scene.drawArenaBackdrop,draw=g.crowd.draw;
   let arena=0,painted=0;
   g.scene.drawArenaBackdrop=()=>{const t=performance.now();backdrop();arena=performance.now()-t};
   g.crowd.draw=id=>{painted++;draw(id)};
   for(let i=0;i<frames+24;i++){
    const t=performance.now();
    window.frame(1000+i*1000/60);
    const submitted=performance.now();
    // В headless Chrome принудительно завершаем растеризацию до начала следующего кадра.
    v.c.getImageData(0,0,1,1);
    const end=performance.now();
    if(i<24)continue;
    costs.push(end-t);commands.push(submitted-t);bg.push(arena);
    trace.push([s.tick,s.phase,s.p.x,s.p.y,s.p.z,...s.score,...s.men.flatMap(m=>[m.x,m.y])])
   }
   function summary(a){
    a.sort((x,y)=>x-y);
    return [.5,.95].map(q=>+a[Math.ceil(a.length*q)-1].toFixed(2))
   }
   return {size:v.can.width+'x'+v.can.height,renderer:g.renderer.label,mode,actual:g.crowd.mode(),
    painted,frame:summary(costs),submit:summary(commands),backdrop:summary(bg),trace}
  },{touch,mode,frames});
  assert.deepEqual(errors,[]);
  return out
 }finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  console.log(browser.version(),frames,'frames, pairs = median / p95 in ms');
  for(const touch of [true,false]){
   let reference;
   for(const mode of ['off','static','dynamic','auto','scenes']){
    const {trace,...out}=await run(browser,touch,mode);
    reference??=JSON.stringify(trace);
    assert.ok(reference===JSON.stringify(trace),'Game diverged at '+mode);
    assert.ok(trace.at(-1)[0]>trace[0][0]&&trace.every(t=>t[1]==='live'),'Expected active play throughout');
    assert.equal(out.painted,mode==='off'||mode==='scenes'?0:frames+24);
    console.log(JSON.stringify(out))
   }
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
