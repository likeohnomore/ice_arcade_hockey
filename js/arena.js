// Статический слой льда и трибун. Повторно используется между кадрами.
'use strict';
(() => {
const { B, G, H, M, N, PI, R, TAU, abs, clamp, dir, own } = Rink;
const { c } = Rink.view;

let pen=c;
const navy='#061933', white='#f6fdff';
const kits=[['#ed312c','#98192a','#ff7052','#fff1ce','#651b31'],['#126ed7','#102f80','#549fff','#7ff7f0','#142650']];
function rect(x,y,w,h,color){pen.fillStyle=color;pen.fillRect(x,y,w,h)}
function oval(x,y,rx,ry,col,edge='',weight=1,rot=0){
 pen.beginPath();pen.ellipse(x,y,rx,ry,rot,0,TAU);if(col){pen.fillStyle=col;pen.fill()}
 if(edge){pen.strokeStyle=edge;pen.lineWidth=weight;pen.stroke()}
}

function line(x,y,x2,y2,col,l=1){
 pen.beginPath();pen.moveTo(x,y);pen.lineTo(x2,y2);pen.lineWidth=l;pen.strokeStyle=col;pen.stroke()
}

function shape(points,col,edge='',weight=1){
 pen.beginPath();points.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));pen.closePath();
 pen.fillStyle=col;pen.fill();if(edge){pen.lineWidth=weight;pen.strokeStyle=edge;pen.stroke()}
}

function label(str,x,y,size,color,stroke='',font='900 '){
 pen.font=font+size+'px Arial, sans-serif';pen.textAlign='center';pen.textBaseline='middle';
 if(stroke){pen.strokeStyle=stroke;pen.lineWidth=3.3;pen.strokeText(str,x,y)}
 pen.fillStyle=color;pen.fillText(str,x,y)
}

