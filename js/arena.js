// Общая проекция макета V4. Координаты арены в футах.
'use strict';
Rink.scene=(()=>{
const {c,$}=Rink.view,pi=Math.PI;
let W,H,k,worldX,worldY,Y,Z,sinY,cosY,invD,D_clip,camX,camY,sideCam,markerMode,cx,cy;
function frame(f){({W,H,k,worldX,worldY,Y,Z,sinY,cosY,invD,D_clip,camX,camY,sideCam,markerMode,cx,cy}=f)}
function parseSvgPolys(d){
  const tokens=d.match(/[MVHLZ]|-?\d+(?:\.\d+)?/gi)||[];
  const polys=[];let cur=null,i=0,cmd='',cx=0,cy=0;
  const next=()=>parseFloat(tokens[i++]);
  while(i<tokens.length){
    if(/[MVHLZ]/i.test(tokens[i])){cmd=tokens[i++];if(cmd==='Z'||cmd==='z'){if(cur&&cur.length>2)polys.push(cur);cur=null;}continue;}
    if(cmd==='M'){cx=next();cy=next();if(cur&&cur.length>2)polys.push(cur);cur=[[cx,cy]];cmd='L';}
    else if(cmd==='L'){cx=next();cy=next();cur.push([cx,cy]);}
    else if(cmd==='H'){cx=next();cur.push([cx,cy]);}
    else if(cmd==='V'){cy=next();cur.push([cx,cy]);}
    else i++;
  }
  if(cur&&cur.length>2)polys.push(cur);
  return polys;
}
const LOGO_LETTER_POLYS=parseSvgPolys($('letters').getAttribute('d'));
const LOGO_DOT_POLYS=parseSvgPolys($('dots').getAttribute('d'));

// ============================================================================
// 3D-ГЕОМЕТРИЯ ПЛОЩАДКИ НХЛ (200×85 ФТ, УГЛЫ 28 ФТ, БОРТА 3,5 ФТ, СТЕКЛО 5/8 ФТ)
// ============================================================================
const {FT,puckR,netDepth,postR}=Rink.geo;
const RH=Rink.B/FT,RW=2*RH,RL=Rink.H/FT,CR=Rink.R/FT,HX=RH-CR;
const BOARD_H=3.5,KICK_H=0.65,CAP_H=3.25;
function buildRinkPerimeter(rOff=0,segs=14){
  const R=CR+rOff,pts=[];
  const corners=[
    [HX,CR,-pi/2,0],
    [HX,RL-CR,0,pi/2],
    [-HX,RL-CR,pi/2,pi],
    [-HX,CR,pi,1.5*pi]
  ];
  for(const [cx,cy,a0,a1] of corners){
    for(let i=0;i<=segs;i++){
      const a=a0+(a1-a0)*(i/segs);
      const px=cx+Math.cos(a)*R,py=cy+Math.sin(a)*R;
      const nx=-Math.cos(a),ny=-Math.sin(a); // внутренняя нормаль (к льду)
      pts.push({x:px,y:py,nx,ny});
    }
  }
  // Добавляем промежуточные точки на прямых бортах для ровного 3D-разбиения и стоек стекла
  const out=[];
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length];
    const len=Math.hypot(b.x-a.x,b.y-a.y);
    if(len<0.01)continue;
    const sub=Math.max(1,Math.round(len/6));
    const dx=b.x-a.x,dy=b.y-a.y,snx=dy/len,sny=-dx/len;
    // Для обхода по часовой стрелке нормаль внутрь = (-dy, dx) -> проверяем знак по центру площадки
    const mx=(a.x+b.x)*.5,my=(a.y+b.y)*.5;
    const sign=(snx*(0-mx)+sny*(100-my))>=0?1:-1;
    const inx=snx*sign,iny=sny*sign;
    for(let s=0;s<sub;s++){
      const t=s/sub;
      out.push({x:a.x+dx*t,y:a.y+dy*t,nx:inx,ny:iny});
    }
  }
  return out;
}
const edges=buildRinkPerimeter(0,12),RINK_LOOP=[];
for(let i=0;i<edges.length;i++){
 const a=edges[i],b=edges[(i+1)%edges.length];RINK_LOOP.push(a);
 for(const y of [75,125])if((a.y-y)*(b.y-y)<0)RINK_LOOP.push({...a,y});
}
const RINK_ICE_POLY=RINK_LOOP.map(p=>[p.x,p.y]);

