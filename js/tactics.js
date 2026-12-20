// Роли звена общие для обеих команд. Решения принимаются до перемещения игроков.
'use strict';
(() => {
const {state,keys,dir,own,opp,clamp,dist,speed,abs,gap,mix,goal}=Rink;
const available=s=>s.down<=0&&s.stun<=0;
const human=s=>s===state.user&&!state.aiOnly;
function reset(){
 state.lines=[0,1].map(t=>({
  t,all:state.men.filter(m=>m.t===t),rivals:state.men.filter(m=>m.t!==t),
  owner:null,side:0,wing:null,pressure:null,anchor:null,next:0,until:0,zone:-1
 }));
}
function nearPuck(s){
 const p=state.p,eta=clamp(dist(s,p)/510,.035,.28);
 const x=p.x+p.vx*eta-s.x,y=p.y+p.vy*eta-s.y;
 // Управляемый защитник участвует в погоне только если действительно идёт на шайбу.
 const distance=Math.hypot(x,y);
 const closing=(x*s.vx+y*s.vy)/(distance||1);
 const helping=human(s)&&(keys.x*x+keys.y*y>distance*.22||s.poke>0||s.rush>0||closing>60);
 return distance-clamp(closing*.12,-27,34)+(human(s)&&!helping&&distance>45?112:0)+s.lock*90
}
function assignAttack(line,carrier){
 const {t}=line,d=dir(t),depth=(opp(t)-carrier.y)*d;
 const mates=line.all.filter(m=>m!==carrier&&available(m));
 const zone=depth>114*Rink.geo.FT?0:depth>64*Rink.geo.FT?1:depth>0?2:3;
 // Смена стороны происходит по завершении передачи, а не при каждом переходе через ось X.
 const cut=state.run?.receiver===carrier&&mates.includes(state.run.runner)?state.run:null;
 if(line.owner!==carrier||!mates.includes(line.wing)||line.cut!==cut){
  const side=abs(carrier.x)>32?-Math.sign(carrier.x):
   Math.sign(mates.slice().sort((a,b)=>(a.y-b.y)*-d)[0]?.x||-d);
  const rating=m=>side*m.x*.8+(m.y-carrier.y)*d*.51+(m===state.p.last?18:0);
  line.wing=cut?.runner||mates.sort((a,b)=>rating(b)-rating(a))[0];
  line.side=cut?.side||side;line.owner=carrier;line.zone=-1;line.cut=cut;
 }
 line.zone=zone;
 for(const m of line.all)m.role=m===carrier?'carrier':m===cut?.runner?'cut':m===line.wing?'wing':'point'
}
function assignDefense(line,owner){
 const {t}=line,p=state.p,loose=!owner;
 const team=line.all.filter(available);
 const rank=team.map(m=>({m,cost:nearPuck(m)})).sort((a,b)=>a.cost-b.cost);
 let press=rank[0]?.m;
 const previous=rank.find(r=>r.m===line.pressure);
 if(previous&&line.until>state.age&&previous.cost<rank[0].cost+48)press=previous.m;
 if(press!==line.pressure||line.until<=state.age)line.until=state.age+(loose?.43:.84);
 line.pressure=press;
 // Если пользователь закрыл центр, второй защитник берёт дальнюю штангу.
 const d=dir(t);
 const back=team.filter(m=>m!==press);
 const depth=m=>(m.y-own(t))*d+abs(m.x)*.51-(m===line.anchor?52:0)+
  (human(m)&&abs(m.x)>102?110:0);
 line.anchor=back.sort((a,b)=>depth(a)-depth(b))[0];
 const danger=m=>dist({x:m.x+m.vx*.21,y:m.y+m.vy*.21},goal(1-t))-
  (m===line.danger?32:0)-(m===state.run?.runner?42:0);
 line.danger=line.rivals.filter(m=>m!==owner&&available(m))
  .sort((a,b)=>danger(a)-danger(b))[0];
 const shot=p.shot&&p.last?.t===t;
 if(shot){
  // На добивание идёт ближайший свободный нападающий. Последний игрок страхует контратаку.
  const attack=team.filter(m=>m!==p.last&&!human(m)).sort((a,b)=>dist(a,goal(t))-dist(b,goal(t)));
  if(attack[0])press=line.pressure=attack[0]
 }
 for(const m of line.all){
  m.role=m===press?(loose?'chase':'press'):m===line.anchor?'slot':'mark';
  if(shot)m.role=m===press?'rebound':m===p.last?'follow':'cover'
 }
}
function plan(){
 const p=state.p;
 if(state.run&&(state.age>=state.run.until||!available(state.run.runner)||
   (p.holder||p.target)!==state.run.receiver))state.run=null;
 for(const line of state.lines){
  const target=p.target&&p.flight>0?p.target:null;
  const owner=p.holder||target||p.frozen;
  const mode=p.frozen?'outlet':p.holder?'carry':target?'pass':p.shot?'shot':'loose';
  if(line.mode===mode&&line.track===owner&&(state.age<line.next||p.frozen)&&
    (!line.cut||line.cut===state.run||!line.owner))continue;
  line.mode=mode;line.track=owner;line.next=state.age+(mode==='loose'?.085:.14);
  if(p.frozen?.t===line.t){
   // Выбираем фланги по текущей позиции, чтобы при выходе из зоны не меняться местами.
   const wide=line.all.slice().sort((a,b)=>a.x-b.x);
   wide.forEach((s,i)=>{
    s.outletSide=i===0?-1:i===wide.length-1?1:0;
    s.role=s.outletSide?'outlet':'breakout'
   });
   line.owner=null;line.pressure=null
  }else if(owner?.t===line.t){
   assignAttack(line,owner);
   if(target)target.role='receiver';
   line.pressure=null
  }else{
   line.owner=null;assignDefense(line,owner);
  }
 }
}
// Оцениваем линию паса в момент прибытия шайбы. Игрок держит выбранный коридор до следующей оценки.
function opening(s,line,x,y){
 const owner=line.owner,d=dir(s.t),net=opp(s.t),wing=s===line.wing;
 const p=state.p.target===owner?owner:state.p;
 if(s.nextOpen>state.age&&s.openOwner===owner&&s.openRole===s.role&&s.openZone===line.zone)return s.offset;
 const last=s.openOwner===owner&&s.openRole===s.role?s.offset:null;
 const rivals=line.rivals.filter(available);
 const peer=line.all.find(m=>m!==owner&&m!==s);
 let best=-Infinity,choice;
 for(const [across,up] of [[0,0],[0,62],[0,-58],[48,24],[-48,22],[55,-38],[-55,-35],[85,0],[-85,0]]){
  const pos={x:clamp(x+across,-205,205),y:net-d*clamp((net-y)*d-up,wing?50:184,937)};
  const spread=dist(pos,owner);
  if(wing&&pos.x*line.side<18&&line.side*owner.x<58)continue;
  const eta=clamp(dist(pos,p)/680,.07,.45);
  let lane=50,space=100;
  for(const o of rivals){
   const at={x:o.x+o.vx*eta*.58,y:o.y+o.vy*eta*.58};
   lane=Math.min(lane,gap(p,pos,at),gap(p,pos,o)+6);
   space=Math.min(space,dist(pos,at));
  }
  const traffic=peer?Math.max(0,104-dist(peer,pos)):0;
  const keeper=last?Math.hypot(last.x-across,last.y-up):0;
  const score=Math.min(41,lane)*1.58+Math.min(space,68)*.69-
   Math.hypot(across,up)*.29-dist(pos,s)*.113-keeper*.17-traffic*1.25-
   Math.max(0,108-spread)*1.45-Math.max(0,spread-292)*.35;
  if(score>best){best=score;choice={x:across,y:up}}
 }
 s.nextOpen=state.age+.265;s.openOwner=owner;s.openRole=s.role;s.openZone=line.zone;
 return s.offset=choice||{x:0,y:0}
}
function support(s,line){
 const {owner:h,side,zone}=line,t=s.t,d=dir(t),net=opp(t);
 const depth=(net-h.y)*d;
 let x,y;
 if(s.role==='cut'&&line.cut){
  // При игре в стенку пробегаем мимо защитника, затем поворачиваем к дальней штанге.
  const left=(net-line.cut.from)*d;
  x=side*clamp(left*.22,54,112);
  y=net-d*clamp(Math.min(depth-96,left-204),70,485);
  const o=opening(s,line,x,y);
  return {x:x+o.x*.52,y:net-d*clamp((net-y)*d-o.y*.45,60,520),fast:true}
 }
 if(s.role==='wing'){
  // Встречный пас на свободном фланге. При входе в зону атакуем дальнюю штангу.
  const sameWing=h.x*side>58;
  const wide=state.mode==='pair'?125:142;
  x=side*(zone<2?wide:clamp(54+depth*.14,55,92));
  let ahead=zone===0?108:zone===1?101:clamp(depth*.45,12,95);
  if(sameWing){
   x=side*clamp(h.x*side-114,-90,26);
   ahead=depth<140?-55:ahead;
  }
  y=net-d*clamp(depth-ahead,zone===3?48:64,895);
  if(zone===3)x=side*57;
 }else{
  // Страхующий игрок остаётся выше шайбы и доступен для обратного паса.
  x=-side*(zone>=2?54:91);
  if(abs(x-h.x)<60)x=-side*clamp(abs(h.x)*.35,12,64);
  y=net-d*clamp(depth+118,211,630);
  if(zone===0&&depth>770){x=-side*155;y=h.y+d*51}
 }
 if(line.all.length>=3){
  if(s.role==='point'&&zone!==0){
   // Короткий вариант для выхода из-под давления и страховка по центру.
   x=clamp(h.x*.42-side*26,-96,96);
   if(abs(h.x)>100)x=h.x*.2;
   y=net-d*clamp(depth+135,235,825)
  }
  const o=opening(s,line,x,y);
  x=clamp(x+o.x,-204,204);
  y=net-d*clamp((net-y)*d-o.y,s.role==='point'?184:50,937);
  return {x,y,fast:dist(s,{x,y})>128||s.role==='wing'&&speed(h)>205}
 }
 // Сдвигаем позицию в свободную линию без смены роли и метаний через площадку.
 if(state.age>=(s.openAt||0)||s.openZone!==zone||s.openOwner!==h||s.openRole!==s.role){
  s.openAt=state.age+.34;s.openZone=zone;s.openOwner=h;s.openRole=s.role;
  const score=offset=>{
   const point={x,y:y+offset};
   const clearance=Math.min(48,...line.rivals.filter(available).map(o=>gap(state.p,point,o)));
   return clearance-abs(offset)*.31;
  };
  s.openOffset=[0,42*d,-42*d].sort((a,b)=>score(b)-score(a))[0]
 }
 y=net-d*clamp((net-y-s.openOffset)*d,58,704);
 return {x,y,fast:dist(s,{x,y})>137||s.role==='wing'&&speed(h)>214}
}
function defend(s,line){
 const t=s.t,d=dir(t),net=own(t),p=state.p;
 const depth=(p.y-net)*d;
 if(s.role==='cover')return {x:clamp(p.x*.2,-74,74),y:opp(t)-d*289,fast:false};
 if(s.role==='follow')return {x:clamp(s.x,-125,125),y:opp(t)-d*126,fast:false};
 if(s.role==='slot'){
  const threat=Math.min(depth,...line.rivals.filter(available).map(m=>(m.y-net)*d));
  if(line.all.length>=3){
   const pass=p.target&&p.target.t!==t?p.target:p;
   const close=depth<183;
   const x=depth<15?-Math.sign(p.x)*31:clamp(pass.x*(close?.41:.33),-58,58);
   const y=net+d*clamp(Math.min(depth*.6,threat-37),close?66:92,390);
   return {x,y,fast:dist(s,{x,y})>120}
  }
  return {x:clamp(p.x*.31,-61,61),y:net+d*clamp(Math.min(depth*.6,threat-37),63,390),fast:depth<310&&dist(s,p)>150}
 }
 const rival=line.danger;
 if(rival&&depth<520){
  const lead=line.all.length>=3?.15:0;
  const x=rival.x+lead*rival.vx,y=rival.y+lead*rival.vy;
  const intercept=clamp(34/(dist(rival,p)||1),.1,.31);
  return {x:mix(x,p.x,intercept),y:net+d*clamp((mix(y,p.y,intercept)-net)*d-18,54,465),fast:dist(s,rival)>122}
 }
 return {x:clamp(-p.x*.54,-113,113),y:net+d*clamp(depth*.73,99,503),fast:false}
}
function yieldLane(s,line,dx,dy){
 for(const f of line.all){
  if(f===s||!available(f))continue;
  const priority=human(f)||line.owner===f||f===state.p.target;
  const u=s.x-f.x,v=s.y-f.y;
  const range=priority?89:57;
  const r=Math.hypot(u,v);
  if(r<range){
   const push=(range-r)*(priority?1.55:.68)/(r||1);
   dx+=u*push;dy+=v*push
  }
  if(priority&&r<140&&speed(f)>60){
   const t=clamp((u*f.vx+v*f.vy)/(speed(f)**2),0,.46);
   const ex=u-f.vx*t,ey=v-f.vy*t;
   if(t>0&&Math.hypot(ex,ey)<49){
    const sign=Math.sign(f.vx*ey-f.vy*ex)||s.side;
    dx-=sign*f.vy*.5;dy+=sign*f.vx*.5
   }
  }
 }
 return [dx,dy]
}
Object.assign(Rink.tactics,{reset,plan,support,defend,yieldLane,nearPuck});
})();
