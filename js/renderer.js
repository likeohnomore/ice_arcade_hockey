// WebGL 2 для моделей. Цвет, глубина и обводка обрабатываются в одном атласе.
// Холст арены забирает каждый тайл в прежней очереди перекрытий.
'use strict';
Rink.renderer=(()=>{
 const {state:s,view:v}=Rink;
 const stats={path:'cpu',models:0,sprites:0,bakes:0,webglModels:0,triangles:0,bytes:0,reason:null};
 let enabled=true,collecting=false,ready=false,failure=null,lost=false,device=null;
 let sheet=null,context=null;
 const tiles=new Map(),columns=4,rows=3;
 let batch,count=0,used=0;
 // Три координаты, освещённость и 24-битный цвет. Индекс вершины
 // переиспользуется до следующего цвета или изменения проекции.
 const vertices=new Float32Array(65535*5),indices=new Uint16Array(65536*3);
 function point(p,ink){
  if(p[4]>=0&&p[5]===ink)return p[4];
  const i=used;
  if(i>=vertices.length)throw Error('vertex-limit');
  vertices[i]=p[0];vertices[i+1]=p[1];vertices[i+2]=p[2];vertices[i+3]=p[3];vertices[i+4]=ink;
  used=i+5;p[4]=i/5;p[5]=ink;
  batch.l=Math.min(batch.l,p[0]);batch.r=Math.max(batch.r,p[0]);
  batch.t=Math.min(batch.t,p[1]);batch.b=Math.max(batch.b,p[1]);
  return p[4]
 }
 function triangle(a,b,c,ink){
  if(count+3>indices.length)throw Error('index-limit');
  indices[count++]=point(a,ink);indices[count++]=point(b,ink);indices[count++]=point(c,ink)
 }
 const vertexSource=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 position;
 layout(location=1) in float light;
 layout(location=2) in float pigment;
 uniform vec2 size;
 out float lum;
 flat out vec3 rgb;
 void main(){
  vec2 p=(position.xy+0.5)/size;
  gl_Position=vec4(2.0*p.x-1.0,1.0-2.0*p.y,position.z/512.0,1.0);
  uint c=uint(pigment);
  rgb=vec3(float(c>>16u),float((c>>8u)&255u),float(c&255u));
  lum=light;
 }`;
 const shadeSource=`#version 300 es
 precision highp float;
 in float lum;
 flat in vec3 rgb;
 out vec4 paint;
 void main(){
  vec3 c=rgb*lum+max(0.0,lum-1.0)*126.0;
  c.b+=max(0.0,1.0-lum)*14.0;
  paint=vec4(floor(c)/255.0,1.0);
 }`;
 const passSource=`#version 300 es
 void main(){
  vec2 v=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);
  gl_Position=vec4(v,0.0,1.0);
 }`;
 const edgeSource=`#version 300 es
 precision highp float;
 precision highp sampler2D;
 uniform sampler2D colors;
 uniform sampler2D depths;
 uniform float alpha;
 uniform ivec2 tile;
 out vec4 paint;
 float z(ivec2 p){return texelFetch(depths,p,0).r;}
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),q=p%tile;
  if(q.x==0||q.y==0||q.x==tile.x-1||q.y==tile.y-1){paint=vec4(0.0);return;}
  float d=z(p),left=z(p-ivec2(1,0)),above=z(p+ivec2(0,1));
  if(d==0.0){
   float adjacent=max(max(left,above),max(z(p+ivec2(1,0)),z(p-ivec2(0,1))));
   paint=adjacent>0.0?vec4(vec3(9.0,24.0,45.0)/255.0,alpha):vec4(0.0);
  }else{
   vec3 color=texelFetch(colors,p,0).rgb;
   if(max(above,left)>d+4.0/1024.0){
    vec3 n=floor(color*255.0+0.5);
    color=(floor(n/4.0)+floor(n/2.0))/255.0;
   }
   paint=vec4(color,1.0);
  }
 }`;
 function init(){
  if(!sheet){
   sheet=document.createElement('canvas');
   sheet.addEventListener?.('webglcontextlost',event=>{
    event.preventDefault();lost=true;device=null;ready=false;failure='context-lost'
   });
   sheet.addEventListener?.('webglcontextrestored',()=>{
    lost=false;failure=null;device=null;ready=false
   })
  }
  let gl;
  try{
   gl=sheet.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,
    preserveDrawingBuffer:false,depth:false,stencil:false})
  }catch{throw Error('unavailable')}
  if(!gl||!gl.createShader)throw Error('unavailable');
  context=gl;
  function program(vertex,fragment){
   const p=gl.createProgram();
   for(const [kind,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(kind);gl.shaderSource(sh,text);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){
     console.warn(gl.getShaderInfoLog(sh));throw Error('shader')
    }
    gl.attachShader(p,sh);gl.deleteShader(sh)
   }
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('program');
   return p
  }
  const shade=program(vertexSource,shadeSource),edge=program(passSource,edgeSource);
  const scene=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();
  gl.bindVertexArray(scene);
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.byteLength,gl.DYNAMIC_DRAW);
  for(const [loc,length,offset] of [[0,3,0],[1,1,12],[2,1,16]]){
   gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,length,gl.FLOAT,false,20,offset)
  }
  gl.bindVertexArray(null);gl.disable(gl.DITHER);gl.clearColor(0,0,0,0);
  gl.clearDepth(0);gl.depthFunc(gl.GEQUAL);
  const fbo=gl.createFramebuffer(),color=gl.createTexture(),depth=gl.createTexture();
  gl.useProgram(edge);
  gl.uniform1i(gl.getUniformLocation(edge,'colors'),0);
  gl.uniform1i(gl.getUniformLocation(edge,'depths'),1);
  let w=0,h=0,scale=0;
  function resize(rate){
   if(rate===scale)return;
   w=152*rate;h=166*rate;
   const width=w*columns,height=h*rows;
   sheet.width=width;sheet.height=height;
   if(gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height)throw Error('size');
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   function texture(t,unit,internal,format,type,attachment){
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,internal,width,height,0,format,type,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,attachment,gl.TEXTURE_2D,t,0)
   }
   texture(color,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.COLOR_ATTACHMENT0);
   texture(depth,1,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.DEPTH_ATTACHMENT);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer');
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.useProgram(shade);gl.uniform2f(gl.getUniformLocation(shade,'size'),w,h);
   gl.useProgram(edge);gl.uniform2i(gl.getUniformLocation(edge,'tile'),w,h);
   gl.uniform1f(gl.getUniformLocation(edge,'alpha'),Math.round(199*rate/3)/255);
   if(gl.getError()!==gl.NO_ERROR)throw Error('allocation');
   scale=rate
  }
  let frames=0;
  function submit(){
   if(!count)return;
   gl.bindVertexArray(scene);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
   gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices,0,used);
   gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices,0,count);
   gl.useProgram(shade);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   let i=0;
   for(const tile of tiles.values()){
    const x=i%columns*w,y=Math.floor(i/columns)*h;i++;
    tile.x=x;tile.y=y;
    if(!tile.length)continue;
    gl.viewport(x,y,w,h);gl.drawElements(gl.TRIANGLES,tile.length,gl.UNSIGNED_SHORT,tile.offset*2)
   }
   gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(edge);
   for(const tile of tiles.values()){
    if(!tile.length)continue;
    const l=Math.max(0,Math.floor(tile.l)-2),t=Math.max(0,Math.floor(tile.t)-2);
    const right=Math.min(w,Math.ceil(tile.r)+3),bottom=Math.min(h,Math.ceil(tile.b)+3);
    const a=right-l,b=bottom-t;
    if(a<=0||b<=0)continue;
    gl.viewport(tile.x+l,tile.y+h-bottom,a,b);gl.drawArrays(gl.TRIANGLES,0,3);
    tile.rect=[tile.x+l,sheet.height-tile.y-h+t,a,b,l/scale-76,t/scale-91,a/scale,b/scale]
   }
   if((frames++%120)===0&&gl.getError()!==gl.NO_ERROR)throw Error('draw')
  }
  return {resize,submit}
 }
 function start(body){
  if(tiles.size>=columns*rows)throw Error('too-many-players');
  batch={offset:count,length:0,l:Infinity,t:Infinity,b:-Infinity,r:-Infinity};
  tiles.set(body,batch)
 }
 function end(){batch.length=count-batch.offset}
 function prepare(f){
  ready=false;stats.path='cpu';stats.models=stats.triangles=stats.webglModels=0;
  stats.reason=enabled?failure:null;
  tiles.clear();count=used=0;
  if(!enabled||failure||lost||v.screen!=='play')return;
  const probe=Rink.main.perf,begin=probe?.measuring?performance.now():0;
  try{
   if(!device)device=init();
   if(context.isContextLost())throw Error('context-lost');
   device.resize(Rink.quality.scale(f));collecting=true;
   for(const m of s.men)Rink.actors.draw(m,true);
   for(const m of s.keepers)Rink.actors.draw(m,true);
   collecting=false;device.submit();
   ready=true;stats.path='webgl2';stats.triangles=count/3
  }catch(error){
   failure=stats.reason=['unavailable','shader','program','size','framebuffer','allocation','draw','context-lost','index-limit','vertex-limit','too-many-players'].includes(error.message)?error.message:'setup';
   tiles.clear();ready=false
  }finally{
   collecting=false;
   if(probe?.measuring)probe.models+=performance.now()-begin
  }
 }
 function paint(body,c){
  if(!ready||!tiles.has(body))return false;
  const tile=tiles.get(body);
  if(tile.rect)c.drawImage(sheet,...tile.rect);
  stats.webglModels++;return true
 }
 return {id:'webgl2',prepare,stats,triangle,start,end,paint,get collecting(){return collecting},
  toggle(){enabled=!enabled;ready=false;if(enabled&&!lost)failure=null},
  get enabled(){return enabled},
  get label(){return !enabled?'CPU · 05.06d.1':failure?'CPU · WebGL 2 недоступен':'WebGL 2'}}
})();