// Сетка трибун за дальними бортами (3D-ступени)
const STAND_ROWS=[
  {off:4.5,z:2.5,col:'#0c1e34'},
  {off:9.5,z:5.0,col:'#10253f'},
  {off:14.5,z:7.5,col:'#132b48'},
  {off:19.5,z:10.0,col:'#10243d'},
  {off:24.5,z:12.5,col:'#0d1d32'}
];
const STAND_RINGS=STAND_ROWS.map(r=>({z:r.z,col:r.col,pts:buildRinkPerimeter(r.off,8)}));
function depthAt(x,y,z=0){
  return ((x-worldX)*sinY+(y-worldY)*cosY)*Z+z*Y
}
function camSpace(x,y,z=0){
  const dx=x-worldX,dy=y-worldY;
  const u=dx*cosY-dy*sinY;
  const v=dx*sinY+dy*cosY;
  const ys=v*Y-z*Z;
  const depth=v*Z+z*Y; // больше = ближе к камере
  return [u,ys,depth];
}
function projectCS(u,ys,depth){
  let sp=1;
  if(invD>0){
    const denom=Math.max(0.16,1-depth*invD);
    sp=1/denom;
  }
  return {sx:cx+u*k*sp,sy:cy+ys*k*sp,depth,sp,clipped:invD>0&&depth>D_clip};
}
function project(x,y,z=0){
  const [u,ys,depth]=camSpace(x,y,z);
  return projectCS(u,ys,depth);
}
// За одной границей должны оказаться все вершины выпуклой оболочки.
// Проверка до деления на глубину. На ближней плоскости оставляем исходное отсечение.
function outside(x,y,z,pad){
  const dx=x-worldX,dy=y-worldY,v=dx*sinY+dy*cosY;
  const depth=v*Z+z*Y;
  if(depth>D_clip)return 0;
  const sp=1-depth*invD,u=(dx*cosY-dy*sinY)*k,h=(v*Y-z*Z)*k;
  return (u<(-cx-pad)*sp?1:u>(W-cx+pad)*sp?2:0)|
         (h<(-cy-pad)*sp?4:h>(H-cy+pad)*sp?8:0)
}
function hiddenPanel(a,b,low,high,pad){
  let bits=outside(a.x,a.y,low,pad);
  if(!bits)return false;
  bits&=outside(b.x,b.y,low,pad);
  if(!bits)return false;
  return !!(bits&outside(a.x,a.y,high,pad)&outside(b.x,b.y,high,pad))
}
function visibleBoard(a,b){
  // Включаем верхнюю ступень стекла и текст рекламной вставки.
  return !hiddenPanel(a,b,0,11.5,Math.max(16,k*2.5))
}
function hiddenBox(x0,y0,x1,y1,h,pad){
  let bits=outside(x0,y0,0,pad)&outside(x1,y1,0,pad);
  if(!bits)return false;
  bits&=outside(x0,y1,0,pad)&outside(x1,y0,0,pad);
  if(!bits||!h)return !!bits;
  return !!(bits&outside(x0,y0,h,pad)&outside(x1,y1,h,pad)&outside(x0,y1,h,pad)&outside(x1,y0,h,pad))
}
// Точная аналитическая обратная проекция экран -> плоскость льда (z=0)
function inverseIce(sx,sy){
  if(Y<0.015)return null;
  const qx=(sx-cx)/k,qy=(sy-cy)/k;
  const denom=Y+qy*Z*invD;
  if(denom<1e-4)return null;const v=qy/denom; if(v*Z>D_clip)return null;
  const sp=invD>0?1/Math.max(0.16,1-v*Z*invD):1;
  const u=qx/sp;
  const dx=u*cosY+v*sinY;
  const dy=-u*sinY+v*cosY;
  return [worldX+dx,worldY+dy];
}

