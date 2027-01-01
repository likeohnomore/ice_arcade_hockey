// WebGL 2 и экспериментальный WebGPU используют одинаковую раскладку атласа.
// Холст арены забирает каждый тайл в прежней очереди перекрытий.
'use strict';
Rink.renderer=(()=>{
 const {state:s,view:v}=Rink;
 const stats={path:'cpu',models:0,sprites:0,bakes:0,webglModels:0,triangles:0,bytes:0,reason:null};
 let enabled=true,collecting=false,ready=false,failure=null,lost=false,device=null;
 let sheet=null,context=null;
 const tiles=new Map(),pool=[],columns=4,rows=4,capacity=13;
 let batch,count=0,used=0;
 let preferRig=!/[?&]models=classic(?:&|$)/.test(globalThis.location?.search||'');
 let rig=null,rigError='';
 // Основной путь — один ImageBitmap на кадр. Прямой доступ оставлен для
 // несовместимых устройств и для отдельного контрольного замера.
 const query=globalThis.location?.search||'';
 const preferBitmap=!/[?&]transfer=direct(?:&|$)/.test(query);
 let direct=!preferBitmap,webgpu=null,pending,selected='webgl2',gpuError='',activeSheet;
 let useBitmap=typeof OffscreenCanvas!=='undefined'&&typeof OffscreenCanvas.prototype.transferToImageBitmap==='function';
 function fallback(reason){
  gpuError=reason;selected='webgl2';v.redraw=true;Rink.main.clearFrameStats?.()
 }
 function requestGPU(){
  if(pending)return pending;
  pending=Rink.openWebGPU(makeLayout,fallback).then(api=>{
   webgpu=api;return api.ready()
  }).catch(e=>{console.warn('WebGPU',e.message);fallback(["no-api","no-canvas","no-hardware-adapter"].includes(e.message)?e.message:"init");return false});
  return pending
 }
 function select(api,method='bitmap'){
  if(api==='webgpu'&&(!webgpu?.ready()||!preferRig))return false;
  if(api!=='webgl2'&&api!=='webgpu')return false;
  selected=api;direct=method==='direct';v.redraw=true;Rink.main.clearFrameStats?.();return true
 }
 if(/[?&]api=webgpu(?:&|$)/.test(query)&&!Rink.main.comparing&&preferRig&&
    !/[?&]test=honor10(?:&|$)/.test(query)){
  requestGPU().then(ok=>{if(ok&&preferRig)select('webgpu',direct?'direct':'bitmap')})
 }
 let bitmap=null,bitmapFrame=false;
 function release(){
  if(bitmap){bitmap.close();bitmap=null}
 }
 // Три координаты, освещённость и 24-битный цвет. Индекс вершины
 // переиспользуется до следующего цвета или изменения проекции.
 const vertices=new Float32Array(65535*5),indices=new Uint16Array(65536*3);
 // Номер модели помещается в свободный байт рядом с исходным цветом RGB.
 const paintIds=new Uint32Array(vertices.buffer);
 function point(p,ink){
  if(p[4]>=0&&p[5]===ink)return p[4];
  const i=used;
  if(i>=vertices.length)throw Error('vertex-limit');
  vertices[i]=p[0];vertices[i+1]=p[1];vertices[i+2]=p[2];vertices[i+3]=p[3];paintIds[i+4]=batch.tag|(ink&0xffffff);
  used=i+5;p[4]=i/5;p[5]=ink;
  if(p[0]<batch.l)batch.l=p[0];if(p[0]>batch.r)batch.r=p[0];
  if(p[1]<batch.t)batch.t=p[1];if(p[1]>batch.b)batch.b=p[1];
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
 layout(location=2) in highp uint pigment;
 uniform vec2 placement[${capacity}];
 uniform vec2 size;
 out float lum;
 flat out vec3 rgb;
 void main(){
  vec2 p=(position.xy+0.5+placement[pigment>>24u])/size;
  gl_Position=vec4(2.0*p.x-1.0,1.0-2.0*p.y,position.z/512.0,1.0);
  highp uint c=pigment&0xffffffu;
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
 precision highp float;
 precision highp int;
 uniform ivec4 rects[${capacity*2}];
 uniform vec2 frameSize;
 flat out ivec4 bounds;
 void main(){
  int i=2*gl_InstanceID;
  ivec4 box=rects[i];
  bounds=rects[i+1];
  ivec2 corner=ivec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 p=vec2(box.xy+corner*box.zw)/frameSize;
  gl_Position=vec4(2.0*p-1.0,0.0,1.0);
 }`;
 const edgeSource=`#version 300 es
 precision highp float;
 precision highp int;
 precision highp sampler2D;
 uniform sampler2D colors;
 uniform sampler2D depths;
 uniform vec4 outline;
 flat in ivec4 bounds;
 out vec4 paint;
 float z(ivec2 p){return texelFetch(depths,p,0).r;}
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  if(any(lessThanEqual(p,bounds.xy))||any(greaterThanEqual(p,bounds.zw))){paint=vec4(0.0);return;}
  float d=z(p),left=z(p-ivec2(1,0)),above=z(p+ivec2(0,1));
  if(d==0.0){
   float adjacent=max(max(left,above),max(z(p+ivec2(1,0)),z(p-ivec2(0,1))));
   paint=adjacent>0.0?outline:vec4(0.0);
  }else{
   vec3 color=texelFetch(colors,p,0).rgb;
   if(max(above,left)>d+4.0/1024.0){
    vec3 n=floor(color*255.0+0.5);
    color=(floor(n/4.0)+floor(n/2.0))/255.0;
   }
   paint=vec4(color,1.0);
  }
 }`;
 // Одинаковая укладка и размеры тайлов для обоих API.
 function makeLayout(resize){
  let width=0,height=0,scale=0,level=0,match,viewportW=0,viewportH=0,grouped=false;
  const offsets=new Float32Array(capacity*2);
  // Раскладываем реальные прямоугольники по полкам. Масштаб, координаты
  // проекции, защитная рамка и порядок вывода на лёд остаются прежними.
  const sorted=[],shelves=new Int32Array(capacity*2),rects=new Int32Array(capacity*8);
  // У 5×5 дополнительный запас по ширине. На стандартных позах сохраняем
  // прежнюю проекцию в левом нижнем углу, независимо от размера холста.
  const sizes=[[288,152],[320,152],[352,176],[352,232],[448,320],[152*columns,166*rows]];
  const choice=new Int16Array(352*3+1);
  // Если простой расклад не вошёл, ищем две полосы с разной высотой.
  // По убыванию высоты первый прямоугольник всегда в нижней полосе.
  // Для верхней выбираем подмножество подходящей суммарной ширины.
  function twoRows(w,h){
   if(sorted[0].h>h||w>=choice.length)return false;
   const line=sorted[0].h;
   let total=0;
   for(const t of sorted)total+=t.w;
   if(total<=w||total>2*w)return false;
   const need=total-w;
   choice.fill(-1,0,w+1);choice[0]=0;
   let limit=0;
   for(let j=1;j<sorted.length;j++){
    const t=sorted[j];
    if(line+t.h>h)continue;
    for(let k=Math.min(limit,w-t.w);k>=0;k--){
     if(choice[k]<0||choice[k+t.w]>=0)continue;
     const mask=choice[k]|(1<<j);
     if(k+t.w>=need){
      let a=0,b=0;
      for(let i=0;i<sorted.length;i++){
       const tile=sorted[i];
       if(mask&(1<<i)){tile.x=b;tile.y=line;b+=tile.w}
       else{tile.x=a;tile.y=0;a+=tile.w}
      }
      return true
     }
     choice[k+t.w]=mask
    }
    limit=Math.min(w,limit+t.w)
   }
   return false
  }
  function pack(w,h){
   let n=0,top=0;
   for(const t of sorted){
    if(t.w>w)return false;
    let j=0;
    while(j<n&&shelves[j]+t.w>w)j+=2;
    if(j===n){
     if(top+t.h>h)return false;
     shelves[n++]=0;shelves[n++]=top;top+=t.h
    }
    t.x=shelves[j];t.y=shelves[j+1];shelves[j]+=t.w
   }
   return true
  }
  function layout(rate){
   const w=152*rate,h=166*rate;
   sorted.length=0;grouped=true;
   for(const t of tiles.values()){
    if(!t.length&&!t.rigid)continue;
    // Проекция за границы локального холста требует аппаратного отсечения
    // в отдельном viewport. Иначе вершины попадут на соседнюю модель.
    if(t.l<0||t.t<0||t.r>w-1||t.b>h-1)grouped=false;
    const l=Math.max(0,Math.floor(t.l)-2),top=Math.max(0,Math.floor(t.t)-2);
    const right=Math.min(w,Math.ceil(t.r)+3),bottom=Math.min(h,Math.ceil(t.b)+3);
    if(right<=l||bottom<=top)continue;
    t.left=l;t.top=top;t.w=right-l;t.h=bottom-top;
    t.bottom=h-bottom;
    let j=sorted.length;
    while(j>0&&sorted[j-1].h<t.h){sorted[j]=sorted[j-1];j--}
    sorted[j]=t
   }
   if(!sorted.length)return;
   const base=s.skaterCount===5?1:0;
   // В пределах одного матча и масштаба хранилище может только расти.
   // Свисток и истечение 240 кадров больше не вызывают перевыделение.
   if(rate!==scale||match!==s.events){level=base;match=s.events}
   let needed=0;
   if(!pack(sizes[0][0]*rate,sizes[0][1]*rate)){
    needed=Math.max(1,level);
    for(;needed<sizes.length-1;needed++){
     const w=sizes[needed][0]*rate,h=sizes[needed][1]*rate;
     if(pack(w,h)||twoRows(w,h))break
    }
   }
   if(needed===sizes.length-1){
    let i=0;
    for(const t of sorted){t.x=(i%columns)*w;t.y=Math.floor(i/columns)*h;i++}
   }
   level=Math.max(level,needed);
   scale=rate;width=sizes[level][0]*rate;height=sizes[level][1]*rate;
   resize(rate,width,height);
   viewportW=sizes[needed][0]*rate;viewportH=sizes[needed][1]*rate;
   stats.viewportPixels=viewportW*viewportH;
   let i=0;
   if(!grouped)offsets.fill(0);
   for(const t of sorted){
    const x=t.x,y=t.y;
    t.vx=x-t.left;t.vy=y-t.bottom;
    if(grouped){
     offsets[t.slot*2]=t.vx;offsets[t.slot*2+1]=viewportH-t.vy-h
    }
    // Соседние пиксели читаются только внутри старой области модели.
    rects[i]=x;rects[i+1]=y;rects[i+2]=t.w;rects[i+3]=t.h;
    rects[i+4]=t.vx;rects[i+5]=t.vy;rects[i+6]=t.vx+w-1;rects[i+7]=t.vy+h-1;
    t.sy=height-y-t.h;t.visible=true;t.scale=rate;i+=8;
    stats.rectPixels+=t.w*t.h
   }
  }
  return rate=>{
   layout(rate);
   return {sorted,rects,grouped,offsets,viewportW,viewportH,width,height,scale}
  }
 }
 function init(stage=null){
  if(!stage&&!sheet){
   if(useBitmap){
    try{sheet=new OffscreenCanvas(1,1)}catch{useBitmap=false}
   }
   if(!sheet)sheet=document.createElement('canvas');
   const own=sheet;
   sheet.addEventListener?.('webglcontextlost',event=>{
    if(sheet!==own)return;
    event.preventDefault();release();Rink.main.perf?.gpuLost();lost=true;device=null;ready=false;failure='context-lost'
   });
   sheet.addEventListener?.('webglcontextrestored',()=>{
    if(sheet!==own)return;
    lost=false;failure=null;device=null;ready=false;rigError=''
   })
  }
  let gl;
  try{
   gl=stage?.gl||sheet.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,
    preserveDrawingBuffer:false,depth:false,stencil:false})
  }catch{gl=null}
  if(!gl||!gl.createShader){
   if(useBitmap&&!stage){useBitmap=false;sheet=null;return init()}
   throw Error('unavailable')
  }
  if(!stage)context=gl;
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
  // Два потока позволяют заполнять очередной буфер, пока GPU читает предыдущий.
  // На старте каждого потока резервируем 512 КиБ вершин и 160 КиБ индексов.
  // Большие сцены могут один раз расширить каждый из этих буферов до лимита.
  function allocate(target,kind,old,bytes){
   gl.bufferData(target,bytes,gl.STREAM_DRAW);
   Rink.main.perf?.bufferEvent(kind,old,bytes)
  }
  function stream(){
   const scene=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();
   gl.bindVertexArray(scene);
   gl.bindBuffer(gl.ARRAY_BUFFER,vb);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
   for(const [loc,length,offset] of [[0,3,0],[1,1,12],[2,1,16]]){
    gl.enableVertexAttribArray(loc);
    if(loc===2)gl.vertexAttribIPointer(loc,length,gl.UNSIGNED_INT,20,offset);
    else gl.vertexAttribPointer(loc,length,gl.FLOAT,false,20,offset)
   }
   const vsize=131072,isize=81920;
   allocate(gl.ARRAY_BUFFER,'vertices',0,vsize*4);
   allocate(gl.ELEMENT_ARRAY_BUFFER,'indices',0,isize*2);
   gl.bindVertexArray(null);
   return {scene,vb,vsize,isize}
  }
  const streams=[stream(),stream()];
  let turn=0;
  function upload(){
   const slot=streams[turn];turn^=1;
   gl.bindVertexArray(slot.scene);gl.bindBuffer(gl.ARRAY_BUFFER,slot.vb);
   if(slot.vsize<used){
    allocate(gl.ARRAY_BUFFER,'vertices',slot.vsize*4,vertices.byteLength);
    slot.vsize=vertices.length
   }
   if(slot.isize<count){
    allocate(gl.ELEMENT_ARRAY_BUFFER,'indices',slot.isize*2,indices.byteLength);
    slot.isize=indices.length
   }
   gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices,0,used);
   gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices,0,count)
  }
  gl.disable(gl.DITHER);gl.clearColor(0,0,0,0);
  gl.clearDepth(0);gl.depthFunc(gl.GEQUAL);
  const fbo=gl.createFramebuffer(),color=gl.createTexture(),depth=gl.createTexture();
  // В единой сцене контур рисуется сразу в текстуру, видимую шейдеру арены.
  const outlined=stage?gl.createFramebuffer():null;
  gl.useProgram(edge);
  gl.uniform1i(gl.getUniformLocation(edge,'colors'),0);
  gl.uniform1i(gl.getUniformLocation(edge,'depths'),1);
  const boxes=gl.getUniformLocation(edge,'rects[0]');
  const frameSize=gl.getUniformLocation(edge,'frameSize');
  const edgeColor=gl.getUniformLocation(edge,'outline');
  const size=gl.getUniformLocation(shade,'size'),placement=gl.getUniformLocation(shade,'placement[0]');

  function texture(t,unit,internal,format,type,attachment){
   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
   for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
   gl.texImage2D(gl.TEXTURE_2D,0,internal,width,height,0,format,type,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,attachment,gl.TEXTURE_2D,t,0)
  }
  let width=0,height=0,scale=0,check=false;
  let boxW=0,boxH=0;
  function resize(rate,x,y){
   if(width===x&&height===y&&scale===rate)return;
   const old=width*height;
   scale=rate;width=x;height=y;
   if(!stage){
    if(sheet.width!==x)sheet.width=x;
    if(sheet.height!==y)sheet.height=y;
    if(gl.drawingBufferWidth!==x||gl.drawingBufferHeight!==y)throw Error('size')
   }else{
    gl.bindFramebuffer(gl.FRAMEBUFFER,outlined);
    texture(stage.outline,3,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.COLOR_ATTACHMENT0);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('outline-fbo');
    stage.resizeModels(x,y)
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   texture(color,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.COLOR_ATTACHMENT0);
   texture(depth,1,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.DEPTH_ATTACHMENT);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer');
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.useProgram(edge);
   boxW=boxH=0;
   // Canvas 2D получает уже умноженный на альфу цвет контура.
   const alpha=Math.round(199*rate/3)/255;
   gl.uniform4f(edgeColor,9*alpha/255,24*alpha/255,45*alpha/255,alpha);
   if(gl.getError()!==gl.NO_ERROR)throw Error('allocation');
   check=true;
   Rink.main.perf?.bufferEvent('atlas',old,x*y,x,y)
  }
  const arrange=makeLayout(resize);
  const rigOffsets=new Float32Array(capacity*2);
  function submit(rate){
   if(!count&&!rig?.parts)return;
   const {sorted,rects,grouped,offsets,viewportW,viewportH}=arrange(rate);
   if(!sorted.length)return;
   if(count)upload();
   gl.useProgram(shade);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
   gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform2fv(placement,offsets);
   if(!count)gl.viewport(0,0,viewportW,viewportH);
   else if(grouped){
    gl.viewport(0,0,viewportW,viewportH);gl.uniform2f(size,viewportW,viewportH);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0)
   }else{
    gl.uniform2f(size,152*scale,166*scale);
    for(const t of sorted){
     gl.viewport(t.vx,t.vy,152*scale,166*scale);
     gl.drawElements(gl.TRIANGLES,t.length,gl.UNSIGNED_SHORT,t.offset*2)
    }
    gl.viewport(0,0,viewportW,viewportH)
   }
   gl.bindVertexArray(null);
   if(rig?.parts){
    for(const t of sorted){
     rigOffsets[2*t.slot]=t.vx;rigOffsets[2*t.slot+1]=viewportH-t.vy-166*scale
    }
    rig.draw(rigOffsets,viewportW,viewportH,stats)
   }
   gl.disable(gl.DEPTH_TEST);
   gl.bindFramebuffer(gl.FRAMEBUFFER,outlined);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(edge);
   if(boxW!==viewportW||boxH!==viewportH){
    boxW=viewportW;boxH=viewportH;gl.uniform2f(frameSize,boxW,boxH)
   }
   gl.uniform4iv(boxes,rects,0,sorted.length*8);
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,sorted.length);
   if(stage)gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   stats.grouped=grouped;stats.drawCalls=stats.rigCalls+(!count?1:grouped?2:sorted.length+1);stats.atlasPixels=width*height;
   stats.fullPixels=152*166*columns*rows*scale*scale;
   stats.uploadBytes=4*used+2*count+stats.rigBytes;
   // Не вызываем синхронный getError на каждом 120-м кадре матча.
   if(check){check=false;if(gl.getError()!==gl.NO_ERROR)throw Error('draw')}
  }
  let cached;
  return {submit,models:()=>cached??=Rink.createRig(gl,program,shadeSource)}
 }
 function start(body){
  if(tiles.size>=capacity)throw Error('too-many-players');
  batch=pool[tiles.size]||={};
  batch.slot=tiles.size;batch.tag=batch.slot<<24;
  batch.offset=count;batch.length=0;batch.visible=false;
  batch.l=batch.t=Infinity;batch.b=batch.r=-Infinity;
  batch.rigid=false;
  tiles.set(body,batch);rig?.start(batch)
 }
 function end(){batch.length=count-batch.offset}
 function prepare(f,roster=s,referee=null){
  bitmapFrame=useBitmap&&!direct&&Rink.main.deviceTest?.current?.transfer!=='direct';
  release();stats.transfer='none';stats.grouped=false;stats.transferMs=0;
  ready=false;stats.path='cpu';stats.models=stats.triangles=stats.webglModels=stats.compactModels=0;
  stats.drawCalls=stats.atlasPixels=stats.viewportPixels=stats.fullPixels=stats.rectPixels=stats.uploadBytes=0;
  stats.geometryMs=stats.submitMs=0;
  stats.batches=stats.templates=stats.rigCalls=stats.rigBytes=stats.parts=stats.rigTriangles=stats.newTemplates=0;
  rig=null;
  stats.reason=enabled?failure:null;
  tiles.clear();count=used=0;
  const alt=selected==='webgpu'&&webgpu?.ready()&&preferRig&&!Rink.main.deviceTest;
  const stage=Rink.stadium?.active;
  const shared=stage&&stage.method!=='arena';
  if(!enabled||(!shared&&!alt&&(failure||lost))||(!f.iceShow&&v.screen!=='play'))return;
  let target;
  const probe=Rink.main.perf||Rink.main.compare?.probe,begin=probe?.measuring?performance.now():0;
  try{
   if(shared){
    target=stage.device??=init(stage);
    if(stage.gl.isContextLost())throw Error('context-lost');
    stats.reason=null;activeSheet=null;
    if(preferRig&&!rigError)rig=target.models()
   }else if(alt){activeSheet=webgpu.canvas;rig=webgpu.rig;stats.reason=null}
   else{
    if(!device)device=init();
    if(context.isContextLost())throw Error('context-lost');
    activeSheet=sheet;
    target=device;
    if(preferRig&&!rigError&&!Rink.main.deviceTest&&Rink.createRig)rig=device.models()
   }
   rig?.reset(f,Rink.quality.scale(f));
   collecting=true;
   for(const m of roster.men)Rink.actors.draw(m,true);
   for(const m of roster.keepers)Rink.actors.draw(m,true);
   if(referee)Rink.actors.draw(referee,true);
   collecting=false;
   const built=probe?.measuring?performance.now():0;
   const timer=!alt&&probe?.beginGpu?.(shared?stage.gl:context);
   try{
    if(alt)webgpu.submit(Rink.quality.scale(f),vertices,used,indices,count,stats);
    else target.submit(Rink.quality.scale(f))
   }finally{if(timer)probe.endGpu()}
   if(probe?.measuring){stats.geometryMs=built-begin;stats.submitMs=performance.now()-built}
   ready=true;stats.path=alt?'webgpu':'webgl2';stats.triangles=count/3+stats.rigTriangles
  }catch(error){
   if(shared)throw error;
   if(alt){
    fallback(error.message);rig=null;collecting=false;
    return prepare(f,roster,referee)
   }
   if(preferRig&&!rigError&&device&&Rink.createRig&&!context.isContextLost()){
    rigError=error.message||'rig';rig=null;collecting=false;
    context.bindVertexArray(null);context.disable(context.CULL_FACE);
    context.bindFramebuffer(context.FRAMEBUFFER,null);context.disable(context.DEPTH_TEST);
    context.getError();return prepare(f,roster,referee)
   }
   failure=stats.reason=['unavailable','shader','program','size','framebuffer','allocation','draw','context-lost','index-limit','vertex-limit','too-many-players'].includes(error.message)?error.message:'setup';
   tiles.clear();ready=false;stats.compactModels=0
  }finally{
   collecting=false;
   if(probe?.measuring)probe.models+=performance.now()-begin
  }
 }
 function paint(body,c){
  if(!ready)return false;
  const t=tiles.get(body);
  if(!t)return false;
  if(t.visible){
   const rate=t.scale;
   // Передача по требованию после подготовки льда, один снимок на весь кадр.
   if(bitmapFrame&&useBitmap&&!bitmap){
    const measuring=(Rink.main.perf||Rink.main.compare?.probe)?.measuring,started=measuring?performance.now():0;
    try{bitmap=activeSheet.transferToImageBitmap()}
    catch{useBitmap=false}
    if(measuring)stats.transferMs=performance.now()-started
   }
   if(stats.transfer==='none')stats.transfer=bitmap?'bitmap':'direct';
   c.drawImage(bitmap||activeSheet,t.x,t.sy,t.w,t.h,t.left/rate-76,t.top/rate-91,t.w/rate,t.h/rate)
  }
  stats.webglModels++;return true
 }
 function paintStage(body,pt,zoom,opacity){
  if(!ready)throw Error('atlas');
  const t=tiles.get(body);if(!t?.visible)return;
  const stage=Rink.stadium.active;
  if(stats.transfer==='none'){
   if(stage.method==='arena'){
    const measuring=(Rink.main.perf||Rink.main.compare?.probe)?.measuring;
    const start=measuring?performance.now():0;
    stage.upload(activeSheet);stats.transfer='atlas';
    if(measuring)stats.transferMs=performance.now()-start
   }
   else stats.transfer='shared'
  }
  stage.model(t,pt,zoom,opacity);stats.webglModels++
 }
 return {get id(){return selected},prepare,release,preferBitmap,stats,triangle,start,end,paint,paintStage,get collecting(){return collecting},
  requestGPU,select,get gpuError(){return gpuError},get gpuLevel(){return webgpu?.level},get canBitmap(){return useBitmap},
  get rig(){return rig},get rigError(){return rigError},get preferRig(){return preferRig},
  setRig(value){preferRig=!!value;if(!preferRig)selected='webgl2';Rink.main.clearFrameStats?.();v.redraw=true},
  toggle(){enabled=!enabled;ready=false;if(enabled&&!lost)failure=null;Rink.main.perf?.graphicsChanged()},
  get enabled(){return enabled},
  get label(){return !enabled?'CPU · 05.06d.1':failure&&selected==='webgl2'?'CPU · WebGL 2 недоступен':
   (selected==='webgpu'?'WebGPU':'WebGL 2')+(stats.transfer==='shared'?' · FBO':stats.transfer==='atlas'?' · Atlas':useBitmap&&!direct?' · Bitmap':' · Direct')+
   (rigError&&selected==='webgl2'?' · JS ('+rigError+')':preferRig&&!Rink.main.deviceTest?' · GPU':' · JS')}}
})();
