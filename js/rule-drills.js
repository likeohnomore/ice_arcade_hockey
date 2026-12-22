// Начальные позиции и критерии школы. Свистки, отборы и касания определяет матч.
'use strict';
Rink.ruleDrills=(()=>{
 const {state:s,keys:k,official:o,actions:a,match,skating,geo:{FT},G,M,dt}=Rink;
 const ids=['entry','return','length','race','save','clear','contact'];
 function begin(id,rulesetId,side=1,part=0,n=5){
  if(!ids.includes(id)||id==='race'&&rulesetId==='simple')throw Error('Недоступный урок');
  const count=rulesetId==='simple'&&n===3?3:5;
  match.begin('match',false,count,null,{rulesetId,helpLevel:1});
  s.draw=null;s.phase='live';s.stageTime=0;
  const u=s.user,h=s.lines[1].all[0],wing=s.lines[0].all[1],p=s.p;
  const q=s.ruleDrill={id,side,part,count,rulesetId,started:false,elapsed:0,done:false,initial:u,marker:null};
  // Фоновые полевые сохраняют свои стартовые места. Никто не сыграет за ученика.
  for(const m of s.men){
   Object.assign(m,{x:-side*(m.t?214:159),y:570+86*m.i,drawLock:12,vx:0,vy:0});
  }
  const place=(m,x,y)=>Object.assign(m,{x:x*side,y,side:m.side*side,face:Rink.dir(m.t)*Math.PI/2,
   course:Rink.dir(m.t)*Math.PI/2,drawLock:m===u?0:12});
  const carry=m=>{Object.assign(p,{x:m.x,y:m.y});a.take(m);skating.stickPos(m);Object.assign(p,m.stick)};
  const mark=(x,y,line)=>q.marker={x:x*side,y,line};
  const blue=o.line(0);
  switch(id){
   case 'entry':
    place(u,92,blue+88);place(wing,-15,blue+11);carry(u);mark(92,blue-24,blue);break;
   case 'return':
    place(u,112,blue-44);place(wing,34,blue+54);
    Object.assign(p,{x:86*side,y:blue+14,vy:-180,last:wing});
    o.directed(wing,'pass');o.before();p.y=blue-6;o.segment(p.x,blue+14);
    mark(112,blue+24,blue);break;
   case 'length':
    place(u,96,M+75);carry(u);mark(96,M-32,M);break;
   case 'race':
    place(u,112,G+211);place(h,38,G+286);place(wing,94,M+42);
    Object.assign(p,{x:118*side,y:M+16,vy:-263,last:wing});
    o.directed(wing,'clear');p.y=G+155;s.rules.zone=0;
    mark(118,G+12,G);break;
   case 'save':{
    place(u,6,G+40);place(wing,-21,G+182);
    const x=-11*side,y=G+167;
    Object.assign(p,{x,y,vy:-865,shot:true,origin:{x,y},last:wing,attempt:++s.sequence,lock:.042,lastShot:'ЩЕЛЧОК'});
    wing.lock=.25;wing.follow=.245;s.shots[0]++;
    Rink.record('shot',{id:p.attempt,team:0,number:wing.number,x,y,one:false,power:.97});
    break
   }
   case 'clear':
    place(u,163,891);carry(u);
    // Вдоль борта под вынос открывается полевой. Зеркалим и сторону крюка.
    place(wing,228,671);mark(228,671,o.line(1));break;
   case 'contact':
    place(u,60,650);place(h,60,578);carry(h);
    q.initialY=u.y;break
  }
  for(const m of s.men)skating.stickPos(m);
  q.cursor=s.events.length;
  return q
 }
 function advance(q){
  if(q.done)return false;
  if(!q.started){
   if(!k.x&&!k.y&&!k.held&&!k.contest&&!k.defense&&!k.crease&&!q.initial.rush&&!q.initial.poke&&
      s.events.length===q.cursor&&s.user===q.initial)return false;
   q.started=true
  }
  q.elapsed+=dt;
  return true
 }
 function finish(q,ok,note){
  q.ok=ok;q.note=note;q.done=true;
  Rink.clearKeys();Rink.record('ruleLesson',{id:q.id,part:q.part,ok})
 }
 function judge(q){
  const u=q.initial,r=s.rules,p=s.p;
  const end=(ok,note)=>finish(q,ok,note);
  if(s.phase==='whistle')return end(false,r.last.detail+' · повтори с той же позиции.');
  for(;q.cursor<s.events.length;q.cursor++){
   const e=s.events[q.cursor];
   if(e.type==='blueEntry'&&e.team===0&&q.id==='entry'&&p.holder===u&&!e.numbers.length)
    return end(true,'Шайба прошла синюю первой. Партнёр остался снаружи.');
   if(q.id==='return'&&e.type==='onside'&&e.reason==='clear'){
    q.out=true;q.marker={x:p.x,y:p.y}
   }
   if(e.type==='clear'&&e.team===0){
    q.sent=true;
    if(q.id==='length'){
     if(r.ice||p.y>M)return end(false,'Вынос до центра. Сначала пересечь красную должна шайба.');
     if(e.dy>=-.2||e.quick)return end(false,'Направь вынос вперёд и подтверди пасом.');
     return end(true,'Выпуск за центром. Проброса в этом эпизоде нет.')
    }
    if(q.id==='clear'&&!e.quick)return end(false,'Нужен короткий вынос одной кнопкой.')
   }
   if(e.type==='icingCancelled'&&q.id==='clear'&&q.sent)q.touched=e.detail==='касание игрока';
   if(q.touched&&e.type==='ruleTouch'){
    q.cancelled=e.team===0&&e.number===s.lines[0].all[1].number;
    if(!q.cancelled)return end(false,'Вынос перехвачен. Направь шайбу вдоль борта на партнёра.')
   }
   if(e.type==='icingRace'&&q.id==='race')q.lead=e.attack+.015<e.defense;
   if(e.type==='pressureStart')q.press=true;
   if(e.type==='pokeSteal'&&e.team===0&&e.number===u.number)q.steal=true;
   if(e.type==='shoulder'&&e.team===0&&e.number===u.number)q.shoulder=true
  }
  if(q.id==='return'&&q.out&&o.blade(u,0)>FT/2)
   return end(true,'Все вышли за синюю. Сигнал снят, можно вернуться в атаку.');
  if(q.id==='race'&&p.holder===u&&q.lead)return end(true,'Ты первым добрался до шайбы. Судья отменил проброс.');
  if(q.id==='save'&&s.stats.followShots[0])return end(true,'Бросок с добивания состоялся. Шайба оставалась в игре.');
  if(q.id==='clear'&&q.cancelled)return end(true,'Быстрый вынос. Касание партнёра отменило возможный проброс.');
  if(q.id==='contact'){
   if(q.part===0){
    if(q.press||u.rush||k.contest||u.poke||q.shoulder)return end(false,'Первый проезд выполни без кнопок.');
    if(Math.abs(u.y-578)<23&&Math.abs(u.x-60*q.side)<40)q.near=true;
    if(q.near&&u.y<551&&p.holder===s.lines[1].all[0])return end(true,'Ты проехал рядом. Шайба осталась у соперника.')
   }else if(q.part===1){
    if(q.press)return end(false,'Ты включил прессинг. Для силового отпусти кнопку раньше.');
    if(q.shoulder)return end(true,'Есть контакт плечом. Силовой не гарантирует потерю шайбы.')
   }else{
    if(u.rush||q.shoulder)return end(false,'Получился силовой. Удерживай кнопку до отбора.');
    if(q.press&&q.steal)return end(true,'Ты достал шайбу крюком во время прессинга.')
   }
  }
  if((q.id==='length'||q.id==='clear')&&(s.shots[0]||s.stats.pass[0]))return end(false,
   q.id==='length'?'Получился бросок или пас. Удерживая бросок, нажми пас.':'Нажми бросок коротко, пока шайба за своей синей.');
  if(s.user!==u&&q.id!=='clear')return end(false,'Выполни действие выбранным игроком.');
  if(s.phase==='goal'||q.elapsed>(q.id==='save'?1.65:q.id==='contact'?4:6)){
   const retry={entry:'Войди с шайбой через синюю.',return:'Выйди за синюю и вернись после снятия сигнала.',
    length:'Уведи шайбу за центр перед выносом.',race:'Ускорься сразу и подбери шайбу.',
    save:'Нажми бросок до подбора.',clear:'Оставь стик в покое и коротко нажми бросок.',
    contact:['Обойди соперника рядом, без столкновения.','Сократи дистанцию и нажми один раз.','Заходи со стороны шайбы и держи кнопку.'][q.part]};
   end(false,retry[q.id])
  }
 }
 return {ids,begin,advance,judge}
})();
