// Карточки используют текущий профиль. Просмотр из паузы не перезапускает матч.
'use strict';
Rink.ruleSchool=(()=>{
 const {view:v,ui,rulePanel:rules,official:o,state:s,ruleDrills:drills,bind,profiles:P}=Rink,{$}=v;
 const key='led.ruleSchool.v1',groups=Object.keys(o.profiles);
 let profile,count=5,side=1,selected='entry',previous,progress={},saved=true;
 try{
  const raw=JSON.parse(Rink.storage.getItem(key)||'{}');
  for(const name of groups)progress[name]=drills.ids.filter(id=>Array.isArray(raw?.[name])&&raw[name].includes(id))
 }catch{}
 const completed=()=>progress[profile]??=[];
 const list=()=>drills.ids.filter(id=>id!=='race'||profile!=='simple');
 const label=()=>o.profiles[profile]+'  ·  '+count+'×'+count;
 const cards={
  entry:{title:'Синяя линия',ref:83,goal:'Проведи шайбу в зону первым.',cue:'Смотри на оба конька партнёра.',
   pair:['При входе шайбы №17 уже за синей обоими коньками.','В тот же момент задний конёк №17 ещё на синей.'],
   why:['Партнёр вошёл раньше шайбы. Вбрасывание в средней зоне.','Конёк на линии. Атака продолжается.']},
  return:{title:'Отложенный офсайд',ref:83,goal:'Выйди из зоны и войди снова после снятия сигнала.',cue:'За синей не должно остаться ни одного красного.',
   pair:['После заброса оба нападающих вышли за синюю. Теперь один вернулся к шайбе.','Последний нападающий коснулся шайбы до выхода за синюю.'],
   why:['Вся команда вышла. Судья снял сигнал.','Раннее касание прервало атаку. При забросе от центра вбрасывание у синей.'],reverse:true},
  length:{title:'Длинный вынос',ref:81,goal:'Пройди центр и вынеси шайбу вперёд.',cue:'Важна точка выпуска. Вынос идёт мимо ворот без касаний, защита успевает первой.',
   pair:['Красные выпустили шайбу со своей половины.','Та же траектория, но шайба при выпуске уже за центром.'],
   why:['Проброс. Вбрасывание вернётся к воротам красных.','Выпуск за красной линией. Проброса нет.']},
  race:{title:'Гонка за шайбой',ref:81,goal:'Догони вынос и подбери шайбу у ворот.',cue:'При гибридном пробросе судья сравнивает время подхода к шайбе.',
   pair:['Защитник и нападающий успевают к шайбе одновременно. Касаний нет, шайба проходит мимо ворот.','Нападающий успевает к той же шайбе первым.'],
   why:['При равном времени преимущество у защиты. Проброс, точка у своих ворот.','Нападающий быстрее. Проброс отменён.']},
  save:{title:'Отскок или фиксация',ref:67,goal:'Подготовь добивание до подбора.',cue:'Смотри, осталась ли шайба свободной после сейва.',
   pair:['Шайба отскочила от щитка на пятак.','Вратарь прижал её под давлением соперника.'],
   why:['Шайба свободна. Её можно добивать.','Эпизод завершён. Вбрасывание у ворот вратаря.'],reverse:true},
  clear:{title:'Быстрый вынос',ref:81,goal:'Вынеси шайбу на фланг под касание партнёра.',cue:'Вынос со своей половины мимо ворот. Защита успевает первой.',
   pair:['До линии ворот шайба коснулась только борта.','В средней зоне шайба коснулась ещё и клюшки партнёра.'],
   why:['Отскок от борта не снимает проброс. Точка у своих ворот.','Касание игрока отменило проброс. Игра продолжается.']},
  contact:{title:'Плечо или клюшка',goal:'Сравни три действия из одной позиции.',cue:'Одна кнопка, два действия. Смотри на длительность нажатия.',
   pair:['Надо встретить соперника плечом. Как нажать кнопку силового?','Надо вести соперника и выбить шайбу клюшкой. Как нажать ту же кнопку?'],
   why:['Короткое нажатие даёт одну попытку. Соперник может увернуться.','Через 0,18 с включится прессинг. Отпускание завершит его без удара.']}
 };
 function panel(screen,title,text,options,tag,back,index=0){
  previous=back;v.screen=screen;ui.panels(title,text,options,tag);
  const el=($('panel')._actions||$('panel').querySelectorAll('button'))[index];el?.focus?.({preventScroll:true});
  if(index)el?.scrollIntoView?.({block:'nearest'})
 }
 function back(){previous?.()}
 function exit(){ui.lobby();ui.practices()}
 function menu(){
  profile=rules.selected.rulesetId;count=5;side=1;selected='entry';catalog()
 }
 function catalog(){
  const ids=list(),done=completed();
  const opts=ids.map((id,i)=>[(done.includes(id)?'✓ ':String(i+1).padStart(2,'0')+'  ')+cards[id].title,()=>{selected=id;quiz(id,0)},done.includes(id)?'passed':'']);
  opts.push(['Правила · '+o.profiles[profile],()=>{
   profile=groups[(groups.indexOf(profile)+1)%groups.length];count=5;selected='entry';catalog()
  }]);
  if(profile==='simple')opts.push(['Формат · '+count+'×'+count,()=>{count=count===5?3:5;catalog()}]);
  opts.push(['К тренировкам',exit,'muted']);
  panel('ruleSchool','Школа правил','<div class="ruleProgress"><span style="width:'+100*done.length/ids.length+'%"></span></div>'+
   'Пройдено '+done.length+' из '+ids.length+' · два решения и выход на лёд.'+
   (profile==='simple'?'<br>Проброс по линии. Гонка доступна в КХЛ и NHL.':'')+
   (saved?'':'<br>Прогресс доступен до закрытия страницы.'),opts,label(),exit,Math.max(0,ids.indexOf(selected)))
 }
 // Схема ориентирована по ходу атаки слева направо независимо от ракурса матча.
 function diagram(id,b){
  const pl=(x,y,blue=false)=>'<circle cx="'+x+'" cy="'+y+'" r="7" stroke="white" stroke-width="2" fill="'+(blue?'#1562a6':'#d73534')+'"/>';
  const arrow=(x,y,X,Y)=>'<path d="M'+x+' '+y+' L'+X+' '+Y+'" fill="none" stroke="#146c69" stroke-width="2.4" stroke-dasharray="4 3" marker-end="url(#tip)"/>';
  const puck=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="3.8" stroke="white" fill="#081a2b"/>';
  const bar=(x,y)=>'<path stroke="#d64938" stroke-width="3" d="M'+x+' '+y+'h8v18h-8"/>';
  const zone=id==='entry'||id==='return'?198:159;
  const start=b?174:141;
  const play={
   entry:pl(184,69)+pl(b?201:224,37)+puck(204,69)+arrow(208,69,248,69),
   return:pl(167,71)+pl(b?230:186,38)+arrow(228,47,181,47)+puck(243,38),
   length:pl(start-10,32)+arrow(start+6,32,292,32)+puck(start,32),
   race:pl(b?239:223,33)+pl(223,60,true)+arrow(247,39,281,43)+puck(259,39),
   save:pl(245,60)+pl(278,54,true)+(b?puck(273,54):arrow(270,61,253,78)+puck(250,79)),
   clear:pl(75,48)+arrow(92,40,152,9)+arrow(156,9,293,39)+pl(200,b?20:61)+puck(210,21),
   contact:pl(127,55)+pl(188,55,true)+puck(177,64)+arrow(139,55,168,55)
  }[id];
  return '<svg class="ruleSketch" viewBox="0 0 320 110" aria-hidden="true"><defs><marker id="tip" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5 0 5Z" fill="#146c69"/></marker></defs>'+
   '<rect x="3" y="4" width="314" height="102" rx="33" fill="#eaf7ff" stroke="#9fbacc" stroke-width="2"/>'+
   '<path d="M122 5V105M198 5V105" stroke="#639bd1" stroke-width="4"/><path d="M159 5V105M35 5V105M285 5V105" stroke="#eca8aa" stroke-width="2"/>'+
   '<circle cx="159" cy="55" r="20" fill="none" stroke="#9ebed8"/>'+bar(286,46)+
   (!b&&['entry','return','length'].includes(id)?'<path d="M'+zone+' 6v98" stroke="#ef9b22" stroke-width="5"/>':'')+play+'</svg>'
 }
 function quiz(id,b){
  const c=cards[id],contact=id==='contact';
  const options=contact?['Коротко нажать','Удерживать']:['Свисток','Игра продолжается'];
  const right=c.reverse?1-b:b;
  const go=()=>quiz(id,b);
  function answer(i){
   const ok=i===right;
   panel('ruleSchool',ok?'Верно':'Разберём момент',diagram(id,b)+'<b>'+options[right]+'.</b> '+c.why[b],
    [[ok?b?'К заданию':'Второй момент':'Повторить момент',ok?b?()=>brief(id):()=>quiz(id,1):go,'hot'],['К урокам',catalog,'muted']],label(),catalog)
  }
  panel('ruleSchool',c.title,diagram(id,b)+'<div class="ruleQuestion">'+c.pair[b]+'</div>'+(b?'':'<div class="ruleCue">'+c.cue+'</div>'),
   [[options[0],()=>answer(0)],[options[1],()=>answer(1)],['К урокам',catalog,'muted']],
   label()+'  ·  '+(b?'2':'1')+' / 2'+(c.ref&&profile==='nhl'?'  ·  §'+c.ref:''),catalog)
 }
 function command(id,part=0,out=false){
  const key=bind.hint,phone=v.touch;
  const attack=P.side?'вправо →':'вверх ↑',back=P.side?'влево ←':'вниз ↓';
  const shoot=phone?'«Бросок»':key('shoot'),pass=phone?'«Пас»':key('pass');
  const hit=phone?'синюю кнопку':bind.casual?pass:key('hit')||key('trick')||key('slap');
  const text={
   entry:'Веди шайбу '+attack+' через синюю',
   return:out?'Сигнал снят · возвращайся '+attack:'Сначала выйди за синюю '+back,
   length:'Веди '+attack+' за центр, держи '+shoot+' и нажми '+(phone?'«Вынос»':pass),
   race:'Рывок '+attack+' · подбери шайбу у ворот',
   save:'Нажми '+(phone?'«Добить»':shoot)+' до приёма шайбы',
   clear:'Без движения коротко нажми '+(phone?'«Вынос»':shoot),
   contact:['Проедь вплотную сбоку без кнопок','Коротко нажми '+hit,'Удерживай '+hit+' до отбора'][part]
  };
  return text[id]
 }
 function brief(id,part=0){
  const c=cards[id],edge=P.side?(side>0?'нижний':'верхний'):(side>0?'правый':'левый');
  const step=id==='contact'?'  ·  '+(part+1)+' / 3':'';
  const note='<div class="ruleQuestion">'+c.goal+'</div><div class="ruleCue">'+command(id,part)+'</div>'+
   (id==='contact'&&part===2&&v.touch&&!bind.mobileAssist?'Самостоятельно подведи игрока к шайбе.':'');
  panel('ruleSchool',c.title,note,[
   ['На лёд',()=>start(id,part),'hot'],['Фланг · '+edge,()=>{side=-side;brief(id,part)}],
   ['К урокам',catalog,'muted']],label()+step,catalog)
 }
 function start(id,part){
  ui.clearInput();Rink.audio.unlock();
  v.screen='play';v.currentType='match';v.demonstrating=false;v.showUntil=0;v.lastUi='';
  drills.begin(id,profile,side,part,count);
  $('again').setAttribute('aria-label','Повторить задание');
  $('home').hidden=$('shade').hidden=true;$('hud').hidden=false;$('pad').hidden=!v.touch;
  Rink.camera.updateCam(1);ui.showHUD()
 }
 function retry(q){start(q.id,q.part)}
 function pause(q){
  ui.panels('Пауза',command(q.id,q.part,q.out),[
   ['Продолжить',ui.resumeGame,'hot'],['Повторить',()=>retry(q)],['К урокам',catalog],['К тренировкам',exit,'muted']
  ],cards[q.id].title)
 }
 function hud(q){
  $('clock').dataset.period='';ui.write($('clock'),q.id==='contact'?(q.part+1)+' / 3':'УРОК');
  for(const id of ['scoreR','red','scoreB','blue','banner','keys'])$(id).hidden=true;
  const status=$('status');status.hidden=false;
  ui.write(status,q.press?'Прессинг · продолжай удерживать':command(q.id,q.part,q.out));
  const p=Rink.camera.project(s.p);
  status.classList.toggle('below',p.sy*v.h/v.optics.H<114)
 }
 function result(q){
  const {id,part}=q,more=id==='contact'&&part<2;
  ui.clearInput();Rink.audio.quiet();$('hud').hidden=$('pad').hidden=true;
  if(q.ok&&!more&&!completed().includes(id)){
   completed().push(id);
   try{Rink.storage.setItem(key,JSON.stringify(progress))}catch{saved=false}
  }
  const opts=[];
  if(q.ok&&more)opts.push([part?'К прессингу':'К силовому',()=>brief(id,part+1),'hot']);
  else if(q.ok){
   const next=list().find(k=>!completed().includes(k));
   opts.push([next?'Следующий урок':'К результатам',()=>{if(next){selected=next;quiz(next,0)}else catalog()},'hot'])
  }
  opts.push(['Повторить',()=>retry(q),q.ok?'':'hot'],['Другой фланг',()=>{side=-side;retry(q)}],['К урокам',catalog,'muted']);
  const spot=s.rules.last;
  panel('ruleSchool',q.ok?more?'Получилось':'Урок пройден':'Ещё попытка',q.note+
   (spot?'<div class="ruleCue">Вбрасывание · '+rules.point(spot.index)+'</div>':'')+
   (q.ok?'':'<div class="ruleCue">'+command(id,part)+'</div>'),opts,cards[id].title+'  ·  '+label(),catalog)
 }
 function last(){
  const r=s.rules,q=r.last,card=rules.guide[q?.reason];
  const title=q?rules.caption(q):'Свистков пока нет';
  const note=q?'<div class="ruleQuestion">'+([q.detail,q.injury].filter(Boolean).join('<br>')||'Время периода истекло')+'</div>'+
   (q.reason==='period'?(q.ot?'Далее · овертайм '+(q.ot+1):'Далее · '+(q.period+1)+'-й период'):q.reason==='penaltyShot'?'Одна попытка':'Вбрасывание · '+rules.point(q.index))+
   '<div class="ruleCue">'+rules.advice(q)+'</div>'+(card?card[1]:''):
   'После остановки здесь появятся причина, место вбрасывания и совет по следующему розыгрышу.';
  panel('ruleCall',title,note,[['Продолжить матч',ui.resumeGame,'hot'],['Сравнить правила',compare],['К паузе',ui.pauseGame,'muted']],
   'Последняя остановка  /  '+o.profiles[r.rulesetId]+'  ·  '+s.skaterCount+'×'+s.skaterCount,ui.pauseGame)
 }
 function compare(){
  const note='<div class="ruleCard"><b>Во всех профилях</b>Партнёры ждут шайбу у синей. После отскока можно добивать, после фиксации под давлением будет вбрасывание.</div>'+
   '<div class="ruleCard"><b>Упрощённые · 3×3 или 5×5</b>Проброс по линии. В тройках при удалении добавляем полевого сопернику. Выброс за стекло без штрафа.</div>'+
   '<div class="ruleCard"><b>КХЛ и NHL · 5×5</b>В игре оба профиля учитывают гонку к шайбе. В меньшинстве можно выбрасывать шайбу без проброса. Прямой вылет из своей зоны за стекло даёт малый штраф.</div>';
  panel('ruleCompare','Сравнить правила',note,[['К решению судьи',last,'hot'],['К паузе',ui.pauseGame,'muted']],
   'В матче остаются · '+o.profiles[s.rules.rulesetId],last)
 }
 return {menu,catalog,back,last,compare,quiz,brief,start,result,retry,pause,hud,completed,cards}
})();
