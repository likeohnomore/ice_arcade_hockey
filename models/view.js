'use strict';
// A viewer for the four uncompressed, vertex-coloured GLBs exported by models-0801.cjs.
(()=>{
 const $=s=>document.querySelector(s),canvas=$('canvas'),turn=$('#turn'),note=$('#note');
 const choices=[['skater','Полевой игрок'],['goalie','Вратарь'],['referee','Судья'],['performer','Группа поддержки']];
 let yaw=-18,pitch=6,drag,token=0,draw;
 for(const [i,[id,label]] of choices.entries()){
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>load(i);$('nav').append(b)
 }
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
 let vs,fs,shader,angle,fit,center;
 function stage(){
  if(!gl)throw Error('Для просмотра нужен WebGL 2.');
  if(shader)return;
  vs=`#version 300 es
   layout(location=0) in vec3 position;
   layout(location=1) in vec3 normal;
   layout(location=2) in vec3 color;
   uniform vec3 center;
   uniform vec2 angle;
   uniform vec2 fit;
   out vec3 shade;
   void main(){
    float c=cos(angle.x),s=sin(angle.x),u=cos(angle.y),v=sin(angle.y);
    mat3 m=mat3(1.,0.,0.,0.,u,v,0.,-v,u)*mat3(c,0.,-s,0.,1.,0.,s,0.,c);
    vec3 p=m*(position-center),n=m*normal;
    float light=.48+.68*max(0.,dot(n,normalize(vec3(-.6,.9,.65))))+.2*max(0.,n.x);
    shade=pow(color,vec3(1./2.2))*light;
    gl_Position=vec4(p.xy*fit,-p.z*.33,1.);
   }`;
  fs=`#version 300 es
   precision highp float;in vec3 shade;out vec4 outColor;
   void main(){outColor=vec4(shade,1.);}`;
  shader=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);gl.attachShader(shader,sh);gl.deleteShader(sh)
  }
  gl.linkProgram(shader);if(!gl.getProgramParameter(shader,gl.LINK_STATUS))throw Error('Не удалось подключить графику.');
  gl.useProgram(shader);gl.enable(gl.DEPTH_TEST);
  [angle,fit,center]=['angle','fit','center'].map(k=>gl.getUniformLocation(shader,k));
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 }
 function upload(buf){
  const u=new DataView(buf),len=u.getUint32(12,true),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len)));
  const {min,max,count}=meta.accessors[0];
  gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(buf,28+len),gl.STATIC_DRAW);
  meta.bufferViews.forEach((v,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,v.byteOffset)});
  const mid=max.map((x,j)=>(x+min[j])*.5),high=max[1]-min[1];
  const wide=Math.hypot(max[0]-min[0],max[2]-min[2]);
  gl.uniform3fv(center,mid);
  draw=()=>{
   const r=Math.min(devicePixelRatio,2),w=Math.round(canvas.clientWidth*r),h=Math.round(canvas.clientHeight*r);
   if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
   gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   const k=Math.min(1.75/high,1.92*w/(h*wide));
   gl.uniform2f(fit,k*h/w,k);gl.uniform2f(angle,yaw*Math.PI/180,pitch*Math.PI/180);
   gl.drawArrays(gl.TRIANGLES,0,count)
  };
  reset()
 }
 function reset(){yaw=-18;pitch=6;turn.value=yaw;draw?.()}
 async function load(i){
  const key=++token,[id,name]=choices[i];
  $('h1').textContent=name;$('#download').href=id+'.glb';$('#index').textContent='0'+(i+1)+' / 04';
  document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
  note.textContent='Загрузка модели…';
  try{
   stage();const res=await fetch(id+'.glb');if(!res.ok)throw Error('Ошибка загрузки.');
   const bytes=await res.arrayBuffer();if(key!==token)return;
   upload(bytes);note.textContent='Вращай модель пальцем, мышью или ползунком.'
  }catch(e){if(key===token)note.textContent='Просмотр недоступен. Модель можно скачать и открыть в Blender.'}
 }
 turn.oninput=()=>{yaw=+turn.value;draw?.()};$('#reset').onclick=reset;
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY,yaw,pitch]};
 canvas.onpointermove=e=>{
  if(drag?.[0]!==e.pointerId)return;
  yaw=((drag[3]+(e.clientX-drag[1])*.6+180)%360+360)%360-180;
  pitch=Math.max(-36,Math.min(45,drag[4]+(e.clientY-drag[2])*.24));
  turn.value=yaw;draw?.()
 };
 canvas.onlostpointercapture=()=>drag=null;
 addEventListener('resize',()=>draw?.());
 load(0)
})();
