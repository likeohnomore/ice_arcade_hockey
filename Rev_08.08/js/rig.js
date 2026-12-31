// Rev 08.01. Одна локальная сетка на профиль детали, общая для разных поз и форм.
// На кадр передаём положение суставов, базис и материалы. Номера, плоские нашивки
// и детали с переменным силуэтом могут использовать прежний поток треугольников.
'use strict';
Rink.createRig=function(gl,program,fragment,alternate){
 const width=256,height=128,data=new Float32Array(width*height*4);
 const projection=new Float32Array(13*4);
 const catalog=[],bySize=new Map(),seams=new Map();
 const counts=new Int32Array(96),offset=new Int32Array(96),instances=new Int32Array(96),spans=new Int32Array(192);
 let vCount=0,iCount=0;
 let frame,rate,tile,extra,parts,triangles,bytes,created;
 const backend=alternate||webGL();
 function webGL(){
 const multi=gl.getExtension('WEBGL_multi_draw');
 const vertex=`#version 300 es
 ${multi?'#extension GL_ANGLE_multi_draw : require':''}
 precision highp float;
 precision highp int;
 precision highp sampler2D;
 layout(location=0) in vec4 shape;
 layout(location=1) in vec4 normalRow;
 uniform sampler2D poses;
 ${multi?'uniform ivec2 spans[96];':'uniform ivec2 span;'}
 uniform vec4 projection[13];
 uniform vec2 placement[13];
 uniform vec2 size;
 uniform vec4 camera;
 uniform float rate;
 out float lum;
 flat out vec3 rgb;
 flat out vec2 corner;
 vec4 readPose(int i){return texelFetch(poses,ivec2(i&255,i>>8),0);}
 void main(){
   ivec2 blockInfo=${multi?'spans[gl_DrawID]':'span'};
   int i=blockInfo.x+gl_InstanceID*blockInfo.y;
   vec4 a=readPose(i),u=readPose(i+1),v=readPose(i+2),k=readPose(i+3);
   int slot=int(a.w);
   vec4 mat=readPose(i+4+int(normalRow.z));
   int sector=int(normalRow.w);
   float seam=0.;
   if(mat.y>0.)seam=readPose(int(mat.y)+(sector>>2))[sector&3];
   uint ink=uint(mat.x);
   float slope=clamp(shape.w/k.w,-2.,2.);
   vec3 N=(u.xyz*normalRow.x+v.xyz*normalRow.y+k.xyz*slope)*inversesqrt(1.+slope*slope);
   vec3 p=a.xyz+(u.xyz*shape.x+v.xyz*shape.y)*v.w+k.xyz*(shape.z*k.w+seam);
   vec2 xy=mat2(camera.x,camera.y,-camera.y,camera.x)*p.xy;
   vec2 nv=mat2(camera.x,camera.y,-camera.y,camera.x)*N.xy;
   vec3 lit=vec3(nv,N.z);
   float key=dot(lit,vec3(-.51,.35,.782)),rim=dot(lit,vec3(.66,-.56,.5));
   float s=max(0.,dot(lit,vec3(-.31,.61,.73)));s*=s;s*=s;s*=s;s*=s;
   lum=.59+.51*max(0.,key)+.19*max(0.,rim)+.16*min(0.,key)+u.w*s;
   rgb=vec3(float(ink>>16u),float((ink>>8u)&255u),float(ink&255u));
   vec4 q=projection[slot];
   float d=xy.y*camera.w+p.z*camera.z;
   vec2 local=vec2(76.,91.)+(vec2(xy.x,xy.y*camera.z-p.z*camera.w)+q.xy*d)/max(.16,1.-q.z*d);
   vec2 uv=(local*rate+.5+placement[slot])/size;
   corner=vec2(placement[slot].x,size.y-placement[slot].y-166.*rate);
   gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),d/512.,1.);
 }`;
 // Материал хранится отдельно от локальных координат. Имя клуба в ключ не входит.
 const clip=fragment.replace('void main(){',`flat in vec2 corner;
 uniform float rate;
 void main(){
   vec2 p=gl_FragCoord.xy-corner;
   if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,vec2(152.,166.)*rate)))discard;`);
 const shader=program(vertex,clip),locations={};
 for(const k of ['poses',multi?'spans[0]':'span','projection[0]','placement[0]','size','camera','rate'])
  locations[k]=gl.getUniformLocation(shader,k);
 const texture=gl.createTexture();
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,width,height);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.useProgram(shader);gl.uniform1i(locations.poses,2);
 if(gl.getError()!==gl.NO_ERROR)throw Error('rig-texture');
 const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
 gl.bufferData(gl.ARRAY_BUFFER,65536*32,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,196608*2,gl.STATIC_DRAW);
 for(let i=0;i<2;i++){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16)
 }
 gl.bindVertexArray(null);

  function cacheMesh(vertexOffset,indexOffset,verts,inds){
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
   gl.bufferSubData(gl.ARRAY_BUFFER,vertexOffset,verts);
   gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,indexOffset,inds);
   gl.bindVertexArray(null)
  }
  function submit({lines,batches,offsets,widthPx,heightPx}){
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,lines,gl.RGBA,gl.FLOAT,data);
  gl.useProgram(shader);gl.uniform4fv(locations['projection[0]'],projection);
  gl.uniform2fv(locations['placement[0]'],offsets);
  gl.uniform4f(locations.camera,frame.cosY,frame.sinY,frame.Y,frame.Z);
  gl.uniform2f(locations.size,widthPx,heightPx);gl.uniform1f(locations.rate,rate);
  gl.enable(gl.CULL_FACE);gl.bindVertexArray(vao);
  let calls=0;
  try{
   if(multi){
    gl.uniform2iv(locations['spans[0]'],spans,0,2*batches);
    multi.multiDrawElementsInstancedWEBGL(gl.TRIANGLES,counts,0,gl.UNSIGNED_SHORT,offset,0,instances,0,batches);
    calls=1
   }else for(let i=0;i<batches;i++){
    gl.uniform2i(locations.span,spans[2*i],spans[2*i+1]);
    gl.drawElementsInstanced(gl.TRIANGLES,counts[i],gl.UNSIGNED_SHORT,offset[i],instances[i]);calls++
   }
  }finally{gl.disable(gl.CULL_FACE);gl.bindVertexArray(null)}
  if(created&&gl.getError()!==gl.NO_ERROR)throw Error('rig-draw');
  return calls
  }
  return {cacheMesh,submit}
 }

 function build(rows,n){
  const vertices=[],indices=[],levels=rows.length,profile=[];
  for(const row of rows)profile.push(row[0],row[1],row[2]);
  function point(j,i,material){
   const row=rows[j],before=rows[j-1]||row,after=rows[j+1]||row;
   const phi=i*2*Math.PI/n,c=Math.cos(phi),s=Math.sin(phi);
   const slope=(before[1]-after[1])/(after[0]-before[0]||1);
   const idx=vertices.length/8;
   vertices.push(c*row[1],s*row[2],row[0],slope,c,s,material,i);
   return idx
  }
  function cover(j,material){
   const first=vertices.length/8;
   for(let i=0;i<n;i++)point(j,i,material);
   for(let i=2;i<n;i++)indices.push(first,first+i-1,first+i,first,first+i,first+i-1)
  }
  // Передняя сторона боковой стенки соответствует det <= 0 в координатах холста.
  cover(0,0);
  for(let j=0;j<levels-1;j++){
   const start=vertices.length/8;
   for(let i=0;i<n;i++){
    point(j,i,2*j);point(j+1,i,2*j+1)
   }
   for(let i=0;i<n;i++){
    const a=start+2*i,b=start+2*((i+1)%n);
    indices.push(a,b,a+1,b,b+1,a+1)
   }
  }
  cover(levels-1,2*levels-3);
  if(vCount+vertices.length/8>65536||iCount+indices.length>196608)throw Error('rig-capacity');
  backend.cacheMesh(vCount*32,iCount*2,new Float32Array(vertices),Uint16Array.from(indices,i=>i+vCount));
  const stride=4+2*(levels-1);
  const item={offset:iCount*2,count:indices.length,profile,stride,used:0,poses:new Float32Array(stride*4*16)};
  vCount+=vertices.length/8;iCount+=indices.length;
  catalog.push(item);created++;return item
 }
 function shape(rows,n){
  const code=n*64+rows.length;
  let bucket=bySize.get(code);
  if(!bucket){bucket=[];bySize.set(code,bucket)}
  next:for(const part of bucket){
   const p=part.profile;
   for(let j=0;j<rows.length;j++){
    const r=rows[j],i=3*j;
    if(r[0]!==p[i]||r[1]!==p[i+1]||r[2]!==p[i+2])continue next
   }
   return part
  }
  // Никогда не накапливаем сетки непрерывных деформаций (подол, трофей).
  if(bucket.length>=24||catalog.length>=96)return null;
  const item=build(rows,n);bucket.push(item);return item
 }
 function seam(row){
  if(!row)return 0;
  let at=seams.get(row);
  if(at)return at;
  at=extra;
  for(let i=0;i<row.length;i++)data[at*4+i]=row[i]||0;
  extra+=Math.ceil(row.length/4);seams.set(row,at);return at
 }
 function reset(f,r){
  frame=f;rate=r;seams.clear();extra=1;parts=triangles=bytes=created=0;
  for(const p of catalog)p.used=0
 }
 function start(t){
  tile=t;
  const i=t.slot*4;
  projection[i]=frame.qx;projection[i+1]=frame.qy;projection[i+2]=frame.qz
 }
 // Граница шара вокруг сечения с учётом перспективы. Лишний край прозрачен.
 function bound(x,y,z,r){
  const u=x*frame.cosY-y*frame.sinY,v=x*frame.sinY+y*frame.cosY;
  const d=v*frame.Z+z*frame.Y,den=Math.max(.16,1-frame.qz*d);
  const px=(u+frame.qx*d)/den,py=(v*frame.Y-z*frame.Z+frame.qy*d)/den;
  const q=r/Math.max(.16,den-frame.qz*r);
  const dx=frame.qx+px*frame.qz,dy=frame.qy+py*frame.qz;
  const w=q*Math.sqrt(1+dx*dx),h=q*Math.sqrt(1+dy*dy);
  tile.l=Math.min(tile.l,(76+px-w)*rate);tile.r=Math.max(tile.r,(76+px+w)*rate);
  tile.t=Math.min(tile.t,(91+py-h)*rate);tile.b=Math.max(tile.b,(91+py+h)*rate)
 }
 const unitTube=[[0,1,1],[1,1,1]];
 function form(a,k,len,u,w,rows,n,gloss,tube=false){
  if(frame.clipLocal<100||n>=20||(!tube&&rows.some(r=>r[5])))return false;
  const item=shape(tube?unitTube:rows,n);
  if(!item)return false;
  const block=item.stride*4;
  if((item.used+1)*block>item.poses.length){
   const next=new Float32Array(item.poses.length*2);next.set(item.poses);item.poses=next
  }
  const b=item.poses;
  let i=item.used++*block;
  b[i++]=a[0];b[i++]=a[1];b[i++]=a[2];b[i++]=tile.slot;
  b[i++]=u[0];b[i++]=u[1];b[i++]=u[2];b[i++]=gloss;
  b[i++]=w[0];b[i++]=w[1];b[i++]=w[2];b[i++]=tube?rows[0][1]:1;
  b[i++]=k[0];b[i++]=k[1];b[i++]=k[2];b[i++]=len;
  for(let j=0;j<rows.length;j++){
   const row=rows[j],d=row[0]*len,offset=seam(row[4]);
   let pad=0;
   if(offset)for(const h of row[4])pad=Math.max(pad,Math.abs(h));
   bound(a[0]+k[0]*d,a[1]+k[1]*d,a[2]+k[2]*d,Math.max(row[1],row[2])+pad);
   if(j){b[i]=rows[j-1][3];b[i+1]=offset;i+=4}
   if(j<rows.length-1){b[i]=row[3];b[i+1]=offset;i+=4}
  }
  tile.rigid=true;parts++;triangles+=item.count/3;return true
 }
 function draw(offsets,widthPx,heightPx,stats){
  let end=extra,batches=0;
  for(const p of catalog)if(p.used){
   counts[batches]=p.count;instances[batches]=p.used;offset[batches]=p.offset;
   spans[2*batches]=end;spans[2*batches+1]=p.stride;batches++;
   const base=end;
   end+=p.used*p.stride;
   if(end>width*height)throw Error('rig-overflow');
   data.set(p.poses.subarray(0,p.used*p.stride*4),base*4)
  }
  const lines=Math.ceil(end/width);
  bytes=lines*width*16;
  const calls=backend.submit({data,projection,frame,rate,counts,offset,instances,spans,lines,batches,offsets,widthPx,heightPx});
  Object.assign(stats,{parts,rigBytes:bytes,rigCalls:calls,batches,templates:catalog.length,newTemplates:created,rigTriangles:triangles})
 }
 return {reset,start,form,draw,get parts(){return parts}}
};
