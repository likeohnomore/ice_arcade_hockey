// 08.02. Экспериментальный вывод тех же моделей в тот же атлас.
// Не запрашиваем устройство без явного выбора WebGPU или запуска сравнения.
'use strict';
Rink.openWebGPU=async function(makeLayout,onFailure){
 if(!globalThis.isSecureContext||!navigator.gpu||typeof OffscreenCanvas!=='function')throw Error('no-api');
 const canvas=new OffscreenCanvas(1,1),ctx=canvas.getContext('webgpu');
 if(!ctx||!canvas.transferToImageBitmap)throw Error('no-canvas');
 const api=navigator.gpu;
 let adapter=await api.requestAdapter(),level='core';
 if(!adapter){adapter=await api.requestAdapter({featureLevel:'compatibility'});level='compatibility'}
 if(!adapter||adapter.info?.isFallbackAdapter)throw Error('no-hardware-adapter');
 const device=await adapter.requestDevice(),queue=device.queue,format=api.getPreferredCanvasFormat();
 let lost=false;
 function fail(reason){
  if(lost)return;
  lost=true;onFailure(reason)
 }
 device.lost.then(()=>fail('device-lost'));
 device.addEventListener('uncapturederror',event=>{
  console.warn('WebGPU:',event.error.message);fail('validation')
 });
 try{
 ctx.configure({device,format,alphaMode:'premultiplied'});
 // h[0] — атлас, масштаб и альфа контура, h[1] — камера.
 // Далее 13 смещений, 13 проекций, 13 прямоугольников, до 96 групп деталей.
 const source=`
 struct Globals { h: array<vec4f,137> }
 @group(0) @binding(0) var<uniform> g: Globals;
 @group(0) @binding(1) var poseTex: texture_2d<f32>;
 @group(0) @binding(2) var colors: texture_2d<f32>;
 @group(0) @binding(3) var depths: texture_depth_2d;
 struct V {
  @builtin(position) pos: vec4f,
  @location(0) lum: f32,
  @location(1) @interpolate(flat) rgb: vec3f,
  @location(2) @interpolate(flat) corner: vec2f
 }
 fn loadPose(i:u32)->vec4f {
  return textureLoad(poseTex,vec2i(vec2u(i&255u,i>>8u)),0);
 }
 fn vertex(slot:u32,p:vec3f,light:f32,ink:u32)->V {
  let corner=g.h[2u+slot].xy;
  let uv=(p.xy+vec2f(.5)+corner)/g.h[0].xy;
  let rgb=vec3f(f32((ink>>16u)&255u),f32((ink>>8u)&255u),f32(ink&255u));
  return V(vec4f(uv*vec2f(2.,-2.)+vec2f(-1.,1.),.5+p.z/1024.,1.),light,rgb,corner);
 }
 @vertex fn decal(@location(0) p:vec3f,@location(1) l:f32,@location(2) ink:u32)->V {
  return vertex(ink>>24u,p,l,ink);
 }
 @vertex fn joint(@location(0) shape:vec4f,@location(1) normalRow:vec4f,@builtin(instance_index) index:u32)->V {
  let range=g.h[41u+(index>>12u)].xy;
  let i=u32(range.x)+(index&4095u)*u32(range.y);
  let a=loadPose(i);let u=loadPose(i+1u);let v=loadPose(i+2u);let k=loadPose(i+3u);
  let slot=u32(a.w);let mat=loadPose(i+4u+u32(normalRow.z));
  let sector=u32(normalRow.w);
  var seam=0.;
  if(mat.y>0.){seam=loadPose(u32(mat.y)+(sector>>2u))[sector&3u];}
  let slope=clamp(shape.w/k.w,-2.,2.);
  let n=(u.xyz*normalRow.x+v.xyz*normalRow.y+k.xyz*slope)*inverseSqrt(1.+slope*slope);
  let p=a.xyz+(u.xyz*shape.x+v.xyz*shape.y)*v.w+k.xyz*(shape.z*k.w+seam);
  let cam=g.h[1];let rot=mat2x2f(cam.xy,vec2f(-cam.y,cam.x));
  let xy=rot*p.xy;let lit=vec3f(rot*n.xy,n.z);
  let key=dot(lit,vec3f(-.51,.35,.782));let rim=dot(lit,vec3f(.66,-.56,.5));
  var s=max(0.,dot(lit,vec3f(-.31,.61,.73)));s*=s;s*=s;s*=s;s*=s;
  let light=.59+.51*max(0.,key)+.19*max(0.,rim)+.16*min(0.,key)+u.w*s;
  let q=g.h[15u+slot];let d=xy.y*cam.w+p.z*cam.z;
  let local=vec2f(76.,91.)+(vec2f(xy.x,xy.y*cam.z-p.z*cam.w)+q.xy*d)/max(.16,1.-q.z*d);
  return vertex(slot,vec3f(local*g.h[0].z,d),light,u32(mat.x));
 }
 @fragment fn shade(inV:V)->@location(0) vec4f {
  let p=inV.pos.xy-inV.corner;
  if(any(p<vec2f(0.))||any(p>=vec2f(152.,166.)*g.h[0].z)){discard;}
  let c=inV.rgb*inV.lum+vec3f(max(0.,inV.lum-1.)*126.)+vec3f(0.,0.,max(0.,1.-inV.lum)*14.);
  return vec4f(floor(c)/255.,1.);
 }
 struct E { @builtin(position) pos:vec4f, @location(0) @interpolate(flat) corner:vec2f }
 @vertex fn quad(@builtin(vertex_index) n:u32,@builtin(instance_index) i:u32)->E {
  let box=g.h[28u+i];let corner=vec2f(f32(n&1u),f32(n>>1u));
  let uv=(box.xy+box.zw*corner)/g.h[0].xy;
  return E(vec4f(uv*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.),g.h[2u+i].xy);
 }
 fn depthAt(p:vec2i)->f32{
  if(any(p<vec2i(0))||any(p>=vec2i(g.h[0].xy))){return 0.;}
  return textureLoad(depths,p,0);
 }
 @fragment fn contour(e:E)->@location(0) vec4f {
  let p=vec2i(e.pos.xy);let q=vec2f(p)-e.corner;
  if(any(q<=vec2f(0.))||any(q>=vec2f(152.,166.)*g.h[0].z-vec2f(1.))){return vec4f(0.);}
  let d=depthAt(p);let left=depthAt(p-vec2i(1,0));let above=depthAt(p-vec2i(0,1));
  if(d==0.){
   let near=max(max(left,above),max(depthAt(p+vec2i(1,0)),depthAt(p+vec2i(0,1))));
   if(near>0.){return vec4f(9./255.,24./255.,45./255.,1.)*g.h[0].w;}
   return vec4f(0.);
  }
  var c=textureLoad(colors,p,0).rgb;
  if(max(left,above)>d+4./1024.){let n=floor(c*255.+vec3f(.5));c=(floor(n/4.)+floor(n/2.))/255.;}
  return vec4f(c,1.);
 }`;
 const module=device.createShaderModule({code:source,label:'Лёд · модели и контуры'});
 const attr=(shaderLocation,offset,format)=>({shaderLocation,offset,format});
 const surfaces={format:'depth24plus',depthWriteEnabled:true,depthCompare:'greater-equal'};
 const pipeline=(entryPoint,stride,attributes)=>device.createRenderPipelineAsync({
  layout:'auto',vertex:{module,entryPoint,buffers:[{arrayStride:stride,attributes}]},
  fragment:{module,entryPoint:'shade',targets:[{format:'rgba8unorm'}]},
  depthStencil:surfaces,primitive:{topology:'triangle-list',cullMode:entryPoint==='joint'?'back':'none'}
 });
 const [base,skin,edge]=await Promise.all([
  pipeline('decal',20,[attr(0,0,'float32x3'),attr(1,12,'float32'),attr(2,16,'uint32')]),
  pipeline('joint',32,[attr(0,0,'float32x4'),attr(1,16,'float32x4')]),
  device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'quad'},
   fragment:{module,entryPoint:'contour',targets:[{format}]},primitive:{topology:'triangle-strip'}})
 ]);
 if(lost)throw Error('pipeline');
 const B=GPUBufferUsage,T=GPUTextureUsage;
 const buf=(size,usage)=>device.createBuffer({size,usage:usage|B.COPY_DST});
 const vb=buf(65536*32,B.VERTEX),ib=buf(196608*2,B.INDEX);
 const flatVB=buf(65536*20,B.VERTEX),flatIB=buf(196608*2,B.INDEX);
 const info=new Float32Array(137*4),uniform=buf(info.byteLength,B.UNIFORM);
 const pose=device.createTexture({size:[256,128],format:'rgba32float',usage:T.COPY_DST|T.TEXTURE_BINDING});
 const group=(p,more=[])=>device.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uniform}},...more]});
 const simple=group(base),animated=group(skin,[{binding:1,resource:pose.createView()}]);
 let color,depth,edgeGroup,pass,slotCount;
 function resize(rate,w,h){
  if(canvas.width===w&&canvas.height===h&&color)return;
  canvas.width=w;canvas.height=h;
  color?.destroy();depth?.destroy();
  const build=format=>device.createTexture({format,size:[w,h],usage:T.TEXTURE_BINDING|T.RENDER_ATTACHMENT});
  color=build('rgba8unorm');depth=build('depth24plus');
  edgeGroup=group(edge,[{binding:2,resource:color.createView()},{binding:3,resource:depth.createView()}])
 }
 const arrange=makeLayout(resize);
 const rig=Rink.createRig(null,null,null,{
  cacheMesh(vo,io,vertices,indices){
   queue.writeBuffer(vb,vo,vertices);queue.writeBuffer(ib,io,indices)
  },
  submit({data,projection,frame,counts,offset,instances,spans,lines,batches}){
   queue.writeTexture({texture:pose},data,{bytesPerRow:4096},[256,lines]);
   info.set([frame.cosY,frame.sinY,frame.Y,frame.Z],4);
   info.set(projection,15*4);
   pass.setPipeline(skin);pass.setBindGroup(0,animated);pass.setVertexBuffer(0,vb);pass.setIndexBuffer(ib,'uint16');
   for(let j=0;j<batches;j++){
    info[164+4*j]=spans[2*j];info[165+4*j]=spans[2*j+1];
    if(instances[j]>4096)throw Error('instance-limit');
    pass.drawIndexed(counts[j],instances[j],offset[j]/2,0,j<<12)
   }
   return batches
  }
 });
 const clear=view=>({view,loadOp:'clear',storeOp:'store',clearValue:[0,0,0,0]});
 function submit(rate,vertices,used,indices,count,stats){
  if(lost)throw Error('device-lost');
  if(!count&&!rig.parts)return;
  const {sorted,width,height}=arrange(rate);
  if(!sorted.length)return;
  info.set([width,height,rate,Math.round(199*rate/3)/255]);
  // WebGPU uses top-left framebuffer coordinates. Reuse the WebGL shelf layout.
  info.fill(0,4*28,4*41);slotCount=0;
  for(const t of sorted){
   const i=t.slot*4;
   info[8+i]=t.vx;info[9+i]=height-t.vy-166*rate;
   info[112+i]=t.x;info[113+i]=t.sy;info[114+i]=t.w;info[115+i]=t.h;
   slotCount=Math.max(slotCount,t.slot+1)
  }
  const encoder=device.createCommandEncoder();
  pass=encoder.beginRenderPass({colorAttachments:[clear(color.createView())],depthStencilAttachment:{
   view:depth.createView(),depthLoadOp:'clear',depthClearValue:0,depthStoreOp:'store'
  }});
  if(count){
   queue.writeBuffer(flatVB,0,vertices,0,used);
   queue.writeBuffer(flatIB,0,indices,0,(count+1)&~1);
   pass.setPipeline(base);pass.setBindGroup(0,simple);
   pass.setVertexBuffer(0,flatVB);pass.setIndexBuffer(flatIB,'uint16');pass.drawIndexed(count)
  }
  if(rig.parts)rig.draw(null,width,height,stats);
  pass.end();
  queue.writeBuffer(uniform,0,info);
  const borders=encoder.beginRenderPass({colorAttachments:[clear(ctx.getCurrentTexture().createView())]});
  borders.setPipeline(edge);borders.setBindGroup(0,edgeGroup);borders.draw(4,slotCount);borders.end();
  queue.submit([encoder.finish()]);
  stats.grouped=true;stats.drawCalls=stats.rigCalls+1+(count?1:0);
  stats.atlasPixels=width*height;stats.fullPixels=152*166*16*rate*rate;
  stats.uploadBytes=4*used+2*((count+1)&~1)+stats.rigBytes
 }
 return {level,canvas,rig,submit,ready:()=>!lost,close:()=>device.destroy()}
 }catch(e){lost=true;device.destroy();throw e}
};