// Отсечение 3D-полигона плоскостью камеры (depth <= D_clip), чтобы углы не выворачивались наизнанку
function clipPolyNear(pts3d){
  if(invD<=0)return pts3d.map(p=>camSpace(p[0],p[1],p[2]));
  const cs=pts3d.map(p=>camSpace(p[0],p[1],p[2]));
  const out=[];
  for(let i=0;i<cs.length;i++){
    const a=cs[i],b=cs[(i+1)%cs.length];
    const inA=a[2]<=D_clip,inB=b[2]<=D_clip;
    if(inA)out.push(a);
    if(inA!==inB){
      const t=(D_clip-a[2])/(b[2]-a[2]||1e-6);
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,D_clip]);
    }
  }
  return out;
}
// Один буфер проекции на полигон. Для пересечения с ближней плоскостью
// оставляем исходный алгоритм и порядок обхода вершин.
let projected=new Float64Array(512);
function tracePolygon(pts,ice=false,append=false){
  const n=pts.length;
  if(n<3)return false;
  if(projected.length<2*n)projected=new Float64Array(4*n);
  for(let i=0;i<n;i++){
    const p=pts[i],dx=p[0]-worldX,dy=p[1]-worldY,z=ice?0:p[2];
    const v=dx*sinY+dy*cosY,depth=v*Z+z*Y;
    if(invD>0&&depth>D_clip){
      const cs=clipPolyNear(ice?pts.map(([x,y])=>[x,y,0]):pts);
      if(cs.length<3)return false;
      if(!append)c.beginPath();
      for(let j=0;j<cs.length;j++){
        const q=projectCS(cs[j][0],cs[j][1],cs[j][2]);
        if(j)c.lineTo(q.sx,q.sy);else c.moveTo(q.sx,q.sy)
      }
      c.closePath();return true
    }
    const sp=invD>0?1/Math.max(.16,1-depth*invD):1;
    projected[i*2]=cx+(dx*cosY-dy*sinY)*k*sp;
    projected[i*2+1]=cy+(v*Y-z*Z)*k*sp
  }
  if(!append)c.beginPath();
  c.moveTo(projected[0],projected[1]);
  for(let j=2;j<n*2;j+=2)c.lineTo(projected[j],projected[j+1]);
  c.closePath();return true
}
function fillPoly3D(pts3d,fill,stroke,lw=1){
  if(!tracePolygon(pts3d))return;
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
}
function appendLine(x0,y0,z0,x1,y1,z1){
  let a=camSpace(x0,y0,z0),b=camSpace(x1,y1,z1);
  if(invD>0){
    const inA=a[2]<=D_clip,inB=b[2]<=D_clip;
    if(!inA&&!inB)return;
    if(inA!==inB){
      const t=(D_clip-a[2])/(b[2]-a[2]||1e-6);
      const mid=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,D_clip];
      if(!inA)a=mid;else b=mid;
    }
  }
  const pa=projectCS(a[0],a[1],a[2]),pb=projectCS(b[0],b[1],b[2]);
  c.moveTo(pa.sx,pa.sy);c.lineTo(pb.sx,pb.sy);
}
function strokeLine3D(x0,y0,z0,x1,y1,z1,stroke,lw=1,cap='round'){
  c.beginPath();appendLine(x0,y0,z0,x1,y1,z1);
  c.lineCap=cap;c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();
}
function tracePolyIce(pts2d){return tracePolygon(pts2d,true)}
function iceCirclePts(cx,cy,r,segs=48){
  const pts=[];
  for(let i=0;i<segs;i++){
    const a=i/segs*pi*2;
    pts.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);
  }
  return pts;
}
function drawIceCircle(cx,cy,r,fill,stroke,lwFt=1/6,segs=48){
  const pts=iceCirclePts(cx,cy,r,segs);
  if(!tracePolyIce(pts))return;
  const pRef=project(cx,cy,0);
  const pxW=Math.max(1,lwFt*k*pRef.sp);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=pxW;c.stroke();}
}
// Ограничиваем полосы разметки контуром катка один раз, до смены ракурса.
// При малом масштабе для тонких линий сохраняем экранное отсечение.
function cutStripe(points){
  for(const a of RINK_LOOP){
    if(!points.length)break;
    const out=[];
    let u=points.at(-1),d=(u[0]-a.x)*a.nx+(u[1]-a.y)*a.ny;
    for(const v of points){
      const e=(v[0]-a.x)*a.nx+(v[1]-a.y)*a.ny;
      if((d<0)!==(e<0)){
        const t=d/(d-e);out.push([u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,0])
      }
      if(e>=0)out.push(v);
      u=v;d=e
    }
    points=out
  }
  return points
}
function stripe(group,x0,y0,x1,y1,w=1/6){
  const dx=x1-x0,dy=y1-y0,s=w*.5/Math.hypot(dx,dy),u=-dy*s,v=dx*s;
  const pts=cutStripe([[x0-u,y0-v,0],[x1-u,y1-v,0],[x1+u,y1+v,0],[x0+u,y0+v,0]]);
  group.push({x0,y0,x1,y1,w,pts,l:Math.min(x0,x1)-1,r:Math.max(x0,x1)+1,
   t:Math.min(y0,y1)-1,b:Math.max(y0,y1)+1})
}
function stripes(group,color){
  c.beginPath();
  let any=false,thin=false;
  for(const l of group){
    if(hiddenBox(l.l,l.t,l.r,l.b,0,4))continue;
    if(tracePolygon(l.pts,false,true))any=true;
    if(l.w*k*Y<1)thin=true
  }
  if(any){c.fillStyle=color;c.fill()}
  if(thin){
    c.beginPath();
    for(const l of group)if(l.w*k*Y<1&&!hiddenBox(l.l,l.t,l.r,l.b,0,4))appendLine(l.x0,l.y0,0,l.x1,l.y1,0);
    c.strokeStyle=color;c.lineCap='butt';c.lineWidth=.72;c.stroke()
  }
}
function fixedCircle(m,fill,stroke,width){
  if(hiddenBox(m.x-m.r,m.y-m.r,m.x+m.r,m.y+m.r,0,k+4))return;
  fillPoly3D(m.pts,fill,stroke,Math.max(1,width*k*project(m.x,m.y).sp))
}
function spot(x,y,r,n){return {x,y,r,pts:iceCirclePts(x,y,r,n).map(p=>[p[0],p[1],0])}}
const centerLine=[],checks=[],blueLines=[],ends=[],center=spot(0,100,15,52),centerDot=spot(0,100,.5,16);
stripe(centerLine,-RH,100,RH,100,1);
for(let x=-41.5;x<=41.5;x+=2.4)stripe(checks,x,100,x+.9,100,.55);
const refPts=Array.from({length:21},(_,i)=>{
 const a=-pi/2+i/20*pi;return [-RH+Math.cos(a)*10,100+Math.sin(a)*10,0]
});
for(const dir of [1,-1]){
  const y=v=>dir===1?v:200-v;
  const lines=[],ticks=[],dots=[],circles=[];
  stripe(blueLines,-RH,y(75),RH,y(75),1);
  stripe(lines,-RH,y(11),RH,y(11));
  for(const d of [-1,1]){
    stripe(lines,d*11,y(11),d*14,y(0));
    dots.push(spot(d*22,y(80),1,20),spot(d*22,y(31),1,20));
    circles.push(spot(d*22,y(31),15,44));
    for(const b of [-1,1])for(const f of [-1,1]){
      const yy=y(31)+f*2*dir,xx=d*22+b*.75;
      stripe(lines,xx,yy,xx,yy+4*f*dir);
      stripe(lines,xx,yy,xx+b*(34/12),yy);
      const hh=(5+7/12)/2,xh=d*22+b*Math.sqrt(225-hh*hh);
      stripe(lines,xh,y(31)+hh*f,xh+2*b,y(31)+hh*f)
    }
    stripe(ticks,d*4,y(15),d*3.58,y(15))
  }
  const crease=[[-4,y(11)],[-4,y(11+Math.sqrt(20))]];
  const a0=Math.acos(-2/3),a1=Math.acos(2/3);
  for(let i=0;i<=18;i++){
    const a=a0+(a1-a0)*(i/18);crease.push([Math.cos(a)*6,y(11+Math.sin(a)*6)])
  }
  crease.push([4,y(11)]);
  ends.push({lines,ticks,circles,dots,crease,ref:y(13),lo:y(0),hi:y(82)})
}
function isInnerFacing(x,y,nx,ny){
  if(invD>0)return (nx*(camX-x)+ny*(camY-y))>0;
  return (nx*sinY+ny*cosY)>-0.02;
}

