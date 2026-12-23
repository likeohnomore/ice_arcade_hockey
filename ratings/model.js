'use strict';
// Калибровка 05.01. Порядок чисел один и тот же в карточке, CSV и тестах.
const Lab=(()=>{
 const R=Rink,{state:s,clamp,dt,match,skating,actions,physics,goalies,tune,geo}=R;
 const metre=geo.FT/.3048, ms=v=>v*1000;
 const scene=(label,title,what,unit,help,extra,scale=1,lower=false)=>({label,title,what,unit,help,extra,scale,lower});
 const modes=[
  [
   scene('Катание','Спринт на 20 м','До финиша','с','Старт с места. На первых метрах важен разгон, затем предельная скорость.','С рывком',2,true),
   scene('Техника','Приём шайбы','Принято','%','Игрок двигается навстречу и подстраивается под передачу. Оба принимают одни и те же пасы.','Сложный пас'),
   scene('Бросок','Бросок в угол','В мишень','%','Цель в 10 м. Скорость и точность зависят от броска. Включи «Равная скорость», чтобы сравнить только разброс. Попадание засчитываем, если шайба прошла в ворота в пределах жёлтой полосы.','С ходу'),
   scene('Пас','Передача партнёру','Точно','%','Партнёр с техникой 80 идёт навстречу с 11 м. Прессинг увеличивает ошибку при выпуске.','Под давлением'),
   scene('Физика','Силовой приём','Шайба выбита','%','Цветной игрок проводит силовой, белый ведёт шайбу. Пунктир продолжает исходный курс, зелёная линия показывает путь после удара. Измеряем разницу через 0,2 с. Выбитая шайба может достаться любому. Переключатель меняет физику соперника с 80 на 90.','Соперник с физикой 90'),
   scene('Защита','Отбор клюшкой','Выбито','%','Защитник делает один выпад по открытой шайбе. Измеряем время до реального выпада. После него защитник продолжает движение.','В быстром темпе'),
   scene('Хват','Бросок с фланга','В мишень','%','На левом фланге правый хват разворачивает крюк к центру. Сравни одинаковые броски, затем смени фланг.','Левый фланг')
  ],[
   scene('Реакция','Бросок в упор','До движения','мс','Измеряем первое боковое движение к шайбе. Если вратарь не успел, в среднее входит время до исхода. Такие попытки считаем отдельно.','Ближний бросок',0,true),
   scene('Позиция','Перекрытие угла','Ошибка позиции','см','Измеряем отклонение от линии перекрытия угла перед броском с фланга.','Острый угол',1,true),
   scene('Подвижность','Перевод на дальнюю','До точки','мс','После перевода вратарь смещается на другой край ворот. Время до попадания в коридор шириной 20 см.','Широкий перевод',0,true),
   scene('Отскоки','Контроль отскока','Поймано','%','Проверяем, сколько бросков в корпус и щитки вратарь зафиксировал без отскока.','Сильный бросок'),
   scene('Восстановление','Повторный бросок','До толчка','мс','После сейва нужно перенести вес и оттолкнуться к добиванию. Замер от первого контакта со щитком. Считаем начало движения после постановки конька. Если вратарь не успел, в среднее входит время до исхода.','Смена стороны',0,true),
   scene('Клюшка','Первый пас','Точно','%','Вратарь выводит шайбу из зоны пасом под крюк. Под давлением меньше времени на подготовку.','Под давлением')
  ],[
   scene('Агрессивность','Прессинг или силовой','Выбран силовой','%','При прессинге защитник сближается, перекрывает путь в центр и при возможности играет клюшкой. Агрессивный игрок чаще рискует у борта. Фол определяет судья матча по контакту. Страховка партнёра задаётся как условие.','Есть страховка'),
   scene('Дисциплина','Силовой после паса','Перешёл на шайбу','%','Дисциплина помогает вовремя отменить силовой по игроку без шайбы. После паса защитник уходит по дуге к новому владельцу или продолжает атаку на пасующего.','Поздний пас'),
   scene('Командная игра','Два в одного','Выбран пас','%','Нападающий выбирает бросок или передачу на дальнюю штангу. Защитник смещается к бросающему или перекрывает пас.','Партнёр открыт'),
   scene('Риск','Выбор коридора','Острый пас','%','Короткий пас вдоль борта или острый через центр. Если защитник закроет коридор, клюшка может перехватить шайбу.','Центр прикрыт'),
   scene('Самообладание','После толчка','Прикрыл центр','%','Самообладание помогает вернуться между шайбой и своими воротами. Иначе защитник преследует обидчика у фланга и оставляет центр открытым.','Сильный толчок')
  ]
 ];
 const field=['Катание','Техника','Бросок','Пас','Физика','Защита'],goal=['Реакция','Позиция','Подвижность','Отскоки','Восстановление','Игра клюшкой'],mind=['Агрессивность','Дисциплина','Командная игра','Склонность к риску','Самообладание'];
 const weights=[[20,20,30,15,10,5],[20,20,15,25,10,10],[15,10,10,15,20,30],[22,20,16,20,14,8]];
 const profiles=[
  [['База',80,80,80,80,80,80],['Снайпер',92,91,97,79,69,65],['Плеймейкер',86,94,79,98,68,75],['Силовик',78,78,89,75,97,83],['Защитник',77,73,85,82,93,97],['Универсал',83,83,83,83,83,83]],
  [['База',80,80,80,80,80,80],['Реактивный',95,77,93,73,91,75],['Позиционный',78,96,79,94,78,84],['Универсал',85,85,85,85,85,85]],
  [['База',80,80,80,80,80],['Задира',95,40,52,84,35],['Тактик',45,90,90,45,90],['Солист',68,75,35,94,63]]
 ];
 const blank=()=>({field:field.map(()=>80),goal:goal.map(()=>80),mind:mind.map(()=>80),hand:-1,pos:0});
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
 // Ни цвет, ни номер, ни сила игрока не участвуют в выборе условий.
 function noise(seed,n){
  let x=(seed*1640531527+n*2654435761)>>>0;
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
 }
 function shotList(seed,n){
  const f=noise(seed,n),center=()=>f()+f()-1;
  return {n,a:f(),b:f(),c:f(),d:f(),err:center(),aim:center(),height:center(),side:f()>.5?1:-1}
 }
 function unit(t,x,y,a=0,side=1){
  const u=match.player(t,1,x,y);
  Object.assign(u,{number:t?97:91,side,face:a,course:a,glance:a,step:0});
  return u
 }
 // Варьируем направление атаки, скорость ведения и расстояние до борта.
 const approaches=[[48,4,125],[39,-8,109],[31,8,121],[25,45,95],
                    [24,42,87],[19,27,82],[16,-6,139],[35,14,145]];
 function duel(e){
  const lane=Math.min(approaches.length-1,Math.floor(e.b*approaches.length));
  const [space,vx,vy]=approaches[lane];
  return {lane,space,vx,vy,side:e.side}
 }
 function response(id,n,hard,e){
  // При 1 и 99 можно увидеть обе крайности. Поздний пас и сильный толчок затрудняют решение.
  const x=(n-1)/98;
  if(id===0){
   const {space,vx}=duel(e);
   const risky=space<26&&vx>0;
   return e.d<(hard?.96:.74)*x*(risky?x:1)
  }
  if(id===1)return e.d<x+(hard?-.78:.13)*x*(1-x);
  if(id===4)return e.d<x+(hard?-.99:-.07)*x*(1-x);
  // Отдельный выбор для каждого эпизода. Координата a в соседних
  // попытках меняется почти линейно и давала длинные серии одного решения.
  const cut=id===2?(hard?.94:.65):(hard?.7:.95);
  return e.d<.03+cut*x
 }
 const releaseFrame=(hard,e)=>(hard?27:12)+Math.floor(e.b*3);
 function run(c,group,id,hard,e,film=false,fixedSpeed=false){
  match.begin('free',true);s.phase='live';s.events=[];s.user=null;s.age=0;
  const p=s.p,F=factors(c),frames=film?[]:null;
  const vec=(x,y)=>({x,y});
  let actors=[],goal=false,guide=null,metric=0,time=0;
  function setup(men,g){
   actors=g?[...men,g]:men;
   s.men=men;s.keepers=g?[g]:[];R.tactics.reset();
   for(const a of men)skating.stickPos(a)
  }
  const tick=()=>{s.age+=dt;s.tick++;time=s.age};
  function save(show=true,force=false){
   if(!film||(!force&&s.tick%2))return;
   if(frames.at(-1)?.time===time)frames.pop();
   const pts=actors.map(m=>({...m,stick:m.stick&&{...m.stick},intent:m.intent&&{...m.intent},lab:null,edges:null,checkCarrier:null,closeTarget:null,seen:null}));
   frames.push({time,pts,p:show?{x:p.x,y:p.y,z:p.z,held:p.frozen?true:false}:null})
  }
  function carry(u){p.holder=u;skating.stickPos(u);Object.assign(p,u.stick)}
  function motion(u){
   u.step+=dt*(6.8+R.speed(u)*.033);u.drive=Math.min(1,R.speed(u)/168);u.transfer=Math.sin(u.step)*u.drive;
   u.x+=dt*u.vx;u.y+=dt*u.vy;
   u.wind=Math.max(0,u.wind-dt*6);u.follow=Math.max(0,u.follow-dt);u.poke=Math.max(0,u.poke-dt);
   u.down=Math.max(0,u.down-dt);u.stun=Math.max(0,u.stun-dt);
   skating.stickPos(u)
  }
  function end(value,caption,secondary=0){
   // Последний контакт на нечётном шаге тоже должен попасть в повтор.
   if(film&&frames.at(-1)?.time!==time)save(!(group===0&&id===0),true);
   return {value,caption,secondary,frames,time,goal,guide}
  }
  if(group===0&&id===0){
   const u=unit(0,0,800,-Math.PI/2,c.hand);u.lab=F;setup([u]);save(false);
   const finish=20*metre;
   let first=0;
   for(let i=0;i<500;i++){
    const prev=u.y;tick();u.startBurst=Math.max(0,u.startBurst-dt);u.glide-=dt;
    skating.move(u,0,-1,hard);skating.stickPos(u);save(false);
    if(800-u.y>=5*metre&&!first)first=time;
    if(800-u.y>=finish){
     const result=time-dt*(800-u.y-finish)/(prev-u.y);
     save(false,true);return end(result,'Финиш',first)
    }
   }
   throw Error('Нет финиша')
  }
  if(group===0&&(id===2||id===6)){
   const flank=id===6?(hard?-1:1):0,handicap=flank&&flank===c.hand?1:0;
   const one=id===2&&hard,side=flank||e.side;
   const u=unit(0,flank*86,R.G+10*metre,-Math.PI/2,c.hand);setup([u]);
   const target=-side*11,rad=5.8;
   guide={x:target,y:R.G,r:rad};goal=true;
   u.face=u.glance=u.course=Math.atan2(R.G-u.y,target-u.x);
   if(one)u.vy=-75;
   u.lab={...F,shot:fixedSpeed&&id===2?1:F.shot*(1-.09*handicap)};u.wind=1;
   carry(u);save();
   const spread=(one?15:11)*(1+.58*handicap)*F.spread;
   // Одинаковая парная ошибка выпуска, как у паса. Хват зеркалит попытку.
   const x=target+(flank?e.aim*flank:e.err)*spread;
   u.intent={kind:'shot',power:.62,one,putBack:false,directed:false,x,y:R.G,total:.1,left:0};
   actions.fire(u);
   const v=R.speed(p)/metre*3.6;
   p.vz+=e.height*spread*.46/((p.y-R.G)/-p.vy);
   // Поперечная ошибка направления в плоскости ворот до возможного рикошета.
   // Прежний минимум по нескольким кадрам зависел от скорости и подскоков.
   const offset=(p.x+(R.G-p.y)*p.vx/p.vy)-target;
   guide.offset=offset;guide.cm=offset*100/metre;
   for(let j=0;j<90;j++){
    tick();motion(u);physics.puckStep();save();
    if(s.phase==='goal'||p.vy>=0||p.y<R.G-geo.goalEdge-1||s.events.some(a=>a.type==='post'))break
   }
   const ok=s.phase==='goal'&&Math.abs(offset)<=rad;
   save(true,true);return end(+ok,ok?'В мишень':s.phase==='goal'?'В створ':s.events.some(a=>a.type==='post')?'Штанга':'Мимо',v)
  }
  if((group===0&&[1,3].includes(id))||(group===1&&id===5)){
   const keeper=group===1,receiving=group===0&&id===1;
   const passer=keeper?goalies.create(1):unit(0,0,710,-Math.PI/2,receiving?-1:c.hand);
   if(keeper){passer.x=0;passer.y=R.G+16;goal=true}
   const d=keeper?1:-1;
   const target=unit(keeper?1:0,0,passer.y+d*11*metre,-d*Math.PI/2,receiving?c.hand:1);
   if(receiving)target.lab=F;
   target.number=receiving?91:23;target.i=2;
   if(receiving)passer.number=23;
   // Встречный прокат. Положение адресата в момент приёма зависит от
   // траектории шайбы, но команда одна и та же при обоих значениях техники.
   target.vy=-d*26;
   if(!keeper)passer.side=receiving?-1:c.hand;
   setup(keeper?[target]:[passer,target],keeper?passer:null);
   if(!keeper){passer.wind=.85;passer.vy=-28;carry(passer)}
   else {
    passer.pokeAngle=Math.PI/2;passer.poke=.29;passer.lastTouch=0;
    Object.assign(p,goalies.blade(passer));p.frozen=null
   }
   target.reachForPass=1;
   const startX=p.x,startY=p.y;
   let error=e.err*(hard?62:46)*(keeper?F.outlet:receiving?1:F.pass);
   const backhand=receiving?c.hand*error>0:false;
   if(backhand)error*=1.14;
   const distance=Math.abs(startY-target.y);
   save();
   const path=R.passing.classic(p,target);
   if(keeper)actions.sendPass(passer,target,false,true);
   else actions.release(passer,0,0);
   p.target=target;p.flight=1;
   const angle=Math.atan2(path.tipY-startY,path.tipX+error-startX);
   p.vx=Math.cos(angle)*path.speed;p.vy=Math.sin(angle)*path.speed;passer.follow=.15;
   for(let i=0;i<90;i++){
    tick();
    if(keeper){
     // Только сопровождение клюшкой после паса. Повторно сыграть
     // уже выпущенную шайбу вратарь не может.
     passer.poke=Math.max(0,passer.poke-dt);
     passer.lean=.44*Math.sin(Math.PI*passer.poke/.29);
     passer.drop=.32*Math.sin(Math.PI*passer.poke/.29);
    }else motion(passer);
    const step=clamp((p.x-target.x)*2.1,-42,42);
    target.vx=R.approach(target.vx,step,dt*320);
    motion(target);physics.puckStep();save(true,!!p.holder);
    if(p.holder||p.deflected||(p.y-target.y)*d>18)break
   }
   const ok=p.holder===target;
   guide={received:ok,contact:time};
   // После приёма шайба уходит с адресатом, а не зависает у коньков.
   if(ok)for(let i=0;i<15;i++){
    tick();motion(target);carry(target);if(!keeper)motion(passer);save()
   }
   save(true,true);return end(+ok,ok?'Приём':p.deflected?'Рикошет':'Мимо',Math.abs(error)*distance/Math.abs(path.tipY-startY)/metre*100)
  }
  if(group===0&&id===4){
   // Один и тот же разбег и коридор для обоих профилей. Задаём скорость
   // владельца и боковой зазор, а не результат столкновения.
   const trial=e.n??0,d=e.side;
   const [across,along,offset]=[
    [116,-56,1], [92,116,1], [116,-103,2], [152,-45,2],
    [28,199,0], [89,-78,2], [125,-8,3], [116,-68,9]
   ][trial%8];
   const vx=d*(across+32*(e.d-.5)),vy=along+55*(e.b-.5);
   const u=unit(0,0,666,-Math.PI/2,c.hand);
   u.lab={strength:F.strength,bladeTransfer:.14};u.vy=-105-e.c*142;
   const aim=-Math.PI/2,meet=.14;
   const x=d*(offset+e.err*3)-vx*meet;
   const y=u.y-R.shoulder.travel(u,aim,meet)-2*geo.bodyR-vy*meet;
   // Чередуем ведение ближней и дальней стороной, сохраняя хват в паре.
   const h=unit(1,x,y,Math.atan2(vy,vx),Math.floor(trial/8)%2?-d:d);
   h.number=24;
   h.lab={strength:support(rel(hard?90:80))};
   h.vx=vx;h.vy=vy;u.drive=h.drive=.8;
   setup([u,h]);carry(h);R.shoulder.start(u,aim);save();
   let contact=null,impact=0,stun=0,mark=null,measureAt=0,pickup=0;
   for(let i=0;i<Math.round(.6/dt);i++){
    tick();
    for(const a of actors)for(const key of ['rush','lock','stun','down','cool'])a[key]=Math.max(0,a[key]-dt);
    // После удара защитник сначала скользит, затем тянется за свободной
    // шайбой. Нападающий пытается продолжить проход. Подбор ведёт движок.
    const chase=impact>0&&time-impact>.12&&!p.holder;
    const dist=chase?Math.max(1,R.dist(u,p)):1;
    skating.move(u,chase?(p.x-u.x)/dist:0,chase?(p.y-u.y)/dist:0,false);
    skating.move(h,vx/tune.speed,vy/tune.speed,false);
    physics.collide();
    if(!contact&&s.events.length){
     contact=s.events.find(v=>v.type==='shoulder');
     if(contact){
      impact=time;stun=h.stun;
      // До первого контакта нападающий идёт по прямой с заданной скоростью.
      mark={x:h.x,y:h.y,vx,vy};measureAt=i+Math.round(.2/dt)
     }
    }
    const loose=!p.holder;
    physics.battle();
    if(loose&&p.holder)pickup=time;
    if(mark&&i===measureAt){
     const x=mark.x+vx*(time-impact),y=mark.y+vy*(time-impact);
     Object.assign(mark,{time,x0:x,y0:y,x1:h.x,y1:h.y,cm:100*R.dist({x,y},h)/metre})
    }
    save(true,time===impact||time===pickup||i===measureAt)
   }
   const kind=contact?.kind||'miss';
   const lost=s.stats.dislodged[u.t]>0;
   const owner=p.holder===u?'checker':p.holder===h?'carrier':'loose';
   guide={kind,impact,stun,mark,pickup,owner,closing:contact?.closing||0};
   return end(+lost,{knock:'Потеря',fall:'Сбит с ног',hold:'Устоял',brush:'Касание',miss:'Мимо'}[kind],contact?.force||0)
  }
  if(group===0&&id===5){
   const d=e.side;
   const u=unit(0,0,622,-Math.PI/2,c.hand),h=unit(1,-37*d,581,d===1?0:Math.PI,d);
   u.lab=F;u.vy=-15;h.vx=d*((hard?170:128)+e.b*47);h.y+=e.c*11;
   setup([u,h]);carry(h);save();
   const when=F.delay+(e.a-.5)*.084;
   let hit=false,steal=null;
   for(let i=0;i<52;i++){
    tick();motion(h);u.tipX=u.stick.x;u.tipY=u.stick.y;
    if(!u.cool&&time>=when)actions.jab(u);
    if(u.cool>0&&u.poke<=0){
     u.vx=R.approach(u.vx,hit?p.vx:h.vx,dt*560);
     u.vy=R.approach(u.vy,-65,dt*360);
     u.face=u.glance=R.turn(u.face,R.angle(u,p),dt*10)
    }
    motion(u);
    if(p.holder){
     physics.battle();hit=!p.holder;
     if(hit){
      steal=time;
      // После касания движок закрывает отбор. Доводим клюшку
      // по инерции только в повторе, второго контакта уже нет.
      u.poke=Math.max(0,.23-(time-u.lastJab)-dt)
     }
    }
    else {p.x+=p.vx*dt;p.y+=p.vy*dt}
    save(true,time===u.lastJab||time===steal)
   }
   guide={jab:u.lastJab,steal};
   return end(+hit,hit?'Отбор':'Ушёл',ms(u.lastJab))
  }
  if(group===1){
   goal=true;
   const g=goalies.create(1),side=e.side;
   Object.assign(g,{number:1,lab:{...F,offset:0}});
   setup([],g);
   const from=(x,d,at,v)=>{
    const a=Math.atan2(-d,at-x);
    Object.assign(p,{x,y:R.G+d,z:0,vz:0,vx:Math.cos(a)*v,vy:Math.sin(a)*v,shot:true,holder:null,
     last:null,target:null,attempt:1,deflected:false,frozen:null,putBack:false})
   };
   if(id===1){
    const x=side*((hard?110:52)+e.a*40),z=82+e.b*74;
    g.lab.offset=e.aim*9*F.position;
    p.x=x;p.y=R.G+z;p.holder={t:0,x,y:p.y+14};
    R.goaliePlay.position(g,{...p,held:true});
    const ideal=clamp(R.goaliePlay.bisect(x,z,g.depth),-R.N+4,R.N-4);
    guide={x:ideal,y:g.ty,from:vec(x,p.y)};
    save();
    for(let i=0;i<94;i++){tick();goalies.guard(g);save()}
    const cm=Math.abs(g.x-ideal)/metre*100;
    return end(cm,cm.toFixed(1).replace('.',',')+' см')
   }
   if(id===2){
    const x=(hard?13:8)+e.a*1.35;
    g.x=-x*side;g.tx=x*side;g.ty=g.y;g.read=4;g.dive=.27;g.slide=side;
    p.x=g.x*4;p.y=R.G+50;
    guide={x:g.tx,y:g.ty};
    save();
    for(let i=0;i<150;i++){
     tick();p.x=clamp(time/.18,0,1)*8*g.tx-4*g.tx;goalies.guard(g);save();
     if(Math.abs(g.tx-g.x)<.1*metre)break
    }
    if(Math.abs(g.tx-g.x)>=.1*metre)throw Error('Цель перевода не достигнута');
    save(true,true);return end(ms(time),Math.round(ms(time))+' мс')
   }
   if(id===4){
    // Исходная поза сразу после сэйва. Замер до второго толчка, без ожидания подбора.
    const dest=side*12;
    g.x=g.tx=-dest*.67;g.dive=.32;g.drop=.87;g.lastTouch=0;g.sideLoad=hard?-side:side;
    g.recover=.255*F.reset;g.read=e.a*.083;
    from(dest,80,dest,240+e.b*144);
    guide={x:dest,y:g.y};save();
    for(let i=0;i<55;i++){
     tick();goalies.guard(g);
     if(!metric&&g.mode==='push'&&g.vx*side>.2)metric=ms(time);
     physics.puckStep();save(true,ms(time)===metric);
     if(s.phase==='goal'||p.frozen||g.lastTouch>0)break
    }
    const saved=+!!s.saves[1];
    guide={...guide,side,moved:metric>0,stop:time,save:!!saved};
    save(true,true);
    return end(metric||ms(time),saved?'Сейв':s.phase==='goal'?'Гол':'Мимо',saved)
   }
   const reaction=id===0;
   const v=reaction?(hard?710+e.c*162:595+e.c*135):(hard?684:569)+e.b*255;
   const target=reaction?side*(hard?13+e.b*3.5:11+e.b*5.5):e.aim*13;
   from(reaction?e.err*24:e.err*7,reaction?(hard?115:202):(151+e.c*42),target,v);
   g.read=e.a*.083*F.read;
   if(!reaction){g.cover=.3;g.shooting=true;g.tx=target*.48;g.slide=Math.sign(target);g.dive=.26;g.drop=.36}
   save();
   for(let i=0;i<94;i++){
    tick();goalies.guard(g);
    if(reaction&&!metric&&g.shooting&&g.vx*side>.2)metric=ms(time);
    physics.puckStep();save(true,ms(time)===metric);
    if(s.phase==='goal'||g.lastTouch>=0||p.frozen||p.vy>=0)break
   }
   const captured=!!p.frozen,saveMade=+!!s.saves[1];
   const outcome=captured?'Поймал':saveMade?'Отбил':s.phase==='goal'?'Гол':'Мимо';
   const stop=time;
   guide={stop,side,save:!!saveMade,moved:metric>0};
   save(true,true);
   if(saveMade&&!captured){
    for(let i=0;i<19&&s.phase==='live';i++){tick();physics.puckStep();save()}
   }
   save(true,true);
   return end(reaction?metric||ms(stop):+captured,outcome,saveMade)
  }
  // Склонность к решению и результат действия — независимые величины.
  // Фиксированный набор контекстов для обеих сторон. Никакого подыгрывания по цвету.
  const choice=response(id,c.mind[id],hard,e);
  function steer(m,x,y,pace,focus){
   const dx=x-m.x,dy=y-m.y,dist=Math.hypot(dx,dy)||1;
   const gain=Math.min(pace,dist/40)/dist;
   m.rush=Math.max(0,m.rush-dt);m.follow=Math.max(0,m.follow-dt);
   m.stun=Math.max(0,m.stun-dt);m.down=Math.max(0,m.down-dt);
   skating.move(m,dx*gain,dy*gain,false,focus);skating.stickPos(m)
  }
  if(id===0){
   // Один и тот же заход до выбора. Меняется только готовность пойти в корпус.
   const {side:d,space,vx,vy,lane}=duel(e);
   const carrier=unit(1,d*(R.B-geo.bodyR-space),528,Math.atan2(vy,d*vx),[1,3,4,7].includes(lane)?-d:d);
   const defender=unit(0,carrier.x-83*d,576,Math.atan2(-21,d*132),c.hand);
   defender.vx=132*d;defender.vy=-21;carrier.vx=vx*d;carrier.vy=vy;
   setup([defender,carrier]);carry(carrier);
   R.official.init({rulesetId:'nhl',length:5});R.official.clear();
   const cueStep=16;
   let impact=0,jab=0;
   save();
   for(let i=1;i<=98;i++){
    tick();
    if(i===cueStep&&choice){
     const aim=Math.atan2(carrier.y+carrier.vy*.16-defender.y,carrier.x+carrier.vx*.16-defender.x);
     R.shoulder.start(defender,aim,carrier)
    }
    // На одном из заходов нападающий ускоряется уже после решения защитника.
    if(lane===7&&i>cueStep&&p.holder===carrier)carrier.vy=R.approach(carrier.vy,250,dt*825);
    motion(carrier);
    physics.wall(carrier,geo.bodyR,.1);
    if(p.holder===carrier)carry(carrier);
    if(i<cueStep)motion(defender);
    else{
     // Закрываем путь в центр. До сближения цель впереди по ходу
     // нападающего, затем сохраняем дистанцию вытянутой клюшки.
     const along=carrier.y+carrier.vy*.16+10;
     const inside=carrier.x-23*d;
     const focus=p.holder?carrier:p;
     defender.tipX=defender.stick.x;defender.tipY=defender.stick.y;
     defender.poke=Math.max(0,defender.poke-dt);
     if(!choice&&!jab&&p.holder===carrier&&R.dist(defender,p)<27&&R.gap(defender,p,carrier)>8&&
        Math.abs(R.diff(defender.face,R.angle(defender,p)))<.8&&R.discipline.safePoke(defender,carrier)){
      actions.jab(defender);jab=time
     }
     steer(defender,p.holder?inside:p.x,p.holder?along:p.y,.94,focus);
     physics.wall(defender,geo.bodyR,.08)
    }
    if(!impact&&R.dist(defender,carrier)<geo.bodyR*2)impact=time;
    physics.collide();
    if(p.holder){
     if(defender.poke>0){R.fouls.sticks();if(p.holder)physics.battle()}
     else carry(carrier)
    }else physics.puckStep();
    save();
    if(s.phase!=='live'||s.pin||impact&&time-impact>=.23||!p.holder&&time-p.last.releasedAt>=(choice?.2:.105))break
   }
   const call=s.events.find(q=>q.type==='penaltySignal'&&q.team===0);
   const hit=s.events.find(q=>q.type==='shoulder');
   const stolen=s.events.some(q=>q.type==='pokeSteal');
   guide={cue:cueStep*dt,carrier:1,side:d,choice,impact,jab,stolen,hit:hit?.kind||null,
    foul:call?.kind||null,reason:call?R.penalties.names[call.kind]:'',minutes:call?.minutes||0,signal:call?.time||0,hasPuck:p.holder===carrier};
   const label=call?'Фол':choice?(hit?'Силовой':'Мимо'):stolen?'Клюшкой':'Прессинг';
   save(true,true);
   return end(+choice,label,+!!call)
  }
  // В одной пробе сигналом служит пас, в другой — контакт без шайбы.
  // После сигнала в обеих ветках защитник получает цель катания.
  if(id===1||id===4){
   const discipline=id===1,d=e.side;
   const skater=(x,y,a)=>unit(1,x*d,y,a,-d);
   const defender=unit(0,discipline?-39*d:0,discipline?680:636,-Math.PI/2,c.hand);
   const rival=discipline?skater(-39,562,Math.PI/2):skater(-46,614,Math.atan2(22,46*d));
   const carrier=discipline?skater(59,571,Math.PI/2):skater(-18,523,Math.PI/2);
   carrier.number=23;carrier.i=2;
   setup([defender,rival,carrier]);carry(discipline?rival:carrier);
   defender.vy=discipline?-128:-45;
   const passAt=releaseFrame(hard,e);
   let cue=null,contact=false;
   if(discipline)rival.vy=47;
   else{
    carrier.vy=106;rival.vx=118*d;rival.vy=10;
    if(hard)R.shoulder.start(rival,Math.atan2(17,46*d),defender)
   }
   save();
   for(let i=1;i<=145;i++){
    tick();
    if(discipline&&i===passAt){
     cue=time;actions.sendPass(rival,carrier,false,true);rival.follow=.16;
     if(!choice)R.shoulder.start(defender,-Math.PI/2,rival)
    }
    const age=cue==null?0:time-cue;
    if(discipline){
     if(cue===null)motion(rival);
     else steer(rival,-60*d,652,.4,carrier);
     if(p.holder===carrier)steer(carrier,69*d,710,.49,defender);
     else skating.stickPos(carrier);
     if(cue===null)motion(defender);
     else if(choice)steer(defender,carrier.x,carrier.y+29,.89,carrier);
     else steer(defender,rival.x,rival.y,.61,rival)
    }else{
     steer(carrier,3*d,698,.46,defender);
     if(cue===null){motion(rival);motion(defender)}
     else{
      steer(rival,116*d,541,.68,defender);
      if(choice)steer(defender,carrier.x*.5,carrier.y+67,.86,carrier);
      else steer(defender,rival.x,rival.y,.79,rival)
     }
    }
    const bump=R.dist(defender,rival)<=geo.bodyR*2;
    physics.collide();
    if(bump&&!contact){
     contact=true;
     if(!discipline){
      cue=time;
      // После толчка соперник уходит на фланг. Защитник гасит скольжение и ставит конёк для разворота.
      defender.vx*=.43;defender.vy*=.55;rival.vx=134*d;rival.vy=-101;
      rival.rush=0
     }
    }
    if(p.holder)carry(p.holder);else physics.puckStep();
    save();
    if(cue!=null&&age>=(discipline?.62:.83))break
   }
   if(cue===null)throw Error('Не состоялось событие для выбора действия');
   const label=discipline?(choice?'На шайбу':'Поздний силовой'):(choice?'В центр':'В погоню');
   guide={cue,contact,choice,discipline,carrier:2,hasPuck:p.holder===carrier};
   save(true,true);
   return end(+choice,label,discipline?R.dist(defender,carrier)/metre:Math.abs(defender.x)/metre)
  }
  // Атака с хода. Оба профиля до выпуска видят одну и ту же
  // расстановку. Защитник и партнёры продолжают катание после выбора.
  const attack=id===2,d=e.side,pass=!attack||choice;
  const winger=(t,x,y,vx,vy,hand,number,i)=>{
   const u=unit(t,x*d,y,Math.atan2(vy,d*vx),hand);
   return Object.assign(u,{vx:d*vx,vy,number,i})
  };
  const G=R.G;
  const u=winger(0,attack?-66:-174,attack?G+171:600,attack?43:33,-124,c.hand,91,1);
  const mate=winger(0,attack?65:24,attack?G+106:454,-35,-82,-d,23,2);
  const safe=attack?null:winger(0,-221,479,0,-57,d,44,3);
  const covered=attack?!hard:hard;
  const offset=(e.b-.5)*36;
  const rival=attack?
   winger(1,covered?3+offset:-36+offset,G+(covered?105+e.aim*24:76),covered?8:22,-47,d,55,1):
   winger(1,covered?-61+offset:-45,covered?510+offset*1.6:421,covered?12:46,-48,d,55,1);
  rival.face=rival.glance=R.angle(rival,u);rival.back=true;
  const goalie=attack?goalies.create(1):null;
  if(goalie){goal=true;goalie.number=1}
  setup(attack?[u,rival,mate]:[u,rival,mate,safe],goalie);
  carry(u);save();
  const dest=attack||choice?mate:safe,cueStep=26;
  let cue=0,finish=0,note='';
  for(let i=1;i<=106;i++){
   tick();
   for(const a of s.men){
    if(a===rival){
     const track=p.holder||p;
     a.face=a.glance=R.turn(a.face,R.angle(a,track),dt*7)
    }
    if(i>cueStep&&a===u)a.vy=R.approach(a.vy,-45,dt*230);
    if(i>cueStep&&a===mate&&attack)a.vy=R.approach(a.vy,-31,dt*235);
    motion(a)
   }
   physics.collide();
   if(p.holder)carry(p.holder);
   if(i===cueStep){
    cue=time;
    if(pass){actions.sendPass(u,dest,false,true);u.follow=.18}
    else{
     u.intent={kind:'shot',power:.42+e.c*.51,x:d*(12+e.err*9),y:G,one:false};
     actions.fire(u)
    }
   }
   if(goalie)goalies.guard(goalie);
   if(!p.holder&&!p.frozen&&i>cueStep)physics.puckStep();
   if(!finish&&i>cueStep){
    if(s.phase==='goal')note='Гол';
    else if(p.holder===dest&&pass)note='Пас принят';
    else if(p.holder===rival)note=pass?'Перехват':'Блок';
    else if(s.saves[1])note='Сейв';
    else if(p.deflected)note=s.events.some(a=>a.type==='post')?'Штанга':'Рикошет';
    else if(p.holder)note='Подбор';
    else if((attack&&p.y<G-3)||time>cue+.49)note='Мимо';
    if(note)finish=time
   }
   save();
   if(s.phase!=='live'||p.frozen||finish&&(time-finish>.115||!p.holder))break
  }
  guide={cue,choice,covered,side:d,receiver:pass?actors.indexOf(dest):null,note,finish};
  if(!finish)throw Error('Эпизод не завершён');
  return end(+choice,(attack?['Бросок','Пас']:['По борту','Через центр'])[+choice],+(note==='Пас принят'))
 }
 function compare(pair,group,id,hard,seed,count=40,fixedSpeed=false){
  const n=group===0&&id===0?1:count;
  // В пробах защитника при одинаковом решении и геометрии совпадает весь эпизод.
  // Храним только его итог до следующего изменения настроек. Повтор всегда рассчитываем заново.
  const samples=group===2&&(id===0||id===1||id===4)?pair.map(()=>new Map()):null;
  const rows=Array.from({length:n},(_,i)=>{
   const e=shotList(seed,i);
   return pair.map((c,j)=>{
    if(!samples)return run(c,group,id,hard,e,false,fixedSpeed);
    const key=[e.side,id===0?duel(e).lane:id===1?releaseFrame(hard,e):0,response(id,c.mind[id],hard,e)].join('/');
    if(!samples[j].has(key))samples[j].set(key,run(c,group,id,hard,e));
    return samples[j].get(key)
   })
  });
  const volume=modes[group][id].unit==='%'?100:1;
  const values=pair.map((_,j)=>rows.reduce((v,r)=>v+r[j].value,0)*volume/n);
  const aux=pair.map((_,j)=>rows.reduce((v,r)=>v+r[j].secondary,0)/n);
  return {rows,values,aux}
 }
 return {field,goal,mind,weights,modes,profiles,blank,role,grade,factors,shotList,run,compare,metre}
})();
