// Эфир рисуется только между розыгрышами. Все траектории заданы временем сцены.
'use strict';
Rink.showArt=(()=>{
 const {cos,sin,PI}=Math,{kits,crests,clamp,mix}=Rink;
 const {hex}=kits,navy='#091932',ice='#f3fcff',steel='#8eacca',gold='#ffd46c';
 let c,W,H;
 const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function ellipse(x,y,rx,ry,col,r=0){
  c.beginPath();c.ellipse(x,y,rx,ry,r,0,PI*2);c.fillStyle=col;c.fill()
 }
 function path(points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
 }
 function poly(col,...p){path(p);c.closePath();c.fillStyle=col;c.fill()}
 function line(w,col,...p){path(p);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
 function grad(x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((f,i)=>g.addColorStop(i/(colors.length-1),f));return g
 }
 function text(s,x,y,size,color,weight=900){
  c.font=weight+' '+size+'px "Segoe UI",Arial,sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y)
 }
 function glow(x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#c7fcff00');
  rect(x-r,y-r,r*2,r*2,g)
 }
 const tone=(k,a,b,n)=>hex(kits.mix(k[a],k[b],n));
 const skin=['#ffc69b','#ecaa7a','#b97250','#f3b88a','#cb855f'];
 const hair=['#3c2231','#ac4d24','#211a2d','#e7a848','#462334'];
 // Ряды зрителей с шарфами и светодиодной лентой вдоль борта.
 function arena(a,t){
  const {k,abbr}=a.teams[a.team],ink=hex(k.ink),trim=hex(k.trim);
  const u=Math.min(W,H),lineY=H*.49;
  rect(0,0,W,H,grad(0,0,0,H*.5,'#030e22','#16365a',ink,'#08172c'));
  for(let i=0;i<13;i++){
   const x=(i+.5)*W/13;
   line(u*.007,'#326084',x,0,W/2+(x-W/2)*1.5,H*.165);
   rect(x-u*.019,H*.12,u*.038,u*.009,'#d7faff');
   glow(x,H*.126,u*.08,'#a2edffa0')
  }
  const band=H*.176;
  rect(0,band,W,.063*H,grad(0,band,0,band+.063*H,ink,'#142d4f'));
  rect(0,band,W,2,trim);rect(0,band+.063*H,W,1.5,'#ade7ff');
  const msg=a.kind==='goal'?'Г О Л !':a.kind==='cup'?'ЧЕМПИОНЫ':a.kind==='show'?abbr:'Л Ё Д';
  const unit=Math.min(.58*W,.42*H);
  for(let j=-1;j<W/unit+2;j++){
   const x=unit*j+(a.crowd==='static'?0:(t*unit*.32)%unit);
   text(msg,x,band+H*.033,Math.min(H*.036,W*.051,unit*.68/msg.length),ice);
   for(let i=0;i<3;i++){
    const b=x+unit*(.402+i*.074),y=band+.012*H;
    poly(i===1?trim:'#ffffff99',b,y,b+unit*.035,y,b+unit*.005,y+.04*H,b-unit*.03,y+.04*H)
   }
  }
  const rows=Rink.quality.economy?3:5;
  for(let r=0;r<rows;r++){
   const y=H*(.255+.24*r/rows),h=H*.24/rows,w=h*.72;
   rect(0,y+h*.35,W,h*.67,'#071a35');
   for(let j=-1;j*w<W+w;j++){
    const x=(j+(r%2)*.45)*w,n=(j+5)*43+r*17;
    rect(x-w*.4,y+h*.5,w*.8,h*.36,'#1b3858');
    if(a.crowd==='off'||n%7===0)continue;
    const dy=a.crowd==='dynamic'?sin(n+t*8)*h*.09:0;
    const color=n%5===0?trim:n%3===0?hex(k.paper):n%4===0?'#3775a1':hex(k.main);
    ellipse(x,y+h*.84+dy,w*.48,h*.5,color);
    ellipse(x,y+h*.3+dy,h*.19,h*.23,skin[n%5]);
    ellipse(x,y+h*.2+dy,h*.225,h*.135,n%2?navy:color);
    if(!Rink.quality.economy){
     for(const side of [-1,1])ellipse(x+side*h*.073,y+h*.34+dy,h*.023,h*.026,navy);
     line(.032*h,navy,x-h*.05,y+h*.417+dy,x,y+h*.44+dy,x+h*.05,y+h*.417+dy)
    }
    if(n%4===1){
     const top=y+dy*2;
     for(const side of [-1,1])line(.14*h,color,x+side*w*.3,y+h*.65,x+side*w*.69,top);
     rect(x-w*.89,top,w*1.78,h*.14,trim)
    }
   }
  }
  rect(0,H*.24,W,H*.26,grad(0,H*.24,0,lineY,'#031932cb','#0923454d','#0923459f'));
  for(const sign of [-1,1]){
   const x=W*(.5+sign*.34),y=H*.125,target=W*(.5+sign*(.16+.19*sin(1.65*t)));
   poly(grad(0,y,0,H*.79,'#cffcff66','#7de1ff17','#c6fafd08'),x-4,y,x+4,y,target+W*.13,H*.8,target-W*.13,H*.8);
   glow(x,y,u*.15,'#cbfaffab')
  }
  rect(0,lineY,W,H*.071,grad(0,lineY,0,H*.56,'#9cc0da','#eff8fc','#bdd6e8'));
  rect(0,lineY,W,H*.009,ink);rect(0,H*.552,W,H*.01,'#f8b947');
  for(let i=-1;i<=W/(u*.41)+1;i++){
   const x=i*u*.41;
   text(i%2?'Л Ё Д':abbr,x,H*.526,u*.029,'#204465');
   if(a.teams[a.team].badge)crests.draw(c,k,x+u*.094,H*.524,u*.044)
  }
  rect(0,H*.562,W,H*.45,grad(0,H*.56,0,H,'#8eb6d1','#def4ff','#a2c6e5','#315477'));
  for(let i=-6;i<=6;i++){
   const x=W*.5+i*W*.11;
   poly('#e7fbff33',x,H*.563,x+W*.035,H*.563,x+W*(.07+i*.04),H,x+W*i*.04,H)
  }
  ellipse(W*.5,H*.8,W*.44,H*.155,'#e0faff7a');
  for(let i=1;i<45;i++){
   const x=(i*.397%1)*W,y=H*(.58+(i*.287%1)*.39);
   line(.7,'#ffffff6b',x,y,x+u*.12,y+u*.012*sin(i*3))
  }
 }
 function shadow(x,y,k){
  ellipse(x,y+3*k,k*41,k*6,'#12356438');ellipse(x,y+1*k,k*30,k*3,'#081d4b52')
 }
 function face(n,smile){
  // Центр лица — переносица.
  const skinTone=skin[n%skin.length];
  ellipse(0,1,11,13,skinTone);
  poly(skinTone,-10,5,10,5,7,12,2,15,-3,15,-8,11);
  for(const side of [-1,1]){
   ellipse(side*10,3,1.8,3,skinTone);
   ellipse(side*4.4,1.6,2.1,1.48,ice);
   ellipse(side*4.3,1.4,1.32,1.75,navy);
   ellipse(side*4,1,.43,.43,'#fff');
   line(1.15,'#422137',side*2.7,-1.8,side*5.2,-2.5,side*7.1,-1.8);
   ellipse(side*6,5.1,2.5,1.3,'#e35e524f')
  }
  line(.8,'#943f4488',0,2,-.8,5,.9,5);
  if(smile){
   poly('#832439',-4,7,0,7.8,4,7,2,10.6,-1,11,-3,9);
   line(1.05,ice,-3,7.7,0,8.35,3,7.7)
  }else line(1,'#833c3d',-3,8.8,2,8.8)
 }
 function pom(x,y,k,spin,flip){
  c.save();c.translate(x,y);c.rotate(spin);
  const colors=[k.ink,flip?k.paper:k.trim,k.trim,k.paper,0xffffff].map(hex);
  for(let layer=0;layer<3;layer++){
   for(let i=0;i<16;i++){
    c.rotate(PI/8);
    const r=(17-layer*4)*(1+.12*cos(i*17+layer));
    poly(colors[(3*i+layer*2)%5],-4,1,-2,-r,1,-r+2,3,-r+1,4,0)
   }
  }
  c.restore()
 }
 // Две восьмёрки. Стопа остаётся на опоре, когда танцовщица переносит вес.
 function dancer(x,y,z,k,n,t,second){
  const shift=n-2,beat=(t*2.15+(second?.17*shift:0)),wave=sin(beat*PI);
  const lift=Math.max(0,-cos(beat*PI*2)),lean=wave*(second?8:5);
  const hop=second?Math.pow(Math.max(0,sin(beat*PI)),2)*9:0;
  const h=lift*3-hop;
  const dark=hex(k.ink),paper=hex(k.paper),accent=hex(k.trim),edge=tone(k,'ink','paper',.23);
  shadow(x,y,z);
  c.save();c.translate(x,y);c.scale(z,z);c.lineJoin='round';
  for(const d of [-1,1]){
   const move=Math.max(0,d*wave),foot=d*(18+(second?-8:11)*move),ankle=-10-hop-4*move;
   const hip=d*9+lean,knee=mix(hip,foot,.5)+lean*.45;
   const leg=[hip,-80+h,knee,-48+h+move*3,foot,ankle];
   line(15,navy,...leg);line(11.5,dark,...leg);
   line(2.6,edge,hip+3*d,-78+h,knee+3*d,-48+h,foot+3*d,ankle);
   line(14,paper,foot,ankle,foot,ankle-17);
   line(3,accent,foot,ankle-15,foot,ankle-18);
   line(9,navy,foot,ankle+5,foot+8*d,ankle+6);
   line(8,ice,foot,ankle+3,foot+8*d,ankle+4);
   line(1.8,steel,foot-5,ankle-6,foot+5,ankle-6)
  }
  c.translate(lean,-80+h);c.rotate(lean*.022);
  const color=hair[n],tie=13*sin(beat*PI+.49);
  ellipse(-8+tie,-65,8,21,color,-.38+lean*.08);
  ellipse(0,-69,14.4,18,color);
  ellipse(-7,-84,6,6,accent);ellipse(4,-85,7,5,accent);
  line(9,skin[n],0,-57,0,-49);
  const hands=[];
  for(const d of [-1,1]){
   const positions=second?[.35,1.12,-.55,1.14,.28,-.48,1.12,1.12]:[1.04,.23,-.52,1.04,1.04,-.55,.18,1.05];
   const p=(beat+(second?12:8)+(d===1?0:second?1:3))%8,i=Math.floor(p);
   const angle=mix(positions[i],positions[(i+1)%8],ease((p-i)*1.25));
   const elbow=[d*(14+23*cos(angle-.24)),-45-23*sin(angle-.24)];
   const hand=[elbow[0]+d*22*cos(angle+.28),elbow[1]-22*sin(angle+.28)];
   line(12,navy,d*13,-45,...elbow,...hand);
   line(10,paper,d*13,-45,...elbow,...hand);
   line(11,dark,d*13,-45,mix(d*13,elbow[0],.72),mix(-45,elbow[1],.72));
   line(10,accent,...elbow,mix(elbow[0],hand[0],.28),mix(elbow[1],hand[1],.28));
   hands.push(hand)
  }
  poly(dark,-17,-47,-7,-52,0,-47,7,-52,17,-47,12,-16,16,3,-16,3,-12,-16);
  poly(paper,-17,-47,-9,-51,0,-43,9,-51,17,-47,15,-40,0,-32,-15,-40);
  poly(accent,-16,-39,0,-31,16,-39,15,-35,0,-27,-15,-35);
  poly(paper,-14,-13,0,-8,14,-13,15,-8,0,-3,-15,-8);
  poly(dark,-14,-7,14,-7,23,11,0,14,-23,11);
  line(3,accent,-22,9,0,12,22,9);
  crests.draw(c,k,0,-24,18);
  c.save();c.translate(0,-68);c.rotate(-lean*.012);face(n,true);
  poly(color,-12,-1,-11,-13,2,-16,11,-11,12,4,7,-5,2,-10,-4,-5);
  line(1.5,'#ffd3a455',-10,-7,-4,-12,1,-12);
  c.restore();
  hands.forEach(([a,b],i)=>pom(a,b,k,(i?1:-1)*t*5+wave*.6,i===1));
  c.restore()
 }
 // У игроков одна система суставов для выхода, празднования и командной фотографии.
 function player(team,m,x,y,z,t,i,act,raise=0){
  const k=team.k,body=hex(k.main),stripe=hex(k.second),trim=hex(k.trim),pant=hex(k.pants),helmet=hex(k.helmet);
  const goalie=m?.keeper,walk=act==='enter',triumph=act==='jump'||act==='lift',idle=act==='photo',cup=act==='lift';
  const step=i*2+t*(walk?9:6),bounce=triumph&&!cup?Math.max(0,cos(step))*6:0;
  const dx=walk?sin(step)*7:idle?0:3.3*sin(step),dy=walk?sin(2*step)*2:idle?0:cos(step)*1.8-bounce;
  shadow(x,y,z);
  c.save();c.translate(x,y);c.scale(z,z);
  for(const d of [-1,1]){
   const off=walk?Math.max(0,sin(step)*d):0;
   const foot=d*((goalie?35:20)+15*off),fy=-10-12*off-bounce;
   const knee=d*(22+off*9)+dx;
   line(21,navy,d*13+dx,-72+dy,knee,-44+dy,foot,fy);
   line(17,body,knee,-44+dy,foot,fy);
   line(18,stripe,knee,-37+dy,mix(knee,foot,.5),mix(-44+dy,fy,.5));
   line(17,trim,knee,-36+dy,mix(knee,foot,.35),mix(-44+dy,fy,.35));
   line(24,pant,d*11+dx,-74+dy,knee,-50+dy);
   line(2,'#9cc6ec55',d*18+dx,-69+dy,knee+d*6,-52+dy);
   line(3,steel,foot-7,fy+8,foot+d*13,fy+8);
   line(12,navy,foot,fy-4,foot,fy,foot+10*d,fy+1);
   line(2,ice,foot-4,fy-2,foot+4,fy-2);
   if(goalie){
    line(26,navy,knee,-48+dy,foot,fy);
    line(23,ice,knee,-48+dy,foot,fy);
    line(5,body,knee+d*6,-47+dy,foot+d*6,fy);
    for(let b=0;b<4;b++)line(1.7,steel,knee-9+d*b*2,-45+b*6,knee+6+d*b*2,-45+b*6)
   }
  }
  c.translate(dx,-72+dy);
  for(const d of [-1,1]){
   const lead=i%2===0?1:-1;
   let hx=d*35,hy=-11;
   if(cup){hx=d*30;hy=-60-raise*80}
   else if(triumph){hx=d*(42+4*sin(step));hy=-85+10*cos(step+d)}
   else if(walk){hx=d*(31-10*d*sin(step));hy=-16+6*d*sin(step)}
   else if(goalie){hx=d*43;hy=d<0?-48-13*sin(t*4):-14}
   else if(idle){hx=d*32;hy=-20}
   const ex=d*(cup?46:37),ey=(hy-50)*.5+(cup?13:8);
   if(!cup&&d===lead&&!idle&&(!goalie||d===1)){
    const ax=hx+(triumph?24:-12)*d,ay=triumph?hy-55:68;
    const bx=hx-(ax-hx)*.31,by=hy-(ay-hy)*.31;
    line(5,navy,bx,by,ax,ay,ax-22*d,ay);
    line(1.6,steel,bx,by,ax,ay);
    line(5,ice,ax-3*d,ay,ax-18*d,ay)
   }
   line(22,navy,d*15,-49,ex,ey,hx,hy);
   line(19,body,d*15,-49,ex,ey,hx,hy);
   line(20,stripe,ex,ey,mix(ex,hx,.45),mix(ey,hy,.45));
   line(20,trim,ex,ey,mix(ex,hx,.16),mix(ey,hy,.16));
   if(goalie){
    ellipse(hx,hy,17,18,navy);ellipse(hx,hy,15,16,ice);
    ellipse(hx,hy,12,12,steel);
    line(4,body,hx-11,hy-8,hx+9,hy-10);
    if(act==='catch'&&d<0)ellipse(hx,hy+1,6,5,'#010911')
   }else{
    ellipse(hx,hy,12,12,navy);ellipse(hx,hy,10,9,pant);
    for(let b=-1;b<2;b++)line(2.4,hex(k.light),hx-6,hy+b*4,hx+5,hy-1+b*4)
   }
  }
  poly(navy,-27,-51,-20,-60,19,-60,27,-51,24,3,-24,3);
  poly(grad(-25,0,25,0,hex(k.dark),body,hex(k.light),body,hex(k.dark)),-25,-51,-18,-59,18,-59,25,-51,22,1,-22,1);
  poly(stripe,-26,-48,-22,-57,-10,-59,0,-49,10,-59,22,-57,26,-48,14,-49,0,-43,-14,-49);
  poly(trim,-23,-10,0,-8,23,-10,23,-7,0,-5,-23,-7);
  poly(stripe,-23,-6,0,-4,23,-6,23,-1,0,1,-23,-1);
  if(team.badge)crests.draw(c,k,0,-28,32);
  else text(m.number,0,-26,20,stripe);
  text(m?.number??'',-18,-43,7.5,stripe);
  c.save();c.translate(-dx*.39,-70);c.rotate(-dx*.027);c.scale(1.17,1.17);
  ellipse(0,-2,14,16,navy);
  face(i%5,triumph||idle);
  if(i%3===0&&!goalie)poly('#452b2dcc',-10,4,-6,10,0,12,7,10,10,3,9,10,5,15,-5,15,-10,10);
  poly(helmet,-14,2,-14,-9,-8,-16,6,-17,13,-12,15,3,10,7,9,-3,-9,-3,-10,7);
  line(1.6,'#ffffffaa',-12,-9,-7,-13,4,-14);
  line(2,navy,-12,-3,12,-3);
  poly('#a5e3ff52',-10,-2,10,-2,9,5,-9,5);
  line(1,'#e1faffcc',-10,4,0,5,9,4);
  text(m?.number??'',0,-8,7,stripe);
  if(goalie){
   line(4,body,-12,3,-8,14,0,17,8,14,12,3);
   for(const b of [-6,-2,2,6])line(1.2,navy,b*1.6,-2,b,14);
   for(const b of [3,7,11])line(1.3,navy,-11,b,0,b+2,11,b)
  }
  c.restore();c.restore()
 }
 function trophy(x,y,k){
  c.save();c.translate(x,y);c.scale(k,k);
  const glint=grad(-22,0,22,0,'#a26420','#ffe787','#fffbe6','#cc8428','#ffdf7b','#f4bd4a','#fff3bd');
  glow(0,-10,96,'#fff5b580');
  for(const d of [-1,1]){
   line(6,'#b57630',d*20,-23,d*34,-24,d*33,-10,d*26,-2,d*12,2);
   line(3,gold,d*20,-24,d*34,-25,d*33,-11,d*26,-3,d*12,1)
  }
  poly(glint,-25,-32,25,-32,21,-8,15,0,5,6,4,18,13,22,14,27,-14,27,-13,22,-4,18,-5,6,-15,0,-21,-8);
  ellipse(0,-32,26,4,gold);ellipse(0,-32,22,2.4,'#a46026');
  poly(ice,0,-25,2,-19,9,-19,4,-15,6,-8,0,-12,-6,-8,-4,-15,-9,-19,-2,-19);
  rect(-19,26,38,10,navy);rect(-12,28,24,6,gold);text('Л Ё Д',0,31,5,navy);
  c.restore()
 }
 function streamers(t,a){
  const k=a.teams[a.team].k;
  for(let i=0;i<64;i++){
   const x=(i*.382%1)*W+sin(i*17+t*3)*W*.03,y=((i*.174+t*.34)%1)*H;
   c.save();c.translate(x,y);c.rotate(i+t*2);
   rect(-2,-5,3+2*cos(t*4+i),9,[ice,gold,hex(k.trim),'#67ffe5'][i%4]);c.restore()
  }
 }
 function lineup(a,t){
  for(const d of [-1,1]){
   const b=a.teams[d<0?0:1],k=Math.min(W/320,H/260);
   for(let j=Math.min(5,b.list.length-1);j>=0;j--){
    const f=ease((t-j*.12)/1.85);
    const x=W*.5+d*(.16*W+(1-f)*.5*W)+d*j*k*30;
    player(b,b.list[(j+1)%b.list.length],x,H*(.8-.03*j),k*(.62+f*.42-.045*j),t,j,'enter')
   }
  }
 }
 function celebration(a,t){
  const b=a.teams[a.team],cup=a.kind==='cup',win=a.kind==='win',save=a.kind==='save';
  const hero=(save?b.list.find(m=>m.keeper):a.top||b.list.find(m=>!m.keeper)||b.list[0])||b.cards[0]||{number:''};
  const photo=cup&&t>3.1,raise=ease((t-.35)/1.05);
  const side=b.list.filter(m=>m.number!==hero.number&&!m.keeper);
  const bench=b.cards.filter(m=>!b.list.some(p=>m.number===p.number)&&m.pos!==3);
  const cx=W*.5,k=Math.min(W/(save?162:330),H/(cup?348:288)),y=H*.81;
  if(photo){
   // Общий план команды с двумя рядами, вратарями и трофеем.
   const all=b.cards.length?b.cards.map(m=>({...m,keeper:m.pos===3})):b.list;
   const others=all.filter(m=>m.number!==hero.number);
   const count=Math.ceil(others.length/2),z=Math.min(W/(count*64+126),H/410);
   for(let j=0;j<others.length;j++){
    const row=j>=count,index=row?j-count:j;
    const x=(index-(count-1)*.5)*65+Math.sign(index-(count-1)*.5)*(row?38:9);
    player(b,others[j],cx+x*z,H*.785-(row?0:91*z),z*(row?1:.93),t,j,'photo')
   }
   player(b,hero,cx,H*.81,z,t,0,'lift',1);
   trophy(cx,H*.81-195*z,z*.95);streamers(t,a);
   if(t<3.36)rect(0,0,W,H,'rgba(255,255,255,'+.63*(1-ease((t-3.1)/.26))+')');
   return
  }
  // Передний борт скамейки закрывает ноги запасных. Свои вскакивают после гола.
  if(!save&&bench.length&&a.length>2){
   const z=Math.min(H/405,W/450);
   c.save();c.beginPath();c.rect(0,0,W,H*.49);c.clip();
   for(let i=0;i<Math.min(7,bench.length);i++){
    const lift=ease((t-.1-.08*i)/.42);
    player(b,bench[i],W*.5+(i-3)*64*z,H*.59+(1-lift)*40*z,z*.76,t,i,'jump')
   }
   c.restore();
   rect(0,H*.487,W,H*.075,'#cee5f2');rect(0,H*.487,W,H*.009,hex(b.k.ink));
   rect(0,H*.552,W,H*.01,gold);
   for(let i=-1;i<=1;i++)text(b.abbr,W*(.5+i*.38),H*.526,H*.034,navy)
  }
  if(!save){
   for(let i=Math.min(side.length,4)-1;i>=0;i--){
    const d=i%2?-1:1,dist=i<2?65:118;
    const f=ease((t-.06*i)/(.58+i*.06));
    player(b,side[i],cx+d*(dist*k+W*.43*(1-f)),y-k*(i<2?8:26),k*(i<2?.92:.78),t,i+1,'jump')
   }
  }
  player(b,hero,cx,y,k,t,0,save?'catch':cup?'lift':'jump',raise);
  if(cup)trophy(cx+3.3*sin(t*6)*k,y+(-116-80*raise+cos(t*6)*1.8)*k,k);
  if(cup||win)streamers(t,a)
 }
 function show(a,t){
  const b=a.teams[a.team],wide=W>H*1.04,z=Math.min(W/(wide?605:369),H/294);
  const second=a.period%2===0;
  for(const i of (wide?[0,4,1,3,2]:[1,3,2])){
   const d=i-2,side=Math.abs(d);
   const x=W*.5+z*d*(114+5*(1-ease(t*2))+4*cos(2*t));
   dancer(x,H*.812-z*side*15,z*(1-.09*side),b.k,i,t,second)
  }
 }
 function paint(canvas,a){
  if(!a.width||!a.height)return;
  const ratio=Math.min(2,Rink.view.dpr||1,(Rink.quality.economy?960:1600)/Math.max(a.width,a.height));
  const w=Math.round(a.width*ratio),h=Math.round(a.height*ratio);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  c=canvas.getContext('2d',{alpha:false});
  const scale=Math.min(w,h)/600;
  W=w/scale;H=h/scale;c.setTransform(scale,0,0,scale,0,0);
  c.lineCap=c.lineJoin='round';
  const t=a.elapsed;
  arena(a,t);
  c.save();
  // Небольшой наезд объектива с неподвижной линией льда.
  const zoom=1+.034*ease(t/a.length);
  c.translate(W/2,H*.76);c.scale(zoom,zoom);c.translate(-W/2,-H*.76);
  if(a.kind==='intro')lineup(a,t);
  else if(a.kind==='show')show(a,t);
  else celebration(a,t);
  c.restore();
  rect(0,H*.82,W,H*.18,grad(0,H*.82,0,H,'#03152c00','#03152caa'));
  if(a.kind==='intro')rect(0,0,W,H,'rgba(3,13,38,'+.42*ease((t-1.08)*3)+')')
 }
 return {paint}
})();
