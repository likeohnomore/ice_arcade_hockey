'use strict';
// Заявка клуба постоянна. Номер на свитере сохраняется и при смене цвета.
Rink.rosters=(()=>{
 const {state:s,clamp}=Rink;
 const field=['Катание','Техника','Бросок','Пас','Физика','Защита'],goal=['Реакция','Позиция','Подвижность','Отскоки','Восстановление','Игра клюшкой'],mind=['Агрессивность','Дисциплина','Командная игра','Склонность к риску','Самообладание'];
 const weights=[[20,20,30,15,10,5],[20,20,15,25,10,10],[15,10,10,15,20,30],[22,20,16,20,14,8]];
 function grade(v,pos){return v.reduce((sum,n,i)=>sum+n*weights[pos][i],0)/100}
 function role(v,pos){
  const [sk,tech,shot,pass,body,def]=v;
  if(pos===3){
   const t=(sk+shot+body)/3-(tech+pass)/2;
   return t>5?'Реактивный':t<-5?'Позиционный':'Универсальный'
  }
  if(pos===2){
   const d=(body+def)/2-(pass+shot+tech)/3;
   return d>7?'Домосед':d<-4?'Атакующий':'Двусторонний'
  }
  const scores=[shot,.65*pass+.35*tech,body],best=Math.max(...scores);
  return best-Math.min(...scores)<6||def>=best-3?'Двусторонний':['Снайпер','Плеймейкер','Силовой'][scores.indexOf(best)]
 }
 // Все множители нейтральны при 80. Дальняя нижняя часть шкалы сжата.
 const rel=v=>v>=60?v-80:-20+(v-60)*.35;
 const support=delta=>Math.exp(.014*delta);
 function factors(c){
  const [sk,tech,shot,pass,strength,def]=c.field.map(rel);
  const [read,pos,slide,soft,reset,stick]=c.goal.map(rel);
  return {speed:1+.004*sk,accel:1+.008*sk,turn:1+.007*sk,catch:1+.013*tech,shot:1+.007*shot,
   spread:Math.exp(-shot*.026),pass:Math.exp(-pass*.026),strength:support(strength),poke:1+.01*def,delay:.1-.0017*def,
   read:1-read*.015,position:1-pos*.018,slide:1+slide*.015,soft:1+soft*.006,reset:1-reset*.022,outlet:Math.exp(-stick*.026)}
 }
 // В каждой пятёрке центр, два крайних и два защитника. В конце заявки два ВР.
 // Шаблоны задают исходные сочетания навыков, игроки получают собственные поправки.
 const types={
  C:[84,88,79,92,77,80], F:[82,82,84,82,85,87], W:[87,86,94,77,70,69],
  P:[86,92,75,94,68,72], H:[78,75,82,74,96,79], S:[95,88,84,76,71,74],
  D:[78,74,73,80,92,94], A:[88,84,87,87,76,77], B:[82,79,77,85,84,88],
  G:[94,80,93,78,91,76], T:[81,94,81,94,81,84], U:[86,87,85,86,86,84]
 };
 const styles={
  C:[42,80,91,58,79], F:[58,84,78,37,85], W:[47,61,44,79,62],
  P:[32,85,94,73,82], H:[91,44,58,42,38], S:[53,68,62,81,60],
  D:[78,76,70,27,73], A:[57,65,68,83,56], B:[48,90,81,41,88]
 };
 function make(id,name,abbr,style,numbers,names,rows,hands,adjust,temper,seed,levels){
  const codes=rows.join(''),list=names.split(' '),shirts=[...numbers,1,30];
  if(new Set(shirts).size!==17||codes.length!==17||list.length!==17||hands.length!==15)
   throw Error('Неполная заявка клуба '+id);
  const cards=shirts.map((number,i)=>{
   const code=codes[i],pos=i>=15?3:[1,0,0,2,2][i%5],line=Math.floor(i/5);
   // Старые заявки сохраняют прежние карточки, включая разброс навыков.
   const variation=j=>levels?mix(seed*256+i*12+j)%9-4:((i*13+j*17+seed*7+i*j*3)%9)-4;
   const shift=levels?levels[pos===3?2:pos===2?1:0]+(mix(seed*41+i)%5-2):0;
   const v=types[code].map((x,j)=>clamp(x+shift+variation(j)+[1,-2,-5,0][line]+
    (pos===3?(i===15?0:-7):adjust[j]),1,99));
   const traits=pos===3?null:styles[code].map((x,j)=>clamp(x+temper[j]+variation(6+j),1,99));
   const hand=pos===3?0:hands[i]==='+'?1:-1;
   const endurance=pos===3?null:64+mix(seed*65536+number*32+i)%33;
   return profile(list[i],number,pos,line,endurance,v,traits,hand)
  });
  return rated({id,name,abbr,style,numbers},cards)
 }
 function profile(name,number,pos,line,endurance,v,traits,hand){
   const base=Array(6).fill(80);
   const skill=factors({field:pos===3?base:v,goal:pos===3?v:base});
   if(pos===3)skill.stickRange=rel(v[5])*.14;
   if(traits){
    const [agg,disc,team,risk,calm]=traits;
    Object.assign(skill,{bladeTransfer:.14,attack:(agg-55)/44,discipline:(disc-70)/40,
     share:(team-65)/40,risk:(risk-50)/50,calm:(calm-65)/40,
     draw:(v[1]-80)*.003+(v[4]-80)*.002})
   }
   return {name,number,pos,line,endurance,v,traits,hand,skill,grade:grade(v,pos),role:role(v,pos)}
 }
 function rated(club,cards){
  const mean=group=>group.reduce((sum,c)=>sum+c.grade,0)/group.length;
  const average=mean(cards),units=[c=>c.pos<2,c=>c.pos===2,c=>c.pos===3].map(f=>mean(cards.filter(f)));
  // Звёзды только для сравнения в меню. Используем ту же десятую, что видит игрок.
  const stars=1.5+[60,64,68,72,76,80,84].filter(n=>Number(average.toFixed(1))>=n).length/2;
  return {...club,cards,byNo:new Map(cards.map(c=>[c.number,c])),average,units,stars}
 }
 // Профиль меняет шесть навыков и пять черт характера. Уровень по линиям задаётся отдельно.
 const profiles={
  rush:  [[5,1,1,-1,-3,-2],[1,0,-3,6,0]],
  wall:  [[-2,-1,-3,0,2,5],[-3,8,4,-9,6]],
  craft: [[0,3,-2,5,-4,-1],[-6,3,7,3,2]],
  wings: [[4,3,0,-1,-2,-3],[-1,0,-4,8,-2]],
  power: [[-2,-2,0,-2,6,2],[6,-4,0,-3,1]],
  finish:[[0,1,5,-2,0,-4],[2,-1,-7,7,0]],
  outlet:[[1,-2,-3,5,-1,2],[-3,5,5,-3,3]],
  press: [[2,-3,-3,-2,3,4],[7,-3,3,4,-3]],
  point: [[-3,-2,4,1,-1,1],[0,2,3,5,1]]
 };
 function mix(x){
  x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0
 }
 function expand([id,name,abbr,style,profile,fw,def,gk,rows,seed,names]){
  const numbers=[],pool=Array.from({length:98},(_,i)=>i+2).filter(n=>n!==30);
  let hands='';
  for(let i=0;i<15;i++){
   numbers.push(pool.splice(mix(37*seed+i)%pool.length,1)[0]);
   hands+=mix(seed*17+i)%5<2?'+':'-'
  }
  return make(id,name,abbr,style,numbers,names,rows.split(' '),hands,...profiles[profile],seed,[fw,def,gk])
 }
 const clubs=[
  make('bears','Северные Медведи','МЕД','Силовая борьба и защита пятака',Rink.penalties.numbers[0],
   'Громов Зорин Лавров Рудин Котов Шубин Горин Шаров Титов Воронов Крылов Лосев Орехов Фомин Исаев Буров Юдин',
   ['CHWDB','FPSAD','FWHBD','TG'],'-++-+--+-++--+-',[-1,-1,0,-1,3,2],[5,1,0,-4,2],1),
  make('wolves','Стальные Волки','ВОЛ','Скорость и броски с ходу',Rink.penalties.numbers[1],
   'Миронов Стрижев Лукин Зимин Чижов Нестеров Рыков Корнев Рогов Жаров Сомов Волков Карпов Лапин Усов Белов Носов',
   ['CSWBA','FWHDB','CPSDB','GT'],'--+-++-++--+--+',[3,1,2,-1,-2,-1],[0,0,-2,5,-2],2),
  make('falcons','Речные Соколы','СОК','Контроль шайбы и поперечные пасы',[21,9,71,6,42,85,47,83,32,28,12,57,79,5,14],
   'Дёмин Астахов Линёв Климов Зуев Назаров Торин Панов Бобров Власов Ильин Левин Куликов Рощин Гусев Грачёв Серов',
   ['CPWAB','CSWBA','FPHDB','UG'],'+-++---+-+--+-+',[0,3,-2,4,-3,-1],[-8,2,8,7,0],3),
  make('lynx','Горные Рыси','РЫС','Страховка и быстрый выход из зоны',[18,25,90,4,58,33,69,62,46,16,87,98,74,3,40],
   'Седов Юрьев Киров Ершов Чернов Малышев Родин Егоров Брагин Ветров Савин Князев Вишняков Демидов Шишкин Давыдов Рябов',
   ['FSHDB','CWPDB','FSWDA','TU'],'-+--++-+-+--++-',[1,-1,-2,1,0,4],[-3,7,3,-9,6],4),
  ...Rink.clubData.map(expand)
 ];
 const ranked=clubs.slice().sort((a,b)=>b.average-a.average);
 // Подбор участников, без жеребьёвки сетки. По одному из каждой соседней пары рейтинга.
 function cupField(size,clubId,seed=0){
  if(![16,32].includes(size)||!ranked.some(c=>c.id===clubId))throw new RangeError('Размер Кубка или клуб');
  if(size===32)return ranked.slice();
  const field=[];
  for(let i=0;i<ranked.length;i+=2){
   const a=ranked[i],b=ranked[i+1];
   field.push(a.id===clubId?a:b.id===clubId?b:mix(seed*32+i)%2?b:a)
  }
  return field
 }
 const valid=ids=>Array.isArray(ids)&&ids.length===2&&[0,1].every(i=>clubs.some(c=>c.id===ids[i]));
 const pair=ids=>(valid(ids)?ids:['bears','wolves']).map(id=>clubs.find(c=>c.id===id));
 function init(ids){
  s.clubs=valid(ids)?pair(ids):null;
  s.releaseCount=0
 }
 function bind(m){
  const card=s.clubs?.[m.t].byNo.get(m.number);
  if(card&&!!m.keeper===(card.pos===3)){
   m.card=card;m.skill=card.skill;
   if(!m.keeper)m.side=card.hand
  }
  return m
 }
 // Одна выборка на выпуск, без зависимости от частоты кадров, рейтинга или цвета.
 function error(){
  let x=Math.imul(++s.releaseCount+Math.imul(s.tick,31),0x9e3779b1)>>>0;
  const next=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};
  return next()+next()-1
 }
 function aim(m,one){
  const wide=clamp((-Rink.dir(m.t)*m.x*m.side-22)/75,0,1);
  return {speed:1-.09*wide,angle:error()*(one?.066:.047)*(1+.58*wide)*m.skill.spread}
 }
 function passError(m){
  const tight=s.lines[m.t].rivals.some(f=>!f.down&&!f.stun&&Rink.dist(m,f)<54);
  return error()*(tight?.085:.059)*(m.keeper?m.skill.outlet:m.skill.pass)
 }
 return {profile,rated,field,goal,mind,weights,role,grade,factors,clubs,ranked,cupField,valid,pair,init,bind,aim,passError}
})();