function rounded(x,y,width,height,r,fill,edge,weight){
 pen.beginPath();pen.roundRect(x,y,width,height,r);if(fill){pen.fillStyle=fill;pen.fill()}
 if(edge){pen.strokeStyle=edge;pen.lineWidth=weight;pen.stroke()}
}
const ice=document.createElement('canvas'),AW=1250,AH=H+370;
// Для меню, центрального круга и бортов используем один контур букв.
const brandLetters=new Path2D(Rink.view.$('letters').getAttribute('d'));
const brandDots=new Path2D(Rink.view.$('dots').getAttribute('d'));
function stampLogo(width,color,accent){
 pen.save();
 pen.scale(width/360,width/360);
 pen.transform(1,0,-Math.tan(12*PI/180),1,-150,-76);
 pen.fillStyle=color;pen.fill(brandLetters,'evenodd');
 pen.fillStyle=accent;pen.fill(brandDots);
 pen.restore()
}
function buildIce(){
 ice.width=AW*2;ice.height=AH*2;pen=ice.getContext('2d');
 pen.scale(2,2);pen.translate(AW/2,185);
 let seed=68;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 rect(-AW/2,-185,AW,AH,'#061629');
 // Трибуны строим один раз, с отдельными рядами, ступенями и секторами.
 for(let y=-174;y<H+170;y+=15){
  const row=Math.floor(y/15),aisle=Math.abs(y-M)%237<15;
  for(let x=-610;x<614;x+=12){
   const dx=Math.abs(x)-B,dy=Math.abs(y-M)-M;
   if(dx<21&&dy<21)continue;
   const a=clamp(1.02-Math.max(dx,dy)/305,.18,.98);
   const cx=x+(row%2)*2+rand()*2,cy=y+rand()*3-1;
   pen.globalAlpha=a*.72;
   if(aisle||Math.abs(x)%196<11){
    rect(x-6,y-2,12,12,'#12273c');rect(x-6,y+9,12,1.3,'#345068');continue
   }
   rounded(cx-5.3,y-3,10.6,12,2.4,'#102941','#1b3654',.6);
   if(rand()<.105)continue;
   const co=['#556b88','#b52d29','#3184c4','#d2dbe4','#8295ab','#365977','#152b42','#163761','#1d395f','#404763'][Math.floor(rand()*10)];
   const crowd=rand()<.22?(y<M?'#1e70bf':'#b42d36'):co;
   const hair=['#0a1424','#392a29','#9e7055',crowd,'#c7af86'][Math.floor(rand()*5)];
   const face=Math.sign(-x);
   pen.globalAlpha=a*(.42+.5*rand());
   oval(cx+.3,cy+4.3,5.9,5.4,'#06162b');
   rounded(cx-5.45,cy-.5,10.9,9.2,3.8,crowd);
   oval(cx+.1,cy+4.3,3.65,4.7,'#06172e44');
   if(rand()>.74)rect(cx-3.8,cy+5.6,7.6,1.18,'#c5e0ec99');
   for(const arm of [-1,1]){
    const up=rand()<.043;
    line(cx+arm*4.32,cy+1.55,cx+arm*5.25,cy+(up?-6.34:5.3),crowd,2.7);
    if(up)oval(cx+arm*5.2,cy-7.22,1.66,1.95,'#d7aa82')
   }
   oval(cx,cy-.36,3.5,3.62,'#04152d88');
   oval(cx+face*.86,cy-2.45,2.96,3.36,rand()>.42?'#ddac84':'#905e4a');
   oval(cx,cy-3.35,3.18,2.81,hair);
   if(rand()<.28)line(cx-3,cy-3,cx+3,cy-3,'#fff6',.81)
  }
 }
 pen.globalAlpha=1;
 for(const d of [1,-1]){
  const bx=d*(B+47);
  for(const yy of [201,411,633,818]){
   line(d*(B+25),yy,d*529,yy+23,'#081729',3.65);
   line(d*(B+25),yy-1,d*529,yy+22,'#47677f',.73)
  }
  rounded(bx-19,M-116,38,232,6,'#0e2137','#456684',3);
  for(let i=0;i<2;i++){
   const k=kits[1-i];
   rounded(bx-16,M-111+115*i,32,107,3,'#162f46');
   rect(bx+d*8-2,M-108+115*i,4,101,'#687686');
   for(let j=0;j<5;j++){
    const y=M-98+j*20+i*115;
    pen.save();pen.translate(bx,y);pen.rotate(d*PI/2-.16+rand()*.32);
    oval(0,0,9.8,9.4,'#051221aa');
    rounded(-8,-7,16,13,3,k[1]);
    oval(0,0,8.85,5.68,k[0]);
    for(const arm of [-1,1]){
     line(arm*7,1,arm*6,7,k[0],4.7);
     line(arm*4,4,arm*8,4,white,1.8);
     oval(arm*6,7.5,2.75,2.21,navy)
    }
    oval(0,2,5.21,5.41,k[1],navy,.88);oval(-.48,1.78,4.52,4.42,k[0]);
    line(.12,-1.92,.1,5.16,k[3],.95);
    pen.restore()
   }
  }
 }
 for(const [a,fill] of [[22,'#061930'],[19,'#466382'],[17,'#90bad2'],[14,'#deedf6'],[10,'#fbfcff'],[6,'#c1d4e5'],[4,'#ffc554']])rounded(-B-a,-a,2*B+2*a,H+a*2,R+a,fill);
 let g=pen.createLinearGradient(-B,0,B,H);
 g.addColorStop(0,'#c2e0f0');g.addColorStop(.46,'#f4fcff');g.addColorStop(1,'#c4e3f5');
 rounded(-B,0,2*B,H,R,g);pen.save();pen.clip();
 for(let i=0;i<3200;i++){
  const x=rand()*2*B-B,y=rand()*H;
  pen.beginPath();pen.moveTo(x,y);pen.quadraticCurveTo(x+rand()*45-21,y+rand()*72-32,x+rand()*110-55,y+rand()*134-67);
  pen.strokeStyle=rand()>.55?'#6294b811':'#ffffff81';pen.lineWidth=rand()*.9;pen.stroke()
 }
 // Рыхлый снег у ворот и бортов заметнее, чем в центре льда.
 for(let i=0;i<4700;i++){
  const y=rand()*H,x=(rand()<.5?-1:1)*(B-3-rand()**2*24);
  oval(x,y,rand()*1.5,rand()*2.2,'#f9ffff6a')
 }
 for(const y of [G,H-G,M]){
  for(let i=0;i<370;i++){
   const x=(rand()-.5)*208,a=y+(rand()-.5)*168;
   line(x,a,x+rand()*32-16,a+rand()*28-14,rand()<.36?'#40729918':'#ffffff81',rand()*.74)
  }
 }
 const shade=pen.createLinearGradient(-B,0,B,0);
 for(const [u,color] of [[0,'#3977ad57'],[.065,'#548ac009'],[.18,'#ffffff04'],[.91,'#548ac009'],[1,'#3977ad48']])shade.addColorStop(u,color);
 rect(-B,0,2*B,H,shade);
 const red='#dc5362',blue='#2265af';
 for(const d of [1,-1]){
  pen.save();if(d<0){pen.translate(0,H);pen.rotate(PI)}
  rect(-B,308,B*2,8,blue);rect(-B,308,B*2,2,'#83baef');
  pen.beginPath();pen.moveTo(-57,G);pen.lineTo(-57,G+15);
  pen.bezierCurveTo(-55,G+65,55,G+65,57,G+15);pen.lineTo(57,G);
  pen.fillStyle='#a5d8f6';pen.fill();pen.lineWidth=1.96;pen.strokeStyle=red;pen.stroke();
  for(const p of [-1,1])line(p*53,G+22,p*45,G+22,red,1.78);
  rect(-B,G-1,2*B,2,red);
  for(let f of [-1,1]){
   const x=f*130,y=202;
   oval(x,y,57,57,'',red,1.8);
   oval(x,y,6.8,6.8,red);
   for(let i of [-1,1]){
    for(let j of [-1,1]){
     line(x+i*7,y+j*10,x+i*7,y+j*20,red,1.7);line(x+i*7,y+j*10,x+i*20,y+j*10,red,1.7);
     line(x+i*56,y+j*6,x+i*65,y+j*6,red,1.7)
    }
   }
   oval(x,344,5,5,red)
  }
  pen.restore()
 }
 rect(-B,M-4,B*2,8,red);
 for(let x=-260;x<265;x+=12)rect(x,M-2,6,4,'#f4fcff');
 oval(0,M,70,70,'#e1f3fc','#448aca',2.2);oval(0,M,64,64,'','#a8cde4',1);
 pen.save();pen.translate(0,M);pen.globalAlpha=.44;
 for(const d of [-1,1]){
  for(let i=-1;i<=1;i++){
   pen.save();pen.translate(i*10,d*39);pen.transform(1,0,-.21,1,0,0);
   rect(-3,-3,6,6,'#4289b8');pen.restore()
  }
 }
 stampLogo(111,'#3076ab','#dd4a4b');
 pen.restore();pen.restore();
 for(const d of [-1,1]){
  for(let i=0;i<13;i++)rect(d*269-4,92+i*62,9,2,'#53759185');
  for(const yy of [205,H-205]){
   pen.save();pen.translate(d*268,yy);pen.rotate(d*PI/2);
   stampLogo(24,navy,'#ee322c');pen.restore()
  }
 }
 // Ритм секций бортов и световые панели команд.
 for(const side of [-1,1]){
  const bx=side*(B+13);
  for(let yy=82;yy<H-48;yy+=34){
   rect(bx-5,yy,10,1.3,'#6286a887');
   const color=yy<M?'#1379cf':'#f74433';
   if((yy-82)%136===0)rect(bx+side*7-1.6,yy,3.2,29,color);
  }
  for(const yy of [114,H-114]){
   pen.save();pen.translate(side*(B+36),yy);pen.rotate(side*PI/2);
   rounded(-64,-8,128,16,2,yy<M?'#12509b':'#b52925',navy,2);
   label(yy<M?'СТАЛЬНЫЕ ВОЛКИ':'СЕВЕРНЫЕ МЕДВЕДИ',0,.3,9,white);
   pen.restore()
  }
 }
 pen=c
}

