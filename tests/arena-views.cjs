'use strict';
// Проекция на разных устройствах, контроль разметки и сравнение льда.
// Для сохранения двух исходных кадров можно задать LED_SHOTS.
const {setup,scripts}=require('./mesh-lab.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const old=scripts('Led_Rev_05.06e.1.html'),next=scripts('Led_Rev_05.06e.3.html');
const reference=require('./arena-reference.cjs')(old);
function game(code,side,w,h){
 const app=setup('mobile','base','game',code,{innerWidth:w,innerHeight:h,devicePixelRatio:3});
 const {g}=app;
 g.view.muted=true;g.profiles.testView();g.quality.set('60');g.controls.device('touch');
 if(!side)g.profiles.switchTo(false);
 g.ui.testMatch(5);
 // Проверяем именно арену во всех ракурсах. Сравнение моделей — в gl-frames.cjs.
 g.renderer.prepare=()=>{};g.actors.draw=()=>{};
 return app
}
function snapshot(app,zoom,tilt,persp,diag){
 const {g,ctx,canvas}=app;
 Object.assign(g.profiles.current(),{mode:-1,zoom,tilt,persp,diag});
 g.camera.updateCam(1);
 g.camera.render();
 return ctx.getImageData(0,0,canvas.width,canvas.height).data
}
for(const [w,h] of [[360,674],[674,360]])for(const side of [true,false]){
 const a=game(reference,side,w,h),b=game(next,side,w,h);
 for(const args of [[150,30,62,16],[85,32,0,0],[40,44,38,0],[100,90,100,24],[110,15,100,24],[100,0,0,0],[150,5,100,0]]){
  const u=snapshot(a,...args),v=snapshot(b,...args);
  let large=0;
  for(let i=0;i<v.length;i+=4){
   assert.equal(v[i+3],255);
   if(Math.max(Math.abs(u[i]-v[i]),Math.abs(u[i+1]-v[i+1]),Math.abs(u[i+2]-v[i+2]))>32)large++
  }
  console.log(w,h,side,args,large);
  assert.ok(large<.005*v.length/4)
 }
}
for(const [i,code] of [old,next].entries()){
 const app=game(code,true,360,674),{g,canvas}=app;
 for(let tick=1;tick<=650;tick++){
  g.match.tick(g.dt/.75,g.dt/.75,tick*1000/90);
  if(tick%2===0)g.camera.updateCam(2/90)
 }
 g.camera.render();
 if(process.env.LED_SHOTS)fs.writeFileSync(path.join(process.env.LED_SHOTS,'ice-'+(1+i)+'.png'),canvas.toBuffer('image/png'));
 if(!i)assert.ok(g.state.marks.length>0);
 else assert.equal(g.state.marks.length,0)
}
