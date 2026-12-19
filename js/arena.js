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
 for(let y=-166;y<H+160;y+=14){
  for(let x=-604;x<602;x+=12){
   if(abs(x)<B+22&&y>-21&&y<H+21)continue;
   const a=1-clamp((abs(x)-B-34)/143,.22,.93);
   pen.globalAlpha=a*(rand()*.55+.45);
   if(rand()>.16){
    let cx=x+rand()*2,cy=y+rand()*3;
    const co=['#647a90','#fa5839','#3198cf','#fdf7df','#a5bdd6','#2c4969','#152e4c','#0e2440'][Math.floor(rand()*8)];
    rect(cx-4,cy,9,7,co);rect(cx-2,cy-5,5,5,'#c29379');rect(cx-3,cy-6,6,3,rand()>.5?navy:co);
    rect(cx-4,cy+4,9,3,'#09203975')
   }
  }
 }
 pen.globalAlpha=1;
 for(const d of [1,-1]){
  const bx=d*(B+46);
  rounded(bx-19,M-116,38,232,6,'#0e2137','#456684',3);
  for(let i=0;i<2;i++){
   for(let j=0;j<5;j++){
    const y=M-95+j*19+i*112;
    rect(bx-10,y-7,20,14,kits[i][0]);rect(bx-8,y-7,3,14,white);
    oval(bx-d*1,y,6,6,kits[i][1],navy,1.3);rect(bx-1,y-6,2,12,kits[i][3])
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
 const shade=pen.createLinearGradient(-B,0,B,0);
 for(const [u,color] of [[0,'#3977ad57'],[.065,'#548ac009'],[.18,'#ffffff04'],[.91,'#548ac009'],[1,'#3977ad48']])shade.addColorStop(u,color);
 rect(-B,0,2*B,H,shade);
 const red='#dc5362',blue='#2265af';
 for(const d of [1,-1]){
  pen.save();if(d<0){pen.translate(0,H);pen.rotate(PI)}
  rect(-B,308,B*2,8,blue);rect(-B,308,B*2,2,'#83baef');
  oval(0,G,57,51,'#a4dafa',red,1.7);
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
 c.save();c.translate(0,y);c.scale(1,d);
 shape([[-N,0],[-N+6,-30],[N-6,-30],[N,0]],'#acc6d475','#b13546',2);
 for(let x=-44;x<=44;x+=6)line(x,0,x*.92,-29,'#5d7d9999',.85);
 for(let y=-26;y<0;y+=6)line(-48,y,48,y,'#7293adaa',.8);
 line(-N+5,-30,N-5,-30,'#ce293a',4);
 for(let side of [-1,1]){
  line(side*N,0,side*(N-5),-30,'#cf2435',4.4);
  oval(side*N,0,4,4,'#fe493b','#8c293a',1.2)
 }
 c.restore()
}

Object.assign(Rink.arena, { rect, oval, line, shape, label, rounded, buildIce, drawNet, ice, AW, AH, navy, white, kits });
})();
