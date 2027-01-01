// Меню, табло, обучение и показ розыгрыша через настоящие игровые команды.
'use strict';
(() => {
const { actions, audio, camera: lens, clearKeys, hooks, keys, match, playSound, state, tune, view } = Rink;
const { $ } = Rink.view;
const {hint}=Rink.bind;
hooks.smartPass=()=>!view.demonstrating&&(view.touch||Rink.bind.casual);
const levels={rookie:'Новичок',normal:'Обычный',pro:'Профи'},levelKey='led.difficulty.v1';
const levelHints={
 rookie:'Соперники оставляют больше времени на пас и позднее включаются в отбор.',
 normal:'У обеих команд одинаковые условия для опеки, отбора и контратак.',
 pro:'Соперники раньше встречают, ищут поперечный пас и чаще бросают в касание.'
};
const styleKey='led.team.red.v1';
const plans={
 balance:['Баланс','Один партнёр идёт вперёд, другой страхует.','Меньше давления у чужих ворот.'],
 press:['Прессинг','Партнёры встречают выше и идут на пятак.','За спиной остаётся свободный лёд.'],
 control:['Контроль','Партнёры ближе для короткого паса и возврата шайбы.','Соперник успевает вернуться.'],
 counter:['Контратака','Оборона садится глубже. После отбора крайний ускоряется под длинный пас.','Меньше вариантов рядом.']
};
function readPreference(key,options,alt){
 try{
  const v=Rink.storage.getItem(key);
  if(Object.hasOwn(options,v))return v
 }catch{}
 return alt
}
function remember(key,value){
 try{Rink.storage.setItem(key,value);return true}catch{return false}
}
let temporaryPlan=false,temporaryLevel=false,temporaryPace=false,temporaryGraphics=false;
const paces={
 slow:{name:'Разминка',rate:.5,hint:'Больше времени на прицеливание и освоение финтов.'},
 regular:{name:'Классика',rate:.75,hint:'Баланс динамики и времени на решение.'},
 turbo:{name:'Турбо',rate:1,hint:'Максимальный темп. На реакцию остаётся меньше времени.'}
};
const paceKey='led.pace.v1';
let pacePaused=false;
function refreshMenu(r=Rink.rulePanel?.selected){
 if(!r)return;
 const name=paces[view.pace]?.name||paces.regular.name;
 const level=levels[state.difficulty]||levels.normal;
 const duration=r.periods+' × '+r.length+' мин';
 $('qDuration').textContent=duration;
 $('qLevel').textContent=level;
 $('qPace').textContent=name;
 $('quickC').setAttribute('aria-label','Быстрые настройки · '+[duration,level,name].join(' · '));
 $('ruleName').textContent=[duration,level,name].join(' · ');
 $('camName').textContent=Rink.profiles.side?'С трибуны':'За воротами';
 $('qualityName').textContent=Rink.quality.names[Rink.quality.choice];
 $('airName').textContent=Rink.broadcast?airName():'';
 $('pace').hidden=!(Rink.main.session?.legacy||Rink.main.perf||Rink.main.deviceTest)
}
function setPace(id,save=true){
 if(!Object.hasOwn(paces,id))id='regular';
 const p=paces[id];
 view.pace=id;view.playRate=p.rate;
 $('paceName').textContent=p.name;refreshMenu();
 if(save){temporaryPace=!remember(paceKey,id);preferenceHint()}
}
function closePace(){
 if(pacePaused){pauseGame();$('panel').querySelector?.('.pausePace')?.focus?.()}
 else{view.screen='home';$('shade').hidden=true;$('home').hidden=false;$('pace').focus?.()}
}
function frameNote(){
 if(!pacePaused||state.mode!=='match'||state.lesson||state.ruleDrill||state.draw?.practice)return '';
 const q=Rink.main.frameStats?.();
 if(!q||q.ms<999)return '';
 const num=v=>v.toFixed(1).replace('.',',');
 return '<div class="frameNote"><b>За '+num(q.ms/1000)+' с игры · '+Math.round(q.fps)+' кадр/с</b>'+
  '<br>Без шага физики · '+q.zero+' из '+q.frames+' кадров'+
  '<br>95% интервалов до '+num(q.p95)+' мс · 99% до '+num(q.p99)+' мс'+
  '<small>Графика · '+quality.label+' · '+view.can.width+'×'+view.can.height+'<br>Модели · '+Rink.renderer.label+(Rink.stadium?' · '+Rink.stadium.label:'')+'<br>Трибуны · '+crowd.names[crowd.choice]+(crowd.choice==='auto'?' · '+crowd.names[crowd.mode()]:'')+'<br>'+finishes[quality.economy?'clean':Rink.scene.finish]+'<br>Интерполяция движения включена.</small></div>'
}
function paceMenu(){
 if(view.screen!=='pace')pacePaused=view.screen==='pause';
 view.screen='pace';$('home').hidden=true;
 panels('Темп игры','Меняется скорость хоккеистов и шайбы. Время нажатий и длина периода сохраняются.'+frameNote()+(Rink.main.session?.note()||''),[
  ...(Rink.main.session?.options(paceMenu)||[]),
  ...(pacePaused&&Rink.main.perf?Rink.main.perf.options():[]),
  ...Object.entries(paces).map(([id,p])=>[p.name+(id===view.pace?'  ✓':''),
   ()=>{setPace(id);closePace()},id===view.pace?'activeLevel':'',p.hint]),
  ['Назад',closePace,'muted']
 ]);
 $('panel').querySelector?.(Rink.main.session?'.sessionSave,.sessionStart,.activeLevel':'.activeLevel')?.focus?.()
}
setPace(readPreference(paceKey,paces,'regular'),false);
$('pace').onclick=paceMenu;
const capKey='led.drawcap.v1';
const quality=Rink.quality,graphicsKey='led.graphics.v1';
// Прямая ссылка для парных замеров. Она не записывает выбор в профиль.
const params=globalThis.location?.search?new URLSearchParams(location.search):null;
const requested=params?.get('quality');
const iceKey='led.iceDetail.v1';
const finishes={full:'Лёд со следами',clean:'Чистый лёд',fast:'Быстрые следы',tracks:'Только следы коньков',scratches:'Только царапины'};
const iceLink=params?.get('ice');
Rink.scene.setFinish(Object.hasOwn(finishes,iceLink)?iceLink:readPreference(iceKey,finishes,'full'));
const testMode=globalThis.location?.hash==='#perf'&&['120','60','full','auto'].includes(requested);
const quickProfile=['120','60'].includes(requested);
quality.set(quickProfile||testMode?requested:readPreference(graphicsKey,quality.names,'auto'));
let graphicsPaused=false,crowdOpen=false,presentationOpen=false,scenesOpen=false,extraOpen=false;
function airName(){const a=Rink.broadcast;return a.names[a.profile()]||'Пользовательская'}
function presentationMenu(focus){
 if(!presentationOpen)graphicsPaused=view.screen==='pause';
 presentationOpen=true;view.screen='graphics';$('home').hidden=true;
 const air=Rink.broadcast;
 const tips={arcade:'Короткие паузы, без повторов и шоу.',standard:'Один повтор гола и статистика в перерыве.',tv:'Серия ракурсов, шоу и церемонии Кубка.'};
 const choices=[['intro','Выход команд','Перед матчами Кубка.'],['dance','Группа поддержки','В перерывах быстрого матча и после побед в Кубке.'],['lights','Световое шоу','Прожекторы во время церемоний.'],['award','Награждение в Кубке','Вручение трофея и круг почёта.']];
 function update(id,changes,sel){
  temporaryGraphics=!air.configure(id,changes);preferenceHint();refreshMenu();presentationMenu(sel)
 }
 const modes=['Выкл','Один','Серия'];
 panels('Трансляция','Стиль · '+airName()+(view.reduce?' · Системное ограничение анимации. Автоматические сцены отключены.':'')+
  (temporaryGraphics?' Изменения действуют до закрытия страницы.':'')+
  '<div class="ruleTitle">Повторы голов</div><div class="ruleRow" role="group" aria-label="Повторы голов">'+modes.map((m,i)=>'<button data-repeat="'+i+'" aria-pressed="'+(air.number()===i)+'">'+m+'</button>').join('')+'</div><div class="ruleTitle">Готовые стили</div>',[
  ...Object.entries(air.names).map(([id,name])=>[name+(air.profile()===id?'  ✓':''),()=>update(id,{},'.air-'+id),'airMode air-'+id+(air.profile()===id?' activeLevel':''),tips[id]]),
  ...choices.map(([id,label,hint])=>[label+' · '+(air[id]?'Вкл':'Выкл'),()=>update(null,{[id]:!air[id]},'.scene-'+id),'scene-'+id,hint]),
  ['Посмотреть сцены',previewMenu,'airTryList','Выход, финал, награждение и ледовое шоу.'],
  ['Назад',closeGraphics,'muted']
 ],'Лёд  /  Трансляция');
 for(const b of $('panel').querySelectorAll('[data-repeat]'))b.onclick=()=>update(null,{replays:+b.dataset.repeat},'[data-repeat="'+b.dataset.repeat+'"]');
 $('panel').querySelector?.(focus||'[data-repeat][aria-pressed=true]')?.focus?.()
}
function previewMenu(){
 scenesOpen=true;
 const air=Rink.broadcast;
 panels('Посмотреть сцены','Просмотр не меняет настройки.',[
  ['Выход команд',()=>air.preview(8),'airTryCup','Четвертьфинал · 8 секунд.'],
  ['Финал Кубка',()=>air.preview(2),'airTryFinal','Церемония перед финалом · 13 секунд.'],
  ['Победа в Кубке',()=>air.celebrate(2),'airTryWin','Шоу чемпионов, вручение трофея и круг почёта.'],
  ['Ледовое шоу',()=>air.preview(),'airTry','Группа поддержки хозяев · 24 секунды.'],
  ['Назад',closeGraphics,'muted']
 ],'Лёд  /  Трансляция');
 $('panel').querySelector?.('.airTryCup')?.focus?.()
}
$('airMenu').onclick=()=>presentationMenu();
let iceOpen=false;
function iceMenu(){
 iceOpen=true;
 panels('Вид льда','На экономной графике лёд всегда чистый. На остальных режимах меняется только поверхность.',[
  ...Object.entries(finishes).map(([id,label])=>[label,()=>{
   Rink.scene.setFinish(id);temporaryGraphics=!remember(iceKey,id);preferenceHint();closeGraphics()
  },'ice-'+id+(Rink.scene.finish===id?' activeLevel':''),Rink.scene.finish===id?'✓':'']),
  ['Назад',closeGraphics,'muted']
 ],'Лёд  /  Графика');
 $('panel').querySelector?.('.activeLevel')?.focus?.({preventScroll:true})
}
function extraGraphics(){
 extraOpen=true;
 const eco=quality.choice==='60';
 panels('Дополнительно',eco?'Экономный профиль уже ограничен до 60 кадров/с.':'Частота отрисовки не меняет темп игры.',[
  ...(!Rink.main.deviceTest&&!Rink.main.perf?[['Вид льда',iceMenu,'iceEntry',finishes[eco?'clean':Rink.scene.finish]]]:[]),
  ...(!eco&&!Rink.main.deviceTest&&!Rink.main.perf?[
   ['Лимит 60 кадров/с · '+(quality.capped?'Вкл':'Выкл'),()=>{
    quality.setCap(!quality.capped);temporaryGraphics=!remember(capKey,quality.capped?'on':'off');
    preferenceHint();extraGraphics()
   },'limitB','Для записи экрана.']]:[]),
  ...(!Rink.main.deviceTest&&!Rink.main.perf&&Rink.renderer.enabled&&Rink.renderer.id==='webgl2'&&!Rink.renderer.rigError?[
   ['3D · '+(Rink.renderer.preferRig?'GPU':'JS'),()=>{Rink.renderer.setRig(!Rink.renderer.preferRig);extraGraphics();$('panel').querySelector('.rigMode')?.focus()},'rigMode','GPU ↔ JS']
  ]:[]),
  ...(Rink.main.session?.legacy||Rink.main.perf?[['Модели · '+Rink.renderer.label,()=>{Rink.renderer.toggle();extraGraphics()},'modelMode','Временное переключение отрисовки для диагностики.']]:[]),
  ['Назад',closeGraphics,'muted']
 ],'Лёд  /  Графика');
 $('panel').querySelector?.('button')?.focus?.()
}
const crowdKey='led.crowd.v1',crowd=Rink.crowd;
crowd.set(readPreference(crowdKey,crowd.names,null));
function crowdMenu(){
 crowdOpen=true;
 const tips={
  auto:'При просадках сначала останавливает анимацию, затем убирает зрителей.',
  dynamic:'Болельщики поднимают руки и шарфы после голов и сейвов.',
  static:'Трибуны в цветах клубов без движения.',
  scenes:'Зрители появляются после свистка, гола и финальной сирены.',
  off:'Прежний вид арены. Минимальная нагрузка.'
 };
 panels('Трибуны','Выбор не меняет детализацию льда и хоккеистов.'+(view.reduce?' Анимация зрителей отключена системой.':''),[
  ...Object.entries(crowd.names).map(([id,name])=>[name+(crowd.choice===id?'  ✓':''),
   ()=>{crowd.set(id);temporaryGraphics=!remember(crowdKey,id);preferenceHint();closeGraphics()},
   'crowdMode crowd-'+id+(crowd.choice===id?' activeLevel':''),tips[id]]),
  ['Назад',closeGraphics,'muted']
 ]);
 $('panel').querySelectorAll?.('.crowdMode')?.forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('activeLevel'))));
 $('panel').querySelector?.('.activeLevel')?.focus?.()
}
if(!quickProfile&&!testMode&&!Rink.main.deviceTest&&!Rink.main.perf)
 quality.setCap(readPreference(capKey,{'on':1,'off':1},'off')==='on');
