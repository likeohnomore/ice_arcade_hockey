'use strict';
// Номер на 16 счётов. Размеры заданы в координатах фигуры, время в секундах.
const Dance=(()=>{
 const {PI,cos,sin,abs,pow,min,max,floor}=Math, rad=PI/180,TAU=2*PI;
 const {hex,mix}=Rink.kits;
 const D=6.4,ink='#10172e',edge='#242341',white='#fffeff',gold='#ffd78c';
 const skin=[['#ffbb8e','#c97056','#9b443d','#ffdcbb'],['#ffaf79','#c86245','#873b36','#ffd198'],['#b9643e','#863722','#542335','#e99a61']];
 const clamp=n=>min(1,max(0,n)),ease=n=>clamp(n)**2*(3-2*clamp(n));
 const lerp=(a,b,t)=>a+(b-a)*t;
 let c,arena,heads,club,pal;
 const paths=new Map();
 function path(d){
  if(typeof d!=='string')return d;
  if(!paths.has(d))paths.set(d,new Path2D(d));
  return paths.get(d)
 }
 function fill(d,color,stroke,w=2){
  const p=path(d);
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(p)}
  c.fillStyle=color;c.fill(p)
 }
 function line(d,color,w=2){c.lineWidth=w;c.strokeStyle=color;c.stroke(path(d))}
 function poly(col,...p){
  c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fillStyle=col;c.fill()
 }
 function oval(x,y,w,h,col,rot=0){c.beginPath();c.ellipse(x,y,w,h,rot,0,TAU);c.fillStyle=col;c.fill()}
 function grad(x,y,u,v,...colors){const f=c.createLinearGradient(x,y,u,v);colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v));return f}
 function halo(x,y,r,col){
  const f=c.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,col);f.addColorStop(1,'#aedaff00');oval(x,y,r,r,f)
 }
 function setClub(k){
  if(club===k)return;
  club=k;const core=k.ink;
  pal={mid:hex(core),dark:hex(mix(core,0x070c28,.57)),light:hex(mix(core,0xfffcfa,.23)),shine:hex(mix(core,0xffffff,.53)),pale:hex(k.paper),bright:hex(k.trim),foil:hex(mix(k.trim,0xffffff,.56)),gloss:hex(mix(core,k.trim,.2))};
  pomCache.clear()
 }
 // Помпоны состоят из фрагментов фольги. Два слоя скручиваются с разной скоростью.
 const pomCache=new Map();
 function pomSurface(inside,alt){
  const id=inside+2*alt;if(pomCache.has(id))return pomCache.get(id);
  const el=document.createElement('canvas');el.width=el.height=320;const ctx=c;
  c=el.getContext('2d');c.translate(160,160);c.scale(2,2);
  let seed=41454+id*1109;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {mid,dark,bright,light,pale,foil,shine}=pal;
  if(!inside)oval(0,0,43,43,dark);
  const scheme=alt?[bright,foil,pale,white,mid,bright,mid]:[mid,light,bright,white,pale,mid,bright];
  for(let i=0;i<148;i++){
   c.save();c.rotate(rand()*TAU);
   const length=(inside?43:67)*(.62+.42*rand()),r0=inside?rand()*24:rand()*22+19;
   const w=2+5*rand(),x=24*rand()-12;
   const sh=scheme[floor(rand()*scheme.length)];
   poly(i%3?sh:dark,-w,r0,w*.5,r0,x+w*.7,length*.75,x-w,length*.9);
   poly(sh,x-w,length*.85,x+w*.7,length*.72,x+w+3,length,x-1,length-1);
   poly(rand()<.4?white:foil,x-w,length*.85,x+w*.7,length*.72,x+w*.5,length*.78,x-.5*w,length*.9);
   poly(rand()<.4?shine:'#21143057',x-w,length*.85,x-1,length,x+w+3,length);
   c.restore()
  }
  c=ctx;pomCache.set(id,el);return el
 }
 function pom(x,y,t,side,phase){
  c.save();c.translate(x,y);
  c.rotate(side*(t*2+phase+.14*sin(t*34)));
  const size=151+5*sin(27*t+phase);c.drawImage(pomSurface(0,side>0),-size/2,-size/2,size,size);
  c.rotate(-side*(t*3.1+.2*sin(t*21)));c.drawImage(pomSurface(1,side>0),-83,-83,166,166);
  c.restore()
 }
 // Элементы костюма в системе координат таза.
 function dress(s){
  const {mid,dark,light,pale,bright,shine}=pal;
  const body='M-18 -222 Q-34 -218 -66 -212 C-82 -208 -82 -194 -76 -177 C-72 -160 -80 -144 -72 -126 Q-49 -76 -53 -55 L-69 1 Q0 20 69 1 L53 -55 Q49 -76 72 -126 C80 -144 72 -160 76 -177 Q84 -204 66 -212 Q33 -218 18 -222 Z';
  fill(body,grad(-78,0,78,0,dark,mid,light,mid,mid,dark),ink,5);
  c.save();c.clip(path(body));
  fill('M-80 -190 Q-68 -170 -60 -136 Q-49 -119 -43 -93 L-56 -27 L-83 -7Z M80 -178 Q63 -150 59 -120 L43 -85 L59 -23 L81 -6Z',dark);
  fill('M-58 -113 Q-39 -87 21 -94 L-31 -86 L-19 -78 L-47 -78 Z M46 -134 Q22 -101 -38 -92 L35 -109Z','#130b3439');
  fill('M-61 -163 Q-60 -191 -28 -188 Q-38 -184 -61 -163 M30 -178 Q39 -183 62 -164 Q45 -171 30 -178',shine);
  fill('M-83 -187 L0 -153 L83 -190 L83 -159 L0 -121 L-83 -157Z',grad(-75,0,72,0,'#90aec7',white,pale,white,'#8ba0bd'));
  fill('M-81 -155 L0 -116 L81 -155 L81 -147 L0 -107 L-81 -147Z',bright);
  line('M-70 -199 Q-62 -155 -71 -125 M70 -199 Q62 -155 71 -125',dark,2);
  line('M-74 -201 Q-66 -156 -75 -125 M74 -201 Q66 -156 75 -125',shine,2);
  fill('M-70 -69 Q-43 -52 8 -58 L-43 -47 L-73 -55 M66 -78 L13 -57 L61 -69',dark);
  c.restore();
  fill('M-35 -219 Q0 -236 35 -219 Q30 -200 0 -178 Q-29 -198 -35 -219Z',pal.pale,ink,3);
  fill('M-28 -220 L0 -189 L28 -220 Q3 -226 -28 -220Z',bright);
  fill('M-20 -248 H20 Q16 -222 26 -216 L0 -194 L-27 -216 Q-15 -222 -20 -248Z',s[1],ink,3);
  fill('M-12 -225 L19 -237 Q16 -223 24 -216 L0 -196Z',s[0]);
  line('M-47 -212 L-62 -209 M47 -212 L62 -209',white,3);
  Rink.crests.draw(c,club,0,-133,65);
  for(const d of [-1,1]){
   c.save();c.scale(d,1);
   fill('M72 -207 Q79 -186 68 -151 L72 -180Z','#abfaffbe');
   line('M61 -110 L51 -65',light,1.8);
   c.restore()
  }
 }
 function skirt(swing){
  const {mid,dark,light,pale,bright,shine}=pal;
  c.save();c.rotate(swing);
  const shape='M-57 -47 Q-73 -29 -79 3 L-103 62 Q0 89 103 62 L79 3 Q73 -29 57 -47Z';
  fill(shape,grad(-98,0,98,0,dark,mid,light,mid,dark),ink,5);
  c.save();c.clip(path(shape));
  for(let i=-4;i<=4;i++){
   const x=i*14,y=i*22;
   poly(dark,x,-32,y-10,81,y+4,81);
   poly(i%2?light:mid,x+1,-25,y+3,81,y+10,81);
   poly(shine,x+2,-17,y+5,73,y+7,72)
  }
  line('M-110 39 Q0 69 110 39',pale,13);
  line('M-110 51 Q0 81 110 51',bright,6);
  line('M-110 60 Q0 90 110 60',dark,5);
  c.restore();
  fill('M-59 -50 Q0 -38 59 -50 L65 -29 Q0 -16 -65 -29Z',grad(-66,0,65,0,'#8294ba',pale,white,pale,'#b3c9df'),dark,3);
  line('M-62 -35 Q0 -23 62 -35',bright,4);
  fill('M-11 -46 H11 L16 -33 L0 -21 L-16 -33 Z',bright,ink,2.4);
  fill('M0 -43 L5 -35 L0 -27 L-5 -35Z',white);
  c.restore()
 }


 function limb(top,w,span){

  c.save();c.scale(w,span);
  const shape=top?'M-26 0 Q-24 -34 0 -29 C22 -29 30 -9 24 24 L16 126 Q15 145 0 145 Q-15 145 -16 126 Q-28 55 -26 0Z':'M-16 0 Q-15 -21 0 -17 Q16 -17 16 0 Q23 28 16 59 L11 132 Q0 138 -11 132 Q-22 60 -16 0Z';
  fill(shape,grad(-24,0,24,0,pal.dark,pal.mid,pal.light,pal.mid,pal.dark),ink,4);
  c.save();c.clip(path(shape));
  if(top){
   fill('M-25 -5 Q-17 -34 12 -23 L25 -10 L25 17 Q0 9 -26 19Z',pal.pale);
   line('M-27 21 Q0 13 27 21',pal.bright,7);
   fill('M-25 34 L-15 26 L-19 97 Z',pal.shine);
   fill('M15 49 L5 103 L13 117 L23 74Z',pal.dark)
  }else{
   fill('M-22 61 Q0 55 22 61 L15 132 H-15Z',grad(-16,0,16,0,'#8198b8',white,pal.pale,'#b7c9e6'));
   line('M-19 67 Q0 61 19 67 M-19 96 Q0 92 19 96',pal.bright,6);
   line('M-19 80 Q0 75 19 80',pal.mid,9);
   fill('M-14 3 L-8 12 L-12 48Z',pal.shine)
  }
  c.restore();c.restore()
 }
 function arm(d,a,b){
  // Локоть и кисть идут по дугам, обе кости сохраняют длину.
  const x=d*64,y=-189,ex=x+d*135*cos(a),ey=y-135*sin(a);
  c.save();c.translate(x,y);c.rotate(-PI/2-d*a+(d<0?PI:0));limb(true,d,1);c.restore();
  c.save();c.translate(ex,ey);c.rotate(-PI/2-d*b+(d<0?PI:0));limb(false,d,1);c.restore();
  return [ex+d*133*cos(b),ey-133*sin(b)]
 }
 function boot(d,angle){
  c.save();c.scale(d,1);c.rotate(angle);
  const shell='M-26 -45 Q-3 -38 21 -49 L21 -8 Q38 8 61 13 Q73 16 69 29 Q65 36 42 36 L-23 32 Q-30 20 -26 -4Z';
  fill(shell,grad(-23,-2,53,7,'#b3c5e2',white,'#e5f4fe',white,'#ceebf5'),ink,4);
  fill('M-23 -37 L-5 -29 L-8 2 L32 26 L-23 22Z','#a7bcd5');
  line('M-22 -35 L-19 -13 L-12 -7 L-4 -1 M-22 -27 L-17 -8',white,3);
  fill('M-31 -53 Q-3 -44 23 -56 L23 -34 Q-4 -24 -30 -34Z',pal.mid,ink,3);
  line('M-28 -47 Q-2 -40 22 -50',pal.bright,4);
  fill('M-25 22 Q12 34 68 27 Q70 37 56 39 L-26 36Z',ink);
  fill('M-19 36 H-4 V45 H29 V37 H41 V45 Q61 45 67 40 Q68 48 53 50 L-26 49 L-26 45 H-19Z','#b7d8f6',ink,3);
  for(let i=0;i<5;i++){
   c.save();c.translate(10+i*i*1.25,-22+8*i);c.rotate(-i*.17);
   line('M-4 0 L9 1',pal.dark,4.2);line('M-4 0 L9 1',white,2.1);c.restore()
  }
  c.restore()
 }
 function leg(d,foot,lift,hip,kick){
  // Две кости по 197 единиц. Колено выносится по направлению шага и вперёд к камере.
  const x=hip+d*35,y=0,fx=d*foot,fy=380-lift;
  const dx=fx-x,dy=fy-y,len=Math.hypot(dx,dy),depth=Math.sqrt(max(0,197**2-len**2/4));
  const kx=x+dx*.5+d*depth*(.18+.25*kick),ky=y+dy*.5+kick*14;
  c.save();c.translate(x,y);c.rotate(-Math.atan2(kx-x,ky));c.scale(d,Math.hypot(kx-x,ky)/198);
  const tight=grad(-36,0,41,0,'#101534','#252647','#42456d','#24284b','#151631');
  fill('M-40 -24 C-43 22 -37 77 -29 118 L-21 198 Q0 221 21 198 C23 144 47 41 39 -24Z',tight,ink,4);
  fill('M-38 28 L-29 89 L-17 163 L-27 51Z','#0a102753');
  fill('M24 28 L39 19 L20 185 L16 174Z',pal.mid);
  fill('M29 22 L35 21 L19 163Z',pal.bright);
  fill('M-3 45 Q12 61 3 133 L-3 170 L-7 100Z','#777daa4a');c.restore();
  c.save();c.translate(kx,ky);c.rotate(-Math.atan2(fx-kx,fy-ky));c.scale(d,Math.hypot(fx-kx,fy-ky)/193);
  fill('M-21 -7 Q0 -24 21 -7 C21 9 31 39 28 69 L17 184 H-15 Q-17 135 -25 80 Q-33 48 -21 -7Z',grad(-23,0,28,0,'#171a37','#3b3f63','#252646','#191c39'),ink,3.8);
  fill('M-20 1 Q0 -11 20 1 L15 25 L-9 37Z','#292d52');
  fill('M-22 57 Q-4 65 21 51 L12 135 L-16 152Z','#494e714f');
  fill('M-26 79 Q0 91 27 77 L18 165 H-19Z',grad(-20,0,22,0,pal.dark,pal.mid,pal.light,pal.mid,pal.dark),ink,2.4);
  line('M-25 86 Q1 97 26 85',pal.bright,5);
  line('M-24 100 Q0 111 25 99',pal.pale,11);
  line('M-23 112 Q0 124 23 111',pal.bright,4);
  c.restore();
  c.save();c.translate(fx,fy);boot(d,kick*.32);c.restore()
 }
 // Положения рук. Два угла задают плечо и предплечье относительно горизонтали.
 const hi=[53,68],low=[-54,-37],side=[5,12],punch=[72,80],hip=[-37,-128],up=[14,88],open=[-46,49],mid=[32,41];
 const poses=[[hi,hi],[hip,hi],[up,up],[hi,hip],[side,side],[low,punch],[punch,low],[hip,hip],[hi,hi],[open,up],[up,open],[mid,mid],[hip,punch],[punch,hip],[low,low],[hi,hi],[hi,hi]];
 function angleAt(b,d,f){
  const i=floor(b),f0=b-i;
  const n=(j)=>poses[((j%16)+16)%16][d<0?0:1][f];
  return lerp(n(i),n(i+1),ease((f0-.12)/.81))*rad
 }
 function pose(t,j,reflection){
  const u=t*16/D,delay=.19*j*(1-cos(u*PI/4))*.5,b=u-delay;
  const step=sin(b*PI/2),pulse=cos(b*PI*2);
  const jump=max(0,1-((b-8)/.57)**2,1-((b-15.15)/.55)**2);
  const down=12*(1-pulse)*.5+17*max(0,1-abs(b-7.35)*2,1-abs(b-14.48)*2);
  c.save();c.translate(0,down-48*jump);
  const shift=step*(30+6*cos(b*PI/4)),lean=.096*sin(b*PI/2-.63);
  const hands=[],bodyTurn=.067*cos(b*PI/2-.21);
  const out=13*jump;
  for(const d of [-1,1]){
   const kick=pow(max(0,-step*d),2)*(.62+.32*cos(b*PI/4));
   const foot=80+out-42*kick;
   const ankle=380-down-95*kick;
   leg(d,foot,380-ankle,shift,kick)
  }
  if(reflection){c.restore();return}
  c.save();c.translate(shift,0);c.rotate(lean);
  for(const d of [-1,1]){
   const a=angleAt(b,d,0)+.044*sin(2*PI*b+j),f=angleAt(b,d,1)+.042*sin(2*PI*b-.3);
   const towardCenter=j!==1&&d===1-j;
   const lift=towardCenter?.42*max(0,cos(a))**4:0;
   hands.push({d,p:arm(d,a+lift,f+lift)})
  }
  dress(skin[j]);skirt(-lean*.76+.055*sin(b*PI-.6));
  c.save();c.translate(1,-233);c.rotate(-lean*.3+bodyTurn);
  const center=[.502,.498,.509][j],w=139;
  const cell=heads.width/3,h=2*w;
  c.drawImage(heads,cell*j,0,cell,heads.height,-w*center,-h*.809,w,h);
  c.restore();
  for(const {p,d} of hands)pom(p[0],p[1],t,d,j*.74+lean);
  c.restore();c.restore()
 }


 function light(t,w,h){
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<4;i++){
   const sign=i%2?1:-1;
   const x=w*(.5+sign*(i<2?.36:.18)),y=h*.095;
   const z=w*(.5+.43*sin(t*TAU/D*2+.6*i)*sign);
   poly(grad(0,y,0,h*.88,'#efffff36','#63caeb1c','#6ed2ff05'),x-4,y,x+4,y,z+h*.096,h*.87,z-h*.096,h*.87);
   halo(x,y,h*.1,'#93dcff4a')
  }
  for(let i=0;i<62;i++){
   const f=(t*2+i*.2157)%1;
   if(f>.16)continue;
   const x=(i*.382966%1)*w,y=h*(.25+.31*(i*.21677%1)),u=sin(f*PI/.16);
   halo(x,y,u*h*.028,'#d7faffc4');oval(x,y,u*h*.003,u*h*.003,white)
  }
  c.restore()
 }
 function paint(canvas,t,kit,mode='director'){
  setClub(kit);c=canvas.getContext('2d',{alpha:false});
  const w=canvas.width,h=canvas.height,ar=w/h,small=ar<1.01,beat=t/D*16;
  const close=mode==='close'||(mode==='director'&&beat>=6&&beat<11.95);
  const punch=close&&mode==='director'?1.02-.06*(beat-6)/6:1;
  const bg=max(w/arena.width,h/arena.height)*(small?1.49:close?1.19:1.04);
  const bw=arena.width*bg,bh=arena.height*bg;
  c.setTransform(1,0,0,1,0,0);c.imageSmoothingQuality="high";c.lineJoin='round';c.lineCap='round';
  c.drawImage(arena,(w-bw)*.5+(bw-w)*.047*sin(t*TAU/D),(h-bh)*(small?.97:.59),bw,bh);
  c.fillStyle=grad(0,0,0,h,'#030e2c32','#04103140','#05112b16','#10123742');c.fillRect(0,0,w,h);
  light(t,w,h);
  const base=small?min(w/1120,h/1170):min(w/1880,h/1154);
  const k=close?min(w/(small?555:840),h/(small?939:622))*punch:base*(1+.019*(1-cos(t*TAU/D)));
  const x=w*.5+(close?w*.018*sin(t*TAU/D*2):0),y=close?(small?h*.525:h*.078+459*k):small?h*.562:h*.902-431*k;
  const gap=close?min(w*.395,k*560):small?min(w*.332,k*530):min(w*.303,k*644);
  for(const j of (close&&small?[1]:[0,2,1])){
   const d=j-1,depth=!d?1:small?.695:.88;
   const z=k*depth;
   const X=x+d*gap,Y=y-(d?small?264:32:0)*k;

   c.save();c.translate(X,Y);c.scale(z,z);
   const sh=grad(-210,0,210,0,'#2c466800','#1e34758c','#0c244e80','#33599600');
   oval(0,431,233,17,sh);
   c.save();c.beginPath();c.rect(-400,432,800,102);c.clip();c.translate(0,624);c.scale(1,-.45);c.globalAlpha=.12;pose(t,j,true);c.restore();
   pose(t,j,false);c.restore()
  }
  c.save();c.globalCompositeOperation='screen';
  for(const d of [-1,1])halo(w*(.5+d*.45),h*.63,h*.39,'#50bcff25');
  c.restore()
 }
 async function load(){
  [arena,heads]=await Promise.all(['cheerArena.webp','cheerHeads.webp'].map(url=>{let im=new Image();im.src=url;return im.decode().then(()=>im)}))
 }
 return {load,paint,duration:D}
})();