// ============================================================================
// ОТРИСОВКА ТРИБУН, ЛЬДА, РАЗМЕТКИ НХЛ, ЛОГОТИПА, БОРТОВ И СТЕКЛА
// ============================================================================
// Цвет в экранных координатах не зависит от движения камеры.
let bg,ice,gradientHeight;
function gradients(){
  if(gradientHeight===H)return;
  gradientHeight=H;
  bg=c.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#060f1d');bg.addColorStop(.55,'#0a1a2e');bg.addColorStop(1,'#050e1c');
  ice=c.createLinearGradient(0,0,0,H);
  ice.addColorStop(0,'#cadde9');ice.addColorStop(.45,'#dfeaf1');ice.addColorStop(1,'#d2e2ed')
}
const seats=['#1f3a58','#8c282b','#1a558c','#4c6278','#7c6042'].map(color=>({color,xy:[]}));
for(const [r,ring] of STAND_RINGS.entries()){
  ring.panels=ring.pts.map((a,i)=>{
    const b=ring.pts[(i+1)%ring.pts.length],z=ring.z,x=(a.x+b.x)*.5,y=(a.y+b.y)*.5;
    return {a,b,x,y,seat:i%2?null:seats[(i*7+r*13)%5],
      quad:[[a.x,a.y,z-2.5],[b.x,b.y,z-2.5],[b.x,b.y,z],[a.x,a.y,z]]}
  })
}
function drawArenaBackdrop(){
  gradients();c.fillStyle=bg;c.fillRect(0,0,W,H);
  if(Y<.025)return;
  const pad=Math.max(6,k*3.3);
  for(let r=STAND_RINGS.length-1;r>=0;r--){
    const ring=STAND_RINGS[r],z=ring.z;
    let any=false;
    c.beginPath();
    for(const panel of ring.panels){
      const {x,y,a,b,seat}=panel;
      if(!isInnerFacing(x,y,a.nx,a.ny)||hiddenPanel(a,b,z-2.5,z,pad))continue;
      if(tracePolygon(panel.quad,false,true))any=true;
      if(seat){
        const p=project(x,y,z-1.4);
        if(!p.clipped&&p.sy>-10&&p.sy<H+10&&p.sx> -pad&&p.sx<W+pad)
          seat.xy.push(p.sx,p.sy,Math.max(1.8,.65*k*p.sp))
      }
    }
    if(any){
      c.fillStyle=ring.col;c.fill();
      c.strokeStyle='rgba(64,95,126,0.22)';c.lineWidth=.8;c.stroke()
    }
    c.globalAlpha=.58;
    for(const {color,xy} of seats){
      if(!xy.length)continue;
      c.beginPath();
      for(let i=0;i<xy.length;i+=3){
        c.moveTo(xy[i]+xy[i+2],xy[i+1]);c.arc(xy[i],xy[i+1],xy[i+2],0,2*pi)
      }
      c.fillStyle=color;c.fill();xy.length=0
    }
    c.globalAlpha=1
  }
}

