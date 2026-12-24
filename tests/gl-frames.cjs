'use strict';
// Передаём команды стенда в Mesa GLES 3. Сравнение итоговых кадров после переноса на Canvas 2D.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const {setup,scripts,source}=require('./mesh-lab.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'led-egl-'));
const file=name=>path.join(dir,name);
async function trial(build,scene,choice,side,n){
 const sourceCode=scripts('Led_Rev_05.06'+build+'.html');
 const {g,doc,ctx,canvas,play}=setup('p60','base','game',sourceCode,choice==='60'?
  {innerWidth:360,innerHeight:674,devicePixelRatio:3}:{});
 const {state:s,view:v,renderer:r}=g;
 const traceGL=require('./gl-trace.cjs')(doc),{calls}=traceGL;
 const tape=structuredClone(source),pics=[];
 Object.assign(tape.settings,{rulesetId:'nhl',clubs:['brook','wolves']});
 const ticks=new Set(tape.scenes[scene].pictures);
 if(scene==='crease')for(const i of [1,240,360,600,780,900])ticks.add(i);
 g.quality.set(choice);
 const render=g.camera.render,blit=ctx.drawImage.bind(ctx),hud=g.ui.showHUD;
 let previous=-1,ready=false,first=false,crops;
 const uniforms=new Map();
 let programs=[];
 ctx.drawImage=(img,...args)=>{
  if(img===traceGL.sheet&&first){
   first=false;
   const trace=[];
   for(const [op,...a] of calls){
    if(op==='shaderSource')programs.push([op,...a]);
    if(op==='bufferSubData'){
     const view=a[2];
     fs.writeFileSync(file(a[0]+'.bin'),Buffer.from(view.buffer,view.byteOffset,a[4]*view.BYTES_PER_ELEMENT))
    }
    if(['uniform2f','uniform1f','uniform2i','uniform4f'].includes(op))uniforms.set(a[0],[op,...a]);
    if(op==='uniform2fv')uniforms.set(a[0],[op,a[0],Array.from(a[1])]);
    if(op==='uniform4iv')uniforms.set(a[0],[op,a[0],Array.from(a[1].subarray(0,a[3]))]);
    if(['viewport','drawArrays','drawElements','drawArraysInstanced'].includes(op))trace.push([op,...a])
   }
   const w=traceGL.sheet.width,h=traceGL.sheet.height;
   fs.writeFileSync(file('gl.json'),JSON.stringify({w,h,trace:[...programs,...uniforms.values(),...trace]}));
   execFileSync('python3',[path.join(__dirname,'egl-frame.py')],{cwd:dir});
   const data=fs.readFileSync(file('out.rgba'));
   // У контура один исходный цвет. Сверяем компоненты с учётом умножения на альфу.
   for(let i=3;i<data.length;i+=4){
    const alpha=data[i];if(alpha===0||alpha===255)continue;
    for(const [j,color] of [[3,9],[2,24],[1,45]]){
     assert.ok(Math.abs(data[i-j]-Math.round(color*alpha/255))<=1);
     data[i-j]=color
    }
   }
   const c=traceGL.sheet.getContext('2d'),im=c.createImageData(w,h);
   im.data.set(data);c.putImageData(im,0,0)
  }
  if(img===traceGL.sheet){
   const [x,y,w,h]=args;
   crops.push(img.getContext('2d').getImageData(x,y,w,h).data)
  }
  blit(img,...args)
 };
 g.ui.showHUD=()=>{
  hud();if(!s.rules||v.screen!=='play')return;
  if(!ready){ready=true;Object.assign(g.profiles.current(),{mode:side?-1:1,zoom:150,tilt:30,persp:62,diag:16});g.camera.updateCam(1)}
  if(s.tick===previous||!ticks.has(s.tick))return;
  previous=s.tick;calls.length=0;first=true;crops=[];render();
  assert.equal(r.stats.path,'webgl2',r.stats.reason);
  assert.ok(!first&&r.stats.webglModels===r.stats.models);
  const draw=calls.filter(([op])=>op.startsWith('draw')).length;
  if(process.env.LED_SHOTS&&choice==='60')fs.writeFileSync(path.join(process.env.LED_SHOTS,build+'-'+scene+'-'+s.tick+'.png'),canvas.toBuffer('image/png'));
  pics.push({compact:r.stats.compactModels||0,crops,tick:s.tick,tri:r.stats.triangles,draw,viewport:r.stats.viewportPixels??r.stats.atlasPixels,area:traceGL.sheet.width*traceGL.sheet.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data})
 };
 await play({mode:'check',scene,hz:120,tape,n,side,mobile:true});
 assert.equal(pics.length,ticks.size);return pics
}
(async()=>{
 try{
  for(const opt of [['crease','120',true,5],['breakout','full',false,5],['diagonal','60',true,3],['crease','60',true,5],['breakout','60',false,5],['saucer','120',false,5],['bench','120',true,5],['power','120',true,5],['return','120',true,5]]){
   const a=await trial(opt[1]==='60'?'e.2':'d.6',...opt),b=await trial('e.3',...opt);
   for(const [i,p] of a.entries()){
    const q=b[i];assert.equal(q.tick,p.tick);
    let diff=0,strong=0,max=0,raw=0,rawMax=0;
    assert.equal(p.crops.length,q.crops.length);
    if(opt[1]!=='60')for(const [j,a] of p.crops.entries()){
     const b=q.crops[j];assert.equal(a.length,b.length);
     for(let k=0;k<a.length;k++){raw+=a[k]!==b[k];rawMax=Math.max(rawMax,Math.abs(a[k]-b[k]))}
    }
    for(let j=0;j<p.pixels.length;j+=4){
     let d=0;
     for(let k=j;k<j+4;k++)d=Math.max(d,Math.abs(p.pixels[k]-q.pixels[k]));
     diff+=d>0;strong+=d>20;max=Math.max(max,d)
    }
    console.log(JSON.stringify({opt,tick:p.tick,tri:p.tri,nextTri:q.tri,compact:q.compact,draw:[p.draw,q.draw],area:[p.area,q.area],diff,strong,max,raw,rawMax}));
    if(opt[1]==='60'){
     assert.ok(q.compact>0&&q.tri<p.tri&&q.tri>0);
     assert.equal(p.draw,q.draw);
     assert.ok(strong/(p.pixels.length/4)<.02);
     continue
    }
    // Для старших профилей сравниваем весь кадр с 05.06d.6.
    assert.equal(q.tri,p.tri);assert.equal(q.compact,0);
    assert.equal(p.viewport,q.viewport);assert.equal(p.area,q.area);
    assert.equal(p.draw,q.draw);assert.equal(raw,0);
    assert.equal(diff,0)
   }
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exitCode=1});
