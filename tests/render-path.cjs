'use strict';
// Проверка маршрута отрисовки и переключения. Для WebGL записываем команды,
// исполнение шейдеров на настоящем устройстве проверяется отдельно.
const {setup,scripts}=require('./mesh-lab.cjs'), assert=require('node:assert/strict');
const {g,doc,ctx,canvas}=setup('p60','base','game',scripts('Led_Rev_05.06d.3.html'));
const {state:s,view:v,renderer:r}=g;
const create=doc.createElement,listeners={},calls=[];
let sheet;
const gl=new Proxy({
 TEXTURE0:33984,NO_ERROR:0,getError:()=>0,isContextLost:()=>false,
 get drawingBufferWidth(){return sheet.width},get drawingBufferHeight(){return sheet.height},
 getShaderParameter:()=>true,getProgramParameter:()=>true,checkFramebufferStatus:()=>'FRAMEBUFFER_COMPLETE',
 getUniformLocation:(p,n)=>n
},{get(target,name){
 if(name in target)return target[name];
 if(name===name.toUpperCase())return name;
 if(name.startsWith('create'))return ()=>({});
 return (...args)=>{calls.push([name,...args])}
}});
doc.createElement=tag=>{
 const el=create(tag);if(tag!=='canvas')return el;
 const get=el.getContext.bind(el);
 el.getContext=(type,...rest)=>type==='webgl2'?(sheet=el,gl):get(type,...rest);
 el.addEventListener=(name,fn)=>listeners[name]=fn;
 return el
};
v.muted=true;g.quality.set('120');g.profiles.switchTo(true);
Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['brook','wolves'],periods:3,length:2});
s.phase='live';s.draw.done=true;g.camera.updateCam(1);
const render=()=>{g.camera.render();return {...r.stats}};
calls.length=0;
const a=render();assert.equal(a.path,'webgl2',a.reason);assert.ok(a.models>0);
assert.equal(a.models,a.webglModels);assert.ok(a.triangles>0);
assert.equal(calls.filter(([op])=>op==='drawElements').reduce((n,[op,kind,size])=>n+size,0),3*a.triangles);
assert.ok(calls.some(([op])=>op==='drawArrays'));
let caught=false;
listeners.webglcontextlost({preventDefault(){caught=true}});
const b=render();assert.ok(caught);assert.equal(b.reason,'context-lost');assert.equal(b.models,a.models);
assert.equal(b.webglModels,0);assert.equal(b.path,'cpu');
listeners.webglcontextrestored();
assert.equal(render().webglModels,a.models);
r.toggle();assert.equal(render().path,'cpu');assert.equal(r.stats.models,a.models);
r.toggle();
for(const q of ['60','full','120']){
 g.quality.set(q);const next=render();assert.equal(next.path,'webgl2');assert.equal(next.webglModels,a.models)
}
console.log('OK · WebGL 2 commands, context loss and restore, manual CPU and profiles',a)