function logoPaths(polys,side){
  return polys.map(poly=>poly.map(([px,py])=>{
    // Переводим координаты SVG (360×152, skew -12°) в центр льда (0, 100)
    const lx=(px-149)*0.062;
    const ly=(py-72)*0.062;
    const sx=lx-ly*0.21;
    const sy=ly;
    // Поворот вместе с камерой, чтобы логотип читался горизонтально и в «За воротами», и «С трибуны»
    return side?[sy,100-sx,0]:[sx,100+sy,0];
  }));
}
const logo=[false,true].map(side=>[logoPaths(LOGO_LETTER_POLYS,side),logoPaths(LOGO_DOT_POLYS,side)]);
function drawLogoOnIce(csList,fill){
  c.beginPath();
  for(const poly of csList){
    const cs=clipPolyNear(poly);
    if(cs.length<3)continue;
    for(let i=0;i<cs.length;i++){
      const p=projectCS(cs[i][0],cs[i][1],cs[i][2]);
      if(i===0)c.moveTo(p.sx,p.sy);else c.lineTo(p.sx,p.sy);
    }
    c.closePath();
  }
  c.fillStyle=fill;
  c.fill('evenodd');
}

function drawIceAndMarkings(){
  if(Y<0.005){
    // Чистый вид с уровня льда (0°) — без NaN и схлопнувшихся полигонов
    const [u0]=camSpace(sideCam?0:-RH,sideCam?200:0,0);
    const [u1]=camSpace(sideCam?0:RH,sideCam?0:0,0);
    const p0=projectCS(u0,0,0),p1=projectCS(u1,0,0);
    const lx=Math.min(p0.sx,p1.sx),rw=Math.abs(p1.sx-p0.sx);
    c.fillStyle='#d5e5ee';c.fillRect(lx,cy-1.5,rw,3);
    c.fillStyle='#f4bd44';c.fillRect(lx,cy+1.5,rw,2.5);
    return;
  }

  if(!tracePolyIce(RINK_ICE_POLY))return;
  gradients();c.save();c.fillStyle=ice;c.fill();
  if(k*Y<6)c.clip();
  const red='#d63d52',blue='#1e6eb4';
  if(!hiddenBox(-RH,84,RH,116,0,k+4)){
    stripes(centerLine,red);stripes(checks,'#f1f7fa');
    if(!hiddenBox(-RH,90,10-RH,110,0,k+4)){
      c.beginPath();
      for(let i=1;i<refPts.length;i++)appendLine(...refPts[i-1],...refPts[i]);
      c.strokeStyle=red;c.lineWidth=Math.max(1,k*project(-RH,100).sp/6);c.stroke()
    }
    fixedCircle(center,null,blue,1/6);fixedCircle(centerDot,blue,null,0);
    if(!hiddenBox(-11,89,11,111,0,4)){
      drawLogoOnIce(logo[+sideCam][0],'rgba(25,73,117,0.24)');
      drawLogoOnIce(logo[+sideCam][1],'rgba(213,53,67,0.38)')
    }
  }
  stripes(blueLines,blue);
  for(const end of ends){
    if(hiddenBox(-RH,end.lo,RH,end.hi,0,k+4))continue;
    stripes(end.lines,red);
    for(const dot of end.dots)fixedCircle(dot,red,red,.06);
    for(const circle of end.circles)fixedCircle(circle,null,red,1/6);
    if(!hiddenBox(-5,end.ref-3,5,end.ref+5,0,k+4)&&tracePolyIce(end.crease)){
      c.fillStyle='rgba(155,214,246,0.72)';c.fill();
      c.strokeStyle=red;c.lineWidth=Math.max(1.1,k*project(0,end.ref).sp/6);c.stroke();
      stripes(end.ticks,red)
    }
  }
  c.restore();
  tracePolyIce(RINK_ICE_POLY);
  c.strokeStyle='rgba(18,52,82,0.45)';c.lineWidth=Math.max(1.2,.18*k);c.stroke()
}