function closeGraphics(){
 if(iceOpen){iceOpen=false;extraGraphics();$('panel').querySelector?.('.iceEntry')?.focus?.();return}
 if(scenesOpen){scenesOpen=false;presentationMenu('.airTryList');return}
 if(extraOpen){extraOpen=false;graphicsMenu();$('panel').querySelector?.('.extraEntry')?.focus?.();return}
 if(presentationOpen){
  presentationOpen=false;refreshMenu();
  if(graphicsPaused){pauseGame();$('panel').querySelector?.('.pauseAir')?.focus?.()}
  else{view.screen='home';$('shade').hidden=true;$('home').hidden=false;$('airMenu').focus?.()}
  return
 }
 refreshMenu();
 if(crowdOpen){
  crowdOpen=false;graphicsMenu();$('panel').querySelector?.('.crowdEntry')?.focus?.();return
 }
 if(graphicsPaused){pauseGame();$('panel').querySelector?.('.pauseGraphics')?.focus?.()}
 else{view.screen='home';$('shade').hidden=true;$('home').hidden=false;$('graphics').focus?.()}
}
function graphicsMenu(){
 if(view.screen!=='graphics')graphicsPaused=view.screen==='pause';
 view.screen='graphics';$('home').hidden=true;
 const help={
  auto:'Старт на высоких. При длительном снижении частоты ниже 56 кадров/с игра включает экономный режим до 60 кадров/с.',
  '120':'Детальная арена и модели. Без лимита доступны частоты экрана выше 60 Гц.',
  '60':'Всегда до 60 кадров/с. Мягкий лёд без следов коньков, упрощённые модели вдали.',
  full:'Полная детализация площадки и моделей. Самая высокая нагрузка.'
 };
 panels('Графика','Сейчас · '+quality.label+'. Частота кадров не меняет темп матча.'+
  (temporaryGraphics?' Настройка действует до закрытия страницы.':''),[
  ...['auto','120','60','full'].map(id=>[quality.names[id]+(quality.choice===id?'  ✓':''),
   ()=>{quality.set(id);temporaryGraphics=!remember(graphicsKey,id);preferenceHint();closeGraphics()},
   quality.choice===id?'activeLevel':'',help[id]]),
  ...(!Rink.main.deviceTest?[['Трибуны · '+crowd.names[crowd.choice],crowdMenu,'crowdEntry','Болельщики и их реакции на игру.']]:[]),
  ['Дополнительно',extraGraphics,'extraEntry',quality.frameLimit?'До 60 кадров/с':'Без ограничения частоты'],
  ['Назад',closeGraphics,'muted']
 ]);
 $('panel').querySelector?.('.activeLevel')?.focus?.({preventScroll:true})
}
$('graphics').onclick=graphicsMenu;
function preferenceHint(){
 $('levelTip').hidden=!(temporaryPlan||temporaryLevel||temporaryPace||temporaryGraphics);
 $('levelTip').textContent=(temporaryPlan||temporaryLevel||temporaryPace||temporaryGraphics?' Настройки действуют до закрытия страницы.':'')
}
function setLevel(level,save=true){
 if(!Object.hasOwn(levels,level))level='normal';
 const changed=level!==state.difficulty;
 state.difficulty=level;refreshMenu();
 for(const name of Object.keys(levels))$(name).setAttribute('aria-pressed',String(level===name));
 if(save)temporaryLevel=!remember(levelKey,level);
 preferenceHint();
 if(!save)return;
 if(changed){
  // После смены уровня решения пересчитываются на следующем такте.
  // Уже выпущенную шайбу, начатый бросок и ручные команды не трогаем.
  for(const s of state.men)if(s.t===1)s.challenge=null;
  const line=state.lines?.[1];
  if(line?.waitUntil>state.age&&line.release)line.waitUntil=line.release.at+Rink.tactics.skill(1).read
 }
}
setLevel(readPreference(levelKey,levels,'normal'),false);
for(const name of Object.keys(levels))$(name).onclick=()=>setLevel(name);
function difficultyMenu(){
 view.screen='difficulty';
 panels('Сложность','На обычном уровне ИИ обеих команд играет по одним правилам. «Новичок» и «Профи» меняют игру соперника.',[
  ...Object.keys(levels).map(id=>[levels[id]+(id===state.difficulty?'  ✓':''),()=>{
   setLevel(id);pauseGame()
  },id===state.difficulty?'activeLevel':'',levelHints[id]]),
  ['Назад',pauseGame,'muted']
 ]);
 $('panel').querySelector?.('.activeLevel')?.focus({preventScroll:true})
}
function setPlan(id,save=true){
 if(!Object.hasOwn(plans,id))id='balance';
 state.profilesAI=[id,'balance'];
 $('planName').textContent=plans[id][0];
 $('teamPlan').setAttribute('aria-label','Тактика · '+plans[id][0]);
 if(save)temporaryPlan=!remember(styleKey,id);
 preferenceHint()
}
setPlan(readPreference(styleKey,plans,'balance'),false);
const special=Rink.special;
const situations={power:'Большинство',kill:'Меньшинство'};
state.specialPlans=[special.preferences({
 power:readPreference('led.special.power',special.power,'auto'),
 kill:readPreference('led.special.kill',special.kill,'auto')
}),special.preferences()];
// Миниатюры показывают общий замысел. Состав и цели в матче зависят от ситуации.
function icon(id){
 const pos={
  spread:[[28,31],[52,12],[52,31],[52,50],[73,31]],
  pair:[[31,17],[31,45],[57,13],[57,49],[74,31]],
  box:[[18,19],[18,43],[40,19],[40,43]],
  diamond:[[15,31],[31,13],[31,49],[50,31]],
  balance:[[18,18],[18,44],[42,31],[59,13],[59,49]],
  press:[[28,32],[50,19],[50,44],[76,28],[71,49]],
  control:[[24,17],[24,45],[43,31],[55,17],[55,45]],
  counter:[[14,21],[14,41],[32,17],[32,45],[70,32]]
 }[id];
 const path={spread:'M52 17V45',pair:'M55 15L36 17',box:'M40 23V39',diamond:'M45 31H20',balance:'M46 30 L68 30',press:'M53 19 L74 10',control:'M39 31 L29 40',counter:'M37 43 L65 33'}[id];
 return '<svg class="scheme" viewBox="0 0 92 62" aria-hidden="true"><rect x="1" y="1" width="90" height="60" rx="14" fill="#0c2036" stroke="#487399"/>'+
 '<path d="M46 1V61 M28 1V61 M64 1V61" stroke="#234663"/><circle cx="46" cy="31" r="10" stroke="#234663" fill="none"/>'+
 '<path d="M7 25V37 M85 25V37" stroke="#89a5bf" stroke-width="2"/><path d="'+path+'" stroke="#8bf5d7" stroke-width="2" stroke-dasharray="3 2" fill="none"/>'+
 pos.map(([x,y],j)=>'<circle cx="'+x+'" cy="'+y+'" r="4.3" fill="'+(j===2?'#ffbf5d':'#fa5c50')+'" stroke="#ffded6"/>').join('')+'</svg>'
}
let fromPause=false;
let situation='power';
function specialMenu(kind){
 situation=kind;view.screen='specialPlan';
 const power=kind==='power',selected=state.specialPlans[0][kind];
 const tips={
  auto:power?['Учитывать состав и общий план.','При 5×3 два игрока остаются наверху.']:
   ['Обычно квадрат. При прессинге — ромб.','Втроём команда сжимается в треугольник.'],
  spread:['Два края, центр, пятак и один на синей.','Переведи на дальний край под бросок.'],
  pair:['Двое страхуют синюю линию.','Верни шайбу наверх, если центр закрыт.'],
  box:['Две пары закрывают пятак и центр.','Следи за бросками с синей линии.'],
  diamond:['Верхний встречает, нижний бережёт пятак.','Придётся чаще возвращаться к штанге.']
 };
 const choices=Object.entries(special[kind]).map(([id,name])=>[
  icon(id==='auto'?(power?'spread':'box'):id)+'<span class="planCopy"><b>'+name+'</b><span>'+tips[id][0]+'</span><small>'+tips[id][1]+'</small></span>',
  ()=>{
   state.specialPlans[0][kind]=id;
   if(!remember('led.special.'+kind,id)){temporaryPlan=true;preferenceHint()}
   if(fromPause)state.lines[0].next=0;
   closePlan()
  },'planChoice'+(selected===id?' selected':'')
 ]);
 panels(situations[kind],power?'Для пяти полевых. При 4×3 команда играет ромбом.':
  'Для четырёх полевых. Втроём защитники меняют треугольник по позиции шайбы.',
  [...choices,['Назад',closePlan,'muted']],'Тактика команды  /  '+(fromPause?state.clubs?.[0].name??'Твой клуб':Rink.rosterPanel.selected()[0].name));
 for(const b of $('panel').querySelectorAll('.planChoice')){
  const active=b.classList.contains('selected');
  b.setAttribute('aria-pressed',String(active));b.querySelector('i').textContent=active?'✓':'›'
 }
 $('panel').querySelector?.('.selected')?.focus()
}
function closePlan(){
 if(view.screen==='specialPlan'){
  teamMenu(fromPause);$('panel').querySelector?.('.'+situation+'Plan')?.focus();return
 }
 $('home').inert=false;
 if(fromPause){
  pauseGame();
  $('panel').querySelector?.('.pausePlan')?.focus({preventScroll:true})
 }else{
  $('shade').hidden=true;view.screen='home';$('teamPlan').focus?.({preventScroll:true})
 }
}
function teamMenu(pause=false){
 fromPause=pause;view.screen='strategy';$('home').inert=true;
 const current=state.profilesAI[0];
 const items=Object.entries(plans).map(([id,[label,benefit,risk]])=>[
  icon(id)+'<span class="planCopy"><b>'+label+'</b><span>'+benefit+'</span><small>'+risk+'</small></span>',
  ()=>{setPlan(id);closePlan()},'planChoice'+(id===current?' selected':'')
 ]);
 panels('Команда и тактика',Rink.interface.clubLine(pause&&state.clubs?state.clubs[0]:Rink.rosterPanel.selected()[0])+'Общий план и две схемы на время удалений.',[
  ...items,['Автозамена при травме · '+(Rink.squad.auto?'Вкл':'Выкл'),()=>{
   Rink.squad.setAuto(!Rink.squad.auto);teamMenu(pause);$('panel').querySelector?.('.autoInjuryC')?.focus?.()
  },'autoInjuryC',Rink.squad.auto?'Сменщика выбирает тренер.':'Выбираешь запасного сам.'],...Object.entries(situations).map(([k,name])=>[
   name+' · '+special[k][state.specialPlans[0][k]],()=>specialMenu(k),'specialChoice '+k+'Plan'
  ]),['Назад',closePlan,'muted']
 ],pause?modeTitle.match+' · '+(state.clubs?.[0].name??'Северные Медведи'):Rink.rosterPanel.selected()[0].name+' · 5×5 и 3×3');
 const buttons=$('panel').querySelectorAll('.planChoice');
 for(const [i,b]of Array.from(buttons).entries()){
  const id=Object.keys(plans)[i];
  b.dataset.plan=id;b.setAttribute('aria-pressed',String(id===current));
  b.querySelector('i').textContent=id===current?'✓':'›'
 }
 $('panel').querySelector?.('.selected')?.focus()
}
$('teamPlan').onclick=()=>teamMenu();
// Поддержка клавиатуры без изменения игровых биндов.
addEventListener('keydown',e=>{
 if(e.defaultPrevented||Rink.broadcast?.active||e.ctrlKey||e.altKey||e.metaKey)return;
 // Не позволяем фокусу уйти под диалог на кнопки табло. Ввод клавиш при переназначении обрабатывается отдельно.
 if(e.code==='Tab'&&view.screen!=='play'&&view.screen!=='home'){
  const root=view.screen==='lens'?$('lensPanel'):$('panel');
  const items=Array.from(root.querySelectorAll('button,input,summary,[tabindex="0"]')).filter(b=>b.offsetHeight&&!b.disabled&&!b.closest('[inert],[hidden]'));
  if(items.length){
   const i=items.indexOf(document.activeElement);
   if(i<0||i===(e.shiftKey?0:items.length-1)){
    e.preventDefault();items[e.shiftKey?items.length-1:0].focus()
   }
  }
  return
 }
 if(e.target?.tagName==='INPUT')return;
 if(['home','confirmExit','confirmNew','language','autotest','resumeChoice','drills','pause','end','review','catalog','guideA','bindings','help','bench','roster','cup','injury','strategy','specialPlan','pace','difficulty','rules','graphics','benchDrills','ruleSchool','penaltyMenu','example','install','transfer'].includes(view.screen)){
  const root=$(view.screen==='home'?'home':'panel');
  if(view.screen==='home'&&!$('playA').hidden&&e.code==='Enter'&&document.activeElement===document.body&&!e.repeat){
   e.preventDefault();Rink.interface.preferredStart().click();return
  }
  if(e.code.startsWith('Arrow')){
   const dir=e.code==='ArrowRight'||e.code==='ArrowDown'?1:-1;
   const buttons=Array.from(root.querySelectorAll('button,summary,#langChoice')).filter(b=>b.offsetHeight&&!b.disabled);
   if(buttons.length){
    e.preventDefault();
    Rink.interface.navigate(buttons,document.activeElement,e.code==='ArrowLeft'||e.code==='ArrowRight'?dir:0,e.code==='ArrowUp'||e.code==='ArrowDown'?dir:0).focus()
   }
  }
  return
 }
 if(!['injury','cup','roster','dekeList','dekeLesson','dekeCard','dekeResult','ruleSchool','ruleCall','ruleReference','scrumMenu','scrum','bench','benchDrills','strategy','specialPlan','difficulty','pace','graphics','rules','ruleGuide','school','lessonCard','report','drawMenu','drawReport','drills'].includes(view.screen)||e.ctrlKey||e.altKey||e.metaKey)return;
 const step=({ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1,Tab:e.shiftKey?-1:1})[e.code];
 if(!step)return;
 const buttons=Array.from($('panel').querySelectorAll('button'));
 if(!buttons.length)return;
 e.preventDefault();
 const delta=['bench','roster','cup','injury'].includes(view.screen)&&e.code!=='Tab'?(view.screen==='bench'?Rink.benchPanel:Rink.rosterPanel).step(buttons,document.activeElement,
  e.code==='ArrowRight'||e.code==='ArrowLeft'?step:0,e.code==='ArrowUp'||e.code==='ArrowDown'?step:0):step;
 buttons[(buttons.indexOf(document.activeElement)+delta+buttons.length)%buttons.length].focus()
});

