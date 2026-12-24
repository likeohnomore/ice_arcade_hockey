'use strict';
// Проверка маршрута отрисовки и переключения. Для WebGL записываем команды,
// исполнение шейдеров на настоящем устройстве проверяется отдельно.
const {setup,scripts}=require('./mesh-lab.cjs'), assert=require('node:assert/strict');
const {g,doc,ctx,canvas}=setup('p60','base','game',scripts('Led_Rev_05.06e.1.html'));
const {state:s,view:v,renderer:r}=g;
const traceGL=require('./gl-trace.cjs')(doc),{calls,listeners}=traceGL;
v.muted=true;g.quality.set('120');g.profiles.switchTo(true);
Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['brook','wolves'],periods:3,length:2});
s.phase='live';s.draw.done=true;g.camera.updateCam(1);
const render=()=>{g.camera.render();return {...r.stats}};
calls.length=0;
const a=render();assert.equal(a.path,'webgl2',a.reason);assert.ok(a.models>0);
assert.equal(a.models,a.webglModels);assert.ok(a.triangles>0);
assert.equal(calls.filter(([op])=>op==='drawElements').reduce((n,[op,kind,size])=>n+size,0),3*a.triangles);
assert.equal(calls.filter(([op])=>op==='drawArraysInstanced').length,1);
assert.equal(a.drawCalls,2);assert.equal(a.grouped,true);
assert.equal(a.atlasPixels,traceGL.sheet.width*traceGL.sheet.height);assert.ok(a.atlasPixels<a.fullPixels);
assert.equal(a.fullPixels,1216*996);
assert.equal(a.uploadBytes,calls.filter(([op])=>op==='bufferSubData').reduce((n,c)=>n+c[5]*c[3].BYTES_PER_ELEMENT,0));
function validate(){
 const call=calls.findLast(([op])=>op==='uniform4iv');
 const rects=call[2],n=call[4];
 for(let i=0;i<n;i+=8){
  const [x,y,w,h,l,b,right,top]=rects.subarray(i,i+8);
  assert.ok(w>0&&h>0&&x>=0&&y>=0&&x+w<=traceGL.sheet.width&&y+h<=traceGL.sheet.height);
  assert.ok(l<=x&&b<=y&&right>=x+w-1&&top>=y+h-1);
  for(let j=0;j<i;j+=8){
   const [u,v,a,b]=rects.subarray(j,j+4);
   assert.ok(x+w<=u||u+a<=x||y+h<=v||v+b<=y,'Пересечение буферов')
  }
 }
}
validate();
for(let i=0;i<2;i++){calls.length=0;assert.equal(render().path,'webgl2');validate()}
assert.equal(calls.filter(([op])=>op==='bufferData').length,0);
assert.equal(calls.filter(([op])=>op==='texImage2D').length,0);
let caught=false;
listeners.webglcontextlost({preventDefault(){caught=true}});
const b=render();assert.ok(caught);assert.equal(b.reason,'context-lost');assert.equal(b.models,a.models);
assert.equal(b.webglModels,0);assert.equal(b.path,'cpu');
listeners.webglcontextrestored();
assert.equal(render().webglModels,a.models);
r.toggle();assert.equal(render().path,'cpu');assert.equal(r.stats.models,a.models);
r.toggle();
for(const q of ['60','full','120']){
 g.quality.set(q);const next=render();assert.equal(next.path,'webgl2');assert.equal(next.webglModels,a.models);validate()
}
console.log('OK · WebGL 2 commands, context loss and restore, manual CPU and profiles',a)

// Искусственные крупные позы занимают почти весь исходный буфер.
// При нехватке места обязательна полная сетка. Треугольники не уменьшаются.
const actors=g.actors.draw;
g.actors.draw=(body,collect)=>{
 if(!collect)return actors(body);
 r.start(body);
 r.triangle([0,0,1,1,-1],[304,0,1,1,-1],[0,332,1,1,-1],0xffffff);
 r.end()
};
calls.length=0;render();validate();assert.equal(r.stats.atlasPixels,r.stats.fullPixels);assert.equal(r.stats.grouped,false);
g.actors.draw=actors;
for(let i=1;i<=240;i++){
 calls.length=0;r.prepare(v.optics);validate();
 assert.equal(r.stats.atlasPixels,a.fullPixels);
 assert.equal(r.stats.viewportPixels,a.viewportPixels);
 assert.equal(calls.filter(([op])=>op==='texImage2D'||op==='bufferData').length,0)
}
s.events=[];
 calls.length=0;render();validate();assert.equal(r.stats.atlasPixels,a.atlasPixels);
 assert.equal(calls.filter(([op])=>op==='texImage2D').length,2);
 console.log('OK · вместимость, отсутствие пересечений, уменьшение только в следующем матче')