// Участки борта хранят геометрию в футах. Перемещение камеры меняет только проекцию.
// Разные слои одного борта можно собрать в пути без пересортировки игроков.
function board(a,b){
  const mid=(a.y+b.y)*.5,top=mid<75||mid>125?11.5:8.5;
  const shade=.84+.16*Rink.clamp(-a.nx*.35-a.ny*.45+.5,0,1);
  const color=(r,g,b)=>'rgb('+Math.round(r*shade)+','+Math.round(g*shade)+','+Math.round(b*shade)+')';
  const face=(z,h)=>[[a.x,a.y,z],[b.x,b.y,z],[b.x,b.y,h],[a.x,a.y,h]];
  const ad=Math.abs(a.x)>42.1&&mid>32&&mid<168&&Math.floor(mid/14)%2===0;
  const step=(a.y<75)!==(b.y<75)||(a.y>125)!==(b.y>125);
  return {top,step,kick:face(0,KICK_H),wall:face(KICK_H,CAP_H),ad:ad?face(1.15,2.75):null,
   edge:face(CAP_H,BOARD_H),glass:face(BOARD_H,top),near:face(0,BOARD_H),
   yellow:color(244,191,68),white:color(238,244,249),cap:mid<100?'#1b6ec2':'#d93843',
   band:mid<100?'rgba(14,102,198,0.85)':'rgba(210,42,48,0.85)'}
}
for(let i=0;i<RINK_LOOP.length;i++){
 const a=RINK_LOOP[i],b=RINK_LOOP[(i+1)%RINK_LOOP.length];
 a.panel=board(a,b)
}
function boardLayer(q,i,end,layer,tint,fill,stroke,width){
  let active=false,previous;
  for(;i<end;i++){
    const panel=q[i].a.panel,quad=panel[layer];
    if(!quad)continue;
    const color=tint?panel[tint]:fill;
    if(active&&previous!==color){
      c.fillStyle=previous;c.fill();
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
      active=false
    }
    if(!active)c.beginPath();
    if(tracePolygon(quad,false,true)){active=true;previous=color}
  }
  if(active){
    c.fillStyle=previous;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
}
function boardLabel(a,b){
  const p=project(a.x,a.y,1.95),q=project(b.x,b.y,1.95);
  if(p.clipped||q.clipped||Math.hypot(q.sx-p.sx,q.sy-p.sy)<=24)return;
  const angle=Math.atan2(q.sy-p.sy,q.sx-p.sx);
  c.save();c.translate((p.sx+q.sx)*.5,(p.sy+q.sy)*.5);
  c.rotate(Math.abs(angle)>pi/2?angle+pi:angle);
  c.fillStyle='rgba(255,255,255,0.9)';
  c.font='900 '+Math.max(7,Math.round(.85*k*p.sp))+'px system-ui,sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillText('ЛЁД',0,0);c.restore()
}
function finishLines(color,width){
  c.lineCap='round';c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
// Объединяем только соседние записи одного типа в уже отсортированной очереди.
// Любая модель, ворота или шайба прерывают группу и сохраняют перекрытия.
function drawBoardSegment(q,start){
  const far=q[start].far;
  let end=start+1;
  while(end<q.length&&q[end].kind==='board'&&q[end].far===far)end++;
  if(far){
    boardLayer(q,start,end,'kick','yellow',null,'rgba(120,88,20,0.45)',.6);
    boardLayer(q,start,end,'wall','white',null,'rgba(155,176,196,0.5)',.6);
    boardLayer(q,start,end,'ad','band');
    for(let i=start;i<end;i++)if(q[i].a.panel.ad)boardLabel(q[i].a,q[i].b);
    boardLayer(q,start,end,'edge','cap',null,'rgba(110,16,24,0.6)',.5);
    boardLayer(q,start,end,'glass',null,'rgba(190,224,246,0.16)','rgba(218,240,255,0.28)',.9)
  }else{
    boardLayer(q,start,end,'near',null,'rgba(14,32,52,0.34)','rgba(215,232,245,0.24)',.8);
    c.beginPath();
    for(let i=start;i<end;i++){
      const {a,b}=q[i];appendLine(a.x,a.y,BOARD_H,b.x,b.y,BOARD_H)
    }
    finishLines('rgba(222,64,74,0.55)',1.6);
    boardLayer(q,start,end,'glass',null,'rgba(200,232,250,0.065)','rgba(210,236,255,0.12)',.6)
  }
  c.beginPath();
  let step=false;
  for(let i=start;i<end;i++){
    const {a}=q[i];appendLine(a.x,a.y,BOARD_H,a.x,a.y,a.panel.top);
    if(a.panel.step)step=true
  }
  if(far){
    finishLines('rgba(198,225,244,0.45)',1.1);
    c.beginPath();
    for(let i=start;i<end;i++){
      const {a,b}=q[i];appendLine(a.x,a.y,a.panel.top,b.x,b.y,a.panel.top)
    }
    finishLines('rgba(220,242,255,0.52)',1.5);
    if(step){
      c.beginPath();
      for(let i=start;i<end;i++){
        const a=q[i].a;
        if(a.panel.step)appendLine(a.x,a.y,BOARD_H,a.x,a.y,11.5)
      }
      finishLines('rgba(225,242,255,0.75)',2)
    }
  }else finishLines('rgba(175,205,228,0.22)',1);
  return end-1
}

// Сетка сохраняет число нитей, но на каждое направление приходится один stroke.
// После смены ворот выбираем геометрию по фактическому направлению команды.
const nets=new Map();
function netFor(t){
  const sy=Rink.dir(t),gy=Rink.own(t)/FT;
  let net=nets.get(sy);
  if(net&&net.gy===gy)return net;
  const a=Rink.N/FT,h=Rink.flight.barZ/FT,d=netDepth/FT;
  const pt=(x,y,z)=>[x,gy+y*sy,z];
  const shadow=[pt(-3.2,0,0),pt(3.2,0,0),pt(2.8,-d,0),pt(-2.8,-d,0)];
  const top=[],back=[],across=[],sides=[[],[]];
  for(let i=0;i<=16;i++){
    const dx=-1+i/8,corner=pt(dx*2.8,-1.75,h-.3);
    back.push([pt(dx*2.7,-d,0),corner]);top.push([corner,pt(dx*a,0,h)])
  }
  for(let i=0;i<=10;i++){
    const u=i/10,y=-d+1.5*u,r=2.7+.1*u,z=u*(h-.3);
    across.push([pt(-r,y,z),pt(r,y,z)]);
    for(let j=0;j<2;j++){
      const sign=j?1:-1;sides[j].push([pt(sign*r,y,z),pt(sign*a,0,u*h)])
    }
  }
  net={sy,gy,a,h,d,shadow,back,top,across,sides};
  nets.set(sy,net);return net
}
function drawNetShadow(t){
  if(Y<.01)return;
  const {shadow,gy,sy,d}=netFor(t);
  if(!hiddenBox(-3.2,gy,3.2,gy-sy*d,0,3))fillPoly3D(shadow,'rgba(18,57,96,0.20)')
}
function wires(lines,color,width){
  c.beginPath();
  for(let i=0;i<lines.length;i++){
    const a=lines[i][0],b=lines[i][1];appendLine(a[0],a[1],a[2],b[0],b[1],b[2])
  }
  finishLines(color,width)
}
function netPart(t,part){
  const {sy,gy,a,h,d,back,top,across,sides}=netFor(t);
  if(hiddenBox(-a,gy,a,gy-sy*d,h,k+6))return;
  const size=k*project(0,gy,2).sp;
  const w=v=>Math.max(1,size*v);
  const far=part==='far',rear=sideCam?far:far!==(t===0);
  if(rear){
    wires(back,'rgba(98,126,146,0.65)',w(.04));
    wires(top,'rgba(124,150,171,0.7)',w(.038));
    wires(across,'rgba(86,117,143,0.58)',w(.042));
    strokeLine3D(-2.7,gy-sy*d,0,2.7,gy-sy*d,0,'#a82f42',w(.15));
    strokeLine3D(-2.8,gy-sy*1.75,h-.3,2.8,gy-sy*1.75,h-.3,'#f8f8ff',w(.12))
  }
  for(let j=0;j<2;j++){
    if(sideCam&&j!==(far?0:1))continue;
    const sign=j?1:-1,x=sign*a;
    if(sideCam||rear){
      wires(sides[j],'rgba(115,139,163,0.7)',w(.045));
      strokeLine3D(x,gy,0,sign*2.7,gy-sy*d,0,'#b33a48',w(.16));
      strokeLine3D(x,gy,h,sign*2.8,gy-sy*1.75,h-.3,'#cf3446',w(.135))
    }
    if(sideCam||!rear){
      strokeLine3D(x,gy,0,x,gy,h,'#951428',w(1/6));
      strokeLine3D(x,gy,0,x,gy,h,'#ed3845',w(.105))
    }
  }
  if(sideCam||!rear){
    const from=sideCam&&!far?0:-a,to=sideCam&&far?0:a;
    strokeLine3D(from,gy,h,to,gy,h,'#941429',w(1/6));
    strokeLine3D(from,gy,h,to,gy,h,'#ff3341',w(.105))
  }
}
function drawPuckAndMarker(pk,overlay=false){
  const base=project(pk.x,pk.y,0);
  if(base.clipped)return;
  const topPt=project(pk.x,pk.y,pk.z);
  const r=puckR/FT*k*topPt.sp;
  const isShot=pk.state==='shot',isLoose=pk.state==='loose';
  const showRing=markerMode==='always'||(markerMode==='loose'&&(isLoose||isShot));
  const col=isShot?'#ff9e1b':'#00ecd1';
  const fillCol=isShot?'rgba(255,158,27,0.20)':'rgba(0,236,209,0.16)';

  // Тень на льду всегда в точке (x, y, 0), даже если шайба летит!
  if(!overlay&&pk.z>0.02&&Y>0.02){
    fillPoly3D(iceCirclePts(pk.x,pk.y,0.22,14).map(([x,y])=>[x,y,0]),'rgba(6,20,38,0.38)');
    if(showRing)strokeLine3D(pk.x,pk.y,0,pk.x,pk.y,pk.z,'rgba(255,158,27,0.65)',1.6);
  }
  if(showRing&&overlay){
    if(Y>0.03){
      const iceRing=iceCirclePts(pk.x,pk.y,0.68,24).map(([x,y])=>[x,y,0]);
      fillPoly3D(iceRing,fillCol,'#051626',4.2);
      fillPoly3D(iceRing,null,col,2.1);
    }else{
      c.beginPath();c.arc(base.sx,base.sy,9,0,pi*2);
      c.strokeStyle='#051626';c.lineWidth=4;c.stroke();
      c.strokeStyle=col;c.lineWidth=2;c.stroke();
    }
    if(pk.z>.16){
      c.beginPath();c.arc(topPt.sx,topPt.sy,Math.max(4.4,r+2.6),0,pi*2);
      c.strokeStyle='#ffae27';c.lineWidth=2.2;c.stroke()
    }
    const ay=topPt.sy-Math.max(10,r*2.4);
    c.beginPath();c.moveTo(topPt.sx-6.5,ay-10);c.lineTo(topPt.sx+6.5,ay-10);c.lineTo(topPt.sx,ay);c.closePath();
    c.lineWidth=2.3;c.strokeStyle='#051626';c.stroke();c.fillStyle=col;c.fill();
  }
  if(overlay)return;
  // Две окружности и стенка цилиндра, без увеличения диаметра.
  const ring=iceCirclePts(pk.x,pk.y,puckR/FT,16);
  const a=ring.map(([x,y])=>[x,y,pk.z]),b=ring.map(([x,y])=>[x,y,pk.z+Rink.geo.puckH/FT]);
  fillPoly3D(a,'#060d18');
  // Боковая стенка рисуется одним путём. Дальние и ближние грани
  // обходим в одном направлении на экране, чтобы заливки не вычитались.
  c.beginPath();
  const face=[null,null,null,null];
  for(let i=0;i<16;i++){
    const j=(i+1)%16,dx=ring[j][0]-ring[i][0],dy=ring[j][1]-ring[i][1];
    const front=invD>0?(camX-ring[i][0])*dy-(camY-ring[i][1])*dx>0:sinY*dy-cosY*dx>0;
    const u=front?i:j,v=front?j:i;
    face[0]=a[u];face[1]=b[u];face[2]=b[v];face[3]=a[v];
    tracePolygon(face,false,true)
  }
  c.fillStyle=c.strokeStyle='#08111d';c.lineWidth=.3;c.fill();c.stroke();
  fillPoly3D(b,'#172335','#030911',.65);
}

function oval(g,x,y,rx,ry,fill,stroke,w=1){
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,pi*2);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}
}

return {frame,camSpace,depthAt,project,inverseIce,drawArenaBackdrop,drawIceAndMarkings,drawNetShadow,netPart,
 drawBoardSegment,visibleBoard,isInnerFacing,drawPuckAndMarker,RINK_LOOP,fillPoly3D,iceCirclePts,strokeLine3D,drawIceCircle,oval};
})();
