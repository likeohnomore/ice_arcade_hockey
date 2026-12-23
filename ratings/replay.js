'use strict';
const Replay=(()=>{
 const c=Rink.view.c,canvas=c.canvas,{clamp,mix}=Rink;
 const team=['#cb3341','#1066bd'],names=['91','97'];
 let width,height,scale;
 function resize(){
  const rect=canvas.getBoundingClientRect();
  width=rect.width;height=rect.height;
  scale=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
  c.setTransform(scale,0,0,scale,0,0)
 }
 function line(x,y,r,b,ink,w=1){
  c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(r,b);c.stroke()
 }
 function oval(x,y,rx,ry,ink,outline,w=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(ink){c.fillStyle=ink;c.fill()}
  if(outline){c.strokeStyle=outline;c.lineWidth=w;c.stroke()}
 }
 function txt(label,x,y,size,ink,align='center'){
  c.font='bold '+size+'px Arial, sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=ink;c.fillText(label,x,y)
 }
 function badge(label,x,y,color,size,align=false){
  c.font='bold '+size+'px Arial, sans-serif';
  let w=c.measureText(label).width+14;
  c.fillStyle=color;c.beginPath();c.roundRect(align?x-w:x,y,w,size+10,6);c.fill();
  txt(label,align?x-w/2:x+w/2,y+size/2+5,size,'white')
 }
 function ice(w,h){
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#c7e0f0');g.addColorStop(.46,'#eef9ff');g.addColorStop(1,'#d7eafa');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.save();
  for(let i=1;i<95;i++){
   let x=(Math.sin(i*17)+1)*.5*w,y=(Math.sin(i*73)+1)*.5*h;
   line(x,y,x+Math.cos(i)*w*.15,y+h*.08,'#588bb209',.84)
  }
  c.restore()
 }
 function boards(w,h){
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#9cbace');g.addColorStop(.7,'#e1eff8');g.addColorStop(1,'#ffffff');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  line(0,1,w,1,'#ab414b',3);
  for(let j=0;j<w;j+=68)line(j,3,j,h,'#63799740');
  line(0,h,w,h,'#e9b657',4);line(0,h+3,w,h+3,'#9bb7ca',1)
 }
 function pose(a,t){
  const frames=a.frames;let i=0;
  while(i+1<frames.length&&frames[i+1].time<=t)i++;
  const f=frames[i],b=frames[i+1];
  if(!b)return f;
  let k=(t-f.time)/(b.time-f.time);
  function lerp(o,n,keys){
   const q={...o};
   for(const v of keys)if(Number.isFinite(o[v])&&Number.isFinite(n[v]))q[v]=mix(o[v],n[v],k);
   return q
  }
  const pts=f.pts.map((u,j)=>{
   const q=lerp(u,b.pts[j],['x','y','step','lean','drive','transfer','glance','braking','drop','wind','follow','handReach','secondReach','reach','poke','down']);
   if(u.stick)q.stick=lerp(u.stick,b.pts[j].stick,['x','y']);
   return q
  });
  return {time:t,pts,p:f.p&&b.p?lerp(f.p,b.p,['x','y','z']):null}
 }
 function player(u,x,y,size,side,tilt,time){
  c.save();
  const turn=Rink.view.optics;
  turn.Y=tilt;turn.Z=Math.sqrt(1-tilt*tilt);turn.sinY=side?1:0;turn.cosY=side?0:1;
  oval(x,y,size*19,size*6,'#1334522b');
  if(u.kit!==2)oval(x,y,22*size,9*size,null,team[u.kit]+'9c',1.6);
  Rink.state.age=time;c.translate(x,y);c.scale(size,size);
  Rink.players.draw(u);c.restore()
 }
 Rink.view.optics={qx:0,qy:0,qz:0,clipLocal:999};
 function sprint(replays,t){
  const w=width,h=height,small=w<540,x0=w*.13,x1=w*.85,bh=h*.085;
  const sz=Math.min(w/373,h/211);
  ice(w,h);boards(w,bh);
  c.save();
  const middle=(x1+x0)/2;
  for(let r of [.12,.135])oval(middle,h*.55,w*r,w*r*.43,null,'#628cac38',2);
  line(middle,bh+3,middle,h,'#e6535b41',6);
  c.setLineDash([6,7]);line(x0,h*.55,x1,h*.55,'#39719955',1.5);c.setLineDash([]);
  for(let m=0;m<=20;m++){
   const x=mix(x0,x1,m/20);
   line(x,h-8,x,h-(m%5?12:19),'#47668480',m%5?1:2);
   if(m%5===0){
    line(x,bh+3,x,h-26,m===0?'#3775ad9c':m===20?'#ce3c4db0':'#2e6a9c31',m%20?2:4);
    txt(m+' м',x,h-28,small?10:12,'#396281')
   }
  }
  for(let j=0;j<2;j++){
   const y=h*(j?.818:.435),a=replays[j],f=pose(a,t),u=f.pts[0];
   u.kit=j;u.number=+names[j];
   let x=mix(x0,x1,clamp((800-u.y)/(20*Lab.metre),0,1));
   for(let k of [-1,1])line(x0,y+3*k,x,y+3*k,team[j]+'52',1.5);
   player(u,x,y,sz,true,.38,f.time);
   badge('№'+names[j],8,y-(small?61:84),team[j],small?11:13);
   if(t>=a.time-1e-6)badge(a.value.toFixed(2).replace('.',',')+' c',w-9,y-(small?61:84),'#10344f',small?11:13,true)
  }
  c.restore()
 }
 function cage(x,y,k,Y){
  const Z=Math.sqrt(1-Y*Y),w=Rink.N*k,h=24*k*Z,d=18*k*Y;
  line(x-w*2,y,x+w*2,y,'#b8344361',2);
  oval(x,y+d*.07,w*1.76,w*Y*1.76,'#59bdec44','#dc697245',1.5);
  c.fillStyle='#7792aa30';c.fillRect(x-w,y-h-d*.5,2*w,h+d*.5);
  for(let i=0;i<11;i++)line(x-w+i*w/5,y-h,x-w+i*w/5,y-d,'#5276915c',1);
  for(let i=0;i<5;i++)line(x-w,y-d-i*(h-d)*.25,x+w,y-d-i*(h-d)*.25,'#5276915c');
  for(const sign of [-1,1]){
   const u=x+w*sign;
   line(u,y,u,y-h,'#b62131',Math.max(3,k*1.2));
   line(u,y-h,u-sign*w*.14,y-h-d*.6,'#dc3443',1.6)
  }
  line(x-w*.86,y-h-d*.6,x+w*.86,y-h-d*.6,'#d3424b',2);
  line(x-w,y-h,x+w,y-h,'#e43239',Math.max(3,k*1.4))
 }
 function panel(a,j,t,group,id,r){
  const w=width/2,h=height,small=width<540;
  const f=pose(a,t),tilt=group===1&&id!==5?.6:.73,z=Math.sqrt(1-tilt*tilt);
  c.save();c.translate(j*w,0);c.beginPath();c.rect(0,0,w,h);c.clip();ice(w,h);
  const checking=group===2&&id===0;
  const bh=small?12:17;if(!checking)boards(w,bh);
  const decision=checking||group===2&&(id===1||id===4);
  const shapes=r.flatMap(f=>f.frames.flatMap(o=>o.pts)),ps=r.flatMap(f=>f.frames.map(o=>o.p).filter(Boolean));
  const xs=shapes.map(q=>q.x).concat(ps.map(q=>q.x)),ys=shapes.map(q=>q.y).concat(ps.map(q=>q.y));
  if(a.goal){xs.push(-40,40);ys.push(Rink.G-26)}
  let xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  // Координаты камеры одинаковы для двух игроков. Поля оставляют место для клюшек.
  if(group===0&&id===4){
   const dt=clamp(t-.2,0,.4),mid=630-dt*172;
   xmin=-46;xmax=53;ymin=mid-74;ymax=mid+69
  }
  if(group===0&&id===5){xmin=-47;xmax=60;ymin=529;ymax=643}
  if(group===2){const pass=id===2||id===3;xmin=pass?-112:-43;xmax=pass?112:57;ymin=pass?451:530;ymax=674}
  if(decision){xmin=-85;xmax=85;ymin=id===1?527:500;ymax=706}
  if(checking){
   // Сравниваем двух защитников у одного и того же борта.
   const middle=a.guide.side*(Rink.B-64);
   xmin=middle-54;xmax=middle+54;ymin=488;ymax=r[0].frames[0].pts[1].vy>140?744:684
  }
  if(group===0&&[1,3].includes(id)||group===1&&id===5){xmin=-44;xmax=44}
  if(group===1&&id!==5){
   const edge=id===1?Math.max(95,Math.abs(a.frames[0].p.x)):id===2?64:48;
   xmin=-edge;xmax=edge;ymin=Rink.G-22;
   if(id!==1)ymax=Math.max(ymax,Rink.G+(id===2||id===4?86:id===0?122:211))
  }
  if(group===0&&[2,6].includes(id)){
   xmin=id===6?-97:-42;xmax=-xmin;
   ymin=Rink.G-26;ymax=Rink.G+10*Lab.metre
  }
  const k=Math.min((w-18)/(xmax-xmin+63),(h-45)/((ymax-ymin)*tilt+67));
  const X=x=>w*.5+(x-(xmin+xmax)/2)*k;
  const Y=y=>h*.53+12+(y-(ymin+ymax)/2)*tilt*k;
  const ink=team[j];
  if(checking){
   const d=a.guide.side,b=X(d*Rink.B),y=Y(Rink.M);
   line(0,y,w,y,'#b7455744',3);
   c.fillStyle='#b741590b';c.fillRect(b-d*26*k,0,d*26*k,h);
   c.fillStyle='#c2d4e5';c.fillRect(b,0,d*w,h);
   line(b,0,b,h,'#ffb82e',4);
   line(b+d*6,0,b+d*6,h,'#ffffff',7);
   line(b+d*10,0,b+d*10,h,'#a33140',3);
   for(let i=8;i<h;i+=49)line(b+d*2,i,b+d*9,i,'#9bafbf',1.2)
  }else if(a.goal){
   cage(X(0),Y(Rink.G),k,tilt);
   if(a.guide){
    const g=a.guide;
    if(g.r){
     c.fillStyle='#ed8f319c';c.fillRect(X(g.x-g.r),Y(g.y)-24*k*z,2*g.r*k,24*k*z);
     line(X(g.x-g.r),Y(g.y),X(g.x+g.r),Y(g.y),'#cb6513',3)
    }else{
     if(g.from)for(const edge of [Rink.N,-Rink.N])line(X(g.from.x),Y(g.from.y),X(edge),Y(Rink.G),'#0c61753b',1.25);
     oval(X(g.x),Y(g.y),9*k,9*k*tilt,null,'#188377',2)
    }
   }
  }else{
   const y=h*.53;
   oval(w/2,y,48*k,48*k*tilt,null,'#c64e5b40',2);line(0,y,w,y,'#db3b423e',2.4);oval(w/2,y,5,4,'#c53c4935')
  }
  if(decision){
   const g=a.guide,late=t>=g.cue;
   if(!checking&&!g.discipline){
    const y=Y(535),bottom=Y(716),left=X(-18),right=X(18);
    c.fillStyle='#1da38d20';c.fillRect(left,y,right-left,bottom-y);
    c.setLineDash([4,4]);
    for(const x of [left,right])line(x,y,x,bottom,'#22877999',1.3);
    c.setLineDash([])
   }
   c.beginPath();c.strokeStyle=ink;c.lineWidth=small?2:3;
   for(const point of a.frames)if(point.time<=t)c.lineTo(X(point.pts[0].x),Y(point.pts[0].y));
   c.lineTo(X(f.pts[0].x),Y(f.pts[0].y));c.stroke();
   const carrier=f.pts[g.discipline&&!late?1:g.carrier];
   if(!checking||g.hasPuck||t<(g.impact||g.jab||a.time))oval(X(carrier.x),Y(carrier.y),15*k,9*k*tilt,'#ffc03855','#bd7712',1.8);
   const at=checking?g.impact||g.jab:g.cue;
   if(at&&t>=at&&t-at<.15){
    const impact=f.pts[1];
    const radius=(12+95*(t-at))*k;
    if(checking&&g.jab)oval(X(f.p.x),Y(f.p.y),radius*.6,radius*.45,null,'#198777',2);
    else oval(X(impact.x),Y(impact.y)-10*k,radius,radius*.7,null,'#cf6721',2)
   }
  }
  const active=group===1?f.pts.length-1:group===0&&id===1?1:0;
  Rink.state.p={frozen:f.p?.held?f.pts[active]:null};
  const u=f.pts[active];u.kit=j;u.number=+names[j];
  for(let m of f.pts)if(m!==u)m.kit=2;
  for(const m of f.pts.slice().sort((a,b)=>a.y-b.y)){
   player(m,X(m.x),Y(m.y),k*(m.keeper?Rink.geo.keeperUnit:Rink.geo.modelUnit),false,tilt,f.time)
  }
  if(f.p&&!f.p.held){
   const trace=a.frames.filter(o=>o.time<=t&&o.p);
   c.beginPath();c.strokeStyle=ink+'8e';c.lineWidth=2;
   for(const b of trace)c.lineTo(X(b.p.x),Y(b.p.y)-b.p.z*z*k);
   c.stroke();
   const x=X(f.p.x),y=Y(f.p.y),high=f.p.z*k*z;
   oval(x,y,5,3,'#132c4450');oval(x,y-high,4,3.3,'#08182b','#fff',1.2)
  }
  badge('№'+names[j],8,8,ink,small?11:13);
  if(checking){
   const g=a.guide,foul=g.foul&&t>=g.signal-.00005;
   const label=foul?'Фол · '+g.minutes+' мин':t<g.cue?'Сближение':t>=a.time-1e-6?a.caption:g.choice?'Силовой':'Прессинг';
   badge(label,w-7,h-30,foul?'#a83825':'#0b2a46ed',small?11:13,true)
  }else if(decision){
   const g=a.guide;
   const label=t<g.cue?(g.discipline?'Сближение':'До контакта'):t<g.cue+.15?(g.discipline?'Пас':'Толчок'):a.caption;
   badge(label,w-7,h-30,t<g.cue+.15?'#91500c':'#0b2a46ed',small?11:13,true)
  }else if(t>=a.time-1e-6)badge(a.caption,w-7,h-33,'#0b2a46ed',small?11:13,true);
  c.restore()
 }
 function paint(r,t,g,id){
  if(g===0&&id===0)sprint(r,t);
  else {for(const [j,a] of r.entries())panel(a,j,t,g,id,r);line(width/2,0,width/2,height,'#10304b',3)}
 }
 return {resize,paint}
})();