const modeTitle={height:'Высота шайбы',crease:'На пятаке',boards:'Борьба у борта',shoulder:'Плечом в плечо',bank:'Отскок от борта',trio:'Трое против двоих',stop:'Точный стоп',free:'Катание',solo:'Ведение и бросок',duel:'Выход один на один',pair:'Двое против одного',get match(){return 'Матч '+state.skaterCount+'×'+state.skaterCount}};
const drillHelp={trio:'Зелёный пунктир — пас открыт. Оранжевый — риск перехвата.',free:'Пройди змейкой между конусами. Отпусти направление, чтобы скользить.',solo:'Обведи конусы и брось по воротам. Повтори атаку кнопкой ↻.',duel:'Смести вратаря в сторону и брось в открытый угол.',pair:'Вытяни защитника. Отдай пас и нажми бросок до приёма шайбы.',match:'Ты за красных  •  Атака вверх ↑'};
function clearInput(){
 // Траектория уже выпущенной шайбы сохраняется в паузе.
 view.padFeedback=null;view.mouse=null;view.mouseButton=null;
 view.heldKeys.clear();clearKeys();view.buttonID=view.stickID=view.passID=null;
 view.rawMove=null;view.stickDistance=0;view.boost=view.padBoost=false;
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
  attack?hint('finish'):hint('cover');
 const next=view.touch?'↻':hint('repeat');
 let help='Нажми '+action+(q.index?' до подбора':' на линии броска');
 if(q.started)help=q.index===0?'Встречай шайбу':keys.crease?'Команда принята':attack?'Добей шайбу':'Вынеси к борту';
 if(q.done)help=q.result+' · '+next+(attack?' сначала':' дальше');
 write($('clock'),(q.index+1)+' / 3  ·  '+q.title);
 $('status').hidden=false;write($('status'),help)
}
function boardHUD(q){
 const pass=view.touch?'«Пас»':hint('pass');
 const check=view.touch?'«Силовой»':hint('hit');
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
 const button=view.touch?'«Силовой»':hint('hit');
 const info=d.kind?result[d.kind]:d.started?'Встречай игрока с шайбой':'Нажми '+button;
 write($('clock'),(d.index+1)+' / 3  ·  '+d.title);
 $('status').hidden=false;
 write($('status'),info+(d.finished?' · '+(view.touch?'↻':hint('repeat'))+(d.index===2?' сначала':' дальше'):''))
}
let lastHints='';
function writeKeys(items){
 const root=$('keys'),text=items.filter(item=>item&&!item.includes('Не назначено')).join('     ');
 if(!text){root.hidden=true;return}
 if(!root.replaceChildren||!document.createDocumentFragment){write(root,text);return}
 if(lastHints===text&&root.firstElementChild?.className==='keyHint')return;
 lastHints=text;
 const fragment=document.createDocumentFragment();
 for(const item of text.split('     ')){
  const row=document.createElement('span');
  row.className='keyHint';
  const split=item.indexOf(' · ');
  if(split>0){
   const key=document.createElement('kbd');
   key.textContent=item.slice(0,split);row.append(key,document.createTextNode(item.slice(split)))
  }else row.textContent=item;
  fragment.append(row)
 }
 root.replaceChildren(fragment)
}
function write(el,s){
 // Для снятой команды нельзя предлагать нажать «Не назначено».
 if(typeof s==='string'&&(el.id==='keys'||el.id==='status')&&s.includes('Не назначено')){
  s=s.split('     ').filter(part=>!part.includes('Не назначено')).join('     ');
  if(!s){el.hidden=true;return}
 }
 if(!Rink.i18n.same(el,s))el.textContent=s
}
function heightHUD(q){
 const stopped=!q.started||q.done;
 const pass=hint('pass'),shoot=hint('shoot'),again=view.touch?'↻':hint('repeat');
 const height=Math.round(state.p.z*30.48/Rink.geo.FT);
 $('hud').classList.add('practiceHit');$('pad').classList.remove('waiting');
 $('pad').classList.add('airLesson');$('pad').classList.remove('swapped');
 $('again').hidden=false;$('banner').hidden=true;$('status').hidden=false;
 $('clock').dataset.period='';$('clock').classList.remove('last');
 write($('clock'),(q.index+1)+' / 3  ·  '+q.title);
 write($('status'),q.done?q.result+'  ·  '+again+' дальше':!q.started?q.task:
  (q.choice?q.high:q.low)+'  ·  '+height+' см над льдом');
 $('status').classList.remove('below');
 $('pass').hidden=$('main').hidden=!stopped;
 $('main').classList.remove('charge','armed');$('pass').classList.remove('bank','holding','pursuit','checkChoice','armed');
 $('pass').dataset.label='';$('main').dataset.mode='height';$('main').dataset.label='';
 write($('pass'),q.low.toUpperCase());write($('main'),q.high.toUpperCase());
 $('keys').hidden=view.touch||view.w<460;
 write($('keys'),pass+' · '+q.low+'     '+shoot+' · '+q.high+'     '+again+' · следующий эпизод     '+hint('pause')+' · пауза')
}
function staminaHUD(){
 const m=state.user,bar=$('energy');
 hideB(bar,!Rink.stamina?.active(m));
 if(!bar.hidden)write(bar,'Игрок №'+m.number+' · запас сил '+Rink.stamina.percent(0,m.number)+'%')
}
function hideB(el,hidden){if(el.hidden!==!!hidden)el.hidden=!!hidden}
const slotB={hidden:true,textContent:''};
function showHUD(){
 if(view.screen!=='play')return;
 hideB($('pause'),!!Rink.post.focus);
 const skip=$('skipStop');
 hideB(skip,!Rink.post.canSkip());
 if(!skip.hidden)write(skip,(view.touch?'':(view.device==='pad'?Rink.bind.label(0,'pad'):'Пробел')+'  ·  ')+(Rink.post.focus?'К итогам':Rink.tape.pending?'К повтору':'Пропустить'));
 staminaHUD();Rink.interface.hud();
 hideB($('benchB'),!view.touch||view.demonstrating||!!state.benchPractice||state.mode!=='match'||!Rink.bench.open());
 if(!state.rules||state.penaltyShot||!['ready','live'].includes(state.phase)){
  hideB($('strength'),true);$('hud').classList.toggle('uneven',false)
 }
 if(state.airDrill){heightHUD(state.airDrill);return}
 $('pad').classList.toggle('airLesson',false);
 const mark=Rink.dekeSchool.marker();
 if($('joy').dataset.deke!==mark)$('joy').dataset.deke=mark;
 $('clock').classList.toggle('last',state.mode==='match'&&((state.rules?Rink.rulePanel.clock():state.time)<=10||state.ot));
 Rink.kitPanel.hud(state.uniform);
 drillHelp.match=(state.uniform?'Твой клуб · '+Rink.kits.label(0):'Ты за красных')+'  •  Атака '+(Rink.profiles.side?'вправо →':'вверх ↑');
 const touchMode=Rink.controls.touchMode();
 // Переставляем сами кнопки. Подпись, удержание и отпускание остаются у исходной команды.
 if(view.touch){
  const group=touchMode==='ready'?'draw':(touchMode==='defend'||touchMode==='block'||touchMode==='clear')?'defense':'attack';
  $('pad').classList.toggle('swapped',touchMode!=='free'&&Rink.bind.isSwapped(group))
 }
 const lesson=state.lesson,task=state.ruleDrill;
 if(state.dekeDrill?.done){Rink.dekeSchool.result(state.dekeDrill);return}
 if(task?.done){Rink.ruleSchool.result(task);return}
 if(lesson?.done){Rink.lessons.result(lesson);return}
 const practice=state.draw?.practice,drill=!!practice||!!task||!!lesson||state.mode!=='match',trial=state.trial,pad=view.device==='pad';
 $('hud').classList.toggle('practiceHit',!!(state.dekeDrill||practice||lesson||state.checkDrill||state.boardDrill||state.creaseDrill));
 for(let id of ['scoreR','scoreB','red','blue'])hideB($(id),state.mode==='free'&&!state.trial);
 hideB($('again'),(!drill&&!state.penaltyPractice&&!state.benchPractice&&!state.contactLab)||view.demonstrating);
 write($('red'),state.contactLab?'КРА':trial?'ТОЧНО':drill?'ГОЛЫ':state.clubs?.[0].abbr??'МЕД');write($('blue'),state.contactLab?'СИН':trial?'ИЗ '+trial.total:drill?'БРОСКИ':state.clubs?.[1].abbr??'ВОЛ');
 write($('scoreR'),String(trial?trial.hits:state.score[0]));write($('scoreB'),String(trial?trial.index+1:drill?state.shots[0]:state.score[1]));
 let sec=drill?Math.floor(state.age):state.rules?Rink.rulePanel.clock():Math.ceil(state.time);
 const period=state.ot?(state.rules?.stage==='cup'?'ОТ '+state.rules.otNumber:''):state.rules&&(state.clubs||state.rules.periods===3)?state.rules.period+' / '+state.rules.periods:'';
 if($('clock').dataset.period!==period)$('clock').dataset.period=period;
 if(!state.creaseDrill&&!state.checkDrill&&!state.boardDrill)write($('clock'),state.ot&&state.rules?.stage!=='cup'?'ОТ':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'));
 const outputB=$('status'),statusB=!drill&&!state.penaltyShot&&!view.demonstrating&&!state.benchPractice?slotB:outputB;
 const hasResult=drill&&state.age<state.resultUntil&&!!state.resultText;
 statusB.hidden=(!trial&&state.age>view.showUntil&&!hasResult)||state.phase!=='live'||(state.noticeT>0&&state.mode==='match');
 if(!state.creaseDrill&&!state.checkDrill&&!state.boardDrill)write(statusB,trial?trialMessage(trial):hasResult?state.resultText:drillHelp[state.mode]);
 if(state.bank&&state.phase==='live'&&!hasResult&&(state.bank.stage!=='finish'||state.p.holder)){
  const button=view.touch?'«Проброс»':hint('pass');
  const right=state.bank.side===1;
  const arrow=Rink.profiles.side?(right?'↓':'↑'):(right?'→':'←');
  const steer=view.touch||pad?'Стик':hint(Rink.profiles.side?(right?'down':'up'):(right?'right':'left'));
  const hints={start:touchMode==='bank'?'Держи '+arrow+' и нажми '+button:steer+' '+arrow+' к борту'+(view.touch?' · появится «Проброс»':' · затем '+button),
   out:'Держи направление до подбора',back:'Подбери шайбу в круге',finish:'Теперь бросай по воротам!'};
  statusB.hidden=false;write(statusB,hints[state.bank.stage])
 }
 if(state.checkDrill)shoulderHUD(state.checkDrill);
 if(state.waiting){
  statusB.hidden=false;
  write(statusB,(hasResult?state.resultText+' · ':'')+(view.touch||Rink.bind.casual?'Начни движение или отдай пас':hint('cut')+'  ·  Пас и выход. Дождись рывка и верни шайбу'))
 }
 if(state.mode==='match'&&state.phase==='live'&&state.age<state.eventUntil){
  statusB.hidden=false;write(statusB,state.eventText)
 }
 if(drill&&state.p.rebound>0&&state.p.attackSide===0&&state.phase==='live'){
  statusB.hidden=false;write(statusB,view.touch?'Добей шайбу до подъёма вратаря!':hint('finish')+'  ·  Добей шайбу до подъёма вратаря!')
 }
 if(state.run?.manual&&state.p.holder===state.user&&state.phase==='live'){
  statusB.hidden=false;write(statusB,hint('pass')+'  ·  Вернуть № '+state.run.runner.number)
 }
 if((keys.returnPass||keys.queue>0)&&state.p.target===state.user){
  statusB.hidden=false;write(statusB,keys.returnPass?'Пас в одно касание':'Бросок в одно касание')
 }
 if(state.mode==='match'&&touchMode==='bank'){
  statusB.hidden=false;write(statusB,(view.touch?'«Проброс»':hint('pass'))+'  ·  Себе через борт')
 }
 if(state.boardDrill)boardHUD(state.boardDrill);
 if(state.mode==='match'&&state.pin&&!state.aiOnly&&(state.user===state.pin.h||state.user===state.pin.d)){
  statusB.hidden=false;
  write(statusB,state.user===state.pin.h?'Прижим · вдоль борта или пас':'Прижим · отойди для выхода')
 }
 let title='',note='';
 if(state.noticeT>0&&state.phase!=='ready'){title=state.notice.title;note=state.notice.note}
 $('banner').classList.toggle('faceoff',state.phase==='ready');
 // В полном обзоре панель обходит дальнюю точку. Оптика остаётся неподвижной.
 let dock='';
 if(view.touch&&state.phase==='ready'&&state.draw&&view.optics.wide){
  const pt=lens.project(state.draw.spot);
  if(view.h<=530&&view.w>510)dock=pt.sx<view.optics.W/2?'right':'left';
  else if(pt.sy<view.optics.H*.43)dock='middle'
 }
 if($('banner').dataset.dock!==dock)$('banner').dataset.dock=dock;
 hideB($('banner'),!title&&!(state.draw&&state.phase==='ready')&&!(state.rules&&state.phase==='whistle'));
 $('banner').classList.toggle('goal',state.phase==='goal');
 if(title&&view.lastUi!==title+note){$('banner').innerHTML=title+(note?'<small>'+note+'</small>':'');view.lastUi=title+note}
 const mine=state.p.holder===state.user,incoming=state.p.target===state.user;
 const [baseLabel,normalShot]=Rink.controls.layouts[touchMode];
 const aiming=keys.held&&!!Rink.actions.clearVector();
 const high=mine&&keys.held&&actions.shotPower()>=Rink.flight.highPower;
 const shotLabel=normalShot,quick=touchMode==='quick'||touchMode==='quickBank';
 const contest=keys.contest,pressing=contest&&Rink.defense.wantsPressure(contest);
 const helpDefense=touchMode==='defend'&&Rink.defense.enabled();
 const defense=helpDefense?Rink.defense.hint():'';
 const partner=mine&&!aiming&&!state.aiOnly&&['attack','quick'].includes(touchMode)&&actions.bestMate(state.user,...actions.passVector());
 const loft=partner&&Rink.flight.passPlan(state.user,partner,Rink.passing.route(state.user,partner,state.p));
 const passLabel=loft?'НАВЕС':aiming?(quick?'ТОЧНО':'ВЫНОС'):pressing?'ПРЕССИНГ':defense==='rough'?'ПЛЕЧО':state.mode==='match'&&touchMode==='defend'?'СИЛОВОЙ':helpDefense?(defense==='hit'?'СИЛОВОЙ':'ОТБОР'):baseLabel;
 if($('pass').dataset.defense!==defense)$('pass').dataset.defense=defense;
 $('pass').classList.toggle('pursuit',!!contest||!!keys.defense?.held);
 const holding=!!contest&&!pressing;
 $('pass').classList.toggle('holding',holding);
 if(holding)$('pass').style.setProperty('--hold',Math.min(1,Rink.heldFor(contest.hold)/Rink.defense.holdTime)*360+'deg');
 $('pass').classList.toggle('checkChoice',state.mode==='match'&&touchMode==='defend'&&!pressing);
 $('pad').classList.toggle('waiting',touchMode==='wait');
 $('pass').classList.toggle('armed',keys.crease?.team===1);
 $('main').classList.toggle('armed',keys.crease?.team===0);
 if($('pass').dataset.label!==passLabel){$('pass').dataset.label=passLabel;write($('pass'),passLabel)}
 if($('main').dataset.mode!==touchMode||$('main').dataset.label!==shotLabel||$('main').dataset.high!==String(high)){
  $('main').dataset.high=String(high);
  $('main').dataset.mode=touchMode;$('main').dataset.label=shotLabel;
  $('main').innerHTML=shotLabel+(high?'<small>↑ верхом</small>':quick?'<small>держи · бросок</small>':mine&&touchMode!=='relief'?'<small>держи · выше</small>':'')
 }
 $('main').classList.toggle('charge',keys.held&&mine);
 if(keys.held&&mine)$('main').style.setProperty('--power',actions.shotPower()*360+'deg');
 const done=!!state.boardDrill?.finished||!!state.creaseDrill?.done;
 hideB($('pass'),done||state.creaseDrill?.index===2||state.pin?.d===state.user||!!state.checkDrill?.kind||state.mode==='duel'||!!state.bank&&touchMode!=='bank'&&touchMode!=='bankAim');
 hideB($('main'),done||!!state.creaseDrill&&state.creaseDrill.index!==2||!!state.checkDrill||!!state.bank&&touchMode!=='attack');
 $('pass').classList.toggle('bank',touchMode==='bank'||touchMode==='quickBank');
 hideB($('keys'),view.touch||view.w<620||view.demonstrating);
 if(state.p.frozen){statusB.hidden=false;write(statusB,state.mode==='match'?state.eventText:'Вратарь поймал шайбу')}
 if(state.creaseDrill)creaseHUD(state.creaseDrill);
 if(view.demonstrating){
  statusB.hidden=false;
  $('banner').hidden=true;
  const n=view.demoFrame;
  write(statusB,n<104?'1 / 3  ·  Идём по флангу, тянем защитника за собой':n<123?'2 / 3  ·  Пас на свободный фланг':n<174?'3 / 3  ·  Бросаем до приёма шайбы':state.score[0]?'Гол в одно касание!':'Бросок с ходу');
 }
 if(lesson){Rink.lessons.hud(lesson);if(!lesson.guided)$('keys').hidden=true}
 // При смене управления ненадолго подписываем игрока. Сигналы правил важнее.
 const current=state.penaltyShot?.t?state.penaltyShot.g:state.user;
 if(view.named!==current||state.phase==='ready'){view.named=current;view.nameUntil=state.age+1.15}
 if(state.clubs&&current?.card&&state.phase==='live'&&!(state.reactions.active[0]||state.reactions.active[1])&&state.noticeT<=0&&state.rules.helpLevel&&
    state.age<view.nameUntil&&statusB.hidden&&!state.penaltyShot){
  statusB.hidden=false;
  write(statusB,'№'+current.number+' '+current.card.name+' · '+current.card.role)
 }
 // Свободный лёд под шайбой важнее временной подсказки у табло.
 if(!statusB.hidden&&!view.demonstrating){
  const {sx,sy}=lens.displayedPoint(state.mode==='free'?state.user:state.p);
  const {W,H}=view.optics;
  const covered=sy*view.h/H<112&&Math.abs(sx-W/2)*view.h/H<192;
  outputB.classList.toggle('below',covered)
 }else $('status').classList.toggle('below',false);
 // На телефоне строка клавиш скрыта. Не собираем массив подсказок в каждом кадре.
 if(!$('keys').hidden&&!(state.draw&&state.phase==='ready')){
  const key=Rink.bind.legend;
  const move=key('move'),pause=key('pause')||'Не назначено',repeat=key('repeat')||'Не назначено';
  const fast=key('run'),brake=key('brake'),pass=key('pass'),cut=key('cut'),trick=key('trick');
  const combo=['trio','pair','match','boards'].includes(state.mode);
  const field=state.mode==='free';
  const shoot=key('shoot');
  const casual=Rink.bind.casual,slap=key('slap'),hit=key('hit')||'Не назначено';
  const context=Rink.controls.context(touchMode);
  const checkText=state.mode==='match'?'силовой / держи для прессинга':'силовой';
  const sprint=pad&&casual?(!fast?'Край стика':fast+' / край стика'):fast;
  const legend=[move&&move+' · движение',sprint&&sprint+' · рывок',brake&&brake+' · стоп'];
  const command=(name,title)=>{
   const assigned=key(name);
   if(assigned)legend.push(assigned+' · '+title)
  };
  if(!field){
   if(context==='attack'){
    if(!state.penaltyShot&&(combo||state.mode==='solo'))command('pass',state.mode==='solo'||['bank','quickBank','bankAim'].includes(touchMode)?'проброс':loft?'подкидка':incoming?'в касание':'пас');
    if(!state.bank||touchMode==='attack')command('shoot',high?'верхом':quick?'вынос / держи для броска':touchMode==='relief'?'вынос':incoming?'с ходу':'бросок');
    if(mine&&(!state.bank||touchMode==='attack')){
     if(casual&&move)legend.push('Смени направление и вернись · финт');else if(!casual&&trick&&move)legend.push(trick+' + направление · финт');
     if(aiming&&pass&&shoot&&!state.penaltyShot)legend.push(hint('shoot')+' + '+hint('pass')+' · точный вынос');
     else if(slap)command('slap','щелчок');
     if(cut&&combo&&!state.penaltyShot)command('cut','Пас и выход')
    }
   }else if(context==='defense'){
    command('switch','смена');command('hit',checkText);
    command('poke','тычок')
   }else if(context==='net'){
    command('cover',touchMode==='block'?'блок':'вынос');command('netSwitch','смена');
    command('netPoke','тычок')
   }else if(context==='rebound'){
    command('finish','добить');command('followSwitch','смена')
   }
  }
  if(drill)legend.push(repeat+' · повтор');
  legend.push(pause+' · пауза');
  if(state.creaseDrill){
   const q=state.creaseDrill;
   const action=(q.index===2?hint('finish'):hint('cover'))+' · '+q.title.toLowerCase();
   write($('keys'),[action,repeat+' · следующий эпизод',pause+' · пауза'].join('     '))
  }else if(state.boardDrill){
   const action=state.boardDrill.defending?hit+' · силовой':(pass||'Не назначено')+' · пас';
   write($('keys'),[move,action,repeat+' · следующий эпизод',pause+' · пауза'].join('     '))
  }else if(state.checkDrill){
   const shoulder=hit;
   write($('keys'),[move,shoulder+' · силовой',repeat+' · следующий эпизод',pause+' · пауза'].join('     '))
  }else if(contest&&state.phase==='live'){
   const message=pressing?(contest.blocked?'Прессинг · путь перекрыт':state.user.poke?'Прессинг · клюшка':'Прессинг · отпусти для выхода'):'Отпусти для силового · держи для прессинга';
   write($('keys'),contest.label+'   ·   '+message)
  }else if(view.padFeedback&&state.phase==='live'&&state.age<view.padFeedback.until&&state.user===view.padFeedback.user){
   const {request,label,message}=view.padFeedback;
   let text=message;
   if(request){
    if(keys.defense!==request)text=request.launched?'Рывок плечом':'Сближение отменено';
    else if(request.obstacle)text='Путь перекрыт';
    else if(!state.user.cool)text='Сближение'
   }
   if(text.startsWith('Восстановление')&&!state.user.cool)text='Силовой готов';
   write($('keys'),label+'   ·   '+text)
  }else writeKeys(legend);
 }
 if(state.draw)Rink.drawPanel.hud(state.draw,statusB);
 if(state.rules)Rink.rulePanel.hud(statusB);
 if(Rink.post.active){hideB($('pad'),true);hideB($('keys'),true);statusB.hidden=true}
 if(statusB===slotB){hideB(outputB,statusB.hidden);if(!statusB.hidden)write(outputB,statusB.textContent)}
 if(task)Rink.ruleSchool.hud(task);
 if(state.dekeDrill)Rink.dekeSchool.hud(state.dekeDrill);
 Rink.interface.avoidPuck();
}

function panels(title,blurb,options,tag=document.title){
 $('shade').hidden=false;
 const panel=$('panel');panel.classList.toggle('groupedA',false);panel.dataset.screen=view.screen;panel.classList.toggle('injuryPick',view.screen==='injury');panel.classList.toggle('cup',view.screen==='cup');panel.classList.toggle('roster',view.screen==='roster');panel.classList.toggle('scrum',view.screen==='scrum');panel.classList.toggle('bench',view.screen==='bench');panel.classList.toggle('ruleLesson',['ruleSchool','ruleCall','ruleReference'].includes(view.screen));panel.classList.toggle('ruleConfig',view.screen==='rules');panel.classList.toggle('school',['dekeList','dekeLesson','dekeCard','dekeResult','school','lessonCard','report','drawMenu','drawReport'].includes(view.screen));panel.classList.toggle('dropMenu',view.screen==='drawMenu');panel.classList.toggle('course',['school','dekeList'].includes(view.screen));panel.classList.toggle('strategy',['strategy','specialPlan'].includes(view.screen));panel.classList.toggle('guide',view.screen==='help');panel.innerHTML='<div class="kicker">'+tag+'</div><h2 id="modalHead">'+title+'</h2>'+(blurb?'<div class="note">'+blurb+'</div>':'')+'<div class="list"></div>';
 const list=panel.lastChild;
 if(view.screen==='pause'&&!view.demonstrating&&!state.dekeDrill?.demo){
  const p=paces[view.pace];
  options.splice(1,0,['Темп · '+p.name,paceMenu,'pausePace'],
   ['Графика · '+quality.label+(quality.capped?' · до 60':''),graphicsMenu,'pauseGraphics'],['Трансляция · '+airName(),()=>presentationMenu(),'pauseAir'])
 }
 options.forEach(([text,fn,style='',hint='',section])=>{
  const b=document.createElement('button');b.className='btn '+style;
  if(section)b.dataset.group=section;
  b.innerHTML='<span>'+text+(hint?'<span class="hint">'+hint+'</span>':'')+'</span><i>›</i>';b.onclick=fn;list.append(b)
 });panel.scrollTop=0;Rink.design.group(panel,view.screen);Rink.chromeUI.mount(panel,view.screen);
 if(view.screen==='drills')panel.querySelector?.('.list button:not([hidden])')?.focus?.({preventScroll:true})
}

function startGame(type,watch=false,skaters=3,practiceSpot=null,settings=null){
 if(type==='match'&&practiceSpot===null){
  settings=settings||Rink.rulePanel.selected;
  if(Rink.rosterPanel)settings={...settings,clubs:settings.clubs===null?null:settings.clubs??Rink.rosterPanel.ids()};
 }
 view.demonstrating=watch;view.demoFrame=0;
 $('again').setAttribute('aria-label',type==='shoulder'||type==='boards'||type==='crease'||type==='height'?'Следующий эпизод':type==='stop'?'Повторить серию':'Повторить упражнение');
 Rink.audio?.transition('start');audio.unlock();view.currentType=type;view.screen='play';Rink.pad.resetMenu?.();clearInput();match.begin(type,false,skaters,practiceSpot,settings);view.showUntil=type==='match'?0:4.7;
 if(state.rules?.stage==='match')Rink.checkpoint?.begin();
 $('shade').hidden=$('home').hidden=true;$('hud').hidden=false;$('pad').hidden=!view.touch||view.demonstrating;view.lastUi='';lens.updateCam(1);showHUD()
}

function testMatch(n){
 setLevel('normal',false);setPlan('balance',false);setPace('regular',false);
 state.specialPlans=[special.preferences(),special.preferences()];
 startGame('match',false,n,null,{clubs:['aurora','wolves'],periods:3,length:2})
}
function lobby(){
 Rink.mouseLock?.release();
 Rink.cupPanel?.leave();
 audio.quiet();view.demonstrating=false;
 clearInput();view.screen='home';$('home').hidden=false;$('pad').hidden=$('hud').hidden=$('shade').hidden=true;
 match.begin('match',true);
 state.uniform=Rink.kits.resolve(Rink.rosterPanel.selected());Rink.interface.resume();refreshMenu();lens.updateCam(1);
 if(Rink.main.autoPlay)Rink.main.matchTest.runs()
}

function practices(){
 $('home').hidden=true;view.screen='drills';panels('Тренировка','Выбери упражнение. В любой момент можно вернуться к списку.',[
  ['Катание',()=>startGame('free'),'','Один хоккеист, без шайбы','basics'],
  ['Точный стоп',()=>startGame('stop'),'','5 попыток · разгонись и остановись в круге','basics'],
  ['Ведение и бросок',()=>startGame('solo'),'','Змейка и пустые ворота','basics'],
  ['Выход один на один',()=>startGame('duel'),'','Обмани вратаря','basics'],
  ['Вбрасывания',()=>Rink.drawPanel.menu(),'faceoffDrill','Назад, на фланг или борьба · 9 точек · 5×5 и 3×3','basics'],
  ['Командная игра',()=>Rink.lessons.menu(),'hot','8 эпизодов · от первого паса до атаки 5×5','attack'],
  ['Двое против одного',()=>startGame('pair'),'','Пас мимо защитника и бросок с ходу','attack'],
  ['Трое против двоих',()=>startGame('trio'),'',view.touch||Rink.bind.casual?'Открой фланг или верни шайбу назад':'Пас и выход под ответную передачу','attack'],
  ['Посмотреть розыгрыш',()=>startGame('pair',true),'','Замедленный показ · затем твоя попытка','attack'],
  ['Школа финтов',()=>Rink.dekeSchool.menu(),'','10 приёмов · показ, разбор и игра 2 в 1','attack'],
  ['Дуэль с защитником',()=>Rink.dekeSchool.start('duel'),'','1 на 1 в темпе матча · пройди с любой стороны и сохрани шайбу','attack'],
  ['На пятаке',()=>startGame('crease'),'','Блок, вынос и добивание. Нажми нужную кнопку до подбора.','skill'],
  ['Высота шайбы',()=>startGame('height'),'','Сравни две траектории в замедлении. Щиток, перекладина и пас через крюк.','skill'],
  ['Борьба у борта',()=>startGame('boards'),'', 'Уйди вдоль борта, отдай пас и попробуй прижать соперника.','skill'],
  ['Плечом в плечо',()=>startGame('shoulder'),'', 'Навстречу, сбоку и вдогонку. Сравни три силовых. Повтор меняет эпизод.','skill'],
  ['Отскок от борта',()=>startGame('bank'),'', 'Направь движение к борту и нажми пас. Подбери отскок и брось. Повтор меняет фланг.','skill'],
  ['Школа правил',()=>Rink.ruleSchool.menu(),'','Реши, будет ли свисток, и повтори эпизод на льду','rules'],
  ['Замены и концовка',()=>Rink.benchPanel.drills(),'','Смена на ходу, шестой полевой и пустые ворота','rules'],
  ['Удаления и штрафные',()=>Rink.rulePanel.menu(),'','Большинство, меньшинство, отложенный штраф и выход против вратаря','rules'],
  ['Напряжение команд',()=>Rink.scrumPanel.start('repeat'),'heatDrill','Два приёма против №97 · посмотри на шкалу и ответ защитника','rules'],
  ['Стычки и драки',()=>Rink.scrumPanel.menu(),'','Эксперимент · сравни реакции ИИ и реши, принимать ли вызов','rules'],
  ['Назад',lobby,'muted','','back']])
}

function toggleSound(){
 view.muted=!view.muted;
 audio.mute()
}
function help(fromPause=false){Rink.design.editControls(fromPause)}
function mobileHelp(fromPause=false,category=0){
 view.screen='help';

 const phone='<p><b>Казуал · атака '+(Rink.profiles.side?'вправо':'вверх')+'.</b> Веди пальцем слева. Золотой край стика означает рывок. Нажми «Бросок» коротко для игры низом. Для верхового броска удерживай до «↑ верхом» и отпусти. На рывке можно попасть в перекладину или перебросить ворота.</p>'+
  '<p><b>Подкидка.</b> Когда на пути паса только крюк, появится синий пунктир и «Навес». Нажми эту же кнопку. Круг и тень показывают, где шайба находится над льдом.</p>'+
  '<p><b>Вынос в матче.</b> В своей зоне коротко нажми «Вынос». Без стика игрок ищет свободный борт, стик в сторону выбирает фланг. Для броска по воротам удерживай до надписи «Бросок» (0,23 с). После сейва остаётся быстрый вынос.</p>'+
  '<p><b>Вбрасывание.</b> По сигналу «Сейчас!» нажми «Пас» для оттяжки назад. Чтобы сыграть на фланг, отклони стик поперёк площадки и нажми «Пас». Кнопка «Борьба» связывает клюшку соперника. Шайбу подбирает партнёр.</p>'+
  '<p><b>Умный пас.</b> Направь стик на партнёра и нажми «Пас». Если впереди свободно, движущийся партнёр получит пас на ход. Отпусти стик для автоматического выбора адресата.</p>'+
  '<p>'+drillHelp.trio+' Пока шайба в пути, смени направление для поправки или нажми бросок либо пас для игры в касание.</p>'+
  '<p><b>Проброс себе.</b> На фланге направь движение прямо к боковому борту. Как только появится ломаный пунктир, нажми пас. На телефоне кнопка сменит подпись на «Проброс». Держи направление до подбора. Отпусти стик или поверни к центру, чтобы прервать помощь. Вдоль борта и при выборе партнёра останется пас.</p>'+
  '<p><b>У борта.</b> Подставь плечо или спину сопернику, шайба уйдёт подальше от него. Прижали? Веди стик вдоль борта или отдай пас. В защите зайди со стороны центра и отведи стик от борта, чтобы отпустить соперника.</p>'+
  '<p><b>В защите.</b> Коротко нажми «Силовой». Удерживай 0,18 с для прессинга и продолжай держать для отбора клюшкой. Отпустишь — прессинг закончится. Кнопка «Смена» меняет игрока. У своих ворот доступен «Блок».</p>'+
  '<p><b>На пятаке.</b> Пока шайба летит, нажми «Добить» у чужих ворот или «Вынос» у своих. Команду выполнит первый игрок твоей команды, если он выиграет подбор. После подбора в защите можно сыграть в пас или нажать «Вынос».</p>';
 const defense='<details><summary>Помощь в защите</summary><div class="bindOptions"><div id="mobileAssist" role="group" aria-label="Помощь в защите">'+
  '<button data-mode="on">Вкл</button><button data-mode="off">Выкл</button></div></div><p id="assistTip"></p></details>';
 const gestures='<p><b>Финты на ходу.</b> Держи → для разгона. Качни ← и сразу верни → для обмана плечом. Если удержать ←, игрок просто сменит курс. В другом направлении тоже качни назад и вернись на курс. Для выбора стороны при движении вверх используй ↖ ↗ или ↗ ↖ даже за кругом. Если в «Школе финтов» включена прокидка, при подходящем положении она сработает вместо обмана плечом.</p>';
 const pairs=[['attack','С шайбой','Пас','Бросок'],['defense','Без шайбы','Силовой','Смена'],['draw','Вбрасывание','Пас','Борьба']];
 const swaps='Слева кнопка ближе к стику, справа — к краю экрана. Нажми строку для обмена.<div id="mobileSwap">'+
  pairs.map(([key,title])=>'<button data-swap="'+key+'"><b>'+title+'</b><span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h17l-5-5M21 16H4l5 5"/></svg><span></span></button>').join('')+
  '</div><div id="swapStatus" role="status"></div>';
 panels('Кнопки телефона',Rink.design.controlTabs('touch')+swaps+defense+'<details><summary>Подсказки для телефона</summary>'+gestures+phone+'</details>',[
  ['Подсказки',()=>Rink.design.guide(fromPause,'touch',category),'touchTips'],
  ['Назад',()=>Rink.design.closeControls(fromPause),'backA']]);
 Rink.design.wireControls(fromPause,()=>category);
 $('bindTabs').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
 $('mobileSwap').querySelectorAll('button').forEach((el,i)=>{
  const [key,title,a,b]=pairs[i],[blue,red]=el.querySelectorAll('span');
  function paint(){
   const swapped=Rink.bind.isSwapped(key);
   write(blue,swapped?b:a);write(red,swapped?a:b);
   el.setAttribute('aria-pressed',String(swapped));
   el.setAttribute('aria-label',title+'. Ближе к стику — '+blue.textContent+', ближе к краю — '+red.textContent+'. Поменять местами');
  }
  el.onclick=()=>{
   const saved=Rink.bind.swapMobile(key);paint();
   write($('swapStatus'),saved?'':'Настройка действует до закрытия страницы.')
  };
  paint()
 });
 const assistButtons=$('mobileAssist').querySelectorAll('button');
 function showAssist(ok=true){
  const on=Rink.bind.mobileAssist;
  for(const el of assistButtons)el.setAttribute('aria-pressed',String((el.dataset.mode==='on')===on));
  const tip=on?'Оранжевое кольцо отмечает владельца шайбы. Для силового без шайбы направь стик на соперника с фиолетовым кольцом. При прессинге защитник сам сближается с владельцем шайбы и ищет момент для отбора.':'Сам выбирай курс. Коротко нажми для силового. При удержании игрок попробует выбить открытую шайбу, когда ты подъедешь на расстояние клюшки.';
  write($('assistTip'),tip+' Встречай с разгона. Вдогонку и по касательной соперник чаще сохраняет шайбу.'+(ok?'':' Настройка действует до закрытия страницы.'))
 }
 for(const el of assistButtons)el.onclick=()=>showAssist(Rink.bind.setMobileAssist(el.dataset.mode==='on'));
 showAssist();
}

function pauseGame(){
 Rink.mouseLock?.release();
 Rink.main.session?.checkpoint('pause');
 if(Rink.broadcast?.active){Rink.broadcast.suspend();return}
 if(Rink.replay?.active){Rink.replay.resetPad();Rink.replay.pause(true);return}
 if(Rink.post.focus)return Rink.post.finish();
 if(view.screen==='play'){Rink.audio?.transition('pause');Rink.design.resetPause()}
 Rink.motion.reset();
 if(state.medical?.choice)return;
 audio.quiet();if(!view.demonstrating)clearInput();view.screen='pause';$('pad').hidden=true;
 if(Rink.main.deviceTest){Rink.main.deviceTest.pause();return}
 if(state.dekeDrill){Rink.dekeSchool.pause(state.dekeDrill);return}
 if(state.ruleDrill){Rink.ruleSchool.pause(state.ruleDrill);return}
 if(state.draw?.practice){Rink.drawPanel.pause(state.draw);return}
 if(state.lesson){Rink.lessons.pause(state.lesson);return}
 const cup=state.rules?.stage==='cup';
 if(cup)Rink.cupPanel.checkpoint();
 const compare=state.contactLab&&['clean','repeat'].includes(state.contactLab.mode);
 const repeat=compare&&state.contactLab.mode==='repeat';
 const info=compare?'Тренировка · №97 · '+(repeat?'Два грубых приёма':'Чистая борьба')+
  '<br>Под счётом — напряжение каждой команды от 0 до 100. Сравни, как №97 встречает одну и ту же атаку.':state.trial?'Точный стоп · попытка '+(state.trial.index+1)+' из '+state.trial.total:
  state.creaseDrill?'На пятаке · '+state.creaseDrill.title:
  state.boardDrill?'Борьба у борта · '+state.boardDrill.title:
  state.checkDrill?'Плечом в плечо · '+state.checkDrill.title+' · '+(state.checkDrill.index+1)+' из 3':
  (state.rules&&!state.penaltyShot?'Матч '+state.lines.map(l=>l.all.length).join('×'):modeTitle[state.mode])+(state.mode==='match'?'  ·  Броски '+state.shots[0]+' – '+state.shots[1]+'  ·  Отборы клюшкой '+state.stats.steals[0]+' – '+state.stats.steals[1]+'  ·  Силовые '+state.stats.hits[0]+' – '+state.stats.hits[1]+'  ·  Прижимы '+state.stats.pins[0]+' – '+state.stats.pins[1]:state.mode==='free'?'':'  ·  Броски '+state.shots[0]);
 const penalties=state.rules&&Rink.penalties.report();
 const shape=state.rules&&!state.penaltyShot&&special.scheme(state.lines[0]);
 const empty=state.bench&&!state.penaltyShot&&state.keepers.length<2;
 const scheme=shape?'<div class="gameFacts">'+(empty?'Расстановка':situations[Rink.penalties.short(0)?'kill':'power'])+' · '+special.titles[shape]+'</div>':'';
 panels(cup?Rink.cupPanel.matchTitle():'Пауза',(state.clubs&&state.rules?Rink.interface.pause():info)+scheme+(Rink.squad?.report()||'')+Rink.reactions.report()+(penalties?'<div class="ruleCard"><b>На скамейке штрафников</b>'+penalties+'</div>':''),[
  ['Продолжить',resumeGame,'hot resumeMatch'],
  ...(Rink.main.matchTest?.pause()||[]),
  ...(cup?[Rink.cupPanel.exitOption()]:[]),
  ...Rink.review.options(pauseGame),
  ...(Rink.bench.open()&&!view.demonstrating?[['Замены · '+Rink.benchPanel.title(),Rink.benchPanel.open,'benchBtn',
    view.touch?'Звенья, отдельные игроки и вратарь':hint('bench')+' · скамейка'+(hint('goalie')?'     '+hint('goalie')+' · снять / вернуть ВР':'')]]:[]),
  ...(state.clubs?[['Составы и карточки',()=>Rink.rosterPanel.open(true),'cardsBtn',state.clubs.map(c=>c.abbr+' '+Rink.rosterPanel.round(c)).join('  ×  ')]]:[]),
  ...(compare?[[repeat?'Сравнить · чистая борьба':'Сравнить · два грубых приёма',()=>Rink.scrumPanel.start(repeat?'clean':'repeat'),'compareHeat']]:[]),
  ...(state.contactLab?[['К тренировкам контакта',Rink.scrumPanel.menu]]:state.benchPractice?[['К тренировкам замен',Rink.benchPanel.drills]]:state.penaltyPractice?[['К штрафным упражнениям',Rink.rulePanel.menu]]:Rink.checkpoint.saveOption()),
  ['Камера · '+(Rink.profiles.side?'С трибуны':'За воротами'),()=>Rink.lensPanel.open()],
  ...(!cup&&['match','trio','pair'].includes(state.mode)&&!view.demonstrating?[['Сложность · '+levels[state.difficulty],difficultyMenu]]:[]),
  ...(state.mode==='match'&&!view.demonstrating?[['Тактика · '+plans[state.profilesAI[0]][0],()=>teamMenu(true),'pausePlan']]:[]),
  ...(state.mode==='match'?[]:[['К упражнениям',()=>{lobby();practices()}],['Играть 5×5',()=>startGame('match',false,5)],['Играть 3×3',()=>startGame('match')]]),
  ...(state.rules?[[ 'Почему свисток?',()=>Rink.ruleSchool.last(),'whyCall' ],[ 'Настройки матча · '+state.rules.periods+' × '+state.rules.length+' мин',()=>Rink.rulePanel.open(true),'pausedRules' ]]:[]),
  ['Управление',()=>help(true),'pauseControls'],['Звук',()=>audio.open(),'pauseAudio'],
  ...(cup?[]:[['В главное меню',Rink.checkpoint.regular()?()=>Rink.design.confirmExit(true,false):lobby,'muted']])])
}

function resumeGame(){
 if(state.medical?.choice||document.hidden||view.screen==='play')return;
 Rink.main.resetClock?.();Rink.audio?.transition('resume');Rink.pad.resetMenu?.();audio.unlock();
 if(!view.demonstrating)clearInput();
 view.screen='play';$('shade').hidden=true;$('pad').hidden=!view.touch||view.demonstrating;showHUD()
}
hooks.finish=()=>{
 if(state.aiOnly){match.begin('match',true);
 state.uniform=Rink.kits.resolve(Rink.rosterPanel.selected());return}
 Rink.checkpoint?.discard();
 clearInput();view.screen='end';$('pad').hidden=true;
 if(state.trial){
  const t=state.trial;
  const marks=t.results.map(ok=>'<span class="stop-result '+(ok?'in':'out')+'">'+(ok?'✓':'×')+'</span>').join('');
  panels('В круге '+t.hits+' из '+t.total,'<div class="series">'+marks+'</div>'+(t.hits>=4?'Попробуй тот же манёвр с шайбой.':'На высокой скорости начинай тормозить чуть раньше.'),[
   ['Ещё пять попыток',()=>startGame('stop'),'hot'],['Ведение и бросок',()=>startGame('solo')],
   ['К упражнениям',()=>{lobby();practices()}],['В главное меню',lobby,'muted']],'Точный стоп');
  return
 }
 if(state.contactLab){
  view.screen='end';
  panels('Матч завершён',state.score.join(' — ')+' · Стычки '+state.contactLab.count+Rink.rulePanel.stats(),
   [['Повторить',()=>Rink.scrumPanel.start(state.contactLab.mode),'hot'],['К тренировкам контакта',Rink.scrumPanel.menu],['В главное меню',lobby,'muted']]);
  return
 }
 const stats=[['Замены игроков',state.stats.changes],['Снятия вратаря',state.stats.pulls],['Голы в пустые ворота',state.stats.emptyGoals],['Выигранные вбрасывания',state.stats.draws],['Броски',state.shots],['Из них верхом',state.stats.highShots],['Подкидки',state.stats.saucers],['Отражённые броски',state.saves],['Поймано шайб',state.stats.catches],['Точные пасы',state.stats.complete],['Броски с ходу',state.stats.one],['Добивания',state.stats.followShots],['Голы на добивании',state.stats.followGoals],['Отборы клюшкой',state.stats.steals],['Попытки силового',state.stats.checks],['Силовые',state.stats.hits],['Силовые без шайбы',state.stats.rough],['Из них поздние',state.stats.late],['Выбили шайбу корпусом',state.stats.dislodged],['Сбили с ног',state.stats.falls],['Прижимы у борта',state.stats.pins],['Шайба вышла из борьбы',state.stats.scrums],['Блоки',state.stats.blocks],['Из них активные',state.stats.activeBlocks],['Борьба на пятаке',state.stats.boxes],['Повторные сейвы',state.stats.secondSaves],['Выносы',state.stats.clears]];
 const table=Rink.interface.summary()+(Rink.squad?.report()||'')+Rink.interface.stats([stats[3],stats[4],stats[9],stats[15]])+
  Rink.rulePanel.stats()+Rink.interface.stats(stats.filter((_,i)=>![3,4,9,15].includes(i)))+
  (state.clubs?Rink.reactions.report():'');
 const passes=state.stats.lead[0]+state.stats.stick[0];
 const smart=passes?'<p>Твои умные пасы · на ход '+state.stats.lead[0]+' · под крюк '+state.stats.stick[0]+'</p>':'';
 Rink.main.session?.finish();
 if(state.rules?.stage==='cup'){Rink.cupPanel.finish(table+smart);return}
 const review=Rink.review.capture();
 const showResult=()=>{if(!review){view.screen='end';panels('Матч завершён',table+smart+(Rink.main.matchTest?.result()||''),[...(Rink.main.matchTest?.actions()||[]),['Реванш',()=>startGame('match',false,state.skaterCount,null,{...state.rules,uniform:Rink.kits.snapshot(state.uniform),clubs:state.clubs?.map(c=>c.id)??null}),'hot'],['В главное меню',lobby]]);return}
   Rink.design.result(review,table+smart,()=>startGame('match',false,state.skaterCount,null,{...state.rules,uniform:Rink.kits.snapshot(state.uniform),clubs:state.clubs?.map(c=>c.id)??null}),lobby)};
 const won=state.score[0]>state.score[1];
 Rink.post.final(()=>{showResult();Rink.audio.event(won?'win':'loss')})
};
$('skipStop').onclick=()=>Rink.post.skip();
$('playFive').onclick=()=>Rink.interface.newMatch(5);
$('play').onclick=()=>Rink.interface.newMatch(3);$('practice').onclick=practices;
$('benchB').onclick=()=>{if(view.screen==='play'&&!view.demonstrating)Rink.benchPanel.open()};
$('help').onclick=()=>help();$('sound').onclick=()=>audio.open();$('pause').onclick=pauseGame;
function redo(){
 if(view.screen!=='play')return;
 if(state.contactLab)return Rink.scrumPanel.start(state.contactLab.mode);
 if(state.benchPractice)return Rink.benchPanel.practice(state.benchPractice);
 if(state.penaltyPractice)return Rink.rulePanel.practice(state.penaltyPractice);
 if(state.draw?.practice)return Rink.drawPanel.repeat(state.draw);
 if(state.dekeDrill)return Rink.dekeSchool.retry(state.dekeDrill);
 if(state.ruleDrill)return Rink.ruleSchool.retry(state.ruleDrill);
 if(state.lesson)return Rink.lessons.retry(state.lesson);
 if(state.mode==='match')return;
 if(state.airDrill){
  const next=(state.airDrill.index+1)%3;
  clearInput();match.resetRound(0,'next',false,{index:next});lens.updateCam(1);showHUD();return
 }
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

Object.assign(Rink.ui, { refreshMenu,setPace,paces,levelHints,levels, setLevel, clearInput, write, showHUD, panels, startGame, testMatch, lobby, practices, toggleSound, help, mobileHelp, pauseGame, resumeGame, redo, teachPass, closePlan, closePace, closeGraphics });
})();
