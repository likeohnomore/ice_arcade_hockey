'use strict';
Rink.mesh=(()=>{
 let Y,Z,sinY,cosY,qx,qy,qz,clipLocal;
 const {clamp}=Rink;
 const {sqrt,cos,sin,abs,min,max,round,fround}=Math;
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
 // Координаты храним в однотипных массивах, точность Float32 задаём в vertex.
 const points=Array.from({length:64},()=>[0,0,0,0]);
 const circles={};
 function circle(n){
  return circles[n]||(circles[n]=Array.from({length:n},(_,i)=>[cos(2*Math.PI*i/n),sin(2*Math.PI*i/n)]))
 }
 const hex=circle(6);
 let minX,maxX,minY,maxY;
 function begin(optics=Rink.view.optics,origin,zoom){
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
  left=W;rightEdge=0;top=H;bottom=0;
  minX=1;maxX=W-2;minY=1;maxY=H-2;
  if(origin&&zoom>0){
   // Обратное преобразование drawImage. Запас на контур и фильтрацию при уменьшении.
   const f=optics,inv=scale/zoom;
   const pad=4+4*inv*max(f.W/Rink.view.can.width,f.H/Rink.view.can.height);
   minX=max(1,Math.floor(76*scale-origin.sx*inv-pad));
   maxX=min(W-2,Math.ceil(76*scale+(f.W-origin.sx)*inv+pad));
   minY=max(1,Math.floor(91*scale-origin.sy*inv-pad));
   maxY=min(H-2,Math.ceil(91*scale+(f.H-origin.sy)*inv+pad))
  }
 }
 // Прямоугольник до прохода обводки. Цвет и глубина нужны вместе,
 // чтобы клюшка могла проходить и перед коньком, и за ним.
 function saveSprite(a){
  const w=rightEdge-left+1,h=bottom-top+1,n=w*h;
  if(w<=0||h<=0||n>32768)return false;
  if(!a.color||a.color.length<n){
   const cap=n<=8192?8192:n<=16384?16384:32768;
   a.color=new Uint32Array(cap);a.z=new Float32Array(cap)
  }
  a.w=w;a.h=h;a.x=left;a.y=top;
  for(let i=0,k=top*W+left;i<n;i+=w,k+=W){
   a.color.set(pixel.subarray(k,k+w),i);
   a.z.set(depth.subarray(k,k+w),i)
  }
  return true
 }
 function loadSprite(a){
  const {w,h,x,y}=a;
  left=x;rightEdge=x+w-1;top=y;bottom=y+h-1;
  for(let i=0,k=y*W+x;i<w*h;i+=w,k+=W){
   pixel.set(a.color.subarray(i,i+w),k);
   depth.set(a.z.subarray(i,i+w),k)
  }
 }
 function finish(c,x,y){
  if(bottom<top)return;
  // Тонкая кромка по силуэту и контактная тень под выступающими деталями.
  const lo=max(1,left-1),hi=min(W-2,rightEdge+1),t=max(1,top-1),b=min(H-2,bottom+1);
  if(hi<minX||lo>maxX||b<minY||t>maxY)return;
  const db=depth,arr=pixel;
  const x0=max(lo,minX),x1=min(hi,maxX),y1=min(b,maxY);
  for(let yy=max(t,minY);yy<=y1;yy++){
   for(let j=yy*W+x0,end=yy*W+x1;j<=end;j++){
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
  out[0]=fround((76+(u+qx*dep)*ratio)*scale);out[1]=fround((91+(v*Y-z*Z+qy*dep)*ratio)*scale);
  out[2]=fround(dep);out[3]=fround(lum)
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
  const x=a[0],y=a[1],x1=b[0],y1=b[1],x2=c[0],y2=c[1],u=x1-x,v=y1-y,f=x2-x,g=y2-y;
  const det=u*g-v*f;
  if((solid&&det>0)||abs(det)<.001)return;
  const lx=max(1,Math.ceil(min(x,x1,x2)))|0,rx=min(W-2,Math.floor(max(x,x1,x2)))|0;
  if(lx>rx)return;
  const ty=max(1,Math.ceil(min(y,y1,y2)))|0,by=min(H-2,Math.floor(max(y,y1,y2)))|0;
  if(ty>by)return;
  if(lx<left)left=lx;if(rx>rightEdge)rightEdge=rx;if(ty<top)top=ty;if(by>bottom)bottom=by;
  // Сохраняем исходную рамку drawImage и начало строки для идентичного округления.
  if(rx<minX||lx>maxX||by<minY||ty>maxY)return;
  const ax=g/det,ay=-f/det,bx=-v/det,byy=u/det;
  const za=a[2],la=a[3],dz=b[2]-za,ez=c[2]-za,dl=b[3]-la,el=c[3]-la;
  const xa=(lx-x)*ax,xb=(lx-x)*bx,db=depth,out=pixel;
  const r=col>>16&255,gr=col>>8&255,bl=col&255;
  // Третья координата убывает с шагом ax+bx. При почти нулевом
  // приращении оставляем покомпонентную проверку из предыдущей версии.
  const width=W|0,span=rx-lx,stop=ax+bx>1e-9||ax>=0&&bx>=0;
  for(let j=ty,base=ty*width+lx;j<=by;j++,base+=width){
   let sa=xa+(j-y)*ay,sb=xb+(j-y)*byy;
   for(let index=base,end=base+span;index<=end;index++,sa+=ax,sb+=bx){
    // До конца строки приращения постоянны. Выходим, когда возврат за грань невозможен.
    if(sa<-.0002){if(ax<=0)break;continue}
    if(sb<-.0002){if(bx<=0)break;continue}
    if(sa+sb>1.0002){if(stop)break;continue}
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
  const circ=circle(n);
  let prev=0,next=n;
  for(let j=0;j<rows.length;j++){
   const row=rows[j],before=rows[j-1]||row,after=rows[j+1]||row;
   const ox=a[0]+axis[0]*row[0],oy=a[1]+axis[1]*row[0],oz=a[2]+axis[2]*row[0];
   const slope=clamp((before[1]-after[1])/((after[0]-before[0])*len||1),-2,2);
   const norm=1/sqrt(1+slope*slope),seams=row[4],rw=row[1],rh=row[2];
   for(let i=0;i<n;i++){
    const xx=circ[i][0],yy=circ[i][1],sx=rw*xx,sy=rh*yy;
    // Профиль шва по окружности. Его высота меняется вместе с наклоном корпуса.
    const seam=seams?seams[i]||0:0;
    const nx=(u[0]*xx+w[0]*yy+k[0]*slope)*norm;
    const ny=(u[1]*xx+w[1]*yy+k[1]*slope)*norm;
    const nz=(u[2]*xx+w[2]*yy+k[2]*slope)*norm;
    const un=nx*cosY-ny*sinY,vn=nx*sinY+ny*cosY;
    const key=-.51*un+.35*vn+.782*nz;
    const rim=.66*un-.56*vn+.5*nz;
    let shine=0;
    if(gloss){shine=max(0,-.31*un+.61*vn+.73*nz);shine*=shine;shine*=shine;shine*=shine;shine*=shine}
    const light=.59+.51*max(0,key)+.19*max(0,rim)+.16*min(0,key)+gloss*shine;
    vertex(points[next+i],ox+u[0]*sx+w[0]*sy+seam*k[0],oy+u[1]*sx+w[1]*sy+seam*k[1],oz+u[2]*sx+w[2]*sy+seam*k[2],light)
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
 // Цилиндр с постоянным радиусом. У обоих сечений совпадают нормали.
 function rod(a,b,r,color,end=r){
  if(end!==r){form(a,b,null,[[0,r,r,color],[1,end,end]],6);return}
  const axis=sub(b,a),len=length(axis);
  if(len<.002)return;
  const k=mul(axis,1/len);
  let u=abs(k[2])>.985?[1,0,0]:up;
  const w=unit(cross(u,k));u=cross(k,w);
  const circ=hex;
  const o=add(a,axis);
  for(let i=0;i<6;i++){
   const xx=circ[i][0],yy=circ[i][1],sx=r*xx,sy=r*yy;
   const nx=u[0]*xx+w[0]*yy,ny=u[1]*xx+w[1]*yy,nz=u[2]*xx+w[2]*yy;
   const un=nx*cosY-ny*sinY,vn=nx*sinY+ny*cosY;
   const key=-.51*un+.35*vn+.782*nz,rim=.66*un-.56*vn+.5*nz;
   const light=.59+.51*max(0,key)+.19*max(0,rim)+.16*min(0,key);
   const dx=u[0]*sx,dy=u[1]*sx,dz=u[2]*sx,ex=w[0]*sy,ey=w[1]*sy,ez=w[2]*sy;
   vertex(points[6+i],a[0]+dx+ex,a[1]+dy+ey,a[2]+dz+ez,light);
   vertex(points[i],o[0]+dx+ex,o[1]+dy+ey,o[2]+dz+ez,light)
  }
  for(let i=2;i<6;i++)tri(points[6],points[5+i],points[6+i],color);
  for(let i=0;i<6;i++){
   const l=i===5?0:i+1;
   tri(points[6+i],points[6+l],points[i],color,true);
   tri(points[6+l],points[l],points[i],color,true)
  }
  for(let i=2;i<6;i++)tri(points[0],points[i-1],points[i],color)
 }
 function ball(o,x,y,z,col,normal=[1,0,0],gloss=0){
  form(add(o,up,-z),add(o,up,z),normal,[[0,.31*x,.31*y,col],[.23,.86*x,.86*y,col],[.52,x,y,col],[.8,.82*x,.82*y,col],[1,.27*x,.27*y]],8,gloss)
 }
 return {add,sub,mul,dot,length,unit,cross,dir,right,at,joint,up,begin,saveSprite,loadSprite,finish,form,ball,rod,flat}
})();
