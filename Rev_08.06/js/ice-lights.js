'use strict';
(()=>{
 const {scene,view,iceShow:show,geo:{FT},clamp}=Rink,{c}=view;
 const {PI,abs,sin,cos,max,min}=Math;
 const {project,strokeLine3D:line}=scene;
 const {world,ramp,cast}=show;
 const two=2*PI;
 // Проходы шириной в одну секцию. Левая калитка со стороны судей видна в обеих проекциях.
 function opening(f){return f.award?0:f.entrance?f.gate:1-show.windowed(f.beat,3.8,44.2,1.56)}
 function door(a,b,f){
  const y=abs((a.y+b.y)*.5-100);
  if(f.entrance&&!f.sideCam&&a.x<0&&a.y<=100&&b.y<=100)return false;
  if(f.sideCam&&a.x>0||a.x>0&&a.y>=100&&b.y>=100)return false;
  return opening(f)>0&&abs(a.x)>42.4&&abs(b.x)>42.4&&y>6&&y<12
 }
 // Уходящая в бок секция борта. После закрытия её заменяет исходный борт арены.
 function panel(f,{a,b,far}){
  const u=opening(f);if(u>=1)return;
  const x=a.x,from=a.y,to=b.y+(a.y-b.y)*u;
  const quad=(z,h,col)=>scene.fillPoly3D([[x,from,z],[x,to,z],[x,to,h],[x,from,h]],col);
  c.save();c.globalAlpha=1-.6*f.fade;
  quad(0,.65,'#d9b046');quad(.65,3.25,'#d0dbe2');quad(3.25,3.5,(a.y+b.y)<200?'#1e70bc':'#d73343');
  quad(3.5,8.5,'rgba(189,223,246,.16)');
  line(x,to,0,x,to,8.5,'#dae9fa82',1.25);c.restore()
 }
 function gates(f){
  const open=opening(f);if(!open)return;
  c.save();c.globalAlpha=open;
  for(const x of [-42.5,42.5])for(const y of [91,109]){
   if(x>0&&y>100||f.entrance&&!f.sideCam&&x<0&&y<100)continue;
   const back=x+Math.sign(x)*8;
   if(x>0&&f.sideCam)continue;
   const box=(x,y,h)=>[x,y,h];
   if(x<0&&f.sideCam||!f.sideCam){
    scene.fillPoly3D([box(x,y-3,0),box(back,y-3,0),box(back,y+3,0),box(x,y+3,0)],'#95b6c8');
    scene.fillPoly3D([box(back,y-3,0),box(back,y+3,0),box(back,y+3,8.5),box(back,y-3,8.5)],'#061628');
    for(let d of [-3,3]){
     scene.fillPoly3D([box(x,y+d,0),box(back,y+d,0),box(back,y+d,8.5),box(x,y+d,8.5)],'#123352');
     line(x,y+d,0,x,y+d,8.45,'#7db7d2',max(1.3,f.k*.12))
    }
    line(x,y-3,8.45,x,y+3,8.45,'#84ecd9',max(1.1,f.k*.13))
   }
  }
  c.restore()
 }
 function stands(f){
  if(!f.fade)return;
  c.save();
  c.fillStyle='rgba(2,10,35,'+(.66*f.fade)+')';c.fillRect(0,0,f.W,f.H);
  if(!Rink.quality.economy&&Rink.crowd.mode()!=='off'&&f.Y>.025){
   const b=f.beat;
   for(let j=0;j<196;j++){
    const i=j%9,x=f.sideCam?-46-i*2.7:45*sin(j*91.28),y=f.sideCam?100+77*sin(j*91.28):-3-i*2.7;
    const p=project(x,y,4.4+i*1.52);
    if(p.sx<0||p.sx>f.W||p.sy<0||p.sy>f.H)continue;
    const a=sin(b*1.12+j*4.6);
    c.globalAlpha=f.fade*max(0,a)**6;
    if(c.globalAlpha<.13)continue;
    c.fillStyle=j%3?'#acdcff':'#ffe6af';c.beginPath();c.arc(p.sx,p.sy,max(1.65,f.k*.114*p.sp),0,two);c.fill();
   }
  }
  c.restore()
 }
 // Пятно света лежит на льду. Его оси вычисляются по проекции центра и единичных векторов.
 function pool(f,u,v,radius,col,strength,soft=0){
  const xy=world(u,v,f.sideCam),p=project(...xy),q=project(...world(u+1,v,f.sideCam)),r=project(...world(u,v+1,f.sideCam));
  if(p.clipped||f.Y<.02)return;
  c.save();
  c.transform((q.sx-p.sx)*radius,(q.sy-p.sy)*radius,(r.sx-p.sx)*radius,(r.sy-p.sy)*radius,p.sx,p.sy);
  const grad=c.createRadialGradient(0,0,0,0,0,1.05);
  grad.addColorStop(0,col+'1)');grad.addColorStop(soft?.32:.65,col+(soft?'.55)':'.89)'));grad.addColorStop(soft?.82:.88,col+(soft?'.05)':'.67)'));grad.addColorStop(1,col+'0)');
  c.globalAlpha=strength;c.fillStyle=grad;c.fillRect(-1.06,-1.06,2.12,2.12);c.restore()
 }
 function beam(f,u,v,index,arrival){
  if(f.Y>.79||f.Y<.015||f.wide||Rink.quality.economy)return;
  const p=project(...world(u,v,f.sideCam));
  const x=f.W*.5+(index-2)*f.k*19+f.k*18*sin(f.beat*.27+index*.8),y=-f.k*9,r=4.2*f.k*p.sp;
  if(p.sy<0)return;
  const tone=f.entrance?.final||f.fest?.final?'255,219,131':index%2?'126,176,255':'165,226,255';
  c.save();c.globalAlpha=.72*f.fade*arrival;
  const gl=c.createLinearGradient(x,y,p.sx,p.sy);
  gl.addColorStop(0,'rgba('+tone+',.28)');gl.addColorStop(.52,'rgba('+tone+',.08)');gl.addColorStop(1,'rgba('+tone+',.15)');
  c.fillStyle=gl;c.beginPath();c.moveTo(x-r*.31,y);c.lineTo(x+r*.31,y);
  c.lineTo(p.sx+r,p.sy);c.quadraticCurveTo(p.sx,p.sy+r*f.Y*1.2,p.sx-r,p.sy);c.closePath();c.fill();
  c.restore()
 }
 function iceClip(){
  c.beginPath();
  for(const p of scene.RINK_LOOP){const s=project(p.x,p.y);c.lineTo(s.sx,s.sy)}
  c.closePath();c.clip()
 }
 function floor(f){
  const {fade,beat:b,pulse}=f;
  if(f.award)return Rink.cupVictory.floor(f);
  gates(f);
  if(f.entrance)return Rink.cupEntrance.floor(f);
  if(fade&&f.Y>.01){
   c.save();iceClip();
   const g=c.createLinearGradient(0,0,0,f.H);g.addColorStop(0,'#051739');g.addColorStop(.48,'#12356b');g.addColorStop(1,'#081c40');
   c.fillStyle=g;c.globalAlpha=fade*(.89-.042*pulse);c.fillRect(0,0,f.W,f.H);c.globalAlpha=1;
   c.globalCompositeOperation="screen";
   pool(f,0,0,29,'rgba(61,131,199,',fade*.48,1);
   const shift=sin(b*PI/8);
   for(const d of [-1,1]){
    pool(f,d*(21+6*cos(b*.34)),11*shift*d,16,'rgba('+show.accent+',',fade*(.52+.13*pulse),1);
    pool(f,d*(24-8*cos(b*.36)),-15*shift*d,13,'rgba(51,164,255,',.52*fade,1)
   }
   if(f.fest)Rink.cupVictory.danceFloor(f);
   for(const m of cast.men){
    const u=m.u+.72*sin(b*.61+m.slot),v=m.v+.5*cos(b*.5);
    pool(f,u,v,5.3+.32*pulse,'rgba(118,184,255,',.8*fade*m.arrival,1);
    pool(f,u,v,4.36+.24*pulse,'rgba(202,235,255,',fade*(.6+.1*pulse)*m.arrival)
   }
   c.restore();
   for(const m of cast.men)beam(f,m.u,m.v,m.performer,m.arrival)
  }
  // Две короткие борозды от лезвий. Номер можно перематывать в обе стороны.
  if(f.Y>.025)for(const m of cast.men){
   if(m.arrival<.2)continue;
   if(m.speed>2.9&&!Rink.quality.economy)for(const d of [-1,1]){
    c.save();c.beginPath();let used=false;
    for(let j=0;j<10;j++){
     const [u,v,on]=show.path(m.slot,b-j*.093,f.sideCam);
     if(!on)break;
     const p=project(...world(u+d*.28,v,f.sideCam));
     if(!used)c.moveTo(p.sx,p.sy);else c.lineTo(p.sx,p.sy);
     used=true
    }
    c.lineWidth=max(.74,.054*f.k);c.strokeStyle=fade?'#edffff83':'#4c7f9b46';c.stroke();c.restore()
   }
   const x=m.x/FT,y=m.y/FT,color='rgba(8,24,51,'+(.21-.12*m.jump)+')';
   scene.drawIceCircle(x,y,1.16-m.jump*.15,color,null,.1,18);
   if(fade>.1){
    const dx=.84*m.slot+.55*sin(b*.41),dy=3.36+.36*sin(b*.39);
    const poly=[[-.48,.08],[.44,0],[dx*.6+.56,dy*.56],[dx+.38,dy-.13],[dx+.32,dy+.17],[dx,dy+.4],[dx-.3,dy+.24],[dx-.36,dy-.08],[dx*.6-.65,dy*.56]];
    scene.fillPoly3D(poly.map(([u,v])=>[...world(m.u+u,m.v+v,f.sideCam),.01]),'rgba(8,25,66,'+fade*(.26-.13*m.jump)+')')
   }
  }
 }
 function foreground(f){
  if(f.fest)Rink.cupVictory.foil(f);
  if(!f.fade||Rink.quality.economy)return;
  c.save();
  const g=c.createRadialGradient(f.W/2,f.cy,min(f.W,f.H)*.23,f.W/2,f.cy,Math.hypot(f.W,f.H)*.56);
  g.addColorStop(0,'rgba(3,10,40,0)');g.addColorStop(1,'rgba(3,10,40,.37)');
  c.globalAlpha=f.fade;c.fillStyle=g;c.fillRect(0,0,f.W,f.H);
  c.restore()
 }
 Object.assign(show,{floor,foreground,door,panel,stands,pool,beam,iceClip})
})();
