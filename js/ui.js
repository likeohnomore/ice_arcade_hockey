// Меню, табло, обучение и показ розыгрыша через настоящие игровые команды.
'use strict';
(() => {
const { actions, audio, camera: lens, clearKeys, hooks, keys, match, playSound, state, tune, view } = Rink;
const { $ } = Rink.view;
const {hint}=Rink.bind;
hooks.smartPass=()=>!view.demonstrating&&(view.touch||Rink.bind.casual);
const levels={rookie:'Новичок',normal:'Обычный'},levelKey='led.difficulty.v1';
function setLevel(level,save=true){
 if(!Object.hasOwn(levels,level))level='normal';
 const changed=level!==state.difficulty;
 state.difficulty=level;
 for(const name of Object.keys(levels))$(name).setAttribute('aria-pressed',String(level===name));
 if(save){
  try{localStorage.setItem(levelKey,level)}catch{}
  // Не доигрываем уже намеченный силовой после смены уровня на паузе.
  if(changed&&level==='rookie')for(const s of state.men)if(s.t===1)s.challenge=null
 }
}
let storedLevel;
try{storedLevel=localStorage.getItem(levelKey)}catch{}
setLevel(storedLevel,false);
for(const name of Object.keys(levels))$(name).onclick=()=>setLevel(name);
function difficultyMenu(){
 view.screen='difficulty';
 const option=(level,info)=>[levels[level]+(level===state.difficulty?'  ✓':''),()=>{
  setLevel(level);pauseGame()
 },level===state.difficulty?'hot':'',info];
 panels('Сложность','Меняется игра синих. Счёт и время матча сохранятся.',[
  option('rookie','Больше места на флангах. Синие медленнее разгоняют контратаку.'),
  option('normal','Плотная опека, быстрые передачи и броски с ходу.'),
  ['Назад',pauseGame,'muted']
 ])
}

const modeTitle={crease:'На пятаке',boards:'Борьба у борта',shoulder:'Плечом в плечо',bank:'Отскок от борта',trio:'Трое против двоих',stop:'Точный стоп',free:'Катание',solo:'Ведение и бросок',duel:'Выход один на один',pair:'Двое против одного',get match(){return 'Матч '+state.skaterCount+'×'+state.skaterCount}};
const drillHelp={trio:'Зелёный пунктир — пас открыт. Оранжевый — риск перехвата.',free:'Пройди змейкой между конусами. Отпусти направление, чтобы скользить.',solo:'Обведи конусы и брось по воротам. Повтори атаку кнопкой ↻.',duel:'Смести вратаря в сторону и брось в открытый угол.',pair:'Вытяни защитника. Отдай пас и нажми бросок до приёма шайбы.',match:'Ты за красных  •  Атака вверх ↑'};
function clearInput(){
 if(state.p)state.p.chip=null;
 view.mouse=null;view.mouseButton=null;
 view.heldKeys.clear();clearKeys();view.buttonID=view.stickID=view.passID=null;
 view.shotGesture=null;view.rawMove=null;view.boost=view.padBoost=false;
 $('joy').classList.remove('boost');$('joy').style.cssText='';$('knob').style.transform=''
}
hooks.resetInput=clearInput;
function trialMessage(t){
 if(t.wait>0)return t.result?'Точно в круг!':t.closest<t.radius?'Проехал круг · тормози раньше':'Мимо · держи курс на центр круга';
 if(!t.fast){
  const a=lens.project(state.user),b=lens.project(t.goal);
  const i=Math.round(Math.atan2(b.sy-a.sy,b.sx-a.sx)*4/Math.PI);
  return 'Разгонись к кругу '+'→↘↓↙←↖↑↗'[(i+8)%8]
 }
 const key=view.touch?'«Стоп»':hint('brake');
 const r=Rink.dist(state.user,t.goal),v=Rink.speed(state.user);
 if(state.user.brake)return 'Держи тормоз до остановки';
 return r<=v*v/(2*tune.brake)+t.radius+v*.1?'Тормози · '+key:'Тормоз у края круга · '+key;
}

function creaseHUD(q){
 const attack=q.index===2;
 const action=view.touch?['«Блок»','«Вынос»','«Добить»'][q.index]:
  attack?hint('shoot'):Rink.bind.casual?hint('pass'):hint('hit')||hint('trick');
 const next=view.touch?'↻':hint('repeat');
 let help='Нажми '+action+(q.index?' до подбора':' на линии броска');
 if(q.started)help=q.index===0?'Встречай шайбу':keys.crease?'Команда принята':attack?'Добей шайбу':'Вынеси к борту';
 if(q.done)help=q.result+' · '+next+(attack?' сначала':' дальше');
 write($('clock'),(q.index+1)+' / 3  ·  '+q.title);
 $('status').hidden=false;write($('status'),help)
}
function boardHUD(q){
 const pass=view.touch?'«Пас»':hint('pass');
 const check=view.touch?'«Силовой»':Rink.bind.casual?pass:hint('hit')||hint('trick');
 const again=view.touch?'↻':hint('repeat');
 let help=q.defending?'Нажми '+check:'Веди вдоль борта в любую сторону';
 if(q.index===1)help='Нажми '+pass;
 if(state.pin)help=q.defending?'Сдерживай или отойди от борта':q.index===1?'Отдай пас · '+pass:'Веди вдоль борта';
 else if(q.exit==='loose'&&!state.p.holder)help='Подбери свободную шайбу';
 else if(state.p.target===q.mate)help='Пас партнёру';
 write($('clock'),(q.index+1)+' / 3  ·  '+q.title);
 $('status').hidden=false;
 write($('status'),q.result?q.result+(q.finished?' · '+again+(q.index===2?' сначала':' дальше'):''):help)
}
function shoulderHUD(d){
 const result={brush:'Скользящее касание',hold:'Соперник устоял',knock:'Шайба выбита',fall:'Сбит с ног',stick:'Шайба потеряна',miss:'Мимо'};
 const button=view.touch?'«Силовой»':Rink.bind.casual?hint('pass'):hint('hit')||hint('trick');
 const info=d.kind?result[d.kind]:d.started?'Встречай игрока с шайбой':'Нажми '+button;
 write($('clock'),(d.index+1)+' / 3  ·  '+d.title);
 $('status').hidden=false;
 write($('status'),info+(d.finished?' · '+(view.touch?'↻':hint('repeat'))+(d.index===2?' сначала':' дальше'):''))
}
function write(el,s){if(el.textContent!==s)el.textContent=s}
function showHUD(){
 if(view.screen!=='play')return;
 $('clock').classList.toggle('last',state.mode==='match'&&(state.time<=10||state.ot));
 drillHelp.match='Ты за красных  •  Атака '+(Rink.profiles.side?'вправо →':'вверх ↑');
 const touchMode=Rink.controls.touchMode();
 const drill=state.mode!=='match',trial=state.trial,pad=view.device==='pad';
 $('hud').classList.toggle('practiceHit',!!(state.checkDrill||state.boardDrill||state.creaseDrill));
 for(let id of ['scoreR','scoreB','red','blue'])$(id).hidden=state.mode==='free'&&!state.trial;
 $('again').hidden=!drill||view.demonstrating;
 write($('red'),trial?'ТОЧНО':drill?'ГОЛЫ':'МЕД');write($('blue'),trial?'ИЗ '+trial.total:drill?'БРОСКИ':'ВОЛ');
 write($('scoreR'),String(trial?trial.hits:state.score[0]));write($('scoreB'),String(trial?trial.index+1:drill?state.shots[0]:state.score[1]));
 let sec=drill?Math.floor(state.age):Math.ceil(state.time);
 if(!state.creaseDrill&&!state.checkDrill&&!state.boardDrill)write($('clock'),state.ot?'ОТ':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'));
 const hasResult=drill&&state.age<state.resultUntil&&!!state.resultText;
 $('status').hidden=(!trial&&state.age>view.showUntil&&!hasResult)||state.phase!=='live'||(state.noticeT>0&&state.mode==='match');
 if(!state.creaseDrill&&!state.checkDrill&&!state.boardDrill)write($('status'),trial?trialMessage(trial):hasResult?state.resultText:drillHelp[state.mode]);
 if(state.bank&&state.phase==='live'&&!hasResult&&(state.bank.stage!=='finish'||state.p.holder)){
  const button=view.touch?'«Проброс»':hint('pass');
  const right=state.bank.side===1;
  const arrow=Rink.profiles.side?(right?'↓':'↑'):(right?'→':'←');
  const steer=view.touch||pad?'Стик':hint(Rink.profiles.side?(right?'down':'up'):(right?'right':'left'));
  const hints={start:touchMode==='bank'?'Держи '+arrow+' и нажми '+button:steer+' '+arrow+' к борту'+(view.touch?' · появится «Проброс»':' · затем '+button),
   out:'Держи направление до подбора',back:'Подбери шайбу в круге',finish:'Теперь бросай по воротам!'};
  $('status').hidden=false;write($('status'),hints[state.bank.stage])
 }
 if(state.checkDrill)shoulderHUD(state.checkDrill);
 if(state.waiting){
  $('status').hidden=false;
  write($('status'),(hasResult?state.resultText+' · ':'')+(view.touch||Rink.bind.casual?'Начни движение или отдай пас':hint('cut')+'  ·  Пас и выход. Дождись рывка и верни шайбу'))
 }
 if(state.mode==='match'&&state.phase==='live'&&state.age<state.eventUntil){
  $('status').hidden=false;write($('status'),state.eventText)
 }
 if(drill&&state.p.rebound>0&&state.p.attackSide===0&&state.phase==='live'){
  $('status').hidden=false;write($('status'),view.touch?'Добей шайбу до подъёма вратаря!':hint('shoot')+'  ·  Добей шайбу до подъёма вратаря!')
 }
 if(state.run?.manual&&state.p.holder===state.user&&state.phase==='live'){
  $('status').hidden=false;write($('status'),hint('pass')+'  ·  Вернуть № '+state.run.runner.number)
 }
 if((keys.returnPass||keys.queue>0)&&state.p.target===state.user){
  $('status').hidden=false;write($('status'),keys.returnPass?'Пас в одно касание':'Бросок в одно касание')
 }
 if(state.mode==='match'&&touchMode==='bank'){
  $('status').hidden=false;write($('status'),(view.touch?'«Проброс»':hint('pass'))+'  ·  Себе через борт')
 }
 if(state.boardDrill)boardHUD(state.boardDrill);
 if(state.mode==='match'&&state.pin&&!state.aiOnly&&(state.user===state.pin.h||state.user===state.pin.d)){
  $('status').hidden=false;
  write($('status'),state.user===state.pin.h?'Прижим · вдоль борта или пас':'Прижим · отойди для выхода')
 }
 let title='',note='';
 if(state.noticeT>0){title=state.notice.title;note=state.notice.note}
 else if(state.phase==='ready'){
  const open=state.stageTime<=tune.faceoffWindow;
  title=keys.queue>0?'ПРИНЯТО':open?'ПАС!':keys.earlyUntil>state.age?'РАНО':'ВБРАСЫВАНИЕ';
  note=open?(Rink.profiles.side?'Выбери фланг ↑ ↓':'Выбери фланг ← →'):
   'Нажми '+(view.touch?'«Пас»':hint('pass'))+' по сигналу'
 }
 $('banner').hidden=!title;
 $('banner').classList.toggle('goal',state.phase==='goal');
 if(title&&view.lastUi!==title+note){$('banner').innerHTML=title+(note?'<small>'+note+'</small>':'');view.lastUi=title+note}
 const mine=state.p.holder===state.user,incoming=state.p.target===state.user;
 const [baseLabel,shotLabel]=Rink.controls.layouts[touchMode];
 const helpDefense=touchMode==='defend'&&Rink.defense.enabled();
 const defense=helpDefense?Rink.defense.hint():'';
 const passLabel=helpDefense?(defense==='hit'?'СИЛОВОЙ':'ОТБОР'):baseLabel;
 if($('pass').dataset.defense!==defense)$('pass').dataset.defense=defense;
 $('pass').classList.toggle('pursuit',!!keys.defense?.held);
 $('pad').classList.toggle('waiting',touchMode==='wait');
 $('pass').classList.toggle('armed',keys.crease?.team===1);
 $('main').classList.toggle('armed',keys.crease?.team===0);
 if($('pass').dataset.label!==passLabel){$('pass').dataset.label=passLabel;write($('pass'),passLabel)}
 if($('main').dataset.mode!==touchMode){
  $('main').dataset.mode=touchMode;$('main').dataset.label=shotLabel;
  $('main').innerHTML=shotLabel+(mine&&touchMode!=='relief'?'<small>держи · сила</small>':'')
 }
 $('main').classList.toggle('charge',keys.held&&mine);
 if(keys.held&&mine)$('main').style.setProperty('--power',Math.min(1,(state.age-keys.start)/tune.releaseTime)*360+'deg');
 const done=!!state.boardDrill?.finished||!!state.creaseDrill?.done;
 $('pass').hidden=done||state.creaseDrill?.index===2||state.pin?.d===state.user||!!state.checkDrill?.kind||state.mode==='duel'||!!state.bank&&touchMode!=='bank'&&touchMode!=='bankAim';
 $('main').hidden=done||!!state.creaseDrill&&state.creaseDrill.index!==2||!!state.checkDrill||!!state.bank&&touchMode!=='attack';
 $('pass').classList.toggle('bank',touchMode==='bank');
 $('deke').hidden=done||!!state.creaseDrill||!!state.pin||!!state.checkDrill||!!state.bank&&touchMode!=='attack'||Rink.bind.mobileDeke!=='button'||!mine||state.phase!=='live';
 $('deke').disabled=state.user.dekeWait>0||keys.held;
 $('keys').hidden=view.touch||view.w<620||view.demonstrating;
 if(state.p.frozen){$('status').hidden=false;write($('status'),state.mode==='match'?state.eventText:'Вратарь поймал шайбу')}
 if(state.creaseDrill)creaseHUD(state.creaseDrill);
 if(view.demonstrating){
  $('status').hidden=false;
  $('banner').hidden=true;
  const n=view.demoFrame;
  write($('status'),n<104?'1 / 3  ·  Идём по флангу, тянем защитника за собой':n<123?'2 / 3  ·  Пас на свободный фланг':n<174?'3 / 3  ·  Бросаем до приёма шайбы':state.score[0]?'Гол в одно касание!':'Бросок с ходу');
 }
 // Свободный лёд под шайбой важнее временной подсказки у табло.
 if(!$('status').hidden&&!view.demonstrating){
  const {sx,sy}=lens.project(state.mode==='free'?state.user:state.p);
  const {W,H}=view.optics;
  const covered=sy*view.h/H<112&&Math.abs(sx-W/2)*view.h/H<192;
  $('status').classList.toggle('below',covered)
 }else $('status').classList.remove('below');
 const arrows=pad?[]:['up','left','down','right'].map(a=>hint(a));
 const move=pad?'Левый стик':arrows.join(arrows.some(key=>key.length>1)?' / ':'');
 const pause=pad||hint('pause')!=='P'?hint('pause'):'Esc',repeat=hint('repeat');
 const fast=hint('run'),brake=hint('brake'),pass=hint('pass'),cut=hint('cut'),trick=hint('trick');
 const combo=['trio','pair','match','boards'].includes(state.mode);
 const field=state.mode==='free';
 const shoot=hint('shoot');
 const context=field?'':touchMode==='relief'?shoot+' · вынос':incoming?shoot+' · с ходу':mine?shoot+' · бросок':
  touchMode==='rebound'?shoot+' · добить':shoot+' · отбор';
 const ready=state.phase==='ready';
 const casual=Rink.bind.casual,slap=hint('slap'),hit=hint('hit')||trick;
 const primary=casual?passLabel.toLowerCase():mine||incoming||ready?'пас':'смена';
 const legend=[move,(pad&&casual?'Край стика':fast)+' · рывок',brake+' · стоп',
  touchMode==='bank'||touchMode==='bankAim'?pass+' · проброс':(combo||state.mode==='solo')&&touchMode!=='wait'?pass+' · '+(state.mode==='solo'?'проброс':primary):'',
  ready||touchMode==='wait'||state.bank&&touchMode!=='attack'||field?'':casual?shoot+' · '+shotLabel.toLowerCase():context,
  field||ready||state.bank&&touchMode!=='attack'?'':mine?trick+' · финт':!casual&&!incoming&&touchMode!=='rebound'?hit+' · '+(touchMode==='block'?'блок':touchMode==='clear'?'вынос':'силовой'):'',
  slap&&mine?slap+' · щелчок':'',cut&&combo&&mine?cut+' · выход':'',drill?repeat+' · повтор':'',pause+' · пауза'];
 if(state.creaseDrill){
  const q=state.creaseDrill;
  const action=(q.index===2?shoot:casual?pass:hit)+' · '+q.title.toLowerCase();
  write($('keys'),[action,repeat+' · следующий эпизод',pause+' · пауза'].join('     '))
 }else if(state.boardDrill){
  const action=state.boardDrill.defending?(casual?pass:hit)+' · силовой':pass+' · пас';
  write($('keys'),[move,action,repeat+' · следующий эпизод',pause+' · пауза'].join('     '))
 }else if(state.checkDrill){
  const shoulder=casual?pass:hit;
  write($('keys'),[move,shoulder+' · силовой',repeat+' · следующий эпизод',pause+' · пауза'].join('     '))
 }else write($('keys'),legend.filter(Boolean).join('     '));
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

function startGame(type,watch=false,skaters=3){
 view.demonstrating=watch;view.demoFrame=0;
 $('again').setAttribute('aria-label',type==='shoulder'||type==='boards'||type==='crease'?'Следующий эпизод':type==='stop'?'Повторить серию':'Повторить упражнение');
 audio.unlock();view.currentType=type;view.screen='play';clearInput();match.begin(type,false,skaters);view.showUntil=type==='match'?2.9:4.7;
 $('shade').hidden=$('home').hidden=true;$('hud').hidden=false;$('pad').hidden=!view.touch||view.demonstrating;view.lastUi='';lens.updateCam(1);showHUD()
}

function lobby(){
 audio.quiet();view.demonstrating=false;
 clearInput();view.screen='home';$('home').hidden=false;$('pad').hidden=$('hud').hidden=$('shade').hidden=true;
 match.begin('match',true);lens.updateCam(1)
}

function practices(){
 view.screen='drills';panels('Тренировка',view.touch?'Без ограничения времени. Кнопка ↻ начинает упражнение заново.':'Без ограничения времени. Нажми '+hint('repeat')+', чтобы начать заново.',[
  ['На пятаке',()=>startGame('crease'),'hot','Блок, вынос и добивание. Нажми нужную кнопку до подбора.'],
  ['Трое против двоих',()=>startGame('trio'),'',view.touch||Rink.bind.casual?'Открой фланг или верни шайбу назад':'Пас и выход под ответную передачу'],
  ['Борьба у борта',()=>startGame('boards'),'', 'Уйди вдоль борта, отдай пас и попробуй прижать соперника.'],
  ['Плечом в плечо',()=>startGame('shoulder'),'', 'Навстречу, сбоку и вдогонку. Сравни три силовых. Повтор меняет эпизод.'],
  ['Отскок от борта',()=>startGame('bank'),'', 'Направь движение к борту и нажми пас. Подбери отскок и брось. Повтор меняет фланг.'],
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
 if(!view.touch){Rink.bind.show(fromPause);return}
 const phone='<p><b>Казуал · атака '+(Rink.profiles.side?'вправо':'вверх')+'.</b> Веди пальцем слева. Золотой край стика означает рывок. Нажми «Бросок» для кистевого или удерживай для щелчка.</p>'+
  '<p><b>Умный пас.</b> Направь стик на партнёра и нажми «Пас». Если впереди свободно, движущийся партнёр получит пас на ход. Отпусти стик для автоматического выбора адресата.</p>'+
  '<p>'+drillHelp.trio+' Пока шайба в пути, смени направление для поправки или нажми бросок либо пас для игры в касание.</p>'+
  '<p><b>Проброс себе.</b> На фланге направь движение прямо к боковому борту. Как только появится ломаный пунктир, нажми пас. На телефоне кнопка сменит подпись на «Проброс». Держи направление до подбора. Отпусти стик или поверни к центру, чтобы прервать помощь. Вдоль борта и при выборе партнёра останется пас.</p>'+
  '<p><b>У борта.</b> Подставь плечо или спину сопернику, шайба уйдёт подальше от него. Прижали? Веди стик вдоль борта или отдай пас. В защите зайди со стороны центра и отведи стик от борта, чтобы отпустить соперника.</p>'+
  '<p>В защите используй синюю кнопку для отбора, красную для смены игрока. На линии броска синяя кнопка включает «Блок».</p>'+
  '<p><b>На пятаке.</b> Пока шайба летит, нажми «Добить» у чужих ворот или «Вынос» у своих. Команду выполнит первый игрок твоей команды, если он выиграет подбор. После подбора в защите можно сыграть в пас или нажать красную кнопку для выноса.</p>';
 const defense='<b>Помощь в защите</b><div class="bindOptions"><div id="mobileAssist" role="group" aria-label="Помощь в защите">'+
  '<button data-mode="on">Вкл</button><button data-mode="off">Выкл</button></div></div><p id="assistTip"></p>';
 const tips='<b>Финт с шайбой</b><div class="bindOptions"><div id="mobileDeke" role="group" aria-label="Финт с шайбой">'+
  '<button data-mode="off">Выкл</button><button data-mode="button">Кнопка</button><button data-mode="swipe">Свайп</button></div></div><p id="dekeTip"></p>';
 panels('Управление',phone+defense+tips,[['Понятно',fromPause?pauseGame:lobby,'hot']]);
 const assistButtons=$('mobileAssist').querySelectorAll('button');
 function showAssist(ok=true){
  const on=Rink.bind.mobileAssist;
  for(const el of assistButtons)el.setAttribute('aria-pressed',String((el.dataset.mode==='on')===on));
  const tip=on?'Веди стик к сопернику с шайбой. Зажми «Отбор» для сближения и одной попытки. Если шайба открыта вблизи, игрок попробует выбить её клюшкой. Загорелся «Силовой» — нажми для удара с упреждением. Чтобы прервать сближение, отпусти кнопку или отведи стик назад.':'Сам выбирай курс. В защите синяя кнопка сразу запускает силовой.';
  write($('assistTip'),tip+' Встречай с разгона. Вдогонку и по касательной соперник чаще сохраняет шайбу.'+(ok?'':' Настройка действует до закрытия страницы.'))
 }
 for(const el of assistButtons)el.onclick=()=>showAssist(Rink.bind.setMobileAssist(el.dataset.mode==='on'));
 showAssist();
 const buttons=$('mobileDeke').querySelectorAll('button');
 function update(ok=true){
  for(const el of buttons)el.setAttribute('aria-pressed',String(el.dataset.mode===Rink.bind.mobileDeke));
  write($('dekeTip'),({off:'Две основные кнопки. Свайпы выключены.',button:'С шайбой появляется кнопка «Финт». Направление задаёт стик.',
   swipe:'Быстро проведи от «Броска» поперёк движения хоккеиста. Для обычного броска просто нажми.'})[Rink.bind.mobileDeke]+(ok?'':' Настройка действует до закрытия страницы.'))
 }
 for(const el of buttons)el.onclick=()=>update(Rink.bind.setMobileDeke(el.dataset.mode));
 update()
}

function pauseGame(){
 audio.quiet();if(!view.demonstrating)clearInput();view.screen='pause';$('pad').hidden=true;
 const info=state.trial?'Точный стоп · попытка '+(state.trial.index+1)+' из '+state.trial.total:
  state.creaseDrill?'На пятаке · '+state.creaseDrill.title:
  state.boardDrill?'Борьба у борта · '+state.boardDrill.title:
  state.checkDrill?'Плечом в плечо · '+state.checkDrill.title+' · '+(state.checkDrill.index+1)+' из 3':
  modeTitle[state.mode]+(state.mode==='match'?'  ·  Броски '+state.shots[0]+' – '+state.shots[1]+'  ·  Отборы клюшкой '+state.stats.steals[0]+' – '+state.stats.steals[1]+'  ·  Силовые '+state.stats.hits[0]+' – '+state.stats.hits[1]+'  ·  Прижимы '+state.stats.pins[0]+' – '+state.stats.pins[1]:state.mode==='free'?'':'  ·  Броски '+state.shots[0]);
 panels('Пауза',info,[
  ['Продолжить',resumeGame,'hot'],['Камера · '+(Rink.profiles.side?'С трибуны':'За воротами'),()=>Rink.lensPanel.open()],
  ...(['match','trio','pair'].includes(state.mode)&&!view.demonstrating?[['Сложность · '+levels[state.difficulty],difficultyMenu]]:[]),
  ...(state.mode==='match'?[]:[['К упражнениям',()=>{lobby();practices()}],['Играть 5×5',()=>startGame('match',false,5)],['Играть 3×3',()=>startGame('match')]]),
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
 const table=[['Броски',state.shots],['Отражённые броски',state.saves],['Поймано шайб',state.stats.catches],['Точные пасы',state.stats.complete],['Броски с ходу',state.stats.one],['Добивания',state.stats.followShots],['Голы на добивании',state.stats.followGoals],['Отборы клюшкой',state.stats.steals],['Силовые',state.stats.hits],['Выбили шайбу корпусом',state.stats.dislodged],['Сбили с ног',state.stats.falls],['Прижимы у борта',state.stats.pins],['Шайба вышла из борьбы',state.stats.scrums],['Блоки',state.stats.blocks],['Из них активные',state.stats.activeBlocks],['Борьба на пятаке',state.stats.boxes],['Повторные сейвы',state.stats.secondSaves],['Выносы',state.stats.clears]].map(([k,v])=>'<div style="display:flex;justify-content:space-between;margin-top:6px"><span>'+k+'</span><b>'+v[0]+' — '+v[1]+'</b></div>').join('');
 const passes=state.stats.lead[0]+state.stats.stick[0];
 const smart=passes?'<p>Умные пасы красных · на ход '+state.stats.lead[0]+' · под крюк '+state.stats.stick[0]+'</p>':'';
 panels((state.score[0]>state.score[1]?'Победа! ':'Поражение ')+state.score.join(' : '),table+smart,[['Реванш',()=>startGame('match',false,state.skaterCount),'hot'],['В главное меню',lobby]],modeTitle.match+' · '+(state.ot?'Гол в овертайме':'Финальная сирена')+' · '+levels[state.difficulty])
};
$('playFive').onclick=()=>startGame('match',false,5);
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
 if(n===234){
  view.screen='example';clearInput();$('hud').hidden=true;
  panels('Теперь твоя очередь',view.touch?'Двигайся к воротам. При входе в зону нажми «Пас». Когда шайба пройдёт середину площадки по ширине, нажми «С ходу».':'Иди по флангу. При входе в зону нажми '+hint('pass')+', затем '+hint('shoot')+', пока шайба в пути.',[
   ['Попробовать самому',()=>startGame('pair'),'hot'],
   ['Ещё раз посмотреть',()=>startGame('pair',true)],
   ['К упражнениям',()=>{lobby();practices()}]],'Двое против одного')
 }
}

Object.assign(Rink.ui, { clearInput, write, showHUD, panels, startGame, lobby, practices, toggleSound, help, pauseGame, resumeGame, redo, teachPass });
})();
