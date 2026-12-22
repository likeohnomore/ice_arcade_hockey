// Проверяем переход свисток → расстановка → подбор, в том числе в портретной ТВ-камере.
'use strict';
const assert=require('node:assert/strict');
function checkCamera(){
   if(window.frame)window.frame(10);
   const {view:v,ui,match,state:s,profiles:P,camera:C,official:o,controls,faceoff:f}=Rink;
   controls.device('touch');
   let count=0,maxZoom=0,shift=0,blocked=[],first=null;
   const update=()=>{C.updateCam(1/60)};
   for(const side of [true,false])for(const mode of [2,0,1,3,-1]){
    P.switchTo(side);P.reset();if(mode>=0)P.preset(mode);
    else {P.adjust('zoom',142);if(side)P.adjust('diag',22)}
    const profile=JSON.stringify(P.current());
    for(const i of [6,1,2,3,4,5,7,8,0]){
     ui.startGame('match',false,i%2?3:5,null,{rulesetId:'simple',helpLevel:2});
     s.phase='live';s.draw.done=true;v.reduce=false;
     const pt=f.spots[i];
     Object.assign(s.p,{x:-pt.x,y:1200-pt.y});
     C.updateCam(1);
     const k=v.optics.k;
     o.blow(!i?'period':i<=2?'cover':i>6?'icing':'offside',1,i,'Проверка');
     const cam=()=>[v.optics.worldX,v.optics.worldY,v.optics.cx,v.optics.cy,v.optics.cosY];
     const zoom=()=>maxZoom=Math.max(maxZoom,Math.abs(1-v.optics.k/k));
     const step=()=>{match.tick();match.tick();update();zoom()};
     let before;
     let moved=false;
     while(s.phase==='whistle'){
      before=cam();step();
      if(s.phase==='whistle'&&Math.abs(v.optics.worldY-before[1])>.001)moved=true
     }
     if(mode!==3&&i!==0&&!moved)throw Error('камера не успела перевестись');
     if(s.phase!=='ready')throw Error('нет вбрасывания');
     if(!first)first=[k,v.optics.k];
     const ready=cam(),delta=a=>a.forEach((value,j)=>shift=Math.max(shift,Math.abs(value-ready[j])));
     delta(before);ui.showHUD();
     const rect=id=>document.getElementById(id).getBoundingClientRect?.()||{width:0};
     const check=m=>{
      const a=C.project(m),x=a.sx*innerHeight/1080,y=a.sy*innerHeight/1080;
      for(const id of ['banner','main','pass','joy','clock']){
       const el=rect(id);
       if(el.width&&x>el.left-4&&x<el.right+4&&y>el.top-4&&y<el.bottom+4)
        blocked.push([side,mode,i,id,Math.round(y),el.bottom])
      }
      if(!(x>0&&x<innerWidth&&y>0&&y<innerHeight))throw Error('точка вне кадра')
     };
     check(pt);check(s.user);check(s.lines[1].all[0]);
     v.stickID=7;v.origin=[innerWidth*.45,innerHeight*.66];
     for(let j=0;j<15;j++){step();delta(cam())}
     v.stickID=null;
     s.stageTime=.15;Rink.actions.passKey();
     for(let j=0;j<75;j++)step();
     if(!s.draw.done||profile!==JSON.stringify(P.current()))throw Error('приём или профиль');
     count++
    }
   }
   return {count,first,maxZoom,shift,blocked:blocked.slice(0,5)}
}
if(!process.env.CHROMIUM_PATH&&!process.env.LED_FILE){
 const {boot}=require('./fixture.cjs');
 const vm=require('node:vm');
 for(const [w,h] of [[393,724],[360,640],[844,390],[667,375],[390,844]]){
  const {ctx}=boot(w,h,true);ctx.window=ctx;
  const out=vm.runInContext('('+checkCamera+')()',ctx);
  console.log(w,h,JSON.stringify(out));
  assert.ok(out.maxZoom<1e-8&&out.shift<1e-8)
 }
}else{
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
 try{
 for(const [w,h] of [[393,724],[360,640],[844,390],[667,375],[390,844]]){
  const page=await browser.newPage({offline:true,viewport:{width:w,height:h},hasTouch:true,isMobile:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f);
  await page.goto(pathToFileURL(path.resolve(__dirname,'..',process.env.LED_FILE||'index.html')).href);
  const out=await page.evaluate(checkCamera);
  console.log(w,h,JSON.stringify(out));
  assert.deepEqual(errors,[]);
  if(!process.env.LED_PROBE){assert.ok(out.maxZoom<1e-8&&out.shift<1e-8);assert.deepEqual(out.blocked,[])}
  await page.close()
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
}
