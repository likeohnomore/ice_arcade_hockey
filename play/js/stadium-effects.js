// 08.07. Эффекты читают готовое состояние. Очередь следов принадлежит матчу,
// а кольцо WebGL содержит только их копию для отрисовки.
'use strict';
Rink.createIceFX=({gl,program,geometry,use,quads,lines,ring,oval,stats,optics})=>{
 const {state:s,view:v,scene,quality,geo:{FT}}=Rink;
 const capacity=540,stride=6;
 const tube=program(`
  layout(location=0) in vec4 ends;
  layout(location=1) in vec2 life;
  uniform vec4 clock;
  out float alpha;
  void main(){
   vec4 p=project(vec3(ends.xy,0.)),q=project(vec3(ends.zw,0.));
   float age=max(0.,life.x-clock.x);
   float weight=age*(life.y>1.?.069:.035);
   alpha=clock.w>.5?floor(weight*64.+.5)/64.:weight;
   if(mod(float(gl_InstanceID)-clock.y+540.,540.)>=clock.z||min(p.w,q.w)<.2||alpha<=0.){
    gl_Position=vec4(3.,3.,0.,1.);return;
   }
   vec2 d=(q.xy/q.w-p.xy/p.w)*size();
   vec2 normal=vec2(-d.y,d.x)/max(.0001,length(d));
   vec2 uv=corner();
   gl_Position=vec4(mix(p.xy/p.w,q.xy/q.w,uv.x)+normal*((uv.y*2.-1.)*life.y)/size(),0.,1.);
  }`,`in float alpha;
   void main(){paint=pm(vec4(38./255.,70./255.,103./255.,alpha));}`);
 const buffer=geometry(capacity*stride,[4,2],true,true);
 const staging=new Float32Array(stride*capacity);
 let next=0,allocated=0,match=null,tail=null,expiry=0;
 function marks(){
  const a=s.marks;
  if(quality.economy||!a.length||scene.finish==='clean'||scene.finish==='scratches'||scene.arenaMode==='plain'){
   tail=null;return
  }
  // Никакой связи с реальным временем кадра: на паузе и при свистке
  // возраст совпадает с таймером самой симуляции.
  let previous=match===a&&tail?a.lastIndexOf(tail):-1;
  if(previous<0){match=a;allocated=next=0}
  const time=previous>=0?expiry-tail.life:0;
  const first=Math.max(previous+1,a.length-capacity);
  const added=a.length-first,begin=next;
  for(let i=first;i<a.length;i++){
   const m=a[i],j=next*stride;
   staging[j]=m.x/FT;staging[j+1]=m.y/FT;
   staging[j+2]=(m.x-m.vx)/FT;staging[j+3]=(m.y-m.vy)/FT;
   expiry=time+m.life;staging[j+4]=expiry;staging[j+5]=m.cut?2:1;
   next=(next+1)%capacity
  }
  tail=a[a.length-1];allocated=Math.min(capacity,allocated+added);
  const n=Math.min(a.length,capacity);
  const u=use(tube,buffer);
  if(added){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer.buffer);
   const length=Math.min(added,capacity-begin);
   gl.bufferSubData(gl.ARRAY_BUFFER,begin*stride*4,staging,begin*stride,length*stride);
   if(added>length)gl.bufferSubData(gl.ARRAY_BUFFER,0,staging,0,(added-length)*stride)
  }
  gl.uniform4f(u.clock,time,(next+capacity-n)%capacity,n,+(scene.finish==='fast'));
  quads(allocated);
  stats.tracks=n;stats.added=added;stats.trackBytes=added*stride*4
 }
 const flakes=program(`
  layout(location=0) in vec2 pos;
  out vec2 local;
  void main(){
   vec4 p=project(vec3(pos,.1));local=2.*corner()-1.;
   gl_Position=vec4(p.xy+local*4.*p.w/size(),p.z,p.w);
  }`,`in vec2 local;
   void main(){float a=1.-smoothstep(.72,1.08,length(local));paint=vec4(.75*a);}`);
 // Порции снега могут быть добавлены одновременно несколькими коньками.
 const dust=new Float32Array(2*128),snowBuffer=geometry(dust.length,[2],true,true);
 function snow(){
  if(!s.dust.length)return;
  use(flakes,snowBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,snowBuffer.buffer);
  for(let first=0;first<s.dust.length;first+=128){
   const n=Math.min(128,s.dust.length-first);
   for(let j=0;j<n;j++){
    const a=Rink.motion.at(s.dust[first+j]);dust[j*2]=a.x/FT;dust[j*2+1]=a.y/FT
   }
   gl.bufferSubData(gl.ARRAY_BUFFER,0,dust,0,2*n);quads(n);stats.dust+=n
  }
 }
 const tailData=new Float32Array(11*16),trailBuffer=geometry(tailData.length,[3,3,4,1],true,true);
 function show(n){
  use(lines,trailBuffer);gl.bindBuffer(gl.ARRAY_BUFFER,trailBuffer.buffer);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,tailData,0,11*n);quads(n)
 }
 function trail(p,disc){
  const rgb=p.bounce?[188,81,13]:p.z?[207,112,4]:[20,40,60];
  const opacity=p.bounce?.72*Rink.clamp(1-(s.age-p.bounce.at)/.155,0,1):.44;
  const a=p.trail,n=a.length,first=Math.max(0,n-16);
  for(let j=first;j<n;j++){
   const x=a[j],y=a[j+1]||disc,i=(j-first)*11;
   tailData[i]=x.x/FT;tailData[i+1]=x.y/FT;tailData[i+2]=(x.z||0)/FT;
   tailData[i+3]=y.x/FT;tailData[i+4]=y.y/FT;tailData[i+5]=(y.z||0)/FT;
   tailData[i+6]=rgb[0]/255;tailData[i+7]=rgb[1]/255;tailData[i+8]=rgb[2]/255;
   tailData[i+9]=(j+1)*opacity/n;tailData[i+10]=p.bounce?-3.5:-2.4
  }
  if(n>first)show(n-first)
 }
 const showRing=p=>optics().markerMode==='always'||(optics().markerMode==='loose'&&p.state==='loose');
 function height(p){
  if(!showRing(p))return;
  tailData.set([p.x,p.y,0,p.x,p.y,p.z,1,.62,.106,.65,-1.6]);show(1)
 }
 const arrow=program(`uniform vec2 point;out vec2 q;
   void main(){q=corner()*2.-1.;gl_Position=vec4(screen(point+q*vec2(9.,6.)),0.,1.);}`,
   `uniform vec3 tint;in vec2 q;
   void main(){
    float d=max(abs(q.x)*9.+q.y*4.-3.25,-q.y*6.-4.);
    if(d>1.35)discard;
    paint=vec4(mix(tint,vec3(.02,.086,.15),smoothstep(-.4,.15,d)),1.);
   }`);
 function marker(p){
  if(!showRing(p))return;
  const base=scene.project(p.x,p.y),q=scene.project(p.x,p.y,p.z);
  if(base.clipped||q.clipped)return;
  const shot=p.state==='shot',radius=Rink.geo.puckR/FT*optics().k*q.sp;
  ring(p.x,p.y,.68,'#051626',4.2,shot?'#ff9e1b33':'#00ecd129');
  ring(p.x,p.y,.68,shot?'#ff9e1b':'#00ecd1',2.1,null);
  if(p.inHand)return;
  if(p.z>.16){
   const r=Math.max(4.4,radius+2.6);oval(q.sx,q.sy,r,r,'#ffae27',2.2,null)
  }
  const u=use(arrow);gl.uniform2f(u.point,q.sx,q.sy-Math.max(10,radius*2.4)-6);
  gl.uniform3f(u.tint,...(shot?[1,.62,.106]:[0,.925,.82]));quads()
 }
 return {marks,snow,marker,trail,height}
};
