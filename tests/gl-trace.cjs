'use strict';
// Общий перехват команд. Для проверки пикселей их отдельно исполняет egl-frame.py.
module.exports=function trace(doc){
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
 return {gl,calls,listeners,get sheet(){return sheet}}
};
