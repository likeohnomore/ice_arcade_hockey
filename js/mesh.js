'use strict';
Rink.mesh=(()=>{
 let Y,Z,sinY,cosY,qx,qy,qz,clipLocal;
 const {clamp}=Rink;
 const {sqrt,cos,sin,abs,min,max,round}=Math;
 const up=[0,0,1];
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
  const delta=sub(b,a),d=length(delta)||1,u=mul(delta,1/d);
  const along=clamp((l1*l1-l2*l2+d*d)/(2*d),0,d);
  const reach=sqrt(max(0,l1*l1-along*along));
  return add(add(a,u,along),unit(add(pole,u,-dot(u,pole))),reach)
 }
 const canv=document.createElement('canvas'),ctx=canv.getContext('2d');
 let W,H,scale,frame,pixel,depth,top,left,rightEdge,bottom,outline;
 const points=Array.from({length:64},()=>new Float32Array(4));
 const circles={};
 function begin(optics=Rink.view.optics){
  ({Y,Z,sinY,cosY,qx,qy,qz,clipLocal}=optics);
  const rate=Rink.quality.scale(optics);
  if(scale!==rate){
   scale=rate;
   // Один рабочий холст на всех игроков. Тоньше кромка в меньшем буфере.
   outline=(round(199*scale/3)<<24)|0x2d1809;
   W=canv.width=152*scale;H=canv.height=166*scale;
   frame=ctx.createImageData(W,H);pixel=new Uint32Array(frame.data.buffer);
   depth=new Float32Array(W*H);depth.fill(-1000)
  }else if(bottom>=top){
   // Грани ограничены строками 1…H−2. По одной строке с каждого края занимает контур.
   const start=(top-1)*W,end=(bottom+2)*W;
   pixel.fill(0,start,end);depth.fill(-1000,start,end)
  }
  left=W;rightEdge=0;top=H;bottom=0
 }
 function finish(c,x,y){
  if(bottom<top)return;
  // Тонкая кромка по силуэту и контактная тень под выступающими деталями.
  const lo=max(1,left-1),hi=min(W-2,rightEdge+1),t=max(1,top-1),b=min(H-2,bottom+1);
  const db=depth,arr=pixel;
  for(let yy=t;yy<=b;yy++){
   for(let j=yy*W+lo,end=yy*W+hi;j<=end;j++){
    const z=db[j];
    if(z===-1000){
     if(db[j-1]>-999||db[j+1]>-999||db[j-W]>-999||db[j+W]>-999)arr[j]=outline;
    }else if(db[j-W]>z+4||db[j-1]>z+4){
     const n=arr[j];arr[j]=0xff000000|((n&0xfcfcfc)>>>2)+((n&0xfefefe)>>>1)
    }
   }
  }
  const w=hi-lo+1,h=b-t+1;
  ctx.putImageData(frame,0,0,lo-3,t-3,w+6,h+6);
  c.drawImage(canv,lo,t,w,h,x-76+lo/scale,y-91+t/scale,w/scale,h/scale)
 }
 function vertex(out,x,y,z,lum){
  const u=x*cosY-y*sinY,v=x*sinY+y*cosY;
  // Разность перспективных проекций вершины и точки опоры на льду.
  const dep=v*Z+z*Y, ratio=1/Math.max(.16,1-qz*dep);
  out[0]=(76+(u+qx*dep)*ratio)*scale;out[1]=(91+(v*Y-z*Z+qy*dep)*ratio)*scale;
  out[2]=dep;out[3]=lum
 }
 function tri(a,b,c,col,solid=false){
  if(clipLocal<100&&(a[2]>clipLocal||b[2]>clipLocal||c[2]>clipLocal)){
   // Отсекаем пересекающие плоскость грани до растеризации.
   const face=[a,b,c],cut=[];
   for(let i=0;i<3;i++){
    const p=face[i],q=face[(i+1)%3],P=p[2]<=clipLocal,Q=q[2]<=clipLocal;
    if(P)cut.push(p);
    if(P!==Q){
     const t=(clipLocal-p[2])/(q[2]-p[2]);
     const w=t*Math.max(.16,1-qz*q[2])/Math.max(.16,1-qz*clipLocal);
     cut.push([p[0]+(q[0]-p[0])*w,p[1]+(q[1]-p[1])*w,clipLocal,p[3]+(q[3]-p[3])*t])
    }
   }
   for(let i=2;i<cut.length;i++)raster(cut[0],cut[i-1],cut[i],col,solid);
   return
  }
  raster(a,b,c,col,solid)
 }
 function raster(a,b,c,col,solid){
  const x=a[0],y=a[1],u=b[0]-x,v=b[1]-y,f=c[0]-x,g=c[1]-y;
  const det=u*g-v*f;
  if((solid&&det>0)||abs(det)<.001)return;
  const lx=max(1,Math.ceil(min(x,b[0],c[0]))),rx=min(W-2,Math.floor(max(x,b[0],c[0])));
  const ty=max(1,Math.ceil(min(y,b[1],c[1]))),by=min(H-2,Math.floor(max(y,b[1],c[1])));
  if(lx>rx||ty>by)return;
  left=min(lx,left);rightEdge=max(rx,rightEdge);top=min(top,ty);bottom=max(bottom,by);
  const ax=g/det,ay=-f/det,bx=-v/det,byy=u/det;
  const za=a[2],la=a[3],dz=b[2]-za,ez=c[2]-za,dl=b[3]-la,el=c[3]-la;
  const xa=(lx-x)*ax,xb=(lx-x)*bx,db=depth,out=pixel;
  const r=col>>16&255,gr=col>>8&255,bl=col&255;
  for(let j=ty;j<=by;j++){
   let sa=xa+(j-y)*ay,sb=xb+(j-y)*byy;
   for(let index=j*W+lx,end=j*W+rx;index<=end;index++,sa+=ax,sb+=bx){
    // До конца строки приращения постоянны. Выходим, когда возврат за грань невозможен.
    if(sa<-.0002){if(ax<=0)break;continue}
    if(sb<-.0002){if(bx<=0)break;continue}
    if(sa+sb>1.0002){if(ax>=0&&bx>=0)break;continue}
    const z=za+sa*dz+sb*ez;
    if(z<db[index])continue;
    db[index]=z;
    const l=la+sa*dl+sb*el;
    // При l ≤ 1 синий канал интерполируется между 14 и bl. Все каналы уже ≤ 255.
    if(l<=1){
     out[index]=0xff000000|(r*l)|((gr*l)<<8)|((bl*l+(1-l)*14)<<16);
     continue
    }
    const shine=(l-1)*126;
    out[index]=0xff000000|min(255,r*l+shine)|(min(255,gr*l+shine)<<8)|(min(255,bl*l+shine)<<16)
   }
  }
 }
 function flat(p,q,r,s,color){
  vertex(points[0],p[0],p[1],p[2],1);
  vertex(points[1],q[0],q[1],q[2],1);
  vertex(points[2],r[0],r[1],r[2],1);
  vertex(points[3],s[0],s[1],s[2],1);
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
    // Профиль шва по окружности. Его высота меняется вместе с наклоном корпуса.
    const seam=row[4]?.[i]||0;
    const nx=(u[0]*xx+w[0]*yy+k[0]*slope)*norm;
    const ny=(u[1]*xx+w[1]*yy+k[1]*slope)*norm;
    const nz=(u[2]*xx+w[2]*yy+k[2]*slope)*norm;
    const un=nx*cosY-ny*sinY,vn=nx*sinY+ny*cosY;
    const key=-.51*un+.35*vn+.782*nz;
    const rim=.66*un-.56*vn+.5*nz;
    let shine=0;
    if(gloss){shine=max(0,-.31*un+.61*vn+.73*nz);shine*=shine;shine*=shine;shine*=shine;shine*=shine}
    const light=.59+.51*max(0,key)+.19*max(0,rim)+.16*min(0,key)+gloss*shine;
    vertex(points[next+i],o[0]+u[0]*sx+w[0]*sy+seam*k[0],o[1]+u[1]*sx+w[1]*sy+seam*k[1],o[2]+u[2]*sx+w[2]*sy+seam*k[2],light)
   }
   if(j){
    for(let i=0;i<n;i++){
     const l=i+1===n?0:i+1,color=before[3];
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
 return {add,sub,mul,dot,length,unit,cross,dir,right,at,joint,up,begin,finish,form,ball,rod,flat}
})();
