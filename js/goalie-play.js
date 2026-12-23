// Матчевый вратарь. Внутренние единицы льда, расстояние от линии положительно перед воротами.
// guard читает только доступное наблюдение. Контакт выполняет физика даже при полной потере обзора.
'use strict';
Rink.goaliePlay=(()=>{
const {state,dir,own,dt,N,PI,clamp,abs,hyp,dist,mix,angle,turn,approach,gap,diff}=Rink;
const depth=(g,q)=>(q.y-own(g.t))*dir(g.t);
const live=m=>!m.down&&!m.stun&&!m.rush;
const every=5/60;
function init(g){
 Object.assign(g,{seen:null,vision:'clear',eye:0,peek:0,post:0,body:g.glance,
  head:g.glance,brace:0,coolPush:0,after:-1,sideLoad:0,transfer:null,
  move:'set',screen:false,shooting:false,handZ:18,highSide:0,handReach:0,highUntil:-1,depth:14,choice:'set',lostAt:null});
 return g
}
// Маска может перемещаться относительно корпуса. Знание, с какой стороны
// лучше виден крюк, не даёт точного наблюдения, пока голова не заняла это место.
function ray(g,p,shift){
 const x=g.x+shift,y=g.y,dx=p.x-x,dy=p.y-y,r2=dx*dx+dy*dy;
 if(r2<18*18)return true;
 for(const m of state.men){
  if(m.down||m===p.holder)continue;
  const u=((m.x-x)*dx+(m.y-y)*dy)/r2;
  if(u<=0||u>=1||r2*(1-u)*(1-u)<8*8)continue;
  const a=m.x-x-u*dx,b=m.y-y-u*dy;
  const eyeZ=27-g.drop*7;
  if(eyeZ+(p.z-eyeZ)*u>(m.block?18:33))continue;
  const width=m.block?4.7:7.15;
  if(a*a+b*b<width*width)return false
 }
 return true
}
function observe(g){
 const p=state.p,now=state.age,d=dir(g.t),net=own(g.t);
 const front=depth(g,p),near=front<405;
 const middle=!near||ray(g,p,0);
 const left=middle||ray(g,p,-6),right=middle||ray(g,p,6);
 const clear=!near||ray(g,p,g.eye);
 const mesh=front<0&&Rink.passing.netBetween(g,p,0);
 g.screen=!middle;
 g.peek=middle?0:left!==right?(right?6:-6):g.peek||Math.sign(g.x-(g.seen?.x??g.x)||d)*6;
 const visible=clear&&!mesh||p.frozen===g;
 if(visible){
  const rival=p.holder&&p.holder.t!==g.t;
  const q={x:p.x,y:p.y,vx:p.vx,vy:p.vy,z:p.z,vz:p.vz,at:now,held:!!p.holder,rival:!!rival,
   exposed:rival&&dist(p.holder,p)>13&&dist(g,p)+6<dist(g,p.holder),
   player:rival?p.holder:null,frozen:!!p.frozen};
  g.seen=q;g.lostAt=null;g.vision=middle?'clear':'peek';
  return q
 }
 if(g.lostAt===null)g.lostAt=now;
 g.vision=mesh?'net':'screen';
 // Через сетку виден объезд, но не точная скорость шайбы. Шум у оси
 // не меняет сторону. При заслоне не считываем ни выпуск, ни рикошет.
 if(mesh&&clear){
  const sector=abs(p.x)>10?Math.sign(p.x):0;
  if(sector)g.post=sector;
  return {x:g.post*24,y:net-d*28,vx:0,vy:0,held:false,obscured:true}
 }
 const q=g.seen;
 if(!q)return {x:g.x,y:net+d*196,vx:0,vy:0,obscured:true};
 const age=Math.max(0,now-q.at),time=.14*(1-Math.exp(-age/.14));
 const decay=clamp(1-age/.23,0,1);
 return {x:q.x+q.vx*time,y:q.y+q.vy*time,vx:q.vx*decay,vy:q.vy*decay,
  z:Rink.flight.height(q,time),vz:(q.vz||0)-time*Rink.flight.gravity,
  held:q.held,obscured:true}
}
// Ищем адресата с реальной линией на другой фланг. Чужие намерения,
// адрес паса и выбранный игрок в наблюдение не попадают.
function farSide(g,p){
 if(!p.rival||abs(p.x)<22||depth(g,p)>330)return null;
 let best=null,score=0;
 for(const f of state.lines[g.t].rivals){
  if(!live(f)||f===p.player||f.x*p.x>=0||abs(f.x)>146)continue;
  const z=depth(g,f);
  if(z<17||z>183)continue;
  const q={x:f.x+.09*f.vx,y:f.y+.09*f.vy};
  if(Rink.passing.netBetween(p,q)||gap(p,q,g)<9)continue;
  const time=dist(p,q)/Rink.tune.passSpeed;
  const lane=Rink.passing.corridor(1-g.t,p,q,time);
  if(lane.lane<2||lane.space<26)continue;
  const risk=clamp((200-z)/150,.24,1)*clamp(lane.space/53,.5,1);
  if(risk>score){best={x:q.x,z:Math.max(14,depth(g,q)),time:time+.042,risk};score=risk}
 }
 return best
}
// Внутренняя биссектриса двух лучей к штангам пересекает линию ворот
// в отношении расстояний до стоек. Проверяем три возможные глубины.
function bisect(x,z,h){
 const a=hyp(x+N,z),b=hyp(x-N,z),base=N*(a-b)/(a+b);
 return mix(base,x,clamp(h/Math.max(1,z),0,1))
}
function position(g,p){
 const d=dir(g.t),net=own(g.t),z=depth(g,p),x=p.x;
 const travel=p.held?.085:.047;
 const px=x+clamp(p.vx*travel,-27,27),pz=Math.max(1,z+clamp(p.vy*d*travel,-26,20));
 const far=farSide(g,p);
 const angleFactor=pz/(hyp(px,pz)||1);
 const meet=clamp((365-pz)/209,0,1);
 // На сближении начинаем пятиться, сохраняя дистанцию до крюка.
 const close=clamp((pz-23)/78,0,1);
 const top=clamp((12+meet*15)*angleFactor*(.50+.50*close),8,28);
 const low=Math.max(8,top*.49),post=Math.sign(px||d);
 let best=-Infinity,tx=0,h=low,margin=null;
 for(const height of [top,(top+low)*.5,low]){
  const bx=bisect(px,pz,height),at=clamp(bx,-N+4,N-4);
  const fraction=clamp(height/pz,0,.95);
  const near=post*N*(1-fraction)+px*fraction;
  const farEdge=-post*N*(1-fraction)+px*fraction;
  const short=Math.max(0,abs(near-at)-8);
  const opening=short+Math.max(0,abs(farEdge-at)-8);
  let cost=opening*.27+short*.15+.008*abs(height-depth(g,g)),spare=null;
  if(far){
   const next=clamp(bisect(far.x,far.z,Math.min(11,far.z*.5)),-N+4,N-4);
   const length=hyp(at-next,height-10);
   const plant=.05+g.brace+Math.max(0,(at-next)*g.vx/(length||1))/1450;
   const pivot=abs(diff(Math.atan2(d*far.z,far.x),g.body))*.035;
   spare=far.time-(plant+pivot+length/107);
   cost+=far.risk*(height*.125+Math.max(0,-spare)*16);
   if(short>12&&abs(near-at)>abs(near-bx)+2)cost+=2
  }
  if(-cost>best){best=-cost;tx=at;h=height;margin=spare}
 }
 g.transfer=far?{...far,margin}:null;
 g.depth=h;
 g.choice=far?'pass':pz<95?'retreat':meet>.45?'challenge':'set';
 // Ошибка чтения угла плавная. Она уменьшается у центра и под самой штангой.
 const offset=g.skill?-d*Math.sin(state.age*2.7+state.serial)*3.1*g.skill.position*
  clamp(abs(x)/65,0,1)*clamp(z/85,0,1):0;
 g.tx=clamp(tx+offset,-N+4,N-4);g.ty=net+d*h;g.mode=z<180?'angle':'set';
 if(p.obscured){
  g.choice='screen';g.tx=clamp(tx+offset+g.peek*.32,-N+4,N-4);
  g.ty=net+d*Math.max(8,h-2)
 }
}
function postPlay(g,p){
 const z=depth(g,p),d=dir(g.t),x=p.x;
 const side=Math.sign(x);
 if(abs(x)>11||(!g.post&&abs(x)>5))g.post=side;
 if(z<0&&abs(p.vx)>80&&abs(x)<17&&abs(x+p.vx*.12)>11)g.post=Math.sign(x+p.vx*.12);
 g.mode='post';g.transfer=null;g.choice='post';g.tx=g.post*(N-5);
 g.ty=own(g.t)+d*(z>6&&abs(x)>47?10:7);
 if(abs(x)<54&&g.post&&z>-15&&z<10)g.dive=Math.max(g.dive,.14)
}
function decide(g,p){
 const z=depth(g,p),now=state.age,d=dir(g.t);
 const crossing=p.held?null:Rink.goalies.forecast(g,p);
 const fast=!p.held&&hyp(p.vx,p.vy)>245;
 if(g.poke>0||g.lunge>0||p.frozen)return;
 if(!p.obscured&&crossing&&fast&&crossing.time<.33){
  if(crossing.z>9){
   g.highSide=Math.sign(crossing.block-g.x);
   g.handZ=clamp(crossing.z,11,24);g.highUntil=now+Math.min(.33,crossing.time+.075)
  }else g.highUntil=-1
 }
 // Следующий толчок требует опоры. Остаточное движение помогает в свою
 // сторону, а при смене направления часть времени уходит на торможение.
 const since=now-g.lastTouch,after=g.lastTouch>=0&&since<.62&&g.outletAt==null;
 const smother=after&&!p.obscured&&!p.held&&z>0&&dist(g,p)<28&&hyp(p.vx,p.vy)<123;
 const rush=after&&!smother&&z>0&&z<156&&(crossing||p.rival||!p.held&&z<94&&abs(p.x)<101);
 if(rush&&since>=.061*(g.skill?.reset??1)&&(g.coolPush<=0||crossing&&!g.shooting)){
  // На уходящем отскоке сохраняем центр до следующего касания.
  const leaving=!p.held&&!crossing&&p.vy*d>20;
  const point=crossing?crossing.block:bisect(p.x+clamp(p.vx*.045,-9,9),z,leaving?8:depth(g,g));
  const tx=clamp(point,leaving?-8:-N+4,leaving?8:N-4),sign=Math.sign(tx-g.x);
  const reverse=g.sideLoad*sign<0;
  g.ty=own(g.t)+d*Math.min(depth(g,g),Math.max(8,z*.27));
  if(since<(.061+(reverse?.031:0))*(g.skill?.reset??1)+Math.max(0,-g.vx*sign)/1550)return;
  if(abs(tx-g.x)>1.65){
   g.slide=sign;g.mode='push';g.tx=tx;
   g.choice='second';g.plant=reverse?.014:.004;g.coolPush=.081;
   g.dive=Math.max(g.dive,.212);g.after=now;g.sideLoad=sign;
   Rink.record('keeperPush',{team:g.t,delay:since,reverse})
  }
  if(crossing){g.cover=.12;g.shooting=true}
  return
 }
 if(g.recover>0&&since<.12||g.coolPush>0)return;
 if(g.cover>0){
  if(!crossing||g.shooting&&abs(crossing.block-g.tx)<8)return;
  // После видимого подставления допускается поправка при наличии опоры.
  if(g.plant>0)return;
  g.shooting=false
 }
 if(crossing&&fast&&crossing.time<.31&&(!g.shooting||g.cover<=0)){
  const dx=crossing.block-g.x;
  g.shooting=true;g.cover=.242;
  g.plant=.045*(g.skill?.read??1)+Math.min(.045,Math.max(0,-Math.sign(dx)*g.vx)/1500);
  g.slide=Math.sign(dx);g.dive=abs(dx)>7?.29:.21;
  g.mode=abs(dx)>12?'slide':abs(dx)>5?'pad':'block';
  g.choice='shot';g.tx=clamp(mix(g.x,crossing.block,.82),-N+4,N-4);
  g.ty=g.y;return
 }
 g.shooting=false;
 if(z<=0||z<16&&abs(p.x)>16){postPlay(g,p);return}
 if(z>25)g.post=0;
 position(g,p);
 if(after&&!rush&&z>93&&p.vy*d>0){g.dive=Math.min(g.dive,.06);g.glove=Math.min(g.glove,.08)}
 if(p.obscured||p.z>Rink.flight.bladeTop||z>107||z<7||g.readyAt>now||g.recover>0&&!smother)return;
 const r=dist(g,p),v=hyp(p.vx,p.vy);
 const approachSpeed=((g.x-p.x)*p.vx+(g.y-p.y)*p.vy)/(r||1);
 const bladeDistance=dist(g,{x:p.x+p.vx*.068,y:p.y+p.vy*.068});
 if((p.exposed||!smother&&!p.held&&v<289&&approachSpeed>12)&&r>13&&r<37&&bladeDistance<=26+(g.skill?.stickRange??0)&&
    bladeDistance>9&&abs(p.x)<28&&approachSpeed>9){
  g.mode='poke';g.choice='poke';g.poke=.29;g.readyAt=now+1.32;
  g.pokeAngle=angle(g,{x:p.x+p.vx*.062,y:p.y+p.vy*.062});g.tx=g.x;g.ty=g.y;
  g.brace=.35
 }else if(!p.held&&r<41&&v<141&&(smother||state.lines[g.t].rivals.some(m=>live(m)&&dist(m,p)<60))){
  g.lunge=.28;g.mode='lunge';g.choice='cover';g.readyAt=now+1.28;g.dive=.36;
  g.slide=Math.sign(p.x-g.x);g.tx=clamp(p.x,-N+10,N-10);
  g.ty=own(g.t)+d*clamp(z,9,30)
 }
}
function guard(g){
 const d=dir(g.t),net=own(g.t),fixed=state.p.frozen===g;
 for(const k of ['dive','glove','poke','cover','lunge','recover','plant','brace','coolPush'])g[k]=Math.max(0,g[k]-dt);
 g.read-=dt;
 if(g.read<=0){
  g.read+=every*(g.skill?.read??1);
  const q=observe(g);
  const z=depth(g,q);
  g.head=fixed?d*PI/2:angle(g,{x:q.x,y:net+d*Math.max(17,z)});
  if(!fixed){
   g.transfer=null;
   decide(g,q)
  }
 }
 g.eye=approach(g.eye,g.peek,dt*59);
 g.glance=turn(g.glance,g.head,dt*11);
 g.body=turn(g.body,d*PI/2+clamp(diff(g.glance,d*PI/2),-.78,.78),dt*(g.drop>.5?3.9:6.4));
 // На штрафном игрок задаёт боковое смещение. Работа ног, инерция и сейв остаются у вратаря.
 const help=state.penaltyShot?.t===1&&!state.aiOnly?Rink.keys.x:0;
 const dx=(help?clamp(g.tx+help*13,-N+4,N-4):g.tx)-g.x,dy=g.ty-g.y;
 const pushing=g.mode==='push'&&g.dive>0;
 const high=state.age<g.highUntil&&!fixed;
 g.handReach=approach(g.handReach,high&&g.plant<=0?1:0,dt*10);
 const down=g.dive>0&&!high||g.glove>0||fixed,base=abs(dx)<6;
 g.move=fixed?'hold':g.plant>0?'plant':pushing?'push':g.brace>0?'poke':down?'slide':base?'shuffle':'stride';
 const cap=fixed?34:g.brace>0?36:g.plant>0?0:pushing?104:g.recover>0?44:down?163:base?74:151;
 const accel=g.plant>0?880:pushing?1150:g.recover>0?710:down?1100:1460;
 const prev=g.vx;
 const slide=g.skill?.slide??1;
 g.vx=approach(prev,clamp(dx*(pushing?15:g.cover>0?14:10),-cap,cap)*slide,dt*accel*slide);
 g.vy=approach(g.vy,clamp(dy*10,-103,103),dt*(down?710:975));
 g.x=clamp(g.x+g.vx*dt,-N+4,N-4);
 g.y=net+d*clamp(depth(g,g)+g.vy*d*dt,7,30);
 if(abs(g.x)>=N-4&&g.x*g.vx>0)g.vx=0;
 g.secondReach=approach(g.secondReach,pushing&&g.plant<=0?1:0,dt*9);
 g.drop=mix(g.drop,down?1:0,dt*(g.dive>0?25:10));
 g.lean=mix(g.lean,clamp(g.vx/170,-1,1),dt*14);
 g.reach=approach(g.reach,fixed||g.glove>0||g.mode==='slide'&&g.cover>0?1:0,dt*11)
}
return {init,guard,ray,observe,position,farSide,bisect}
})();
