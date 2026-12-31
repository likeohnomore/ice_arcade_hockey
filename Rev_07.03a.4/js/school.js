// Игровые ситуации. Координаты задают только начальную расстановку.
// Время, касания, владение и броски рассчитывает обычный матч.
'use strict';
Rink.school=(()=>{
 const {state:s,keys:k,match,actions,skating,tactics,dist,goaliePlay,G,H,dt}=Rink;
 const plays=[
  {id:'exit',title:'Выход из зоны',goal:'Отдай точный пас и выйди с шайбой за свою синюю линию.',limit:9,
   red:[[142,957],[186,784],[8,836]],blue:[[209,1015],[84,905],[-74,779]]},
  {id:'pair',title:'Два в один',goal:'Передай шайбу на другой фланг. Нажми бросок до приёма.',limit:7,
   red:[[121,368],[-109,323]],blue:[[74,239]]},
  {id:'trio',title:'Три в два',goal:'Найди свободного партнёра и после передачи попади в створ.',limit:8,
   red:[[130,319],[-101,227],[9,372]],blue:[[104,230],[9,180]]},
  {id:'back',title:'Возврат после потери',goal:'Вернись через центр между шайбой и воротами. Сорви атаку до броска.',limit:6,
   red:[[60,689],[-143,731],[166,824]],blue:[[76,708],[-86,644],[155,574]]},
  {id:'post',title:'Дальняя штанга',goal:'Закрой дальнюю штангу. Не дай крайнему принять пас у ворот.',limit:4,
   red:[[-99,1002],[116,946]],blue:[[129,897],[-45,1040]]},
  {id:'screen',title:'Бросок через заслон',goal:'Брось, пока партнёр закрывает вратарю обзор. Попади в створ.',limit:6,
   red:[[42,332],[13,151],[149,255]],blue:[[127,192],[-98,225],[-98,387]]},
  {id:'rebound',title:'Игра на добивании',goal:'После отскока подбери шайбу и сразу брось повторно.',limit:4,
   red:[[6,106],[-21,248]],blue:[[108,195]]},
  {id:'five',title:'Атака всей пятёркой',goal:'Сделай две точные передачи за одно владение и брось в створ.',limit:14,
   red:[[153,456],[160,282],[-81,278],[-148,488],[12,520]],blue:[[94,354],[-83,196],[105,261],[-201,336],[216,204]]}
 ];
 function begin(id,side=1,guided=true){
  const play=plays.find(p=>p.id===id);
  if(!play)throw Error('Неизвестный эпизод');
  side=side===-1?-1:1;
  match.begin('match',false,play.red.length);
  const q=s.lesson={play,side,guided,helped:guided,started:false,over:false,done:false,elapsed:0,cursor:0,
   passes:0,backFor:0,postFor:0,screen:false,release:null,save:null};
  s.draw=null;s.phase='live';s.stageTime=0;
  s.men=[];
  for(const [t,layout] of [play.red,play.blue].entries())for(const [i,[x,y]]of layout.entries()){
   const m=match.player(t,i,x*side,y);
   m.side*=side;
   if(id==='back'&&t===0){m.face=m.course=m.glance=Math.PI/2}
   s.men.push(m)
  }
  s.user=s.men[0];tactics.reset();
  const p=s.p;
  if(id==='rebound'){
   // Упражнение начинается с летящего броска. Нет принудительного сейва или подбора.
   const shooter=s.men[1],x=-11*side,y=G+167;
   Object.assign(p,{x,y,vy:-865,shot:true,origin:{x,y},last:shooter,attempt:++s.sequence,lock:.042,lastShot:'ЩЕЛЧОК'});
   shooter.lock=.25;shooter.follow=.245;s.shots[0]++;
   Rink.record('shot',{id:p.attempt,team:0,number:shooter.number,x,y,one:false,power:.97})
  }else{
   const first=s.lines[id==='back'||id==='post'?1:0].all[0];
   Object.assign(p,{x:first.x,y:first.y});actions.take(first)
  }
  for(const m of s.men)skating.stickPos(m);
  if(p.holder)Object.assign(p,p.holder.stick);
  tactics.plan();
  q.cursor=s.events.length;q.initial=s.user;
  return q
 }
 // Ученик может осмотреть площадку. Часы идут с движения или первой команды.
 function advance(q){
  if(q.over){
   q.pause-=dt;if(q.pause<=0)q.done=true;
   return false
  }
  if(!q.started){
   const u=s.user;
   if(!k.x&&!k.y&&!k.held&&!k.defense&&!k.crease&&!k.followUp&&!u.rush&&!u.poke&&!u.block&&!u.deke&&!u.intent&&
      s.events.length===q.cursor&&u===q.initial)return false;
   q.started=true
  }
  if(q.guided)q.helped=true;
  q.elapsed+=dt;
  return true
 }
 function finish(q,ok,note){
  q.ok=ok;q.note=note;q.over=true;q.pause=.4;
  Rink.clearKeys();s.flash=0;s.kick=0;
  Rink.record('lesson',{id:q.play.id,ok})
 }
 function target(q){
  if(q.play.id==='back')return {x:Math.max(-46,Math.min(46,s.p.x*.55)),y:Math.min(1060,s.p.y+59),r:52};
  if(q.play.id==='post')return {x:-q.side*32,y:H-G-50,r:44};
  if(q.play.id==='exit'&&q.passes)return {x:Math.max(-198,Math.min(198,s.user.x)),y:743,r:28};
  if(q.play.id==='rebound'&&s.p.rebound>0)return {x:s.p.x,y:s.p.y,r:21};
  return null
 }
 function judge(q){
  const {id,limit}=q.play,p=s.p,us=s.lines[0].all,u=s.user;
  const done=(ok,note)=>finish(q,ok,note);
  const defense=id==='back'||id==='post';
  if(defense){
   const t=target(q);
   if(dist(u,t)<t.r&&u.y>p.y&&!u.down&&!u.stun){
    if(id==='post')q.postFor+=dt;else q.backFor+=dt
   }
  }
  // Номер попытки связывает выпуск с действительным сейвом или голом.
  for(;q.cursor<s.events.length;q.cursor++){
   const e=s.events[q.cursor];
   if(e.type==='receive'&&e.team===0)q.passes=s.stats.complete[0];
   if(e.type==='shot'&&e.team===0){
    q.release=e;q.hitPost=false;q.blocked=false;
    if(id==='screen'){
     const g=s.keepers[1];
     q.screen=!goaliePlay.ray(g,p,g.eye)&&us.some(m=>m.number!==e.number&&!m.down&&m.y>g.y&&m.y<p.y&&
      Rink.gap({x:g.x+g.eye,y:g.y},p,m)<7.15)
    }
   }
   if((e.type==='receive'||e.type==='control')&&id==='post'&&e.team===1&&e.number===29&&e.y>963)
    return done(false,'№29 принял передачу у ворот. Встань между ним и шайбой.');
   if(e.type==='shot'&&e.team===1&&defense){
    if(id==='back')return done(false,'Синие успели бросить. Сначала закрой центр, затем иди в отбор.');
    if(e.number===29&&e.y>963)return done(false,'Крайний успел бросить у штанги. Перекрой ему путь к воротам.')
   }
   if(e.type==='keeper'&&e.team===1&&q.release&&e.attempt===q.release.id&&e.shot&&e.onTarget)q.save=e;
   if(e.type==='post')q.hitPost=true;
   if(e.type==='block'&&e.team===1)q.blocked=true
  }
  const scored=s.phase==='goal'&&s.goalTeam===0;
  if(defense){
   if(s.phase==='goal')return done(false,'Шайба в воротах. Держи позицию между нападающим и створом.');
   if(id==='back'){
    if(p.holder?.t===0||q.backFor>.47&&q.elapsed>=1.15&&dist(u,target(q))<60&&u.y>p.y){
     const ok=q.backFor>.08||p.holder===q.initial;
     return done(ok,ok?'Ты прервал атаку или успел закрыть центр до броска.':'Шайбу вернул партнёр. На повторе успей за линию шайбы.')
    }
   }else if(p.holder?.t===0||p.frozen||q.elapsed>=2.3&&!p.shot&&!p.target){
    const ok=q.postFor>=.15||p.holder===q.initial&&u.x*q.side<0&&u.y>971;
    return done(ok,ok?'Дальний край остался без передачи у ворот. Ты успел в зону страховки.':'Дальний край остался открыт. Отойди к дальней штанге до передачи.')
   }
  }else{
   if(id==='exit'&&q.passes&&p.holder?.t===0&&p.y<750&&p.holder.y<750)
    return done(true,'Пас прошёл, синяя линия пройдена с контролем шайбы.');
   if(id==='rebound'&&s.stats.followShots[0]>0&&(q.save||scored||!p.shot||q.elapsed>1.3))
    return done(true,scored?'Гол с добивания!':q.save?'Вратарь спас ворота, но ты успел на добивание.':'Ты подобрал шайбу и успел бросить повторно.');
   if(id==='pair'&&q.release&&(q.save||scored||!p.shot||q.elapsed-q.release.time>.7)){
    const ok=q.release.one&&q.passes>0;
    return done(ok,ok?(scored?'Гол в одно касание!':'Бросок с ходу после передачи. Всё вовремя.'):'Бросок без игры в касание. Нажми бросок, пока пас ещё летит.')
   }
   if(q.save||scored){
    if(!q.save&&(!q.release||p.attempt!==q.release.id))return done(false,'Гол без завершения броском. Повтори задание с броском в створ.');
    if(id==='screen')return done(q.screen,q.screen?'Партнёр закрыл обзор в момент броска. Шайба дошла до ворот.':'Бросок дошёл, но заслона партнёра уже не было. Попробуй раньше.');
    if(id==='trio'||id==='five'){
     const n=id==='five'?2:1,ok=q.passes>=n;
     return done(ok,ok?(scored?'Гол после комбинации!':'Бросок в створ после '+(n===2?'двух передач.':'передачи.')+' Вратарь выручил синих.'):'Сначала разыграй шайбу. Точных передач — '+q.passes+' из '+n+'.')
    }
    return done(false,id==='exit'?'Нужен выход с контролем после передачи.':'Попробуй добить сразу после отскока.')
   }
   if(p.holder?.t===1)return done(false,id==='rebound'?'Синие перехватили отскок. Готовь добивание до подбора.':q.blocked?'Защитник накрыл бросок. Сместись или сделай ещё один пас.':q.passes?'После передачи синие вернули шайбу. Сыграй быстрее.':'Синие забрали шайбу. Проверь коридор для паса.');
   if(p.frozen)return done(false,'Вратарь зафиксировал шайбу. Направь бросок между штангами.');
   if(id==='rebound'&&q.elapsed>1.5)return done(false,s.stats.rebounds[0]?'Шайба твоя, но бросок запоздал. Нажми до подбора.':'Отскок ушёл. Подставь крюк под шайбу у ворот.');
   if(q.release&&q.elapsed-q.release.time>1.1&&!p.shot&&!p.holder&&!p.target)
    return done(false,q.hitPost?'Штанга! Попробуй прицелиться ближе к центру.':'Шайба не дошла до створа. Попробуй сменить угол.')
  }
  if(q.elapsed+1e-6>=limit)done(false,defense?'Не успел закрыть опасную зону. Сначала вернись к воротам.':
   id==='screen'?'Время вышло. Брось, пока №17 между тобой и вратарём.':
   id==='exit'?'Время вышло. Прими передачу и пересекай синюю линию с шайбой.':'Время вышло. Точных передач — '+q.passes+'. Попробуй быстрее завершить атаку.')
 }
 return {plays,begin,advance,judge,target}
})();
