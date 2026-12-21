// Парные опыты. Задаём действия полевых и момент выпуска. После выпуска
// до следующего заданного действия траекторию и исход рассчитывает движок.
'use strict';
function goalieScene(game,id,variant,n=5,t=1,side=1){
 const {state:s,dir,own,match,skating,goalies:G,physics,dt,dist}=game;
 match.begin('match',true,n);s.phase='live';s.age=3;
 const g=s.keepers[t],d=dir(t),Y=z=>own(t)+z*d,Z=m=>(m.y-own(t))*d;
 const attack=s.lines[1-t].all,defend=s.lines[t].all,[owner,other]=attack;
 const p=s.p,history=[],events=[];
 let frame=0,flight=false,done=false,outlet=false,lastHit=-1;
 const visible=()=>s.men.filter(m=>Z(m)<274&&Math.abs(m.x)<224);
 function place(m,x,z){
  m.x=x*side;m.y=Y(z);m.face=dir(m.t)*Math.PI/2;m.course=m.face;
  m.vx=m.vy=0;skating.stickPos(m)
 }
 for(const [j,l]of [attack,defend].entries())for(const m of l)place(m,j?185:-185,560+m.i*46);
 function carry(m,x,z,vx=0,vz=0){
  place(m,x,z+13);
  m.stick.x=x*side;m.stick.y=Y(z);m.vx=side*vx;m.vy=d*vz;
  Object.assign(p,{x:m.stick.x,y:m.stick.y,vx:m.vx,vy:m.vy,last:m,holder:m,shot:false,target:null,flight:0,frozen:null});
  flight=false
 }
 const note=label=>events.push({at:frame,label});
 function shoot(target,v,repeat=false){
  const r=Math.hypot(target*side-p.x,Z(p));
  Object.assign(p,{vx:(target*side-p.x)*v/r,vy:-d*Z(p)*v/r,shot:true,holder:null,
   attempt:++s.sequence,origin:{x:p.x,y:p.y},lock:.042,rebound:0,deflected:false,
   putBack:repeat,loose:0});
  p.last.lock=.16;p.contacts.clear();flight=true;
  note(repeat?'Добивание':'Бросок')
 }
 function loose(vx,vz){
  p.holder=null;p.vx=vx*side;p.vy=vz*d;p.lock=.15;p.last.lock=.2;
  p.deflected=false;p.contacts.clear();flight=true
 }
 function action(i){
  if(id===1){
   if(i<=72)carry(owner,28,230-i*1.14,0,-136.8);
   else if(i===73&&variant)carry(owner,28,147.92);
   else if(i===73)shoot(-14,710);
   else if(i===132&&variant)shoot(-14,710)
  }
  if(id===2){
   if(i===0){carry(owner,78,194);place(other,variant?32:97,75)}
   if(i===80)shoot(-15,771)
  }
  if(id===3){
   if(i===0){
    carry(owner,96,164);place(other,-47,53);
    place(defend[0],variant?4:-132,variant?91:146)
   }
   if(i===80)shoot(13,710)
  }
  if(id===4){
   const x=i<60?62-i:2+(i<115?Math.sin(i*.32)*1.4:(i-115)*(variant?1:-1)*1.24);
   if(i<159)carry(owner,x,-36,i<60?-120:i<115?0:(variant?149:-149),0);
   else if(i<=199)carry(owner,variant?56:-53,-36+(i-159)*2,0,240);
   if(i===200)shoot(variant?15:-15,566)
  }
  if(id===5){
   if(i<=60)carry(owner,7,128-i*1.25,0,-150);
   else if(i===61&&variant){loose(0,-150);note('Потеря контроля')}
   else if(!variant&&i<98)carry(owner,7-(i-61)*1.37,53-(i-61)*.37,-164,-44);
   else if(!variant&&i===98)shoot(-15,571)
  }
  if(id===6){
   if(i===0){
    carry(owner,0,26);
    // Общий начальный сейв. Задаём два проверочных отскока после пересечения щитка.
    g.x=0;g.y=Y(17);g.vx=g.vy=0;g.drop=.93;g.dive=.24;
    Object.assign(p,{holder:null,x:6*side,y:Y(20),vx:0,vy:-d*812,shot:true,attempt:++s.sequence});
    const part=G.touch(g,p);if(!part)throw Error('Нет исходного контакта');
    G.stop(g,part);note('Сейв');lastHit=i;
    place(owner,0,179);
    // В обеих версиях отскок начинается в точности из одной точки.
    p.x=6.6*side;p.y=Y(26);loose(variant?265:128,variant?288:64);
    place(other,variant?154:48,variant?205:68);other.lock=.65
   }
   if(i===28&&!variant||i===68&&variant){
    const x=p.x*side,z=Z(p);
    carry(other,x,z);shoot(-14,686,true)
   }
  }
  if(id===7&&i===0){
   place(defend[0],118,161);place(defend[1],-151,196);
   place(other,variant?116:-125,variant?146:51);
   place(owner,-147,181);
   // Другие игроки вне эпизода и не участвуют в выборе первого паса.
   for(const m of defend.slice(2))m.down=3;
   Object.assign(p,{x:g.x,y:g.y+d*5,vx:0,vy:-d*159,shot:true,last:owner,attempt:++s.sequence});
   G.stop(g,G.touch(g,p));note('Фиксация')
  }
 }
 function advance(){
  if(done)return;
  frame++;s.tick++;s.age+=dt;
  for(const m of s.men)m.lock=Math.max(0,m.lock-dt);
  if(!p.frozen&&(lastHit<0||id===6&&lastHit===0))action(frame);
  G.guard(g);
  if(p.frozen){
   if(id!==7){done=true;return}
   G.outlet(g);
   if(!p.frozen){
    note(p.target?'Первый пас №'+p.target.number:'Вынос к борту');
    outlet=true;flight=true
   }
  }else if(flight||p.holder){
   const before=g.lastTouch;
   if(flight)physics.puckStep();
   else{
    // Крюк движется по заданному пути, но вратарь может прервать обводку.
    const part=G.touch(g,p);
    if(part){G.stop(g,part);flight=true}
   }
   if(g.lastTouch!==before){
    lastHit=frame;note(p.frozen?'Фиксация':g.mode==='poke'?'Выбил клюшкой':'Отбил')
   }
   if(s.phase==='goal'){note('Гол');done=true}
   if(flight&&p.holder){note('Подбор №'+p.holder.number);done=true}
   if(p.frozen)done=true
  }
  if(!done&&frame>=244)done=true;
  if(!done&&lastHit>=0&&frame-lastHit>54&&(id!==6||lastHit>0))done=true;
  if(!done&&outlet&&frame>145)done=true;
  history.push({x:p.x,y:p.y});if(history.length>25)history.shift()
 }
 action(0);
 return {s,g,p,d,Z,visible,advance,history,events,get done(){return done},get frame(){return frame}}
}
