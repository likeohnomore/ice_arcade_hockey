// Начальная расстановка школы. Все контакты, отскоки, броски и сейвы считает матч.
'use strict';
Rink.dekeDrills=(()=>{
 const {state:s,keys:k,actions:a,match,skating,tactics,dist,angle,clamp,dt,G}=Rink;
 const lessons=[
  {name:'Два коридора',ids:['shoulder','wide','turn'],goal:'Обойди защитника и пройди с шайбой через зелёные ворота.'},
  {name:'Убери из-под клюшки',ids:['drag','return','straight'],goal:'Сохрани шайбу ещё полсекунды после прохода. Если защитник отступает, двигайся прямо.'},
  {name:'Смена угла',ids:['cut','spin'],goal:'Уйди от преследователя и попади в створ. Сейв тоже засчитывается.'},
  {name:'Отдай и откройся',ids:['give','carry'],goal:'Когда синий идёт на тебя, отдай пас и откройся под возврат. Если он прикрыл партнёра, атакуй сам. Попади в створ за четыре секунды.'},
  {name:'Прочитай вратаря',ids:['pull','reach','shot'],goal:'Попробуй перевод или бросок и сравни с прямым выходом. Вратарь может остаться на месте.'},
  {name:'Обгони шайбу',ids:['thread','rail'],goal:'Подбери шайбу за защитником и попади в створ. В этом уроке прокидка стиком всегда включена.'}
 ];
 const ids=lessons.flatMap(l=>l.ids);
 const titles={...Rink.dekes.names,duel:'Дуэль с защитником',turn:'Обычный поворот',straight:'Прямой проход',give:'Пас с возвратом',carry:'Атака по центру',shot:'Бросок без финта'};
 function begin(id,side=1,demo=false,challenge=false,variant=0){
  const duel=id==='duel';
  if(!duel&&!ids.includes(id))throw Error('Неизвестный приём');
  const index=duel?0:lessons.findIndex(l=>l.ids.includes(id));
  match.begin(index===3?'pair':'duel');
  const u=s.user,p=s.p,goalie=s.keepers[0];
  const q=s.dekeDrill={id,index,side,demo,challenge,variant,duel,u,loose:index===5,started:false,done:false,
   tick:0,log:0,paths:[],limit:[2.6,3.2,5,4,3.4,5][index]};
  s.events=[];s.men=[u];if(index<2)s.keepers=[];
  Object.assign(u,{x:0,y:index<2?470:332,vy:-180,side:-side});
  if(index!==4){
   const f=q.foe=match.player(1,0,0,u.y-109);s.men.push(f);
   if(duel){
    // Серия свободных встреч. Направление выхода не задаётся.
    f.x=[0,17,-17][variant%3];f.y=u.y-184;f.side=side;
    q.limit=4
   }else if(index===0){
    q.gate={x:side*(id==='wide'?25:48),y:u.y-132};
    f.x=id==='wide'?-side*24:0;f.y=u.y-98;f.side=side
   }
   if(index===1){
    f.x=side*(id==='straight'?-32:id==='return'?30:-8);f.y=u.y-83;
    if(id==='return')f.side=side
   }
   if(index===2){f.x=side*33;f.y=u.y+14;f.side=side;f.vy=-242;f.face=f.course=-Math.PI/2}
   if(index===3){
    u.x=-side*65;u.y=366;
    const mate=q.mate=match.player(0,2,side*90,315);mate.vy=-108;s.men.push(mate);
    f.x=side*(id==='give'?-48:56);f.y=id==='give'?262:250
   }
   if(index===5){
    u.y=422;u.x=id==='rail'?side*199:side*8;u.side=id==='rail'?side:-side;u.vy=-252;
    f.x=id==='rail'?side*216:0;f.y=u.y-94;f.side=side
   }
  }else if(id==='reach'){
   Object.assign(u,{x:-side*36,y:G+22,vx:side*142,vy:0,face:side===1?0:Math.PI,course:side===1?0:Math.PI,side:side});
   Object.assign(goalie,{x:side*11,tx:side*11,y:G+8,ty:G+8,vx:side*37,read:.18,dive:.25,cover:.24})
  }else{
   u.y=G+138;u.vy=-156;
   if(variant%2){goalie.vx=-side*58;goalie.tx=-side*11}
  }
  // На телефоне даём место для движения пальца перед встречей.
  // В контрольной серии и показе оставляем исходную дистанцию.
  if(Rink.view.touch&&!challenge&&!demo&&Rink.dekes.names[id]){
   if(index===0){q.gate.y-=85;q.foe.y-=92}
   if(id==='return')q.foe.y-=30;
   if(id==='drag')q.foe.y-=42;
   if(id==='thread')q.foe.y-=22
  }
  tactics.reset();
  for(const z of s.men)skating.stickPos(z);
  Object.assign(p,u.stick);p.controlAt=0;p.vx=u.vx;p.vy=u.vy;
  q.startY=u.y;q.heading=u.course;
  return q
 }
 // Демонстрация управляет теми же коньками и крюком. Исход определяет игра.
 function demo(q){
  const {tick:t,id,side:r,u}=q;
  let x=0,y=-1;
  if(id==='reach'){
   x=t<8?0:r;y=t<8?-1:0;
   if(!t)k.combo={m:u,a:q.heading,base:q.heading,at:s.age,first:-2*r,button:false,screen:false}
  }
  if(id==='turn'&&t<43)x=r;
  if(id==='thread'||id==='rail')k.run=true;
  const at={shoulder:12,wide:14,drag:10,return:8,cut:9,spin:14,give:17,pull:12,thread:10,rail:10}[id];
  if(t===at){
   if(id==='give')a.passKey();
   else if(q.loose){k.combo={m:u,a:q.heading,base:q.heading,at:s.age-.07,first:4,button:false,screen:false}}
   else Rink.dekes.start(u,id==='pull'?'drag':id,r,q.heading,'demo')
  }
  if(id==='shoulder'&&t>54||id==='wide'&&t>49)x=.31*r;
  if(id==='spin'&&t>69)x=-.3*r;
  if(id==='cut'&&t>48)x=-.85*r;
  if(id==='give'&&s.p.holder!==u)x=-.38*r;
  const shoot={spin:82,cut:77,give:112,carry:88,pull:51,reach:43,shot:37,thread:110,rail:117}[id];
  if(t>=shoot&&!s.shots[0]&&s.p.holder===u&&!u.intent){
   k.goalX=r*.78;a.actionDown();a.actionUp()
  }
  Object.assign(k,{x,y,screenX:null,screenY:null})
 }
 function advance(q){
  if(q.done)return false;
  if(q.demo)demo(q);
  if(!q.started){
   if(!k.x&&!k.y&&!k.held&&!k.dekeButton&&!k.samples?.some(([x,y])=>x||y)&&!q.u.intent&&!q.u.deke&&s.p.holder===q.u)return false;
   q.started=true
  }
  q.tick++;return true
 }
 // Синий видит шайбу, текущий наклон и скорость. Он не знает комбинацию
 // и сторону ворот упражнения. После переноса веса шаг нужно закончить.
 function defend(q,m){
  const u=q.u,p=s.p,now=s.age,l=dist(m,p),ahead=u.y-m.y;
  const r=q.read??={tx:m.x,ty:m.y,next:0,until:0};
  if(m.down||m.stun){skating.move(m,0,0,false,p);return true}
  const angleTo=angle(m,p),facing=Math.abs(Rink.diff(m.face,angleTo));
  const lane=Rink.gap(m,p,u);
  if(now>=r.next&&now>=r.until&&!m.poke){
   const tilt=Rink.dekes.lean(u),dx=-Math.sin(u.face)*tilt;
   const pending=ahead>12&&ahead<150&&Math.abs(dx)>.48&&Math.abs(m.x-u.x)<68;
   const tight=q.challenge||q.duel;
   const past=ahead<0||l>90&&ahead<12;
   const closed=Rink.speed(u)<70;
   const lead=past?.1:.055;
   const read=pending&&!r.bite?dx*(tight?21:34):0;
   r.tx=u.x+(p.x-u.x)*.42+u.vx*lead+read;
   r.ty=past||closed?u.y+u.vy*.10:u.y-39+u.vy*.025;
   r.next=now+(tight?.057:.077);
   if(pending&&!r.bite){
    r.bite={at:now,side:Math.sign(dx),x:m.x,shift:0};
    r.until=now+(tight?.19:.25)
   }
  }
  if(r.bite&&now<=r.until)r.bite.shift=Math.max(r.bite.shift,(m.x-r.bite.x)*r.bite.side);
  const reach=q.index===1&&q.variant%2?25:32;
  if(l<reach&&l>9&&lane>7&&facing<1.12&&!m.poke&&!m.cool&&s.p.holder===u){
   a.jab(m);
   if(m.poke){r.until=now+.19;r.tx=p.x;r.ty=p.y}
  }
  const pace=ahead<0?.91:q.duel?[.48,.61,.41][q.variant%3]:q.challenge?.54:.38;
  const x=r.tx-m.x,y=r.ty-m.y,scale=pace/Math.max(32,Math.hypot(x,y));
  skating.move(m,x*scale,y*scale,false,p);
  return true
 }
 function skate(q,m){
  if(m===q.mate&&s.p.holder===m){
   if(!q.received)q.received=s.age;
   // В упражнении пользователь сам открывается. Возврат только по чистой линии.
   if(s.age-q.received>.16&&q.u.y<q.startY-54&&dist(m,q.u)>36&&a.laneClear(m,q.u)){
    a.sendPass(m,q.u);q.returned=true
   }
   skating.move(m,0,-.35,false,q.u);return true
  }
  if(m!==q.foe)return false;
  const {id,u,side:r}=q;
  if(q.index===5&&s.age>.38){
   if(!s.p.holder)return false;
   if(s.p.holder===u)return defend(q,m)
  }
  let x=0,y=0;
  if(q.duel&&!s.p.holder)return false;
  if(q.index===0||q.index===1&&id!=='straight')return defend(q,m);
  if(q.index===1){
   if(Rink.speed(u)<70||dist(m,u)<54)return defend(q,m);
   x=-.32*r;y=-.57
  }
  if(q.index===2){
   if(s.age>.53)return defend(q,m);
   y=-1;x=clamp((u.x-m.x)/94,-.32,.32);
   if(s.age>.275&&dist(m,s.p)<22&&!m.cool&&Rink.gap(m,s.p,u)>9&&Math.abs(Rink.diff(m.face,angle(m,s.p)))<1)a.jab(m)
  }
  if(q.index===3){
   const mark=id==='give'?u:q.mate;
   x=clamp((mark.x-m.x)/48,-.77,.77);y=clamp((mark.y-m.y-23)/85,-.68,.64);
   if(dist(m,s.p)<28)a.jab(m)
  }
  if(q.index===5){
   // Закрывает несущего, а на свободную шайбу разворачивается
   // после реакции. Не ловит крюком передачу за спиной.
   x=clamp((u.x-m.x)*.004,-.08,.08);y=.16;
   if(s.p.holder===u&&dist(m,s.p)<31&&!m.cool)a.jab(m)
  }
  skating.move(m,x,y,false,q.index===2?null:q.index===5?u:s.p);
  return true
 }
 function judge(q){
  const {id,u,foe:f}=q,p=s.p;
  const finish=(ok,note)=>{
   q.done=true;q.ok=!!ok;q.note=note;Rink.clearKeys();
   Rink.record('dekeLesson',{id,side:q.side,ok:q.ok,actual:q.actual,returned:!!q.returned});
  };
  if(q.index===4&&p.holder===u){
   const g=s.keepers[0],x=g.x,y=g.y,offset=p.x-x;
   if(Math.abs(p.x)<46&&p.y-G<34&&p.y>G-8&&(!q.gap||Math.abs(offset)>Math.abs(q.gap.offset)))q.gap={offset,x,y,px:p.x,py:p.y,ux:u.x,uy:u.y,t:q.tick};
  }
  if(q.tick%3===0)q.paths.push([u.x,u.y,p.x,p.y,f?.stick.x,f?.stick.y,!!f?.poke,f?.x,f?.y]);
  for(;q.log<s.events.length;q.log++){
   const e=s.events[q.log];
   if(e.team===0&&(e.type==='deke'||e.type==='dekeChange')){q.actual=e.id;q.actualSide=e.side;q.at=e.time}
   if(e.type==='pass'&&e.from===u.number)q.beforePass=q.actual;
   if(e.type==='pokeStart'&&e.team===1)q.jab=e.time;
   if(e.type==='pokeSteal'&&e.team===1)q.stolen=e;
   if(e.type==='touch'&&e.team===1)q.contact=e.part;
   if(e.type==='contact'&&e.part==='board')q.bounced=true;
   if(e.type==='shot'&&e.team===0){
    q.shot=e;
    if(q.index===4){
     const g=s.keepers[0],k=Rink.goalies.forecast(g,p);
     q.open=!!k&&Math.abs(k.block-g.x)>7.3+g.drop*5
    }
   }
   if(e.type==='block')q.blocked=true;
   if(e.type==='keeper'&&e.team===1)q.saved=e;
   if(e.type==='control'&&e.team===0&&q.loose&&q.actual&&u.y<f.y)q.picked=true
  }
  if(q.duel){
   if(q.stolen||p.holder?.t===1)return finish(false,'Защитник сыграл в шайбу. Попробуй увести её раньше.');
   if(q.shot)return finish(false,'Цель дуэли — пройти за спину синего с шайбой.');
   if(p.holder===u&&Math.max(u.y,p.y)<f.y-12){
    q.aheadAt??=s.age;
    if(s.age-q.aheadAt>.25)return finish(true,'Ты прошёл защитника и сохранил шайбу.')
   }else q.aheadAt=null;
   if(s.age>=q.limit)return finish(false,'Синий удержал позицию. Смени направление перед сближением.');
   return
  }
  if(q.stolen&&q.returned)return finish(false,'После возврата защитник успел сыграть клюшкой. Попробуй бросить с ходу.');
  if(q.stolen)return finish(false,q.actual==='return'&&q.at<q.jab?
   'Вернул шайбу под клюшку. Дождись выпада.':'Крюк успел к шайбе. Начни движение чуть раньше.');
  if(p.holder?.t===1)return finish(false,q.contact==='skate'?'Шайба попала в конёк. Попробуй другой угол.':'Защитник забрал шайбу. Попробуй сместиться раньше.');
  // Учитываем контакт при обходе. Защитник может догнать со спины
  // уже после прохода. Потеря шайбы до ворот по-прежнему прерывает попытку.
  const passed=id==='shoulder'&&Math.max(u.y,p.y)<f.y-Rink.geo.bodyR;
  if(q.index===0&&!passed&&dist(u,f)<14)q.bump=true;
  const directed=['shoulder','wide','drag','cut','spin','return','pull'].includes(id);
  q.wrongSide=directed&&id===q.actual&&q.actualSide!==q.side;
  const mismatch=q.actual!==id||q.wrongSide;
  if(q.index<2){
   if(p.holder!==u)return finish(false,'Нужно сохранить шайбу на крюке до конца прохода.');
   if(q.index===0&&u.y<=q.gate.y){
    if(q.bump)return finish(false,'Задел защитника. Уходи чуть раньше.');
    if(Math.abs(u.x-q.gate.x)>27||Math.abs(p.x-q.gate.x)>31)return finish(false,'Пройди зелёные ворота вместе с шайбой.');
    if(id==='turn'&&q.actual)return finish(false,'Здесь нужен простой поворот. Веди в сторону без связки.');
    if(q.wrongSide)return finish(false,'Приём верный. Повтори его зеркально.');
    if(id!=='turn'&&mismatch)return finish(false,'Коридор пройден. Теперь повтори заданный финт.');
    return finish(true,'Прошёл ворота с шайбой и обошёл защитника.')
   }
   if(q.index===1&&u.y<f.y-12)q.past??=s.age;
   if(q.past&&s.age-q.past>=.5){
    const ok=id==='straight'?!q.actual:!mismatch;
    if(q.wrongSide)return finish(false,'Приём верный. Повтори его зеркально.');
    return finish(ok,ok?'Шайба под контролем после прохода.':'Шайба у тебя. Повтори задание выбранным способом.')
   }
  }else{
   const goal=s.score[0]>0;
   if(q.saved||goal||q.blocked||q.shot&&!p.shot&&s.age>q.shot.time+.1){
    const target=goal||q.saved?.onTarget;
    if(q.wrongSide)return finish(false,'Приём верный. Повтори его зеркально.');
    if(q.blocked)return finish(false,'Защитник накрыл бросок. Сначала открой линию.');
    if(q.index===4&&goal&&!q.shot)q.open=true;
    if(q.index===3&&id==='give'&&(!q.returned||s.stats.complete[0]<2))return finish(false,'Откройся и получи обратный пас перед броском.');
    if(q.index===3&&id==='carry'&&s.stats.pass[0])return finish(false,'Синий закрыл фланг. Попробуй пройти сам.');
    if(q.loose&&(!q.picked||id==='rail'&&!q.bounced))return finish(false,'Сначала выиграй подбор за защитником.');
    if((q.index===2||q.index===4||q.loose)&&(id==='shot'?q.actual:mismatch))
     return finish(false,'Сначала выполни задание. Затем заверши атаку.');
    return finish(target,goal?'Гол!':target?'В створ. Вратарь выручил.':q.saved?'Вратарь закрыл ближний угол. Пробуй перевод.':'Мимо ворот. Выпрями ход перед броском.')
   }
  }
  if(s.age>=q.limit)return finish(false,q.contact==='skate'?'Шайба попала в конёк. Измени угол.':q.loose&&!q.picked?'Соперник ближе к шайбе. Добавь скорости после выпуска.':q.index===3?'На комбинацию есть четыре секунды. Решай раньше.':'Время вышло. Попробуй начать движение раньше.')
 }
 return {begin,advance,skate,judge,titles,lessons,ids}
})();
