// Матчевые решения обеих команд. Координата u растёт от своего лицевого борта.
// Решение строится до катания, оно не меняет ни владение, ни физику шайбы.
'use strict';
Rink.systems=(()=>{
const {state,keys,geo,dir,hyp,dist,speed,clamp,abs,diff,angle,goal,gap,own,opp,mix,H,B,G,N,tune}=Rink;
const K=H-G,along=(t,o)=>t?o.y:H-o.y,Y=(t,u)=>t?u:H-u;
const sat=x=>clamp(x,0,1),manual=s=>s===state.user&&!state.aiOnly;
const fit=m=>m&&!m.changing&&!(m.drawLock>0)&&!m.down&&!m.stun&&!m.rush&&!m.block;
const enabled=()=>state.mode==='match'&&state.systems!==false;
const ahead=(s,time)=>({x:s.x+s.vx*time,y:s.y+s.vy*time});
const styles={
 balance:{meet:0,width:1,risk:0,join:true},
 press:{meet:57,width:1.04,risk:.06,join:true},
 control:{meet:-24,width:.92,risk:-.05,join:false},
 counter:{meet:-52,width:1.08,risk:.04,join:false}
};
function point(t,x,u){
 const a={x,y:Y(t,u)};
 Rink.physics.wall(a,17,0);
 for(const net of [G,K]){
  const z=(a.y-net)*(net===G?1:-1);
  if(abs(a.x)<N+13&&z<18&&z>-geo.netDepth-13)a.y=net+(net===G?1:-1)*(z< -9?-geo.netDepth-14:22)
 }
 return a
}
// Время до крюка с торможением, разгоном и запасом на поворот.
function eta(m,p){
 if(!fit(m))return Infinity;
 let r=dist(m,p);
 if(r<17)return 0;
 const a=angle(m,p),turn=abs(diff(a,m.course));
 let v=((p.x-m.x)*m.vx+(p.y-m.y)*m.vy)/r,lag=0;
 r-=16;
 if(Rink.passing.netBetween(m,p,8))r+=54;
 if(v<0){lag=-v/tune.brake;r+=v*v/(2*tune.brake);v=0}
 const cap=tune.sprint,acc=tune.push;
 v=Math.min(cap,v);
 const run=(cap*cap-v*v)/(2*acc);
 const time=r<run?(Math.sqrt(v*v+2*acc*r)-v)/acc:(cap-v)/acc+(r-run)/cap;
 return Math.max(lag+time,turn/(speed(m)>160?6:11))
}
function first(list,f){
 let pick=null,cost=Infinity;
 for(const m of list){
  const n=f(m);
  if(n<cost||n===cost&&pick&&m.i<pick.i){pick=m;cost=n}
 }
 return pick
}
function lanes(line,h){
 const result=[],from=state.p,d=dir(line.t),net=goal(line.t);
 for(const f of line.all){
  if(f===h||!fit(f)||dist(h,f)<34)continue;
  const route=Rink.passing.route(h,f,from);
  const to={x:route.tipX,y:route.tipY};
  if(Rink.passing.netBetween(from,to))continue;
  const time=dist(from,to)/route.speed;
  const {lane,space}=Rink.passing.corridor(line.t,from,to,time);
  const free=lane>1&&space>20&&!state.keepers.some(g=>gap(from,to,g)<15);
  const gain=(f.y-h.y)*d,range=dist(h,f),distance=dist(f,net);
  const room=sat((space-18)/66),clean=sat((lane+1)/28);
  const ready=sat((space/245-time*.38+.08)/.55);
  const shot=sat(1-distance/335)*sat((K-along(h.t,f))/50);
  const loss=(1-clean)*(along(h.t,h)<450?1:.6);
  const repeat=line.from===f&&state.age-line.received<1.1&&gain<36;
  const value=.32*shot+.21*(clean*.64+room*.36)+.16*ready+.14*sat(.5+gain/360)+
   .10*sat((K-along(h.t,h))/290)+.07*sat(1-range/470)-.35*loss-(repeat?.12:0);
  result.push({f,lane,space,gain,range,free,time,value})
 }
 return result.sort((a,b)=>b.value-a.value||a.f.i-b.f.i)
}
// Чтение выхода. Адрес за воротами означает объезд до открытия прямого паса.
function breakout(line,h,options,pressure){
 const side=line.flank,u=along(h.t,h),rivals=line.rivals.filter(fit);
 const short=options.filter(a=>a.free&&a.gain>12&&a.gain<219&&a.range<270&&a.lane>9);
 const wall=short.find(a=>a.f.x*side>109),middle=short.find(a=>abs(a.f.x)<109);
 const long=options.find(a=>a.free&&a.lane>19&&a.gain>=218&&a.range<404&&a.space>61);
 const far=line.all.find(m=>m!==h&&fit(m)&&m.x*side< -52&&along(h.t,m)<u+54&&rivals.every(o=>dist(o,m)>42));
 const bend=point(h.t,side*76,34);
 const escape=far&&rivals.every(o=>gap(h,bend,o)>31)&&!Rink.passing.netBetween(h,bend,8);
 if(u<G&&far&&abs(h.vx)>55&&rivals.some(o=>(o.x-h.x)*h.vx<0&&dist(h,o)<94))return ['B04',options.find(a=>a.f===far&&a.free)];
 if(long&&(line.style==='counter'||!wall&&!middle))return ['B07',long];
 if(wall)return ['B01',wall];
 if(middle)return ['B02',middle];
 if(escape&&u<300)return ['B03',null];
 if(short.length)return ['B02',short[0]];
 return [pressure<108||u<110&&speed(h)<36?'B06':'B05',null]
}
function readAttack(line,h){
 const t=line.t,u=along(t,h),d=dir(t),side=line.flank;
 const rivals=line.rivals.filter(fit),threat=first(rivals,m=>dist(h,m));
 const pressure=threat?dist(threat,h):999;
 const options=lanes(line,h),clear=options.filter(a=>a.free&&a.range<360);
 const net=goal(t),direct=u<K-22&&rivals.every(o=>gap(h,net,o)>11);
 const support=clear.find(a=>a.gain>18);
 const result=(card,pass,more)=>({card,pass:pass?.f,options,pressure,direct,...more});
 if(state.pin)return result('W02',clear[0]);
 if(state.run?.receiver===h)return result('O05',clear.find(a=>a.f===state.run.runner));
 if(state.p.still>.5&&pressure<126)return result('W01',clear[0]);
 if(u<450){
  const [card,pass]=breakout(line,h,options,pressure);
  return result(card,pass)
 }
 // Считаем тех, кто успевает к следующему эшелону, включая догоняющего.
 const reached=m=>along(t,m)+d*m.vy*.2;
 const front=rivals.filter(m=>reached(m)>=u-25);
 const far=options.find(a=>a.gain> -26&&a.f.x*side< -24&&a.range<348);
 const late=options.find(a=>a!==far&&a.gain> -126&&a.gain<48&&abs(a.f.x)<88);
 const third=late&&rivals.some(m=>!front.includes(m)&&dist(m,late.f)<55);
 if(u<1035&&front.length<=2&&pressure>21){
  if(far&&late&&front.length===2){
   if(third)return result('O01',clear.find(a=>a.space>53&&a!==far&&a!==late),{cycle:true});
   const across=far.free&&far.lane>10&&far.space>37;
   return result('R03',across?far:late.free?late:null,{choice:across?'far':'late'})
  }
  if(front.length<2){
   const wing=options.find(a=>a.gain> -56&&a.range<375);
   if(wing&&abs(h.vx)>95&&threat&&threat.vx*h.vx>0&&wing.f.vy*d>h.vy*d+30&&wing.free)return result('R04',wing);
   if(wing)return result('R02',wing.free?wing:null);
   return result('R01')
  }
 }
 if(u<778){
  const inside=point(t,h.x*.54,u+128);
  const blocked=rivals.some(o=>gap(h,inside,o)<42);
  if(pressure<148&&support)return result('E02',support);
  if(blocked&&pressure<116&&abs(h.x)>121){
   const chip=Rink.bank.path(h,state.p);
   if(chip&&eta(h,chip.target)<chip.time+.17&&rivals.every(o=>eta(o,chip.target)>chip.time+.035&&gap(state.p,chip.rail,o)>19))
    return result('E03',null,{chip});
   const corner=point(t,side*182,1052),runner=first(line.all.filter(f=>f!==h&&fit(f)),m=>eta(m,corner));
   if(u>624&&runner&&eta(runner,corner)<1.02&&rivals.every(o=>eta(o,corner)>eta(runner,corner)+.09&&gap(h,corner,o)>22))
    return result('E04',null,{corner,runner})
  }
  const back=clear.find(a=>a.gain< -37&&a.space>55&&a.range<272);
  if(blocked&&pressure<90&&back&&u>539&&state.age-state.p.lastPass>.87)return result('N05',back);
  return result('E01',support)
 }
 if(u>K-12)return result('O02',clear.find(a=>abs(a.f.x)<116&&along(t,a.f)<K-36));
 if(direct&&dist(h,net)<198&&abs(h.x)<142)return result('O07');
 const high=clear.find(a=>along(t,a.f)<894&&a.gain< -80&&a.space>53);
 if(high&&rivals.filter(o=>along(t,o)>928).length>=3)return result('O03',high);
 if(far&&(!far.free||far.space<40)&&late?.free)return result('O04',late);
 // Подключение только с уже занявшим верх партнёром и второй страховкой.
 const join=clear.find(a=>a.f.i>=3&&a.space>64&&a.range<239&&along(t,a.f)>780);
 if(join&&line.profile.join&&u>932&&line.all.filter(m=>m!==join.f&&fit(m)&&along(t,m)<865).length>=2)
  return result('O06',join);
 if(pressure<88||abs(h.x)>151)return result('O01',clear[0]);
 return result('O08',support)
}
// Обе стороны подбирают места на одном снимке. Считаем матрицу один раз,
// затем сравниваем максимум 120 перестановок, без пробных шагов физики.
function assign(line,pool,slots){
 // Шестой полевой сохраняет глубину при подборе и при переходе к обороне.
 if(line.all.length===6&&pool.length>slots.length){
  const u=along(line.t,state.p),attack=line.owner||state.p.attackSide===line.t;
  const x=-line.flank*(attack?89:33);
  const z=attack?clamp(u+69,176,K-68):clamp(u-154,G+48,738);
  slots.push(job(line.t,attack?'secondWave':'deep',x,z,{fast:true,back:!attack}))
 }
 const n=Math.min(pool.length,slots.length);
 line.vacant=slots.slice(n).map(s=>s.id);
 if(!n)return;
 // Прижим мог забрать прежнего страхующего. Слот должен достаться свободному.
 for(const j of slots)if(j.lock&&!pool.includes(j.lock))j.lock=null;
 const cost=slots.slice(0,n).map(job=>pool.map(m=>{
  if(job.lock&&job.lock!==m)return 1e4;
  const tm=eta(m,job),turn=abs(diff(angle(m,job),m.course))/Math.PI;
  const changed=m.task?.id!==job.id;
  const high=job.back&&m.i<3&&line.all.length>3;
  const risk=job.risk||0;
  const uncovered=risk*(1-sat(.5+((job.time||.3)-tm)/.30));
  const joining=m.returnUntil>state.age&&tm>.55&&job.back;
  const price=(joining?.42:0)+.45*Math.min(tm/1.5,1)+.18*turn+(changed?(state.age<(m.task?.since??-1)+.22?.26:.12):0)+(high?.10:0);
  return {price:price+.095*tm+2*uncovered,uncovered}
 }));
 let best=Infinity,solution=[];
 const chosen=[];
 function fitNext(i,used,sum,worst){
  if(sum+5*worst>=best)return;
  if(i===n){best=sum+5*worst;solution=chosen.slice();return}
  for(let j=0;j<pool.length;j++){
   if(used&(1<<j))continue;
   const c=cost[i][j];if(c===1e4)continue;
   const m=pool[j];
   let cross=0;
   for(let z=0;z<i;z++){
    const q=pool[chosen[z]];
    if((m.x-q.x)*(slots[i].x-slots[z].x)<0&&abs(m.y-q.y)<69&&abs(slots[i].y-slots[z].y)<89)cross+=.25
   }
   chosen[i]=j;
   fitNext(i+1,used|1<<j,sum+c.price+cross,Math.max(worst,c.uncovered))
  }
 }
 fitNext(0,0,0,0);
 if(!solution.length){
  // Любая отмена обязательства оставляет легальную цель даже в неполном составе.
  solution=pool.map((_,i)=>i);
  if(state.traceAI)state.traceAI({at:state.age,t:line.t,conflict:true})
 }
 for(let i=0;i<n;i++)give(pool[solution[i]],slots[i])
}
function give(m,job){
 job.since=m.task?.id===job.id?m.task.since:state.age;
 m.task=job;m.role=job.role||job.id;m.spacing=job.spacing||0
}
function job(t,id,x,u,opts){return {id,...point(t,x,u),...opts}}
function fastest(list,pos,previous){
 return first(list,m=>eta(m,pos)+m.lock*.65+(m===previous?-.135:0))
}
function openLane(line,m,spot,occupied){
 const h=line.owner,source=state.p.holder===h?state.p:h;
 const small=along(line.t,spot)>987?.65:1;
 const base=spot,prior=m.lastSpot?.id===spot.id?m.lastSpot:null;
 let best=-Infinity,choice=spot;
 for(const [lateral,y] of [[0,0],[42,0],[-42,0],[0,54],[0,-54],[38,40],[-38,40]]){
  const x=state.difficulty==='normal'?lateral*dir(line.t):lateral;
  const q=point(line.t,base.x+x*small,along(line.t,base)+y*small);
  if(occupied.some(a=>dist(a,q)<49)||dist(h,q)<50||Rink.passing.netBetween(source,q))continue;
  const corridor=Rink.passing.corridor(m.t,source,q,dist(source,q)/650);
  const margin=clamp(corridor.lane,-12,33),space=Math.min(corridor.space,75);
  const traffic=gap(h,ahead(h,.34),q)<49?70:0;
  const value=margin+space*.4-.16*hyp(x,y)-.12*dist(q,m)-traffic-(prior?.11*dist(prior,q):0);
  if(value>best){choice=q;best=value}
 }
 Object.assign(spot,{x:choice.x,y:choice.y});m.lastSpot={id:spot.id,x:spot.x,y:spot.y}
}
// Позиции для поддержки человека. Точки в единицах атаки, независимо от цвета.
// Переигрывать стенку, явный выход, вброс и поддержку при прижиме нельзя.
function shape(line,q,u,side){
 const {t,style,owner:h}=line;
 if(style==='balance'||line.cut||line.offer||line.call.runner||state.pin||u<G||u>K-15)return;
 const pos=(x,z)=>Object.assign(q,point(t,x,z));
 const z=along(t,q);
 if(q.id==='wing'){
  if(style==='counter'&&u<824){
   // Один открывается на ход, корпус остаётся на свободном фланге.
   const flank=abs(q.x)>60?Math.sign(q.x):-side;
   pos(flank*clamp(abs(q.x),116,177),Math.min(1049,Math.max(z,u+233)));
   q.fast=true
  }else if(style==='press'&&u>740&&line.call.card!=='O02'){
   pos(-side*46,Math.min(K-48,Math.max(z,u+129)));q.fast=true
  }else if(style==='control'&&u<802){
   // На выходе сохраняем свободный коридор вдоль борта.
   const x=line.call.card==='B01'&&u<450?q.x:clamp(h.x-side*124,-160,160);
   pos(x,Math.max(Math.min(along(t,line.wing)+29,u+132),u+81))
  }
 }else if(q.id==='point'){
  if(style==='control')pos(clamp(h.x-side*95,-108,108),clamp(u-63,115,896));
  if(style==='counter')pos(clamp(h.x*.2,-58,58),clamp(u-202,125,772));
  if(style==='press')pos(q.x,clamp(u-113,124,878))
 }else if(q.id==='high'){
  if(style==='control')pos(side*113,clamp(u-103,220,814));
  if(style==='counter')pos(side*102,clamp(u-228,175,762));
  if(style==='press')pos(side*120,clamp(u-55,215,927))
 }else if(q.id==='late'||q.id==='inside'||q.id==='wide'){
  if(style==='control'&&q.id!=='wide')pos(clamp(h.x*.34,-86,86),Math.min(1004,u+49));
  if(style==='counter'&&q.id!=='wide')pos(-side*14,Math.min(1001,u+83));
  if(style==='press'&&q.id!=='wide')pos(side*42,Math.min(1042,u+102))
 }
}
function attack(line,h,receiver,pool,legacy){
 const t=line.t,d=dir(t),u=along(t,h),side=line.flank,five=line.all.length>=4;
 const helper=state.pin?.h===h&&pool.find(m=>state.pin.chase.includes(m));
 if(helper){
  give(helper,{...Rink.boards.support(helper),id:'relief'});
  pool.splice(pool.indexOf(helper),1)
 }
 const call=line.call=receiver?{card:state.run?.receiver===h?'O05':'PASS'}:readAttack(line,h);
 line.card=call.card;
 line.owner=h;line.pressure=line.anchor=line.danger=null;line.safety=null;
 give(h,{id:receiver?'receiver':'carrier',x:h.x,y:h.y});
 const cut=state.run?.receiver===h&&pool.includes(state.run.runner)?state.run:null;
 const offer=state.offer?.receiver===h&&pool.includes(state.offer.runner)?state.offer:null;
 line.cut=cut;line.offer=offer;line.zone=u<450?0:u<750?1:u<K?2:3;
 if(special.attack(line,h,pool))return;
 line.rush=u<957&&(speed(h)>78||u<806);
 line.side=cut?.side||(five?-side:null)||(!line.rush&&offer?.cover?offer.side:null)||
  (abs(h.x)<35?Math.sign(first(pool, m=>-along(t,m))?.x||-side):-side);
 const oldWing=line.wing;
 if(!five)line.rush=(K-u)>155&&(h.vy*d>82||K-u>330&&h.vy*d>-44);
 const rank=m=>-along(t,m)-clamp(m.vy*d*.34,-55,93)+clamp(side*m.x*.22,-36,36)-(oldWing===m?state.age<line.holdWing?170:55:0);
 const last=pool.length===1&&five&&!cut&&!call.runner;
 // В тройке при срыве стенки не заставляем уже открывшегося партнёра отходить.
 const offered=five?offer?.runner:!line.rush&&offer?.cover?offer.runner:null;
 const wing=last?null:cut?.runner||offered||(pool.includes(call.runner)?call.runner:null)||
  (call.card==='B01'&&five&&pool.includes(call.pass)?call.pass:null)||first(pool,rank);
 if(wing!==oldWing)line.holdWing=state.age+.52;
 line.wing=wing;
 const local=(id,x,z,opts)=>job(t,id,side*x,z,opts);
 const slots=[];
 if(wing){
  let target;
  if(cut||offer||!five){
   // Сохраняем движение передового и ручную стенку из 3×3.
   wing.role=cut?'cut':'wing';wing.spacing=0;
   target=legacy(wing,line)
  }else if(call.runner)target=call.corner;
  else if(u<450&&(!line.rush||call.card==='B01'))target=point(t,side*184,u+124);
  else if(u<450&&wing.x*side>70)target=point(t,side*181,Math.max(u+120,along(t,wing)+52));
  else if(u<828){
   const x=abs(h.x)<40&&abs(wing.x)>80?Math.sign(wing.x)*139:-side*137;
   target=point(t,x,Math.min(1054,Math.max(u+110,along(t,wing)+clamp(wing.vy*d*.32,0,85))))
  }else{
   const post=point(t,-side*53,K-60);
   const covered=line.rivals.some(m=>fit(m)&&dist(m,post)<50);
   target=covered?point(t,-side*115,K-125):post;
   if(call.card==='O07')target=point(t,-side*33,K-49)
  }
  give(wing,{...target,id:cut?'cut':'wing',fast:!!(cut||line.rush||dist(wing,target)>121)});
  shape(line,wing.task,u,side);
  pool.splice(pool.indexOf(wing),1)
 }
 if(!five&&pool.length){
  const high=pool.shift();high.role='point';high.spacing=0;
  let q=legacy(high,line);
  if(u<405&&call.card==='B02')q=point(t,-side*46,u+82);
  if(u>425&&u<910&&!cut&&!offer&&line.rivals.some(m=>fit(m)&&gap(h,q,m)<20)){
   // При перекрытой диагонали ищем соседний коридор с сохранением глубины.
   const z=along(t,q);
   openLane(line,high,q,wing?[h,wing.task]:[h]);
   q.y=Y(t,Math.min(along(t,q),Math.max(z,u-56)))
  }
  if(call.card==='R03'&&call.choice==='late')q=point(t,side*13,u-43);
  if(call.card==='O02')q=point(t,0,K-182);
  give(high,{...q,id:'point',back:true});
  shape(line,high.task,u,side);
  if(line.style==='control'&&!cut&&!offer&&!call.runner&&!state.pin&&u>132&&u<1000){
   // После сдвига тройки ещё раз проверяем короткий коридор.
   const taken=[h];
   if(wing){openLane(line,wing,wing.task,taken);taken.push(wing.task)}
   openLane(line,high,high.task,taken)
  }
  if(wing&&!cut&&!offer&&u>550&&u<1000&&abs(h.x)>60){
   // Если дальний под опекой, открыть поперечный пас из круга.
   const q=wing.task;
   if(line.rivals.some(m=>fit(m)&&(dist(m,q)<52||gap(h,q,m)<20))){
    Object.assign(q,point(t,-side*132,Math.min(1024,u+88)));
    openLane(line,wing,q,[h,high.task])
   }
  }
  if(wing&&u>831&&!cut&&!offer){
   if(call.card==='O02')Object.assign(wing.task,point(t,-side*49,K-55));
   if(call.card==='O07')Object.assign(wing.task,point(t,-side*35,K-58))
  }
 }else if(five){
  // Сначала страховка, затем поддержка вторым темпом и второй край.
  if(u<450){
   slots.push(local('point',-83,u<G?123:Math.max(105,u-80),{back:true}),
    local('inside',25,Math.max(172,u+63),{spacing:side}),local('wide',-170,u+168,{spacing:-side}))
   if(wing&&wing.task.x*side< -63)slots[2]=local('wide',174,u+148,{spacing:-side})
  }else if(u<828){
   slots.push(local('point',-61,u-191,{back:true}),local('late',27,u+28,{spacing:-side}),
    local('high',145,u-136,{spacing:side,back:true}))
  }else{
   const join=call.card==='O06'&&pool.includes(call.pass)?call.pass:null;
   const low=call.card==='O01',screen=call.card==='O07';
   slots.push(local('point',-91,792,{back:true}),
    local(join?'join':low?'cycle':'late',join?107:low?151:24,join?974:low?u-84:screen?946:978,
     {spacing:side,lock:join&&pool.length>=3?join:null}),
    local('high',128,819,{spacing:-side,back:true}))
  }

  for(const q of slots)shape(line,q,u,side);
  assign(line,pool,slots);
  const taken=[h];
  for(const m of [wing,...pool]){
   if(!m)continue;
   const q=m.task;
   if(!['cut','relief'].includes(q.id)&&!offer&&!(line.rush&&m===wing)&&!call.runner)openLane(line,m,q,taken);
   q.fast=q.fast||dist(m,q)>142||line.rush&&!q.back;
   taken.push(q)
  }
 }
 if(!five&&wing&&!cut&&line.all.length>2&&!line.all.some(m=>m.role==='point'&&fit(m))){
  Object.assign(wing.task,point(t,-side*65,Math.max(127,u-69)),{back:true})
 }
}
// Для оценки адресата используем перемещение, реальные позиции крюков и свободный угол.
function threats(line,h){
 const t=line.t,d=dir(t),net={x:0,y:own(t)};
 const list=[];
 for(const m of line.rivals){
  if(m===h||!fit(m))continue;
  const q=ahead(m,Rink.tactics.skill(t).look),z=along(t,q)-G;
  const r=dist(q,net),time=dist(q,h)/660;
  const aperture=abs(diff(angle(q,{x:N,y:net.y}),angle(q,{x:-N,y:net.y})));
  const opening=z<=0?0:sat(aperture/.65);
  const close=sat(1-r/370);
  const stick=sat(1-dist(m.stick,h)/430);
  const cross=h.x*m.x<0&&abs(h.x-m.x)>80;
  const path=Rink.passing.netBetween(h,q)?.22:1;
  const urgency=(.45*close+.30*opening+.25*(cross?1:.63))*path*(.7+.3*stick)+
    (along(t,m)<205&&abs(m.x)<100?.18:0)+sat(-m.vy*d/220)*.06;
  list.push({m,q,time,risk:urgency})
 }
 return list.sort((a,b)=>b.risk-a.risk||a.m.i-b.m.i)
}
function covering(s,q){
 return dist(ahead(s,.11),q)<44&&dist(s,q)<58
}
function involved(m,pos){
 const x=pos.x-m.x,y=pos.y-m.y,l=hyp(x,y)||1;
 // Участие в отборе определяется по действию и сближению. Неподвижный
 // игрок рядом с владельцем не снимает задачу с ближайшего партнёра.
 if(state.difficulty==='normal'&&state.p.holder&&state.p.holder.t!==m.t){
  if(keys.contest?.s===m&&keys.contest.pressure||keys.defense?.s===m)return l<175;
  return l<158&&(m.poke>0||m.rush>0||!keys.brake&&
   ((keys.x*x+keys.y*y)/l>.51||(m.vx*x+m.vy*y)/l>103))
 }
 return l<26||l<158&&(m.poke>0||m.rush>0||((keys.x*x+keys.y*y)/l>.51&&!keys.brake)||
  (m.vx*x+m.vy*y)/l>103&&!keys.brake)
}
function defense(line,h,pool,user){
 if(special.defend(line,h,pool,user))return;
 const {t,profile}=line,u=along(t,h),d=dir(t),side=line.flank,five=line.all.length>=4;
 const depth=u-G,p=state.p,old=line.pressure,rookie=Rink.tactics.rookie(t);
 const back=pool.filter(m=>along(t,m)<u+13),targets=threats(line,h);
 const turning=state.control?.lost===t&&state.age-state.control.at<.51;
 const crossing=targets.slice(0,2).every(a=>a.m.x*a.m.vx< -700)&&targets.length>1;
 const high=u>750,neutral=u>450,stop=p.still>=Rink.tactics.skill(t).stop;
 const stretched=line.rivals.some(m=>fit(m)&&along(t,m)<u-158&&m.vy*d< -74);
 const double=five&&!rookie&&back.length>=3&&
   (speed(h)<62&&abs(h.x)>152||line.style==='press'&&abs(h.x)>118);
 const protect=(!state.rules||state.rules.period===state.rules.periods)&&state.time<19&&state.score[t]>state.score[1-t]&&!state.ot;
 line.card=state.pin?'W02':stop?'W01':turning?'T02':high?
  (double?'F02':stretched||line.style==='counter'?'F03':'F01'):
  neutral?(protect?'N04':stretched||line.style==='control'?'N03':line.style==='counter'?'N02':'N01'):
  (crossing?'D04':five&&u>329&&back.length>=4?'D03':targets[1]?.risk>.29?'D02':'D01');
 const active=state.pin?.d;
 // Догоняющий со спины не снимает задачу с защитника перед воротами.
 const chasing=user&&along(t,user)>u+28&&h.vy*d< -65&&dist(user,h)>50;
 const joining=user&&fit(user)&&involved(user,p)&&!chasing;
 let press=active||(joining?user:null);
 const protectOnly=pool.length===1&&(!user||!joining)&&!stop&&dist(pool[0],h)>75;
 if(!press&&!protectOnly){
  press=first(pool,m=>{
   const behind=along(t,m)>u+28&&h.vy*d< -65&&dist(m,h)>50;
   const last=m===line.safety&&turning&&back.length<2&&dist(m,h)>67;
   return eta(m,p)+(behind?clamp(-h.vy*d*.005,.65,1.30):0)+(last?.52:0)-(old===m?.16:0)
     -(behind||last?0:Rink.reactions.bias(m,h))
  })
 }
 line.pressure=press;line.anchor=null;
 if(press&&!active){
  give(press,{id:'press',x:p.x,y:p.y,manual:press===user});
  if(press!==user)pool.splice(pool.indexOf(press),1)
 }

 const spare=targets.filter(a=>!(user&&user!==press&&fit(user)&&covering(user,a.q)));
 const primary=spare[0],second=spare[1];
 line.danger=primary?.m;
 const make=(id,x,z,opts={})=>job(t,id,x,z,{fast:!rookie,...opts});
 const slots=[];
 const mark=(a,id,blend,zMin=98)=>{
  // Сместиться на линию доступного поперечного паса до выпуска.
  if(Rink.tactics.pro(t)&&a.q.x*h.x<0&&a.time<.53&&a.risk>.35)blend=Math.min(blend,.12);
  const x=mix(a.q.x,h.x,blend),z=mix(along(t,a.q),u,blend);
  return make(id,x,clamp(z-14,zMin,921),{opponent:a.m.i,risk:a.risk,time:a.time})
 };
 const retreat=rookie&&depth>113;
 if(high||neutral){
  const intercept=line.card==='N04'?101:line.card==='N03'||line.card==='F03'?55:0;
  const x=side*profile.width,move=intercept-profile.meet;
  // Прессингующий встречает шайбу, следующий закрывает ближний выход.
  // В тройке при этом один игрок остаётся в центре, если его не ведут вручную.
  const forwardHelp=line.style==='press'&&back.length>=2&&!protect&&!stretched;
  const distBack=clamp(u-(high?283:228)-move,235,825);
  const former=line.safety;
  const counter=turning&&!state.pin&&former&&pool.includes(former)&&depth>535;
  const slot=make('slot',counter?clamp(h.x*.6,-90,90):five?-76*x:0,counter?clamp(u-121,431,795):distBack,
   {back:true,lock:counter?former:null});
  slots.push(slot);
  const near=spare.find(a=>a.q.x*side>72&&along(t,a.q)<u+35&&u-along(t,a.q)<262);
  const rail=near&&high?mark(near,'rail',double?.1:.34,264):make('rail',121*x,u-116-move);
  if(!high&&primary&&along(t,primary.q)<u-15&&line.card!=='N04'){
   const lane=mark(primary,'lane',.27,246);
   if(!five||abs(lane.x-rail.x)<58)Object.assign(rail,lane)
  }
  if(forwardHelp&&high&&rail.id==='rail'&&!near)
   Object.assign(rail,point(t,h.x*.72,u-58));
  if(!five&&retreat){rail.x*=.67;rail.y=Y(t,clamp(u*.61,240,535))}
  slots.push(rail);
  if(five){
   slots.push(make('middle',high?0:-66*x,u-(high?162:111)-move),
    make('depth',108*x,distBack+(line.card==='N02'?104:31),{back:true}))
   if(line.card==='N04')for(const [i,q]of slots.entries()){
    q.x=[-158,159,-57,51][i]*side;q.y=Y(t,clamp(u-171,352,488))
   }
  }
 }else{
  const deep=u<82,netFront=primary&&along(t,primary.q)<245;
  const backdoor=netFront&&primary.q.x*h.x<=0;
  const x=deep?Math.sign(h.x||side)*29:backdoor?clamp(primary.q.x*.66,-46,46):clamp(h.x*.23,-46,46);
  const z=deep?G+38:backdoor?clamp(along(t,primary.q)-19,98,160):G+clamp(depth*.53,49,164);
  const slot=make('slot',x,z,{back:true,risk:.63,time:clamp(depth/740,.07,.5),opponent:backdoor&&!deep?primary.m.i:null});
  const uncovered=backdoor&&!deep?second:primary;
  const middle=uncovered?mark(uncovered,'inside',.19):make('inside',-side*70,194);
  if(retreat){middle.x*=.75;middle.y=Y(t,clamp(u*.62,153,287))}
  const guards=user&&user!==press&&fit(user)&&covering(user,slot);
  if(!guards)slots.push(slot);
  slots.push(middle);
  if(five){
   const highThreat=spare.find(a=>a!==uncovered&&a.m.i!==slot.opponent&&along(t,a.q)>233);
   slots.push(highThreat?mark(highThreat,'high',.32,215):make('high',side*124,clamp(u+62,234,390)));
   slots.push(make('weak',-side*99,clamp(u+82,269,400)));
   if(guards)slots.push(make('depth',0,226))
  }else if(guards)slots.push(make('weak',-side*87,247))
 }
 if(state.pin){
  const m=pool.find(q=>state.pin.chase.includes(q));
  if(m){
   const target=Rink.boards.support(m);
   give(m,{...target,id:'relief'});pool.splice(pool.indexOf(m),1)
  }
 }
 if(five&&slots.length>=3){
  slots[slots.length-1].spacing=side;
  slots[slots.length-2].spacing=-side
 }
 for(let i=1;i<slots.length;i++){
  const q=slots[i];
  for(const prev of slots.slice(0,i))if(dist(prev,q)<46){
   Object.assign(q,point(t,q.x+(q.x>=prev.x?53:-53),along(t,q)+22))
  }
 }
 assign(line,pool,slots);
 line.anchor=pool.find(m=>m.role==='slot');
 if(press&&press!==user&&!active){
  // Последний защитник в 2 в 1 сдерживает обоих до сближения.
  const last=(five||u<437)&&back.length===1&&back[0]===press&&u<630&&depth>128&&primary&&along(t,primary.m)<u+53;
  if(last&&!stop&&dist(press,h)>73&&!turning){
   press.task.contain=point(t,mix(h.x,primary.m.x,.37),clamp(u-91,138,566))
  }else if(!stop&&u>479&&dist(press,h)>93&&!turning&&(line.style==='counter'||line.style==='control')){
   // Не гонимся за шайбой до лицевого борта без поддержки.
   const zone=line.style==='counter'?591:720;
   press.task.contain=point(t,h.x*.72,clamp(u-66,248,zone))
  }else if(!stop&&line.style==='press'&&u>445&&back.length>0){
   press.task.contain=point(t,h.x+h.vx*.135,u-14+d*h.vy*.135);
   press.task.close=true
  }else if(!stop&&!rookie&&u>540&&dist(press,h)>154&&abs(h.x)>80&&back.length>1){
   press.task.contain=point(t,h.x*.76,clamp(u-49+profile.meet,175,1024))
  }
 }
}
function race(line,pool,user,mode){
 const {t}=line,p=state.p,side=line.flank,d=dir(t),u=along(t,p),five=line.all.length>=4;
 const shot=mode==='shot',attacking=(shot?p.last?.t:p.attackSide)===t;
 const close=mode==='rebound'&&Math.min(u,H-u)<244&&abs(p.x)<165;
 line.card=shot?'S01':mode==='rebound'?(close?'S02':'S03'):mode==='draw'?'S04':'T01';
 const chip=p.chip?.owner?.t===t&&state.age<p.chip.until?p.chip:null;
 const at=chip?chip.target:Rink.flight.chase(p,clamp(speed(p)/2600,.025,.18));
 Rink.physics.wall(at,12,0);
 const post=point(t,-Math.sign(p.origin?.x||p.x||side)*38,K-48);
 const official=shot&&attacking;
 const candidates=official?pool.filter(m=>m!==p.last):pool;
 const firstMan=chip&&fit(chip.owner)?chip.owner:
  user&&fit(user)&&involved(user,at)&&!official&&eta(user,at)<.42?user:fastest(candidates,official?post:at,line.pressure?.role==='chase'?line.pressure:null);

 if(firstMan){
  give(firstMan,{id:official?'rebound':'chase',...official?post:at,fast:true,manual:firstMan===user});
  if(firstMan!==user)pool.splice(pool.indexOf(firstMan),1)
 }
 line.pressure=firstMan;line.anchor=null;
 const slot=job(t,official?'cover':'slot',clamp(p.x*.22,-68,68),clamp(u-188,120,816),{back:true,fast:true});
 const second=shot&&attacking?job(t,'follow',clamp(p.x,-119,119),K-132):
  job(t,'support',-side*102,clamp(u+62,154,1021),{fast:true});
 if(!official&&u<324)Object.assign(slot,point(t,-side*33,G+49));
 if(close&&attacking)Object.assign(second,post);
 const list=[slot,second];
 if(state.rules&&line.all.length<line.rivals.length&&u<450&&!official){
  list[1]=job(t,'inside',side*21,G+138,{back:true});
  if(five)list.push(job(t,'lane',-side*83,G+169))
 }
 if(five)list.push(job(t,'exit',side*156,clamp(u-73,178,915)),job(t,'weak',-side*132,clamp(u-226,184,847),{back:true}));
 assign(line,pool,list);line.anchor=pool.find(m=>m.task===slot);
}
function freeze(line,pool,ours){
 const {t}=line;
 line.card=ours?'B08':'F01';line.pressure=line.anchor=null;
 const wide=pool.slice().sort((a,b)=>a.x-b.x||a.i-b.i);
 for(const [i,m] of wide.entries()){
  const x=wide.length<2?0:2*i/(wide.length-1)-1;
  m.outletSide=x;
  let z=ours?(abs(x)===1?232:x?401:327):(abs(x)===1?932:x?787:871);
  if(!ours&&line.style==='press')z+=abs(x)===1?94:51;
  if(!ours&&line.style==='counter')z-=139;
  if(ours&&line.style==='control')z-=abs(x)===1?33:61;
  if(ours&&line.style==='counter'&&x===dir(t))z+=163;
  give(m,job(t,'outlet'+i,x*(ours?163:139),z,{fast:ours,manual:manual(m)}))
 }
}
// Прогноз своего приёма остаётся отдельно от подтверждённого контроля.
// До конца задержки у соперника сохраняются предыдущие точки без адресата.
const special=Rink.special.make({point,job,along,fit,first,eta,give,assign,involved,openLane});
function plan(legacy){
 const p=state.p,h=p.holder,now=state.age,control=state.control;
 const owner=h||p.frozen;
 if(p.chip&&now>=p.chip.until)p.chip=null;
 if(owner&&control.team!==owner.t){
  control.lost=control.team;control.team=owner.t;control.at=now;control.id++;
  for(const l of state.lines)l.received=-10
 }
 if(h&&control.holder!==h){
  const line=state.lines[h.t];
  line.from=control.holder?.t===h.t?control.holder:null;
  line.received=now;control.holder=h
 }
 if(p.frozen)control.holder=null;
 const observed=p.frozen?'frozen':h?(state.pin?'pin':'carry'):p.shot?'shot':
  p.attempt!=null&&(p.rebound>0||p.deflected)?'rebound':
  !p.last&&control.team===null&&p.loose<.5?'draw':'loose';
 for(const line of state.lines){
  const t=line.t,us=h?.t===t;
  const to=p.target?.t===t&&p.flight>0&&fit(p.target)?p.target:null;
  const mode=to?'pass':observed;
  const user=!state.aiOnly&&state.user?.t===t?state.user:null;
  const hand=user&&involved(user,p);
  let flags=0;
  for(const m of line.all)flags=flags*2+Number(fit(m));
  for(const m of line.rivals)flags=flags*2+Number(fit(m));
  const track=owner||to;
  const requested=state.profilesAI?.[t];
  const style=Object.hasOwn(styles,requested)?requested:'balance';
  const skill=Rink.tactics.skill(t);
  const stale=line.style!==style||line.skill!==skill||line.flags!==flags||line.user!==user||hand!==line.hand;
  const change=line.mode!==mode||line.track!==track||line.attempt!==p.attempt;
  if(mode==='loose'&&p.last?.t!==t&&p.last&&speed(p)>285&&!p.deflected&&
     (line.mode==='carry'||line.mode==='frozen')){
   line.waitUntil=now+Rink.tactics.skill(t).read;
   line.release={x:p.x,y:p.y,at:now};
  }
  if(mode!=='loose'||p.deflected||speed(p)<175)line.waitUntil=0;
  const delayed=line.waitUntil>now;
  if(!stale&&!change&&line.delayed===delayed&&now<line.next&&
    (!line.cut||line.cut===state.run)&&(!line.offer||line.offer===state.offer))continue;
  if(line.owner&&(!us&&!to)){
   line.safety=line.all.find(m=>m.task?.id==='point'&&fit(m))||null;
   line.recoverUntil=now+1.05
  }
  if(us||to||now>line.recoverUntil)line.safety=null;
  line.style=style;line.profile=styles[style];line.skill=skill;
  const ownP=to||h||p;
  if(abs(ownP.x)>24||!line.flank)line.flank=Math.sign(ownP.x||ownP.vx||dir(t));
  Object.assign(line,{mode,user,flags,track,hand,delayed,attempt:p.attempt,owner:null,cut:null,offer:null,
   call:null,shape:null,danger:null,vacant:[],rush:false,wing:us||to?line.wing:null,
   next:now+(mode==='loose'||mode==='shot'||mode==='rebound'?.085:us&&Rink.tactics.rookie(t)?.14:skill.plan)});
  const pool=[];
  for(const m of line.all){
   if(m.changing){give(m,{id:'bench',...Rink.bench.gate(t),fast:true});continue}
   if(!fit(m)){give(m,{id:'busy',x:m.x,y:m.y});continue}
   if(state.pin?.d===m||state.pin?.h===m){give(m,{id:'pin',x:m.x,y:m.y});continue}
   if(m!==h&&m!==to){
    if(m!==user||mode==='frozen')pool.push(m);
    else give(m,{id:'manual',x:m.x,y:m.y,manual:true})
   }
  }
  if(mode==='frozen')freeze(line,pool,p.frozen.t===t);
  else if(us||to){
   attack(line,to||h,!!to,pool,legacy);
   if(mode==='pin')give(h,{id:'pin',x:h.x,y:h.y})
  }else if(h)defense(line,h,pool,user);
  else if(delayed){
   line.card='READ';line.pressure=null;line.anchor=null;
   for(const m of line.all)if(fit(m)){
    const pos=m.role==='press'?line.release:m.task||m;
    give(m,{id:'hold'+m.i,x:pos.x,y:pos.y,manual:m===user})
   }
  }else race(line,pool,user,mode);
  if(state.traceAI)state.traceAI({at:now,t,mode,card:line.card,choice:line.call?.choice,
   possession:control.id,lost:control.lost,roles:line.all.map(m=>[m.i,m.task.id,m.task.opponent,m.task.x,m.task.y])})
 }
}
// Применяем выбранную передачу или бросок только в момент доступного действия.
function carry(s,line,rookie){
 // Промах со своей половины может привести к пробросу.
 if(state.bench&&!Rink.bench.goalie(1-s.t)&&!state.pin&&!s.intent&&!s.down&&!s.stun&&!s.deke){
  const z=along(s.t,s),goalPos=goal(s.t);
  const allowed=z>Rink.M+6||Rink.penalties.short(s.t)&&state.rules.hybrid||!state.ot&&state.time<3;
  const clean=line.rivals.every(m=>gap(state.p,goalPos,m)>(m.block?21:15));
  if(allowed&&clean&&K-z>24&&abs(s.x)<(K-z)*1.6){
   if(s.think<=0&&s.aiDelay<=0&&abs(diff(angle(s,goalPos),s.face))<.85){
    const bias=Math.sin(state.age*4+Rink.tactics.aimPhase(s))*(rookie?14:7);
    Rink.actions.arm(s,'shot',.60,null,false,bias);
    s.think=line.skill.think
   }
   return {x:0,y:opp(s.t)-dir(s.t)*44,fast:true}
  }
 }
 const extra=special.carry(s,line,rookie);
 if(extra)return extra;
 const p=state.p,t=s.t,d=dir(t),u=along(t,s),depth=K-u;
 const {card,pressure=999,direct,options=[]}=line.call||{};
 const side=line.flank,att=state.age-p.controlAt,near=pressure<99;
 const net=goal(t),g=state.keepers.find(g=>g.t!==t),range=dist(s,net);
 let x=side*clamp((depth-89)*.32,14,92),z=K-87,rail=false;
 const threat=first(line.rivals.filter(fit),m=>dist(m,s));
 if(near&&threat&&depth>210&&(!rookie||pressure<61)){
  if(!s.escape||state.age>s.escape.until)s.escape={x:clamp(s.x+(threat.x+threat.vx*.12>s.x?-107:107),-187,187),until:state.age+.33};
  x=s.escape.x;
  if(abs(s.x)>164&&(s.x-threat.x)*side>12&&abs(s.y-threat.y)<71&&!s.pinWait){
   x=side*(B-9);z=u+75;rail=true
  }
 }
 if(near&&depth>182&&threat&&pressure<86&&att<.53&&abs(s.x)>35){
  const escape=Math.sign(s.x-threat.x||s.vx||side);
  x=clamp(s.x+escape*119,-231,231);z=u+78
 }
 if(depth<72){x=s.x*.45;z=K-149}
 if(depth<6||abs(s.x)>170&&depth<185){x=117*side;z=K-195}
 if(card==='B03'&&att<1.17){x=side*(u>56?70:-125);z=35}
 if(card==='B04'){x=-side*134;z=40}
 if(card==='B05'&&u<117){x=side*135;z=235}
 if(card==='O02'){x=abs(s.x)<62?Math.sign(s.vx||side)*104:side*131;z=abs(s.x)<62?K+38:K-134}
 if(card==='O01'&&abs(s.x)>142&&att<.65){x=side*177;z=K-57}
 if(card==='O08'&&near){x=side*132;z=K-160}
 if(card==='R02'&&depth>162&&!near)x=side*87;
 if(card==='R04'){x=-side*66;z=u+135}
 if(card==='N05'&&att<.47){x=side*113;z=u-42}
 const drive={x,y:Y(t,z),fast:depth>297&&!near&&(!rookie||depth>600),rail};
 if(s.intent||s.down||s.stun||s.deke||state.pin)return drive;
 if(near&&Rink.crease.canClear(s)&&att>.08){
  const f=options.find(a=>a.free&&a.gain>62);
  if(pressure>48&&f&&Rink.actions.laneClear(s,f.f))Rink.actions.arm(s,'pass',0,f.f);
  else Rink.crease.clear(s);
  return drive
 }
 if(s.think>0||s.aiDelay>0)return drive;
 const pro=Rink.tactics.pro(t);
 s.think=Rink.tactics.skill(t).think;
 const corner=(g?.x>0?-1:1)*(13+2*Math.sin(Rink.tactics.aimPhase(s)+state.age*7));
 const clean=direct&&depth>33&&abs(s.x)<119;
 const second=s.secondChance>state.age&&depth>13&&range<195;
 const fire=power=>Rink.actions.arm(s,'shot',power,null,false,corner);
 const forced=att>2.65;
 const clearance=Rink.discipline.relief(s,pressure,att,card==='B06');
 if((clean&&range<144&&(!rookie||att>.34||range<92)||second&&direct)&&g){fire(second?.41:clamp(depth/300,.23,.7));return drive}
 const gapTime=rookie?.95:pro?(card==='O05'||u>860?.244:.445):card==='O05'?.35:u>860?.37:.64;
 const pass=state.age-p.lastPass>gapTime;
 let best=null,top=-Infinity;
 for(const a of options){
  const {f,range:r,gain,space,value}=a;
  if(line.call?.cycle&&space<53)continue;
  if(!a.free||!fit(f)||r<52||r>405||dist(f,net)<48)continue;
  if(!Rink.actions.laneClear(s,f))continue;
  const preferred=line.call.pass===f;
  const attractive=gain>36||u>829&&abs(f.x)<abs(s.x)-45||card==='O05'&&preferred;
  // Быстрый диагональный пас ценен, если крюк открыт и ловить его удобно.
  const cross=pro&&f.x*s.x<0&&dist(f,net)<196&&space>49&&a.lane>9;
  const bonus=pro?(cross?.139:preferred&&space>41&&gain>0?.05:0)-(a.lane<7?.12:0):0;
  // Характер помогает выбирать между уже открытыми вариантами.
  const inside=abs(f.x)<abs(s.x)-28||f.x*s.x<0;
  const bold=(s.skill?.risk??0)*(inside&&gain>0?.068:a.lane<12?.04:-.024);
  const score=value+bonus+bold+(preferred?.087:0)+(near?.073:0)+(attractive?.074:0)+
   (preferred&&['B01','B02','R03','N05','O03'].includes(card)?.065:0)-
   (space<36?.135:0)-(gain< -75&&(!preferred||u<450)?.16:0);
  if(score>top){top=score;best=f}
 }
 const shoot=g&&depth>32&&abs(s.x)<142&&(!rookie||range<108||att>.63)&&
  (range<206&&(direct||range<142)||card==='O03'&&direct&&range<345||direct&&range<277&&att>.53);
 const quality=shoot?.65+.20*sat(1-range/222)-(direct?0:.15):.545;
 // При близкой оценке вариантов снайпер скорее завершит атаку сам.
 const finish=s.card?clamp((s.card.v[2]-s.card.v[3])*.002,-.04,.04):0;
 const threshold=quality+(shoot?finish:0)-.085*(s.skill?.share??0)+(rookie?.118:0)-line.profile.risk+
  (abs(s.vx)>110&&abs(s.vy)<100&&pressure<96?.165:0);
 if(pass&&best&&top>threshold&&(!rookie||near||dist(best,net)<range-90||forced)){
  Rink.actions.arm(s,'pass',0,best)
 }else if(shoot||second||forced&&g&&depth>41&&range<330)fire(second?.41:clamp(depth/295,.21,.9));
 else if(!rookie&&card==='E03'&&line.call.chip&&att>.28){
  const b=Rink.bank.path(s,p);
  if(b)state.afterPlan=()=>Rink.bank.send(b,s)
 }else if(!rookie&&card==='E04'&&att>.29){
  const q=line.call.corner,a=angle(p,q);
  state.afterPlan=()=>{Rink.actions.release(s,Math.cos(a)*530,Math.sin(a)*530,.22);if(Rink.state.rules)Rink.official.directed(s,'clear');Rink.playSound('pass')}
 }else if(forced&&best)Rink.actions.arm(s,'pass',0,best);
 else if(clearance){
  state.afterPlan=()=>{
   Rink.actions.release(s,side*350,d*clearance,.21);
   if(state.rules)Rink.official.directed(s,'clear');
   state.stats.clears[t]++;
   Rink.record('clear',{team:t,number:s.number,manual:false,pace:clearance});
   Rink.playSound('slap')
  }
 }else if(near&&!rookie&&pressure>43&&pressure<76&&att>.41&&u>455&&depth>143&&!s.dekeWait&&threat){
  // Уходим от будущего положения защитника. Догоняющего не обыгрываем на месте.
  const dx=threat.x-s.x+threat.vx*.14,dy=threat.y-s.y+threat.vy*.14;
  const lateral=dy*Math.cos(s.face)-dx*Math.sin(s.face);
  const ahead=dx*Math.cos(s.face)+dy*Math.sin(s.face);
  if(ahead>10&&abs(lateral)<44){
   const move=threat.poke?'drag':abs(lateral)>19&&ahead>39?'wide':'shoulder';
   Rink.actions.feint(s,-Math.sign(lateral)||s.side,move)
  }
 }
 return drive
}
return {enabled,plan,carry,point,eta,styles,readAttack,threats}
})();