function drawNet(t){
 const y=own(t),d=dir(t);
 c.save();c.translate(0,y);c.scale(1,d);c.lineJoin='round';c.lineCap='round';
 const h=12*d;
 const rim=[[-N,-h],[-N+5,-26-h*.62],[-N+13,-30-h*.62],[N-13,-30-h*.62],[N-5,-26-h*.62],[N,-h]];
 shape([[-N,0],[-N+7,-30],[N-6,-30],[N,0]],'#44729852','#5c7389',1.45);
 for(const side of [-1,1]){
  const x=side*N;
  shape([[x,0],[x,-h],[side*(N-6),-27-h*.62],[side*(N-6),-27]],'#dbe7efa4','#7899ae',1.5);
  for(let i=0;i<=6;i++){
   const dx=x-side*i;
   line(dx,-i*4.5,dx,-i*4.5-h,'#fafcff',1.1)
  }
 }
 shape(rim,'#dfeef695','#647991',1.75);
 c.save();c.clip();
 for(let i=-85;i<94;i+=6.5){
  line(i,-h+6,i-26,-40-h*.62,'#7191a9c7',.96);
  line(i,-h+6,i+26,-40-h*.62,'#ffffff',1.34)
 }
 c.restore();
 for(let i=0;i<rim.length-1;i++){
  line(...rim[i],...rim[i+1],'#812630',3.26);line(...rim[i],...rim[i+1],'#f04c49',1.85)
 }
 for(const side of [-1,1]){
  const x=side*N;oval(x,0,4.15,3.14,'#862a33');
  line(x,0,x,-h,'#a41329',5.73);line(x-1,0,x-1,-h,'#ff5647',2.45)
 }
 line(-N,-h,N,-h,'#8e1e2d',5.51);line(-N,-h,N,-h,'#ee3635',3.5);
 line(-N,-h-d,N,-h-d,'#ff8b67',1);
 c.restore()
}

Object.assign(Rink.arena, { rect, oval, line, shape, label, rounded, buildIce, drawNet, ice, AW, AH, navy, white, kits });
})();
