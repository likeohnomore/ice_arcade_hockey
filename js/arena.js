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

// Предвычисленные царапины льда в мировых координатах (без перерисовки текстуры!)
const SCRATCHES=(()=>{
  let seed=42;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const arr=[];
  for(let i=0;i<680;i++){
    const x=rnd()*83-41.5,y=rnd()*194+3;
    const a=rnd()*pi*2,len=1.8+rnd()*5.2;
    arr.push([x,y,x+Math.cos(a)*len,y+Math.sin(a)*len,i%3===0?0:1]);
  }
  return arr;
})();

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
function tracePolygon(pts,ice=false){
  const n=pts.length;
  if(n<3)return false;
  if(projected.length<2*n)projected=new Float64Array(4*n);
  for(let i=0;i<n;i++){
    const p=pts[i],dx=p[0]-worldX,dy=p[1]-worldY,z=ice?0:p[2];
    const v=dx*sinY+dy*cosY,depth=v*Z+z*Y;
    if(invD>0&&depth>D_clip){
      const cs=clipPolyNear(ice?pts.map(([x,y])=>[x,y,0]):pts);
      if(cs.length<3)return false;
      c.beginPath();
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
  c.beginPath();c.moveTo(projected[0],projected[1]);
  for(let j=2;j<n*2;j+=2)c.lineTo(projected[j],projected[j+1]);
  c.closePath();return true
}
function fillPoly3D(pts3d,fill,stroke,lw=1){
  if(!tracePolygon(pts3d))return;
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
}
function strokeLine3D(x0,y0,z0,x1,y1,z1,stroke,lw=1,cap='round'){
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
  c.beginPath();c.moveTo(pa.sx,pa.sy);c.lineTo(pb.sx,pb.sy);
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
// Кэшируем только статические координаты разметки в футах. Ракурс может
// меняться каждый кадр. Рисунки катка и движущихся объектов здесь не хранятся.
const lineGeometry=[],circleGeometry=[];
let lineIndex,circleIndex;
function fixedCircle(x,y,r,fill,stroke,width,n){
  const i=circleIndex++;
  if(hiddenBox(x-r,y-r,x+r,y+r,0,k+4))return;
  const pts=circleGeometry[i]||=iceCirclePts(x,y,r,n).map(([a,b])=>[a,b,0]);
  fillPoly3D(pts,fill,stroke,Math.max(1,width*k*project(x,y).sp))
}
function drawIceLine(x0,y0,x1,y1,stroke,lwFt=1/6){
  const i=lineIndex++;
  if(hiddenBox(Math.min(x0,x1)-1,Math.min(y0,y1)-1,Math.max(x0,x1)+1,Math.max(y0,y1)+1,0,4))return;
  let points=lineGeometry[i];
  if(!points){
    // Проецируем обе кромки полосы. Толщина на льду одинакова вдоль обеих осей.
    const dx=x1-x0,dy=y1-y0,ratio=lwFt*.5/(Math.hypot(dx,dy)||1);
    const u=-dy*ratio,v=dx*ratio;
    points=lineGeometry[i]=[[x0-u,y0-v,0],[x1-u,y1-v,0],[x1+u,y1+v,0],[x0+u,y0+v,0]]
  }
  fillPoly3D(points,stroke);
  if(lwFt*k*Y<1)strokeLine3D(x0,y0,0,x1,y1,0,stroke,.72,'butt')
}
function isInnerFacing(x,y,nx,ny){
  if(invD>0)return (nx*(camX-x)+ny*(camY-y))>0;
  return (nx*sinY+ny*cosY)>-0.02;
}

// ============================================================================
// ОТРИСОВКА ТРИБУН, ЛЬДА, РАЗМЕТКИ НХЛ, ЛОГОТИПА, БОРТОВ И СТЕКЛА
// ============================================================================
function drawArenaBackdrop(){
  const bg=c.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#060f1d');
  bg.addColorStop(0.55,'#0a1a2e');
  bg.addColorStop(1,'#050e1c');
  c.fillStyle=bg;c.fillRect(0,0,W,H);
  if(Y<0.025)return;

  // Ступенчатая чаша трибун (рисуются только дальние секции за льдом!)
  for(let r=STAND_RINGS.length-1;r>=0;r--){
    const ring=STAND_RINGS[r];
    const pts=ring.pts;
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length];
      // Отбираем дальние участки (чьи внутренние нормали смотрят в сторону камеры)
      if(!isInnerFacing((a.x+b.x)*.5,(a.y+b.y)*.5,a.nx,a.ny))continue;
      const z0=ring.z-2.5,z1=ring.z;
      if(hiddenPanel(a,b,z0,z1,Math.max(6,k*3.3)))continue;
      fillPoly3D(
        [[a.x,a.y,z0],[b.x,b.y,z0],[b.x,b.y,z1],[a.x,a.y,z1]],
        ring.col,'rgba(64,95,126,0.22)',0.8
      );
      if(i%2===0){
        const p=project((a.x+b.x)*.5,(a.y+b.y)*.5,z0+1.1);
        if(!p.clipped&&p.sy>-10&&p.sy<H+10){
          const seatCol=['#1f3a58','#8c282b','#1a558c','#4c6278','#7c6042'][(i*7+r*13)%5];
          c.fillStyle=seatCol;
          c.globalAlpha=0.58;
          c.beginPath();c.arc(p.sx,p.sy,Math.max(1.8,0.65*k*p.sp),0,pi*2);c.fill();
          c.globalAlpha=1;
        }
      }
    }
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
    c.fillStyle='#e8f4fc';c.fillRect(lx,cy-1.5,rw,3);
    c.fillStyle='#f4bd44';c.fillRect(lx,cy+1.5,rw,2.5);
    return;
  }

  c.save();
  if(!tracePolyIce(RINK_ICE_POLY)){c.restore();return;}
  const grad=c.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#d8ebf6');
  grad.addColorStop(0.45,'#f3fbff');
  grad.addColorStop(1,'#e2f1fa');
  c.fillStyle=grad;
  c.fill();
  c.clip();

  // Лёгкие царапины коньков в мировых координатах
  c.lineWidth=1;
  c.strokeStyle='rgba(70,115,152,0.08)';
  c.beginPath();
  const economy=Rink.quality.active==='60';
  for(let i=0;i<SCRATCHES.length;i++){
    const s=SCRATCHES[i];
    // Обе точки лежат на льду. Сохраняем порядок вычислений project без
    // создания массивов и объектов для каждого конца отрезка.
    const ax=s[0]-worldX,ay=s[1]-worldY,bx=s[2]-worldX,by=s[3]-worldY;
    const va=ax*sinY+ay*cosY,vb=bx*sinY+by*cosY,da=va*Z,db=vb*Z;
    if(invD>0&&(da>D_clip||db>D_clip))continue;
    const sa=invD>0?1/Math.max(.16,1-da*invD):1,sb=invD>0?1/Math.max(.16,1-db*invD):1;
    const x0=cx+(ax*cosY-ay*sinY)*k*sa,y0=cy+va*Y*k*sa;
    const x1=cx+(bx*cosY-by*sinY)*k*sb,y1=cy+vb*Y*k*sb;
    if(economy&&((x0<-3&&x1<-3)||(x0>W+3&&x1>W+3)||(y0<-3&&y1<-3)||(y0>H+3&&y1>H+3)))continue;
    c.moveTo(x0,y0);c.lineTo(x1,y1);
  }
  c.stroke();

  lineIndex=circleIndex=0;
  const red='#d63d52',blue='#1e6eb4';
  // Центральная красная линия (12″ = 1 фт) с шашками
  drawIceLine(-RH,100,RH,100,red,1.0,20);
  for(let x=-41.5;x<=41.5;x+=2.4)drawIceLine(x,100,x+0.9,100,'#f7fcff',0.55,1);
  // Судейский полукруг (R=10 фт) у судейского борта
  const refPts=[];for(let i=0;i<=20;i++){const a=-pi/2+i/20*pi;refPts.push([-RH+Math.cos(a)*10,100+Math.sin(a)*10,0]);}
  const refCs=clipPolyNear(refPts);
  if(refCs.length>1){
    c.beginPath();
    refCs.forEach((p,idx)=>{const q=projectCS(p[0],p[1],p[2]);idx?c.lineTo(q.sx,q.sy):c.moveTo(q.sx,q.sy);});
    c.strokeStyle=red;c.lineWidth=Math.max(1,1/6*k*project(-RH,100,0).sp);c.stroke();
  }
  // Центральный круг (R=15 фт) + точка (Ø 12″)
  fixedCircle(0,100,15,null,blue,1/6,52);
  fixedCircle(0,100,0.5,blue,null,0,16);
  // Векторный логотип «ЛЁД» по центру в точной перспективе
  drawLogoOnIce(logo[+sideCam][0],'rgba(25,73,117,0.24)');
  drawLogoOnIce(logo[+sideCam][1],'rgba(213,53,67,0.38)');

  // Обе зоны НХЛ (синие линии на 75 фт, линии ворот на 11 фт, круги, усы, трапеция, площадь ворот)
  for(let end=0;end<2;end++){
    const mapY=y=>end===0?y:200-y;
    const sgn=end===0?1:-1;
    // Синяя линия (1 фт)
    drawIceLine(-RH,mapY(75),RH,mapY(75),blue,1.0,16);
    // Линия ворот (2″ = 1/6 фт)
    drawIceLine(-RH,mapY(11),RH,mapY(11),red,1/6,16);
    // Трапеция НХЛ (22 фт по линии ворот, 28 фт у борта)
    for(const d of [-1,1])drawIceLine(d*11,mapY(11),d*14,mapY(0),red,1/6,4);
    // Нейтральные точки (5 фт от синей линии)
    for(const d of [-1,1])fixedCircle(d*22,mapY(80),1.0,red,red,0.06,20);
    // Торцевые круги (R=15 фт, центры ±22, 31)
    for(const d of [-1,1]){
      const cx=d*22,cy=mapY(31);
      fixedCircle(cx,cy,15,null,red,1/6,44);
      fixedCircle(cx,cy,1.0,red,red,0.06,20);
      // L-метки и «усы»
      for(const b of [-1,1]){
        for(const f of [-1,1]){
          const yy=cy+f*2*sgn,xx=cx+b*0.75;
          drawIceLine(xx,yy,xx,yy+4*f*sgn,red,1/6,1);
          drawIceLine(xx,yy,xx+b*(34/12),yy,red,1/6,1);
          const hh=(5+7/12)/2,xh=cx+b*Math.sqrt(225-hh*hh);
          drawIceLine(xh,cy+hh*f,xh+2*b,cy+hh*f,red,1/6,1);
        }
      }
    }
    // Вратарская площадь (дуга R=6 фт + прямые до линии ворот на ±4 фт)
    const crPts=[[-4,mapY(11)],[-4,mapY(11+Math.sqrt(20))]];
    const a0=Math.acos(-2/3),a1=Math.acos(2/3);
    for(let s=0;s<=18;s++){
      const a=a0+(a1-a0)*(s/18);
      crPts.push([Math.cos(a)*6,mapY(11+Math.sin(a)*6)]);
    }
    crPts.push([4,mapY(11)]);
    if(tracePolyIce(crPts)){
      c.fillStyle='rgba(155,214,246,0.72)';c.fill();
      c.strokeStyle=red;c.lineWidth=Math.max(1.1,1/6*k*project(0,mapY(13),0).sp);c.stroke();
    }
    for(const d of [-1,1])drawIceLine(d*4,mapY(15),d*3.58,mapY(15),red,1/6,1);
  }
  c.restore();

  // Тонкая кромка контакта бортов со льдом
  tracePolyIce(RINK_ICE_POLY);
  c.strokeStyle='rgba(18,52,82,0.45)';
  c.lineWidth=Math.max(1.2,0.18*k);
  c.stroke();
}

// Сортируемый 3D-элемент борта (жёлтая полоса, белый борт, верхняя кромка, стекло и стойки)
function drawBoardSegment(a,b,isFar){
  const mid=(a.y+b.y)*.5,isEnd=mid<75||mid>125;
  const glassTop=isEnd?11.5:8.5;
  // Лёгкое затенение углов по нормали для выраженного объёма
  const shade=0.84+0.16*Rink.clamp(-a.nx*0.35-a.ny*0.45+0.5,0,1);
  const wCol=(r,g,bl,al=1)=>`rgba(${Math.round(r*shade)},${Math.round(g*shade)},${Math.round(bl*shade)},${al})`;

  if(isFar){
    // Дальний борт: плотный, как в NHL 26 (жёлтый отбойник, белый борт, красная/синяя кромка, полупрозрачное стекло)
    fillPoly3D([[a.x,a.y,0],[b.x,b.y,0],[b.x,b.y,KICK_H],[a.x,a.y,KICK_H]],wCol(244,191,68),'rgba(120,88,20,0.45)',0.6);
    fillPoly3D([[a.x,a.y,KICK_H],[b.x,b.y,KICK_H],[b.x,b.y,CAP_H],[a.x,a.y,CAP_H]],wCol(238,244,249),'rgba(155,176,196,0.5)',0.6);
    // Тонкие цветные рекламные вставки / акцент команд на прямых участках
    const segY=(a.y+b.y)*.5;
    if(Math.abs(a.x)>42.1&&segY>32&&segY<168){
      const band=segY<100?'rgba(14,102,198,0.85)':'rgba(210,42,48,0.85)';
      if(Math.floor(segY/14)%2===0){
        fillPoly3D([[a.x,a.y,1.15],[b.x,b.y,1.15],[b.x,b.y,2.75],[a.x,a.y,2.75]],band);
        // Мини-эмблема/полоса «ЛЁД»
        const p0=project(a.x,a.y,1.95),p1=project(b.x,b.y,1.95);
        if(!p0.clipped&&!p1.clipped&&Math.hypot(p1.sx-p0.sx,p1.sy-p0.sy)>24){
          const mx=(p0.sx+p1.sx)*.5,my=(p0.sy+p1.sy)*.5,angTxt=Math.atan2(p1.sy-p0.sy,p1.sx-p0.sx);
          c.save();c.translate(mx,my);c.rotate(Math.abs(angTxt)>pi/2?angTxt+pi:angTxt);
          c.fillStyle='rgba(255,255,255,0.9)';c.font=`900 ${Math.max(7,Math.round(0.85*k*p0.sp))}px system-ui,sans-serif`;
          c.textAlign='center';c.textBaseline='middle';c.fillText('ЛЁД',0,0);
          c.restore();
        }
      }
    }
    const capCol=segY<100?'#1b6ec2':'#d93843';
    fillPoly3D([[a.x,a.y,CAP_H],[b.x,b.y,CAP_H],[b.x,b.y,BOARD_H],[a.x,a.y,BOARD_H]],capCol,'rgba(110,16,24,0.6)',0.5);
    // Стекло + вертикальные стойки/стыки
    fillPoly3D([[a.x,a.y,BOARD_H],[b.x,b.y,BOARD_H],[b.x,b.y,glassTop],[a.x,a.y,glassTop]],'rgba(190,224,246,0.16)','rgba(218,240,255,0.28)',0.9);
    strokeLine3D(a.x,a.y,BOARD_H,a.x,a.y,glassTop,'rgba(198,225,244,0.45)',1.1);
    strokeLine3D(a.x,a.y,glassTop,b.x,b.y,glassTop,'rgba(220,242,255,0.52)',1.5);
    // Ступенька перехода между стеклом 8 фт и 5 фт
    if((a.y<75&&b.y>=75)||(a.y<=125&&b.y>125)||(b.y<75&&a.y>=75)||(b.y<=125&&a.y>125)){
      strokeLine3D(a.x,a.y,BOARD_H,a.x,a.y,11.5,'rgba(225,242,255,0.75)',2);
    }
  }else{
    // Ближний борт: аккуратный полупрозрачный «срез» в стиле NHL 26, чтобы шайба и игроки у борта всегда были видны
    fillPoly3D([[a.x,a.y,0],[b.x,b.y,0],[b.x,b.y,BOARD_H],[a.x,a.y,BOARD_H]],'rgba(14,32,52,0.34)','rgba(215,232,245,0.24)',0.8);
    strokeLine3D(a.x,a.y,BOARD_H,b.x,b.y,BOARD_H,'rgba(222,64,74,0.55)',1.6);
    fillPoly3D([[a.x,a.y,BOARD_H],[b.x,b.y,BOARD_H],[b.x,b.y,glassTop],[a.x,a.y,glassTop]],'rgba(200,232,250,0.065)','rgba(210,236,255,0.12)',0.6);
    strokeLine3D(a.x,a.y,BOARD_H,a.x,a.y,glassTop,'rgba(175,205,228,0.22)',1.0);
  }
}

// ============================================================================
// 3D-ВОРОТА (ПРОЁМ 6×4 ФТ, ГЛУБИНА 40″, РАЗДЕЛЕНИЕ НА ДАЛЬНЮЮ И БЛИЖНЮЮ ЧАСТИ)
// ============================================================================
function drawNetShadow(t){
  if(Y<0.01)return;
  const sy=Rink.dir(t),gy=Rink.own(t)/FT;
  const poly=[[ -3.2,gy,0],[3.2,gy,0],[2.8,gy-(netDepth/FT)*sy,0],[-2.8,gy-(netDepth/FT)*sy,0]];
  fillPoly3D(poly,'rgba(18,57,96,0.20)');
}
function netPart(t,part){
  const sy=Rink.dir(t),gy=Rink.own(t)/FT;
  const a=Rink.N/FT,h=Rink.flight.barZ/FT;
  if(hiddenBox(-a,gy,a,gy-sy*netDepth/FT,h,k+6))return;
  const wAt=(x,y,z)=>[x,gy+y*sy,z];
  const pRef=project(0,gy,2);
  const wS=size=>Math.max(1,size*k*pRef.sp);

  const drawSide=(d)=>{
    for(let i=0;i<=10;i++){
      const u=i/10,ry=-(netDepth/FT)+1.5*u,r=2.7+0.1*u;
      strokeLine3D(...wAt(d*r,ry,u*(h-0.3)),...wAt(d*a,0,u*h),'rgba(115,139,163,0.7)',wS(0.045));
    }
    strokeLine3D(...wAt(d*a,0,0),...wAt(d*2.7,-(netDepth/FT),0),'#b33a48',wS(0.16));
    strokeLine3D(...wAt(d*a,0,h),...wAt(d*2.8,-1.75,h-0.3),'#cf3446',wS(0.135));
  };
  const drawPost=(d)=>{
    strokeLine3D(...wAt(d*a,0,0),...wAt(d*a,0,h),'#951428',wS(1/6));
    strokeLine3D(...wAt(d*a,0,0),...wAt(d*a,0,h),'#ed3845',wS(0.105));
  };
  const drawBackAndTop=()=>{
    for(let i=0;i<=16;i++){
      const dx=-1+i/8;
      strokeLine3D(...wAt(dx*2.7,-(netDepth/FT),0),...wAt(dx*2.8,-1.75,h-0.3),'rgba(98,126,146,0.65)',wS(0.04));
      strokeLine3D(...wAt(dx*2.8,-1.75,h-0.3),...wAt(dx*a,0,h),'rgba(124,150,171,0.7)',wS(0.038));
    }
    for(let i=0;i<=10;i++){
      const u=i/10,ry=-(netDepth/FT)+1.5*u,r=2.7+0.1*u;
      strokeLine3D(...wAt(-r,ry,u*(h-0.3)),...wAt(r,ry,u*(h-0.3)),'rgba(86,117,143,0.58)',wS(0.042));
    }
    strokeLine3D(...wAt(-2.7,-(netDepth/FT),0),...wAt(2.7,-(netDepth/FT),0),'#a82f42',wS(0.15));
    strokeLine3D(...wAt(-2.8,-1.75,h-0.3),...wAt(2.8,-1.75,h-0.3),'#f8f8ff',wS(0.12));
  };
  if(sideCam){
    if(part==='far'){
      drawBackAndTop();drawSide(-1);drawPost(-1);
      strokeLine3D(...wAt(-a,0,h),...wAt(0,0,h),'#941429',wS(1/6));
      strokeLine3D(...wAt(-a,0,h),...wAt(0,0,h),'#ff3341',wS(0.105));
    }else{
      drawSide(1);drawPost(1);
      strokeLine3D(...wAt(0,0,h),...wAt(a,0,h),'#941429',wS(1/6));
      strokeLine3D(...wAt(0,0,h),...wAt(a,0,h),'#ff3341',wS(0.105));
    }
  }else{
    const frontFar=(t===0);
    const showBack=(part==='far'&&!frontFar)||(part==='near'&&frontFar);
    if(showBack){
      drawBackAndTop();drawSide(-1);drawSide(1);
    }else{
      drawPost(-1);drawPost(1);
      strokeLine3D(...wAt(-a,0,h),...wAt(a,0,h),'#941429',wS(1/6));
      strokeLine3D(...wAt(-a,0,h),...wAt(a,0,h),'#ff3341',wS(0.105));
    }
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
  for(let i=0;i<16;i++){const j=(i+1)%16;fillPoly3D([a[i],b[i],b[j],a[j]],'#08111d','#08111d',.3)}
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
