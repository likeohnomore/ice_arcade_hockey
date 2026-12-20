// Ортографическая проекция объёмных фигур. Общий буфер глубины для деталей одного игрока.
// Модель локальна относительно коньков, ось Z направлена от льда вверх.
'use strict';
Rink.mesh=(()=>{
 const {clamp}=Rink;
 const {sqrt,cos,sin,abs,min,max,round}=Math;
 const Y=.58,Z=Math.sqrt(1-Y*Y),up=[0,0,1];
 const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const length=a=>sqrt(dot(a,a));
 const unit=a=>mul(a,1/(length(a)||1));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const dir=a=>[cos(a),sin(a),0],right=a=>[-sin(a),cos(a),0];
 const at=(a,b,t)=>add(a,sub(b,a),t);
 function joint(a,b,l1,l2,pole){
  const u=unit(sub(b,a)),d=length(sub(b,a))||1;
  const along=clamp((l1*l1-l2*l2+d*d)/(2*d),0,d);
  const reach=sqrt(max(0,l1*l1-along*along));
  return add(add(a,u,along),unit(add(pole,u,-dot(u,pole))),reach)
 }
 const canv=document.createElement('canvas'),ctx=canv.getContext('2d');
 let W,H,scale,frame,pixel,depth,top,left,rightEdge,bottom;
 const points=Array.from({length:64},()=>new Float32Array(4));
 const circles={};
 function begin(zoom){
  const rate=zoom>1.8?3:2;
  if(scale!==rate){
   scale=rate;W=canv.width=152*scale;H=canv.height=166*scale;
   frame=ctx.createImageData(W,H);pixel=new Uint32Array(frame.data.buffer);
   depth=new Float32Array(W*H)
  }
  pixel.fill(0);depth.fill(-1000);left=W;rightEdge=0;top=H;bottom=0
 }
 function finish(c,x,y){
  if(bottom<top)return;
  // Тонкая кромка по силуэту и контактная тень под выступающими деталями.
  const lo=max(1,left-1),hi=min(W-2,rightEdge+1),t=max(1,top-1),b=min(H-2,bottom+1);
  for(let yy=t;yy<=b;yy++){
   for(let j=yy*W+lo,end=yy*W+hi;j<=end;j++){
    const z=depth[j];
    if(z===-1000){
     if(depth[j-1]>-999||depth[j+1]>-999||depth[j-W]>-999||depth[j+W]>-999)pixel[j]=0xc72d1809;
    }else if(depth[j-W]>z+4||depth[j-1]>z+4){
     const n=pixel[j];pixel[j]=0xff000000|((n&0xfcfcfc)>>>2)+((n&0xfefefe)>>>1)
    }
   }
  }
  const w=hi-lo+1,h=b-t+1;
  ctx.putImageData(frame,0,0,lo-3,t-3,w+6,h+6);
  c.drawImage(canv,lo,t,w,h,x-76+lo/scale,y-91+t/scale,w/scale,h/scale)
 }
 function vertex(out,x,y,z,lum){
  out[0]=(76+x)*scale;out[1]=(91+y*Y-z*Z)*scale;
  out[2]=y*Z+z*Y;out[3]=lum
 }
 function tri(a,b,c,col,solid=false){
  const x=a[0],y=a[1],u=b[0]-x,v=b[1]-y,f=c[0]-x,g=c[1]-y;
  const det=u*g-v*f;
  if((solid&&det>0)||abs(det)<.001)return;
  const lx=max(1,Math.ceil(min(x,b[0],c[0]))),rx=min(W-2,Math.floor(max(x,b[0],c[0])));
  const ty=max(1,Math.ceil(min(y,b[1],c[1]))),by=min(H-2,Math.floor(max(y,b[1],c[1])));
  if(lx>rx||ty>by)return;
  left=min(lx,left);rightEdge=max(rx,rightEdge);top=min(top,ty);bottom=max(bottom,by);
  const ax=g/det,ay=-f/det,bx=-v/det,byy=u/det;
  const dz=b[2]-a[2],ez=c[2]-a[2],dl=b[3]-a[3],el=c[3]-a[3];
  const r=col>>16&255,gr=col>>8&255,bl=col&255;
  for(let j=ty;j<=by;j++){
   let sa=(lx-x)*ax+(j-y)*ay,sb=(lx-x)*bx+(j-y)*byy;
   let index=j*W+lx;
   for(let i=lx;i<=rx;i++,index++,sa+=ax,sb+=bx){
    if(sa<-.0002||sb<-.0002||sa+sb>1.0002)continue;
    const z=a[2]+sa*dz+sb*ez;
    if(z<depth[index])continue;
    depth[index]=z;
    const l=a[3]+sa*dl+sb*el;
    const shine=l>1?(l-1)*126:0;
    pixel[index]=0xff000000|min(255,r*l+shine)|(min(255,gr*l+shine)<<8)|(min(255,bl*l+shine+(1-min(1,l))*14)<<16)
   }
  }
 }
 function flat(p,q,r,s,color){
  vertex(points[0],...p,1);vertex(points[1],...q,1);vertex(points[2],...r,1);vertex(points[3],...s,1);
  tri(points[0],points[1],points[2],color);tri(points[0],points[2],points[3],color)
 }
 // Сечения задают положение вдоль оси, полуширину, толщину и цвет следующего участка.
 function form(a,b,normal,rows,n=8,gloss=0){
  const axis=sub(b,a),len=length(axis);
  if(len<.002)return;
  const k=mul(axis,1/len);
  let u=normal||up;
  if(abs(dot(u,k))>.985)u=abs(k[0])<.9?[1,0,0]:[0,1,0];
  const w=unit(cross(u,k));u=cross(k,w);
  const circ=circles[n]||(circles[n]=Array.from({length:n},(_,i)=>[cos(2*Math.PI*i/n),sin(2*Math.PI*i/n)]));
  let prev=0,next=n;
  for(let j=0;j<rows.length;j++){
   const row=rows[j],before=rows[j-1]||row,after=rows[j+1]||row;
   const o=add(a,axis,row[0]),slope=clamp((before[1]-after[1])/((after[0]-before[0])*len||1),-2,2);
   const norm=1/sqrt(1+slope*slope);
   for(let i=0;i<n;i++){
    const xx=circ[i][0],yy=circ[i][1],sx=row[1]*xx,sy=row[2]*yy;
    const nx=(u[0]*xx+w[0]*yy+k[0]*slope)*norm;
    const ny=(u[1]*xx+w[1]*yy+k[1]*slope)*norm;
    const nz=(u[2]*xx+w[2]*yy+k[2]*slope)*norm;
    const key=-.51*nx+.35*ny+.782*nz;
    const rim=nx*.66-ny*.56+nz*.5;
    let shine=0;
    if(gloss){shine=max(0,-nx*.31+ny*.61+nz*.73);shine*=shine;shine*=shine;shine*=shine;shine*=shine}
    const light=.59+.51*max(0,key)+.19*max(0,rim)+.16*min(0,key)+gloss*shine;
    vertex(points[next+i],o[0]+u[0]*sx+w[0]*sy,o[1]+u[1]*sx+w[1]*sy,o[2]+u[2]*sx+w[2]*sy,light)
   }
   if(j){
    for(let i=0;i<n;i++){
     const l=(i+1)%n,color=before[3];
     tri(points[prev+i],points[prev+l],points[next+i],color,true);
     tri(points[prev+l],points[next+l],points[next+i],color,true)
    }
   }
   if(!j||j===rows.length-1){
    for(let i=2;i<n;i++)tri(points[next],points[next+i-1],points[next+i],j?before[3]:row[3])
   }
   const swap=prev;prev=next;next=swap
  }
 }
 function rod(a,b,r,color,end=r){form(a,b,null,[[0,r,r,color],[1,end,end]],6)}
 function ball(o,x,y,z,col,normal=[1,0,0],gloss=0){
  form(add(o,up,-z),add(o,up,z),normal,[[0,.31*x,.31*y,col],[.23,.86*x,.86*y,col],[.52,x,y,col],[.8,.82*x,.82*y,col],[1,.27*x,.27*y]],8,gloss)
 }
 return {add,sub,mul,dot,length,unit,cross,dir,right,at,joint,up,begin,finish,form,ball,rod,flat,Y,Z}
})();
