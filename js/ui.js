// Меню, табло, обучение и показ розыгрыша через настоящие игровые команды.
'use strict';
(() => {
const { actions, audio, camera: lens, clearKeys, hooks, keys, match, playSound, state, tune, view } = Rink;
const { $ } = Rink.view;

const modeTitle={trio:'Трое против двоих',stop:'Точный стоп',free:'Катание',solo:'Ведение и бросок',duel:'Выход один на один',pair:'Двое против одного',match:'Матч 3 на 3'};
const drillHelp={trio:'Зелёный пунктир — пас открыт. Оранжевый — есть риск перехвата.',free:'Пройди змейкой между конусами. Отпусти направление, чтобы скользить.',solo:'Обведи конусы и брось по воротам. Повтори атаку кнопкой ↻.',duel:'Смести вратаря в сторону и брось в открытый угол.',pair:'Вытяни защитника. Отдай пас и нажми бросок до приёма шайбы.',match:'Ты за красных  •  Атака вверх ↑'};
function clearInput(){
 view.mouse=null;view.mouseButton=null;
 view.heldKeys.clear();clearKeys();view.buttonID=view.stickID=view.passID=null;
 $('joy').style.cssText='';$('knob').style.transform=''
}
hooks.resetInput=clearInput;
function trialMessage(t){
 if(t.wait>0)return t.result?'Точно в круг!':t.closest<t.radius?'Проехал круг · тормози раньше':'Мимо · держи курс на центр круга';
 if(!t.fast)return 'Разгонись к кругу '+(t.index===3?'↗':t.index===4?'↖':'↑');
 const key=view.touch?'«Стоп»':view.device==='pad'?'LT':'пробел';
 const r=Rink.dist(state.user,t.goal),v=Rink.speed(state.user);
 if(state.user.brake)return 'Держи тормоз до остановки';
 return r<=v*v/(2*tune.brake)+t.radius+v*.1?'Тормози · '+key:'Тормоз у края круга · '+key;
}

function write(el,s){if(el.textContent!==s)el.textContent=s}
function showHUD(){
 if(view.screen!=='play')return;
 $('clock').classList.toggle('last',state.mode==='match'&&(state.time<=10||state.ot));
 const drill=state.mode!=='match',trial=state.trial,pad=view.device==='pad';
 for(let id of ['scoreR','scoreB','red','blue'])$(id).hidden=state.mode==='free'&&!state.trial;
 $('again').hidden=!drill||view.demonstrating;
 write($('red'),trial?'ТОЧНО':drill?'ГОЛЫ':'МЕД');write($('blue'),trial?'ИЗ '+trial.total:drill?'БРОСКИ':'ВОЛ');
 write($('scoreR'),String(trial?trial.hits:state.score[0]));write($('scoreB'),String(trial?trial.index+1:drill?state.shots[0]:state.score[1]));
 let sec=drill?Math.floor(state.age):Math.ceil(state.time);
 write($('clock'),state.ot?'ОТ':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'));
 const hasResult=drill&&state.age<state.resultUntil&&!!state.resultText;
 $('status').hidden=(!trial&&state.age>view.showUntil&&!hasResult)||state.phase!=='live'||(state.noticeT>0&&state.mode==='match');
 write($('status'),trial?trialMessage(trial):hasResult?state.resultText:drillHelp[state.mode]);
 if(state.waiting){
  $('status').hidden=false;
  write($('status'),(hasResult?state.resultText+' · ':'')+(view.touch?'Начни движение или отдай пас':(pad?'Y':'Q')+'  ·  Пас и выход. Дождись рывка и верни шайбу'))
 }
 if(state.mode==='match'&&state.phase==='live'&&state.age<state.eventUntil){
  $('status').hidden=false;write($('status'),state.eventText)
 }
 if(drill&&state.p.rebound>0&&state.p.attackSide===0&&state.phase==='live'){
  $('status').hidden=false;write($('status'),view.touch?'Добей шайбу до подъёма вратаря!':'X  ·  Добей шайбу до подъёма вратаря!')
 }
 if(state.run?.manual&&state.p.holder===state.user&&state.phase==='live'){
  $('status').hidden=false;write($('status'),(pad?'A':'Пробел')+'  ·  Верни шайбу № '+state.run.runner.number+' без направления')
 }
 if(keys.returnPass||keys.queue>0&&state.p.target===state.user){
  $('status').hidden=false;write($('status'),keys.returnPass?'Пас в одно касание':'Бросок в одно касание')
 }
 let title='',note='';
 if(state.noticeT>0){title=state.notice.title;note=state.notice.note}
 else if(state.phase==='ready'){
  title=state.stageTime>.44?'ВБРАСЫВАНИЕ':'ПАС!';
  note=state.stageTime>.44?(view.touch?'Нажми «Пас» по сигналу':pad?'Нажми A по сигналу':'Нажми пробел по сигналу'):'Выбери фланг'
 }
 $('banner').hidden=!title;
 $('banner').classList.toggle('goal',state.phase==='goal');
 if(title&&view.lastUi!==title+note){$('banner').innerHTML=title+(note?'<small>'+note+'</small>':'');view.lastUi=title+note}
 let mine=state.p.holder===state.user,incoming=state.p.target===state.user,loose=state.p.rebound>0&&state.p.attackSide===0;
 const waiting=!!state.p.frozen||incoming&&(!state.p.last||state.p.last.keeper);
 $('pad').classList.toggle('waiting',!!waiting);
 let passLabel=state.phase==='ready'?'ПАС':state.mode==='solo'?'ПРОБРОС':state.mode==='free'?'СТОП':mine?'ПАС':'СМЕНА';
 let shotLabel=state.phase==='ready'?'БРОСОК':state.mode==='free'?'РЫВОК':mine?'БРОСОК':incoming?'С ХОДУ':loose?'ДОБИТЬ':'ОТБОР';
 if(waiting){passLabel='ПАС';shotLabel='ПРИЁМ'}
 if($('pass').dataset.label!==passLabel){$('pass').dataset.label=passLabel;$('pass').innerHTML=passLabel}
 if($('main').dataset.label!==shotLabel){
  $('main').dataset.label=shotLabel;$('main').innerHTML=shotLabel+(shotLabel==='ОТБОР'?'<small>держи · хит</small>':mine?'<small>держи · сила</small>':'')
 }
 $('main').classList.toggle('charge',keys.held&&mine);
 if(keys.held&&mine)$('main').style.setProperty('--power',Math.min(1,(state.age-keys.start)/tune.releaseTime)*360+'deg');
 $('pass').hidden=state.mode==='duel';
 $('keys').hidden=view.touch||view.w<620||view.demonstrating;
 if(state.p.frozen){$('status').hidden=false;write($('status'),state.mode==='match'?state.eventText:'Вратарь поймал шайбу')}
 if(view.demonstrating){
  $('status').hidden=false;
  $('banner').hidden=true;
  const n=view.demoFrame;
  write($('status'),n<104?'1 / 3  ·  Едем вверх, тянем защитника за собой':n<123?'2 / 3  ·  Пас на свободный фланг':n<174?'3 / 3  ·  Бросаем до приёма шайбы':state.score[0]?'Гол в одно касание!':'Бросок с ходу');
 }
 const move=pad?'Левый стик':'WASD',pause=pad?'Start':'Esc',repeat=pad?'Back':'R';
 const fast=pad?'RT':'Shift',brake=pad?'LT':'Z',pass=pad?'A':'Пробел',cut=pad?'Y':'Q',trick=pad?'B':'E';
 const combo=['trio','pair','match'].includes(state.mode);
 const field=state.mode==='free';
 const context=field?'':incoming?'X · с ходу':mine?'X · бросок':'X · отбор';
 const legend=[move,fast+' · рывок',brake+' · стоп',combo?pass+' · '+(mine||incoming?'пас':'смена'):'',context,
  field?'':trick+' · '+(mine?'финт':'силовой'),combo&&mine?cut+' · выход':'',drill?repeat+' · повтор':'',pause+' · пауза'];
 write($('keys'),legend.filter(Boolean).join('     '));
}

function panels(title,blurb,options,tag=document.title){
 $('shade').hidden=false;
 const panel=$('panel');panel.classList.toggle('guide',view.screen==='help');panel.innerHTML='<div class="kicker">'+tag+'</div><h2 id="modalHead">'+title+'</h2>'+(blurb?'<div class="note">'+blurb+'</div>':'')+'<div class="list"></div>';
 const list=panel.lastChild;
 options.forEach(([text,fn,style='',hint=''])=>{
  const b=document.createElement('button');b.className='btn '+style;
  b.innerHTML='<span>'+text+(hint?'<span class="hint">'+hint+'</span>':'')+'</span><i>›</i>';b.onclick=fn;list.append(b)
 });panel.scrollTop=0
}

function startGame(type,watch=false){
 view.demonstrating=watch;view.demoFrame=0;
 $('again').setAttribute('aria-label',type==='stop'?'Повторить серию':'Повторить упражнение');
 audio.unlock();view.currentType=type;view.screen='play';clearInput();match.begin(type);view.showUntil=type==='match'?2.9:4.7;
 $('shade').hidden=$('home').hidden=true;$('hud').hidden=false;$('pad').hidden=!view.touch||view.demonstrating;view.lastUi='';lens.updateCam(1);showHUD()
}

function lobby(){
 audio.quiet();view.demonstrating=false;
 clearInput();view.screen='home';$('home').hidden=false;$('pad').hidden=$('hud').hidden=$('shade').hidden=true;
 match.begin('match',true);lens.updateCam(1)
}

function practices(){
 view.screen='drills';panels('Тренировка',view.device==='pad'?'Выбери упражнение кнопкой A. Back начинает заново.':'Без ограничения времени. Кнопка ↻ или R начинает упражнение заново.',[
  ['Трое против двоих',()=>startGame('trio'),'hot',view.touch?'Открой фланг или верни шайбу назад':'Пас и выход под ответную передачу'],
  ['Посмотреть розыгрыш',()=>startGame('pair',true),'','Замедленный показ · затем твоя попытка'],
  ['Точный стоп',()=>startGame('stop'),'','5 попыток · разгонись и остановись в круге'],
  ['Катание',()=>startGame('free'),'','Один хоккеист, без шайбы'],
  ['Ведение и бросок',()=>startGame('solo'),'','Змейка и пустые ворота'],
  ['Выход один на один',()=>startGame('duel'),'','Обмани вратаря'],
  ['Двое против одного',()=>startGame('pair'),'','Пас мимо защитника и бросок с ходу'],
  ['Назад',lobby,'muted']])
}

function toggleSound(){
 view.muted=!view.muted;
 $('sound').setAttribute('aria-pressed',String(!view.muted));
 write($('soundLabel'),view.muted?'Звук выключен':'Звук включён');
 if(view.muted)audio.quiet();else{audio.unlock();playSound('pass')}
}
function help(fromPause=false){
 view.screen='help';
 const rows=[
 ['Манёвр','WASD / стрелки','Левый стик'],
 ['Рывок / тормоз','Shift / Z','RT / LT'],
 ['Выбор угла','U / O или мышь','Правый стик'],
 ['Пас / смена','Пробел · J · ПКМ','A'],
 ['Бросок / тычок','X · K · ЛКМ','X'],
 ['Финт / силовой','E или L','B'],
 ['Пас и выход','Q','Y'],
 ['Пауза / повтор','Esc / R','Start / Back']
 ];
 const grid='<div class="bindings"><b>Действие</b><b>Клавиатура</b><b>Геймпад</b>'+rows.map(r=>r.map(v=>'<span>'+v+'</span>').join('')).join('')+'</div>';
 const pc=grid+'<p>Для игры с мышью веди хоккеиста клавишами WASD. Укажи угол ворот и нажми левую кнопку. Правая отдаёт пас в сторону курсора.</p>'+
 '<p>На геймпаде нажми любую кнопку для подключения. Выбирай пункты крестовиной, A подтверждает, B возвращает назад.</p>';
 const phone='<p>Веди пальцем слева. На краю стика включается рывок. Справа нажми «Бросок» или удерживай для щелчка. Без шайбы удержание кнопки отбора готовит силовой.</p>';
 const tips='<p><b>Атакуй вверх.</b> Короткое нажатие даёт кистевой бросок, удержание — щелчок. Пока идёт пас, нажми бросок или пас для игры в одно касание.</p>';
 panels('Управление',(view.touch?phone:pc)+tips,[['Понятно',fromPause?pauseGame:lobby,'hot']])
}

function pauseGame(){
 audio.quiet();if(!view.demonstrating)clearInput();view.screen='pause';$('pad').hidden=true;
 const info=state.trial?'Точный стоп · попытка '+(state.trial.index+1)+' из '+state.trial.total:
  modeTitle[state.mode]+(state.mode==='match'?'  ·  Броски '+state.shots[0]+' – '+state.shots[1]+'  ·  Отборы клюшкой '+state.stats.steals[0]+' – '+state.stats.steals[1]:state.mode==='free'?'':'  ·  Броски '+state.shots[0]);
 panels('Пауза',info,[
  ['Продолжить',resumeGame,'hot'],['Камера · '+(view.viewWide?'Весь лёд':'За шайбой'),()=>{view.viewWide=!view.viewWide;lens.updateCam(1);pauseGame()}],
  ...(state.mode==='match'?[]:[['К упражнениям',()=>{lobby();practices()}],['Играть 3 на 3',()=>startGame('match')]]),
  ['Управление',()=>help(true)],[$('soundLabel').textContent,()=>{toggleSound();pauseGame()}],['В главное меню',lobby,'muted']])
}

function resumeGame(){audio.unlock();if(!view.demonstrating)clearInput();view.screen='play';$('shade').hidden=true;$('pad').hidden=!view.touch||view.demonstrating;showHUD()}
hooks.finish=()=>{
 if(state.aiOnly){match.begin('match',true);return}
 clearInput();view.screen='end';$('pad').hidden=true;
 if(state.trial){
  const t=state.trial;
  const marks=t.results.map(ok=>'<span class="stop-result '+(ok?'in':'out')+'">'+(ok?'✓':'×')+'</span>').join('');
  panels('В круге '+t.hits+' из '+t.total,'<div class="series">'+marks+'</div>'+(t.hits>=4?'Попробуй тот же манёвр с шайбой.':'На высокой скорости начинай тормозить чуть раньше.'),[
   ['Ещё пять попыток',()=>startGame('stop'),'hot'],['Ведение и бросок',()=>startGame('solo')],
   ['К упражнениям',()=>{lobby();practices()}],['В главное меню',lobby,'muted']],'Точный стоп');
  return
 }
 const table=[['Броски',state.shots],['Отражённые броски',state.saves],['Поймано шайб',state.stats.catches],['Точные пасы',state.stats.complete],['Броски с ходу',state.stats.one],['Добивания',state.stats.followShots],['Отборы клюшкой',state.stats.steals],['Силовые',state.stats.hits],['Блоки',state.stats.blocks]].map(([k,v])=>'<div style="display:flex;justify-content:space-between;margin-top:6px"><span>'+k+'</span><b>'+v[0]+' — '+v[1]+'</b></div>').join('');
 panels((state.score[0]>state.score[1]?'Победа! ':'Поражение ')+state.score.join(' : '),table,[['Реванш',()=>startGame('match'),'hot'],['В главное меню',lobby]],state.ot?'Гол в овертайме':'Финальная сирена')
};
$('play').onclick=()=>startGame('match');$('practice').onclick=practices;
$('help').onclick=()=>help();$('sound').onclick=toggleSound;$('pause').onclick=pauseGame;
function redo(){
 if(view.screen!=='play'||state.mode==='match')return;
 if(view.demonstrating)return startGame('pair');
 if(state.trial)return startGame('stop');
 state.resultUntil=0;view.showUntil=0;state.age=0;state.marks=[];clearInput();match.resetRound();lens.updateCam(1)
}
$('again').onclick=redo;
function teachPass(){
 const n=view.demoFrame++;
 keys.y=n<117?-1:0;keys.x=0;
 if(n===104)actions.passKey();
 if(n===123){actions.actionDown();actions.actionUp()}
 if(n===218){
  view.screen='example';clearInput();$('hud').hidden=true;
  panels('Теперь твоя очередь',view.touch?'Веди стик вверх. Перед синей линией нажми «Пас». Когда шайба пройдёт середину площадки по ширине, нажми «С ходу».':view.device==='pad'?'Веди левый стик вверх. Перед синей линией нажми A, затем X, пока шайба в пути.':'Едь вверх по левому флангу. Чуть не доезжая до синей линии, нажми пробел. Отпусти стрелку. Когда шайба пройдёт середину площадки по ширине, нажми X.',[
   ['Попробовать самому',()=>startGame('pair'),'hot'],
   ['Ещё раз посмотреть',()=>startGame('pair',true)],
   ['К упражнениям',()=>{lobby();practices()}]],'Двое против одного')
 }
}

Object.assign(Rink.ui, { clearInput, write, showHUD, panels, startGame, lobby, practices, toggleSound, help, pauseGame, resumeGame, redo, teachPass });
})();
