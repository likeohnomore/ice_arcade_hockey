// Экраны и подсказки для командной тренировки. Результат считает только движок.
'use strict';
Rink.lessons=(()=>{
 const {view,state:s,school,ui,bind,camera,audio}=Rink,{plays}=school,{$}=view;
 const key='led.school.v1',list=plays.map(p=>p.id);
 const progress={};
 let saved=true,selected=0;
 try{
  const source=JSON.parse(Rink.storage.getItem(key)||'{}');
  for(const id of list)if([1,2].includes(source?.[id]))progress[id]=source[id]
 }catch{}
 const count=()=>list.filter(id=>progress[id]).length;
 const level=()=>({normal:'Обычный',rookie:'Новичок',pro:'Профи'})[s.difficulty];
 const sideLabel=side=>Rink.profiles.side?(side===1?'нижний':'верхний'):(side===1?'правый':'левый');
 const tag=i=>'Командная игра  ·  '+(i+1)+' / '+plays.length+'  ·  '+level();
 function commands(id,live=false){
  const k=bind.hint,phone=view.touch,pad=view.device==='pad';
  const pass=phone?'«Пас»':k('pass'),shot=phone?'«Бросок»':k('shoot');
  const move=phone?'Стик':pad?'Левый стик':[k('up'),k('left'),k('down'),k('right')].join(' ');
  const go=Rink.profiles.side?'вправо →':'вверх ↑';
  const one=phone?'«С ходу»':shot;
  const incoming=live&&s.p.target===s.user,passed=live&&s.lesson.passes;
  const next=live&&Rink.keys.queue>0;
  if(incoming&&next)return 'Бросок с ходу готов';
  if(incoming&&Rink.keys.returnPass)return 'Пас в касание готов';
  if(incoming&&id!=='exit'&&(id!=='five'||passed))return one+' · нажми до приёма';
  if(live&&s.user.intent?.kind==='shot')return 'Следи за шайбой';
  if(live&&s.p.shot&&id!=='rebound')return 'Следи за отскоком';
  switch(id){
   case 'exit':return passed||incoming?go+' · выйди за синюю линию':pass+' · отдай вдоль борта, затем '+go;
   case 'pair':return passed?'Бросай до приёма на следующей попытке':pass+' · затем '+one+' до приёма шайбы';
   case 'trio':return passed?shot+' · бросай в створ':pass+' · найди открытого, затем '+shot;
   case 'back':return move+' · займи центр между шайбой и воротами';
   case 'post':return move+' · прикрой дальнюю штангу от №29';
   case 'screen':return shot+' · бросай, пока №17 закрывает обзор';
   case 'rebound':return live&&Rink.keys.crease?'Добивание готово':(phone?'«Добить»':k('finish'))+' · нажми до подбора';
   case 'five':return passed>=2?shot+' · заверши атаку':pass+' · '+(incoming?'пас в касание':passed?'ещё одна передача':'две передачи')+', затем '+shot
  }
 }
 function dialog(screen,title,note,items,label,focus=0){
  view.screen=screen;
  ui.panels(title,note,items,label);
  const buttons=$('panel')._actions||$('panel').querySelectorAll('button');
  buttons[focus]?.focus({preventScroll:true});
  if(focus)buttons[focus]?.scrollIntoView({block:'nearest'})
 }
 function menu(i=0){
  if(s.lesson)ui.lobby();
  $('home').hidden=true;
  selected=i;
  const marks=plays.map(p=>'<i class="'+(progress[p.id]===2?'clean':progress[p.id]?'passed':'')+'"></i>').join('');
  const entries=plays.map(({title,id},j)=>{
   const grade=progress[id],medal=grade===2?'✓ Без подсказок':grade?'✓ Пройдено':'';
   const label='<span class="stepNumber">0'+(j+1)+'</span><span class="stepTitle">'+title+(medal?'<small>'+medal+'</small>':'')+'</span>';
   return [label,()=>card(j,1,true),grade?'won':'']
  });
  const note='<div class="courseHead"><strong>Пройдено '+count()+' из '+plays.length+'</strong><span>'+level()+'</span></div>'+
   '<div class="track" aria-hidden="true">'+marks+'</div>'+(saved?'Выбери любой эпизод. Попробуй пройти его без подсказок.':'Прогресс сохранится до закрытия страницы.');
  dialog('school','Командная игра',note,[...entries,['Назад',ui.practices,'muted']],'Тренировка  /  Команда',i)
 }
 function card(i,side,guided,focus=0){
  selected=i;
  const p=plays[i];
  const note='<div class="mission">'+p.goal+'</div>'+(guided?'<p class="command">'+commands(p.id)+'</p>':'')+
   '<span class="timing">На льду '+p.limit+' с. Отсчёт начнётся с первого действия.</span>';
  dialog('lessonCard',p.title,note,[
   ['На лёд',()=>start(i,side,guided),'hot'],
   ['Фланг · '+sideLabel(side),()=>card(i,-side,guided,1)],
   ['Подсказки · '+(guided?'вкл':'выкл'),()=>card(i,side,!guided,2)],
   ['К эпизодам',()=>menu(i),'muted']
  ],tag(i),focus)
 }
 function start(i,side,guided){
  selected=i;
  ui.clearInput();audio.unlock();
  view.screen='play';view.currentType='match';view.demonstrating=false;
  view.showUntil=0;view.lastUi='';
  school.begin(plays[i].id,side,guided);
  $('again').setAttribute('aria-label','Повторить эпизод');
  $('home').hidden=$('shade').hidden=true;$('hud').hidden=false;$('pad').hidden=!view.touch;
  camera.updateCam(1);ui.showHUD()
 }
 function hud(q){
  const i=plays.indexOf(q.play),title=['Выход','2 в 1','3 в 2','Возврат','Штанга','Заслон','Добивание','Пятёрка'][i];
  ui.write($('clock'),title+'  ·  '+Math.max(0,Math.ceil(q.play.limit-q.elapsed))+' с');
  $('status').hidden=!q.guided||q.over;
  $('banner').hidden=true;
  if(q.guided&&!q.over)ui.write($('status'),commands(q.play.id,true))
 }
 function retry(q){start(plays.indexOf(q.play),q.side,q.guided)}
 function pause(q){
  const i=plays.indexOf(q.play);
  ui.panels('Пауза',q.play.goal,[
   ['Продолжить',ui.resumeGame,'hot'],
   ['Повторить',()=>retry(q)],
   ['Другой фланг',()=>start(i,-q.side,q.guided)],
   ['Подсказки · '+(q.guided?'вкл':'выкл'),()=>{q.guided=!q.guided;if(q.guided)q.helped=true;ui.pauseGame()}],
   ['Камера',()=>Rink.lensPanel.open()],['Управление',()=>ui.help(true)],
   ['К эпизодам',()=>menu(i)],['В главное меню',ui.lobby,'muted']
  ],tag(i))
 }
 function result(q){
  const {id,title}=q.play,i=plays.indexOf(q.play),last=i===plays.length-1;
  if(q.ok){
   progress[id]=Math.max(progress[id]||0,q.helped?1:2);
   try{Rink.storage.setItem(key,JSON.stringify(progress))}catch{saved=false}
  }
  audio.quiet();ui.clearInput();$('pad').hidden=$('hud').hidden=true;
  const lead=q.ok?'Задание выполнено':'Попробуй ещё раз';
  const note='<div class="mission">'+q.note+'</div><p class="reportLine">'+
   [q.elapsed.toFixed(1).replace('.',',')+' с',q.helped?'С подсказками':'Без подсказок','Пройдено '+count()+' из '+plays.length].join(' · ')+'</p>';
  const again=['Повторить',()=>retry(q),q.ok?'':'hot'];
  const next=last?['Матч 5×5',()=>ui.startGame('match',false,5),'hot']:['Далее · '+plays[i+1].title,()=>card(i+1,q.side,q.guided),'hot'];
  dialog('report',lead,note,[
   ...(q.ok?[next,again]:[again]),
   ['Другой фланг',()=>start(i,-q.side,q.guided)],
   [q.guided?'Без подсказок':'С подсказками',()=>start(i,q.side,!q.guided)],
   ['К эпизодам',()=>menu(i),'muted']
  ],'0'+(i+1)+'  /  '+title)
 }
 function back(){
  if(view.screen==='school')ui.practices();
  else menu(selected)
 }
 return {menu,back,hud,retry,pause,result}
})();
