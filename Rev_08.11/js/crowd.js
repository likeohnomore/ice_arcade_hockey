// Трибуны. Ряды следуют геометрии площадки, а секции зрителей рисуются из одного атласа.
'use strict';
Rink.crowd=(()=>{
 const {state:s,view:v,quality,scene,kits,clamp,geo:{FT}}=Rink;
 const names={auto:'Авто',dynamic:'Динамические',static:'Статичные',scenes:'Только в сценах',off:'Выключены'};
 const grades=['off','static','dynamic'];
 let selected=null,level=2,match,elapsed=0,frames=0,stable=0,hold=0,fast=0;
 let atlas=null,atlasPoses=0,layout=null,uniform=null,lastEvents,lastSave0,lastSave1,cheer=-1,until=0;
 function reset(events){
  match=events;level=2;elapsed=frames=stable=hold=fast=0
 }
 const choice=()=>selected??(quality.economy?'off':'auto');
 function release(){
  atlas?.close?.();atlas=uniform=null
 }
 function set(id){
  selected=Object.hasOwn(names,id)?id:null;
  if(choice()==='off'){release();layout=null}
  else if((choice()==='static'||v.reduce)&&atlasPoses>1)release();
  lastEvents=null;reset(s.events);v.redraw=true;
  Rink.main.perf?.graphicsChanged()
 }
 function mode(){
  if(Rink.main.deviceTest)return 'off';
  let id=choice();
  if(id==='off'&&atlas)release();
  if(id==='scenes')return Rink.post.active?(v.reduce?'static':'dynamic'):'off';
  if(id==='auto')id=grades[match===s.events?level:2];
  return id==='dynamic'&&v.reduce?'static':id
 }
 // Считаем только интервалы активной игры. Для снижения нужны два окна,
 // для возврата три. Порог 120 Гц используем только при фактически быстрых кадрах.
 function observe(ms,events){
  if(match!==events)reset(events);
  if(choice()!=='auto'||!(ms>0))return;
  ms=Math.min(ms,250);
  if(hold>0){hold-=ms;return}
  elapsed+=ms;frames++;if(ms<10)fast++;
  if(elapsed<1800)return;
  const hz=1000*frames/elapsed,high=!quality.frameLimit&&fast>frames*.45;
  const step=hz<(high?94:54)?-1:hz>(high?111:58)?1:0;
  elapsed=frames=fast=0;
  stable=step&&Math.sign(stable)===step?stable+step:step;
  if(stable<=-2||stable>=3){
   const next=clamp(level+step,0,2);
   if(next!==level){level=next;hold=9000}
   stable=0
  }
 }

 // Один рисунок вмещает шесть соседей. Положение рук и шарфа меняется
 // на том же месте. Порядок зрителей не зависит от генератора случайных чисел матча.
 const w=144,h=78,variants=8,poses=6,rows=10;
 function texture(poses){
  const bitmap=typeof OffscreenCanvas!=='undefined'&&typeof OffscreenCanvas.prototype.transferToImageBitmap==='function';
  const image=bitmap?new OffscreenCanvas(w*variants,h*poses*2):document.createElement('canvas');
  if(!bitmap){image.width=w*variants;image.height=h*poses*2}
  const c=image.getContext('2d',{willReadFrequently:true});
  const shade=(a,b,t)=>kits.hex(kits.mix(a,b,t));
  function rect(x,y,width,height,color){
   c.fillStyle=color;c.fillRect(x,y,width,height)
  }
  function oval(x,y,rx,ry,color){
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()
  }
  function line(x,y,b,d,width,color){
   c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(b,d);c.stroke()
  }
  for(let team=0;team<2;team++){
   const k=s.uniform?.sets[team]??{main:team?0x2074c9:0xda384f,second:0xf5fbff,trim:0xf4c756};
   const club=k.y>.7?k.second:k.main,accent=k.y>.7?k.main:k.second;
   const light=shade(accent,0xe5f2ff,.53),gold=shade(k.trim,0xf2f9ff,.12);
   const main=shade(club,0x366291,.18),ink=shade(club,0x020e23,.64);
   for(let variant=0;variant<variants;variant++)for(let pose=0;pose<poses;pose++){
    c.save();c.translate(variant*w,(team*poses+pose)*h);
    c.beginPath();c.rect(0,0,w,h);c.clip();c.lineCap='round';
    rect(0,60,w,18,'#0c1a2c');rect(0,75,w,3,'#21324a');
    for(let i=0;i<6;i++){
     const n=(team*463+variant*73+i*157+33)%283;
     const x=12+i*24+(n%3-1)*1.5;
     rect(x-11,49,22,22,'#1e344e');rect(x-9,48,18,3,'#394e64');
     if(i===5&&variant%3===0){
      rect(121,46,23,32,'#172a3d');
      for(let j=49;j<78;j+=9){rect(122,j,21,2,'#41536b');rect(123,j,3,2,'#e5af67')}
      continue
     }
     const up=pose>=3&&n%9!==1,lean=pose===1&&n%3===0?2:pose===2&&n%4===0?-2:0;
     const y=43+(n%6)- (up?11+(pose===4?4:0):0)- (pose===2&&n%3===1?3:0);
     const skin=['#dd9876','#f3be91','#ba795a','#f7cba8','#945f50'][n%5];
     const hair=['#171626','#684637','#c3844b','#302331'][n%4];
     const coat=[club,club,0x35526e,0x10233e,club,accent,k.trim,0x18263b,club][n%9];
     const cloth=shade(coat,0x0b1c34,.12),dark=shade(coat,0x020d22,.55),shine=shade(coat,0xd3eaff,.27);
     const band=n%3?light:gold;
     // Плечи, теневая сторона свитера, ворот, две полоски внизу.
     oval(x,y+15,11,10,dark);rect(x-9,y+12,18,19,cloth);
     rect(x-9,y+15,3,15,dark);rect(x-6,y+24,15,2,band);rect(x-6,y+28,15,2,dark);
     line(x-7,y+10,x+6,y+10,3,shine);rect(x-2,y+14,5,5,band);
     for(const side of [-1,1]){
      const arm=up&&(n%3!==0||side===1)||!up&&pose===1&&n%7===0;
      const ex=x+side*(arm?9:8),ey=y+(arm?0:20);
      const hand=x+side*(arm?8:4),hy=y+(arm?-10-(pose===4?3:0):18);
      line(x+side*7,y+12,ex,ey,6,dark);line(ex,ey,hand,hy,5,cloth);
      line(ex-1,ey,ex+1,ey,2.4,band);oval(hand,hy,2.6,3,skin)
     }
     const head=x+lean;
     oval(head,y+2,6.6,8,'#0d182a');oval(head,y+1,5.4,6.6,skin);
     oval(head-1,y-4,6,3.8,hair);rect(head-5,y-3,2,5,hair);
     rect(head-3,y+1,1.3,1.5,ink);rect(head+2,y+1,1.3,1.5,ink);
     if(n%4!==1){
      oval(head,y-5,6.5,5,n%2?main:ink);rect(head-7,y-5,14,2.8,band);
      if(n%3===0)oval(head,y-10,2.6,2.6,band)
     }
     if(up&&n%4===2){
      rect(x-11,y-16,22,6,main);rect(x-9,y-16,3,6,light);rect(x+5,y-16,3,6,light);
      rect(x-3,y-14,6,2,gold)
     }else if(n%3===1){
      rect(x-6,y+7,13,3,band);rect(x+4,y+9,3,9,band);rect(x+4,y+14,3,2,main)
     }
    }
    // Синий свет арены смягчает контраст на фоне белого льда.
    rect(0,21,w,57,'rgba(6,23,45,.21)');
    c.restore()
   }
  }
  if(bitmap)try{return image.transferToImageBitmap()}catch{}
  return image
 }
 // Раскладываем места по дугам и прямым в футах. Полосы соседних рядов
 // немного сдвинуты, ступени и проходы остаются на одних осях.
 function blocks(){
  const list=[],corner=Rink.R/FT,half=Rink.B/FT-corner,far=Rink.H/FT-corner;
  for(let row=rows-1;row>=0;row--){
   const radius=corner+4+row*3.25,z=1.1+row*1.83;
   let index=0;
   function section(x,y,b,d){
    const dx=b-x,dy=d-y,len=Math.hypot(dx,dy);
    const variant=[0,5,2,3,7,1,6,4][(index*3+row*5+Math.floor(index/3))%8];
    const away=index%12===2||index%12===3||index%12===9||index===42;
    list.push({x,y,b,d,z,nx:-dy/len,ny:dx/len,variant,away,row,index:index++})
   }
   for(let i=0;i<4;i++){
    const cx=i<2?half:-half,cy=i===0||i===3?corner:far;
    const theta=(i-1)*Math.PI/2;
    let x=cx+radius*Math.cos(theta),y=cy+radius*Math.sin(theta);
    for(let j=1;j<=5;j++){
     const a=theta+j*Math.PI/10,b=cx+radius*Math.cos(a),d=cy+radius*Math.sin(a);
     section(x,y,b,d);x=b;y=d
    }
    const count=i%2?2:10,dx=i%2?(i===1?-half:half):0,dy=i%2?0:(i===0?1:-1)*(far-corner)/count;
    for(let j=0;j<count;j++){section(x,y,x+dx,y+dy);x+=dx;y+=dy}
   }
  }
  return list
 }
 function reaction(){
  if(lastEvents!==s.events){
   lastEvents=s.events;lastSave0=s.saves[0];lastSave1=s.saves[1];until=0
  }
  if(lastSave0!==s.saves[0]||lastSave1!==s.saves[1]){
   cheer=s.saves[0]>lastSave0?0:1;until=s.age+.95;
   lastSave0=s.saves[0];lastSave1=s.saves[1]
  }
  if(s.phase==='goal')return s.goalTeam;
  if(Rink.post.focus)return s.score[0]>s.score[1]?0:1;
  if(s.phase==='whistle'&&s.rules.last?.reason==='cover')return s.rules.last.team;
  return s.phase==='live'&&s.age<until?cheer:-1
 }
 function draw(id){
  const c=v.c,f=v.optics;
  const {W,H,k,Y,Z,sinY,cosY,worldX,worldY,cx,cy,invD,D_clip}=f;
  const sx=v.can.width/W,sy=v.can.height/H;
  const moving=id==='dynamic',team=moving?(f.replay?f.cheering:reaction()):-1;
  const time=moving?(f.replay?f.age:s.age+(Rink.post.focus?Rink.post.elapsed:0)):0;
  const host=s.uniform?.host??0,near=f.wide||Y>.8;
  if(!layout)layout=blocks();
  // Каждый участок проецируем по обеим точкам.
  // Достаточно одного drawImage на секцию. Лёд, стекло и борта перекроют её.
  c.save();
  for(const a of layout){
   // При снижении уровня сохраняем первые шесть рядов у стекла.
   if(!moving&&a.row>=6)continue;
   const facing=a.nx*sinY+a.ny*cosY;
   // В общем плане видна вся чаша. Ближние ряды остаются ниже линии
   // взгляда, чтобы сквозь срез борта никогда не проступали болельщики.
   if(!near&&!scene.isInnerFacing(a.x,a.y,a.nx,a.ny))continue;
   if(f.replay&&!f.mask&&!near&&facing<.08)continue;
   const z=a.z*clamp(1+facing*1.7,0,1);
   const dx=a.x-worldX,dy=a.y-worldY,bx=a.b-worldX,by=a.d-worldY;
   const u=dx*cosY-dy*sinY,v0=dx*sinY+dy*cosY;
   const u1=bx*cosY-by*sinY,v1=bx*sinY+by*cosY;
   const depth=v0*Z+z*Y,d1=v1*Z+z*Y;
   if(depth>D_clip||d1>D_clip)continue;
   const p=k/Math.max(.16,1-depth*invD),q=k/Math.max(.16,1-d1*invD);
   const x0=cx+u*p,x1=cx+u1*q;
   const height=(p+q)*.5*(7.5*Z+5.25*Y);
   if(Math.max(x0,x1)<-height||Math.min(x0,x1)>W+height)continue;
   const y0=cy+(v0*Y-z*Z)*p,y1=cy+(v1*Y-z*Z)*q;
   if(Math.max(y0,y1)+height<0||Math.min(y0,y1)-height>H)continue;
   // Вдоль борта зрителей видно сверху. Разворачиваем секцию к площадке
   // по касательной к ряду, иначе в общем плане она сжимается до линии.
   const tx=x1-x0,ty=y1-y0,span=Math.sqrt(tx*tx+ty*ty);
   if(span<1)continue;
   const lean=ty/span,topX=height*lean,topY=height*tx/span;
   if(Math.max(x0,x1)+Math.max(0,topX)<0||Math.min(x0,x1)+Math.min(0,topX)>W||
    Math.max(y0,y1)-Math.min(0,topY)<0||Math.min(y0,y1)-Math.max(0,topY)>H)continue;
   if(!atlas||uniform!==s.uniform||moving&&atlasPoses===1){
    release();atlasPoses=moving?poses:1;
    atlas=texture(atlasPoses);uniform=s.uniform
   }
   const side=a.away?1-host:host;
   let pose=0;
   if(moving){
    const beat=Math.floor(time*5+a.index*.67+a.row*.42);
    if(team===side)pose=3+beat%3;
    else if(team<0)pose=Math.floor(beat/3)%3
   }
   const scale=(1+.65/span)/w;
   c.setTransform(sx*tx*scale,sy*ty*scale,-sx*topX/h,sy*topY/h,sx*(x0+topX),sy*(y0-topY));
   c.globalAlpha=(1-a.row*.043)*clamp(.84+facing*.58,.32,1);
   c.drawImage(atlas,a.variant*w,(side*atlasPoses+pose)*h,w,h,0,0,w,h)
  }
  c.restore()
 }
 function stadiumData(id){
  const moving=id==='dynamic',team=moving?reaction():-1;
  if(!layout)layout=blocks();
  if(!atlas||uniform!==s.uniform||moving&&atlasPoses===1){
   release();atlasPoses=moving?poses:1;atlas=texture(atlasPoses);uniform=s.uniform
  }
  return {atlas,atlasPoses,layout,moving,team,host:s.uniform?.host??0,time:s.age+(Rink.post.focus?Rink.post.elapsed:0)}
 }
 return {names,set,mode,observe,draw,stadiumData,get choice(){return choice()},get cached(){return !!atlas}}
})();
