// Все игровые действия и подписи используют одну раскладку. Меню сохраняет Esc, A и B.
'use strict';
Rink.bind=(()=>{
 const {view,ui}=Rink,{$}=view;
 const key='led.input.v2';
 const legacy={
  pc:{
   up:['KeyW','ArrowUp'],left:['KeyA','ArrowLeft'],down:['KeyS','ArrowDown'],right:['KeyD','ArrowRight'],
   run:['ShiftLeft','ShiftRight'],brake:['KeyZ'],aimL:['KeyU'],aimR:['KeyO'],
   pass:['Space','KeyJ','Mouse2'],shoot:['KeyX','KeyK','Enter','Mouse0'],
   trick:['KeyE','KeyL'],cut:['KeyQ'],hit:['KeyC'],pause:['KeyP'],repeat:['KeyR'],bench:['KeyB'],goalie:['KeyG']
  },
  pad:{
   up:[12],left:[14],down:[13],right:[15],run:[7],brake:[6],
   pass:[0,11],shoot:[2,5],trick:[4],slap:[1],cut:[3],pause:[9],repeat:[8],bench:[10]
  }
 };
 const names={bench:'Замены',goalie:'Снять / вернуть ВР',up:'Вверх',down:'Вниз',left:'Влево',right:'Вправо',get aimL(){return Rink.profiles.side?'Прицел вверх':'Прицел влево'},get aimR(){return Rink.profiles.side?'Прицел вниз':'Прицел вправо'},run:'Рывок',brake:'Торможение',pass:'Пас / смена',shoot:'Бросок / тычок',slap:'Щелчок / силовой',cut:'Пас и выход',trick:'Финт / силовой',hit:'Силовой приём',pause:'Пауза',repeat:'Повтор тренировки'};
 const labels={ArrowUp:'↑',ArrowLeft:'←',ArrowDown:'↓',ArrowRight:'→',Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'R Shift',Mouse0:'ЛКМ',Mouse1:'СКМ',Mouse2:'ПКМ',Backspace:'⌫',NumpadAdd:'Num +',NumpadSubtract:'Num −',NumpadMultiply:'Num ×',NumpadDivide:'Num /',NumpadEnter:'Num ↵',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Backquote:'`',Minus:'−',Equal:'=',Period:'.',Comma:',',Slash:'/',Backslash:'\\'};
 const pads=['A','B','X','Y','LB','RB','LT','RT','Back','Start','LS','RS','↑','↓','←','→'];
 const sony=['✕','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3','↑','↓','←','→'];
 const standard={pc:{...legacy.pc,pass:['KeyJ','Mouse2'],shoot:['KeyK','KeyX','Enter','Mouse0'],
    brake:['Space','KeyZ'],slap:['KeyL'],trick:['KeyE'],cut:['KeyI','KeyQ']},pad:legacy.pad};
 const casual={pc:{...legacy.pc,trick:['KeyE']},pad:{...legacy.pad}};
 delete casual.pc.cut;delete casual.pc.hit;delete casual.pad.cut;delete casual.pad.slap;
 const presets={standard,casual};
 const map={},lookup={pc:new Map(),pad:new Map()};
 let defaults=standard,scheme='standard',glyph='auto',detected='xbox',mobileDeke='off',mobileAssist=true;
 const profiles={};
 const glyphMode=()=>glyph==='auto'?detected:glyph;
 function actionName(a){
  if(scheme==='casual'&&a==='pass')return 'Пас / силовой';
  if(scheme==='casual'&&a==='shoot')return 'Бросок / смена';
  return names[a]
 }
 let current='pc',back,editing,testing=false,resetting=false,expires=0,writable=true;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const valid=(dev,code)=>dev==='pad'?Number.isInteger(code)&&code>=0&&code<pads.length:
  typeof code==='string'&&(Object.hasOwn(labels,code)||/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Enter|Backspace|CapsLock|Delete|Insert|Home|End|PageUp|PageDown)$/.test(code));
 function set(dev,group){
  // Сохраняем старые назначения и явные пропуски. Свободную кнопку выбирает игрок.
  if(group&&typeof group==='object'){
   group={...group};
   for(const action of ['bench','goalie']){
    if(!defaults[dev][action])continue;
    const occupied=Object.entries(group).filter(([a])=>a!==action&&Object.hasOwn(defaults[dev],a)).flatMap(([,v])=>v);
    if(!group[action]||group[action][0]!=null&&occupied.includes(group[action][0]))group[action]=[null]
   }
  }
  const fresh=new Map();
  for(const [a,items] of Object.entries(defaults[dev])){
   const list=group?.[a];
   if(!Array.isArray(list)||list.length!==items.length)return false;
   for(const val of list){if(val===null)continue;
    if(!valid(dev,val)||fresh.has(val))return false;
    fresh.set(val,a)
   }
  }
  map[dev]=Object.fromEntries(Object.keys(defaults[dev]).map(a=>[a,group[a].slice()]));
  lookup[dev]=fresh;return true
 }
 function read(k){try{return JSON.parse(Rink.storage.getItem(k))}catch{return null}}
 const saved=read(key),old=read('led.input.v1');
 // Старые страницы продолжают читать собственные настройки.
 if(old?.pad&&typeof old.pad==='object'&&!old.pad.slap){
  old.pad.slap=[null]
 }
 if(saved?.profiles?.legacy||old?.pc||old?.pad){
  presets.legacy=legacy;profiles.legacy=old
 }
 for(const name of Object.keys(presets))if(saved?.profiles?.[name])profiles[name]=saved.profiles[name];
 if(['xbox','ps'].includes(saved?.glyph))glyph=saved.glyph;
 if(['button','swipe'].includes(saved?.mobileDeke))mobileDeke=saved.mobileDeke;
 mobileAssist=saved?.mobileAssist!==false;
 function activate(name){
  scheme=name;defaults=presets[scheme];
  for(const dev of ['pc','pad'])if(!set(dev,profiles[scheme]?.[dev]))set(dev,defaults[dev])
 }
 activate(Object.hasOwn(presets,saved?.scheme)?saved.scheme:presets.legacy?'legacy':'standard');
 function save(){
  profiles[scheme]=copy(map);
  try{Rink.storage.setItem(key,JSON.stringify({scheme,glyph,profiles,mobileDeke,mobileAssist}));writable=true}catch{writable=false}
 }
 function select(name){
  if(!Object.hasOwn(presets,name)||name===scheme)return;
  profiles[scheme]=copy(map);activate(name);save()
 }
 function detect(p){
  const next=/(054c|dualsense|dualshock|playstation|sony interactive|ps[345] controller)/i.test(p?.id||'')?'ps':'xbox';
  if(next===detected)return;
  detected=next;
  if(view.screen==='bindings'&&!editing)paint()
 }
 function setMobileAssist(on){
  mobileAssist=!!on;Rink.keys.defense=null;Rink.cancelContest();save();return writable
 }
 function setMobileDeke(mode){
  if(['off','button','swipe'].includes(mode)){mobileDeke=mode;save()}
  return writable
 }
 function label(code,dev=current){if(code==null)return 'Не назначено';
  if(dev==='pad')return (glyphMode()==='ps'?sony:pads)[code];
  return labels[code]||code.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ')
 }
 function hint(action,dev=view.device==='pad'?'pad':'pc'){
  return map[dev][action]?label(map[dev][action].find(v=>v!=null),dev):''
 }
 const lookupCode=(dev,code)=>lookup[dev].get(code);
 const held=(dev,a,test)=>map[dev][a]?.some(v=>v!=null&&test(v))??false;
 function note(text,style=''){
  const el=$('bindNote');
  if(!el)return;
  el.textContent=text;el.className=style
 }
 function idle(){
  note(current==='pc'?'Выбери кнопку и нажми новую клавишу или кнопку мыши.':
    view.connected?'Выбери действие и нажми кнопку геймпада. Стики управляют движением и прицелом.':'Подключи геймпад и нажми любую кнопку.')
 }
 function inspect(code,pad){
  const action=lookupCode('pad',code);
  const mark=label(code,'pad');
  $('bindName').textContent='Геймпад '+(pad.index+1)+' · Кнопка '+code+(pad.mapping==='standard'?'':' · Нестандартная раскладка');
  $('bindPrompt').textContent=(mark?mark+'   ·   ':'')+(action?actionName(action):'Не назначена')
 }
 function cancel(){
  if(!editing&&!resetting&&!testing)return false;
  testing=false;
  clearTimeout(expires);editing=null;resetting=false;
  if($('emptyA'))$('emptyA').remove();$('bindCover').hidden=true;$('bindReset').textContent='Сбросить';
  idle();return true
 }
 function close(){
  cancel();$('panel').classList.remove('mapping');back()
 }
 function paint(){
  const groups=[['Движение',['up','left','down','right','run','brake','aimL','aimR','bench','goalie']],['Действия',['pass','shoot','slap','trick','cut','hit','repeat','pause']]];
  $('bindRows').innerHTML=groups.map(([group,items])=>'<section><h3>'+group+'</h3>'+items.filter(a=>map[current][a]).map(a=>
    '<div class="bindRow"><span>'+actionName(a)+'</span><div>'+map[current][a].map((code,i)=>
     '<button class="cap" data-action="'+a+'" data-idx="'+i+'" aria-label="'+actionName(a)+' · '+label(code)+'">'+label(code)+'</button>').join('')+'</div></div>').join('')+'</section>').join('');
  for(const el of $('bindRows').querySelectorAll('button')){
   el.onclick=()=>begin(el.dataset.action,Number(el.dataset.idx))
  }
  for(const tab of $('bindTabs').querySelectorAll('button'))tab.setAttribute('aria-pressed',String(tab.dataset.dev===current));
  $('bindTest').hidden=$('bindGlyphs').hidden=current!=='pad';
  for(const el of $('bindScheme').querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.scheme===scheme));
  for(const el of $('bindGlyphs').querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.glyph===glyph));
  $('bindHelp').textContent=(current==='pc'?'Мышь задаёт прицел. Esc открывает паузу. ':
   'Рывок — отклони левый стик и держи '+hint('run',current)+'. '+(scheme==='casual'?'На краю стика он включается и без кнопки. ':'')+
   'Золотое кольцо под игроком показывает ускорение. '+
   'Правый уточняет прицел. В меню '+label(0)+' подтверждает выбор, '+label(1)+' возвращает назад. ')+
   (scheme==='casual'?'На ходу быстро покажи движение в одну сторону и уйди в другую. ':hint('trick',current)+' + направление — финт. Для связки удерживай кнопку. ')+
   'Смотри «Тренировка → Атака → Школа финтов». '+
   'Вбрасывание по сигналу «Сейчас!». '+hint('pass',current)+' — назад, с направлением поперёк льда — на фланг. '+hint('shoot',current)+' — борьба. '+
   hint('shoot',current)+' — коротко низом, удерживай для броска верхом. Синий пунктир паса означает подкидку через крюк. '+
   'За своей синей короткое нажатие броска даёт вынос вдоль борта, от 0,23 с — бросок по воротам. Для точного выноса в любой зоне зажми бросок, укажи направление и нажми пас. '+
   'В защите '+(scheme==='casual'?map[current].pass.filter(n=>n!=null).map(n=>label(n)).join(' или ')||'Не назначено':hint('hit',current)||hint('trick',current))+' — коротко для силового, держи от 0,18 с для прессинга клюшкой. Отпускание завершает прессинг. Оранжевое кольцо отмечает игрока с шайбой, фиолетовое — без шайбы. '+
   'Направление движения выбирает соперника без шайбы. '+
   (scheme==='casual'?'Умный пас выбирает передачу под крюк или на ход. Укажи направление, чтобы выбрать партнёра. ':'')+
   'Смени направление во время паса для поправки приёма. '+
   (scheme==='casual'?'Кнопка паса':'Кнопка силового')+' у своих ворот включает блок на линии броска или вынос при подборе. У чужих ворот нажми бросок до подбора, чтобы добить.';
  idle()
 }
 function begin(action,index){
  cancel();editing={action,index,dev:current};
  $('bindCover').hidden=false;
  $('bindCancel').textContent='Отмена · Esc';
   if(!$('emptyA'))$('bindCancel').insertAdjacentHTML('beforebegin','<button class="btn" id="emptyA">Очистить</button>');
   $('emptyA').onclick=()=>{
    if(!editing)return;
    const group=copy(map[current]);group[action][index]=null;
    if(set(current,group)){save();cancel();paint();note(actionName(action)+' · '+hint(action,current),'warn')}
   };
  $('bindExplanation').textContent='Если кнопка занята, прежнее назначение очистится.';
  $('bindName').textContent=actionName(action);
  $('bindPrompt').textContent=current==='pc'?'Нажми клавишу или кнопку мыши':'Нажми кнопку геймпада';
  expires=setTimeout(cancel,14000)
 }
 function capture(dev,code){
  if(!editing)return false;
  if(dev!==current||!valid(dev,code)){
   $('bindPrompt').textContent=dev!==current?(current==='pc'?'Жду клавишу или кнопку мыши':'Жду кнопку геймпада'):'Эта кнопка недоступна. Выбери другую.';
   return true
  }
  const {action,index}=editing,group=copy(map[current]);
  const from=lookupCode(dev,code);
  if(from)group[from][group[from].indexOf(code)]=null;
  group[action][index]=code;
  if(!set(dev,group))return true;
  save();cancel();paint();
  const msg=from&&from!==action?actionName(action)+' — '+label(code)+'   ·   '+actionName(from)+' — '+hint(from,current):actionName(action)+' — '+label(code);
  note(msg+(writable?'  ✓':'  ·  Только до закрытия страницы'),writable?'ok':'warn');
  $('bindRows').querySelector('[data-action="'+action+'"][data-idx="'+index+'"]').focus({preventScroll:true});
  return true
 }
 function show(fromPause,tab=view.device==='pad'?'pad':'pc'){
  if(!fromPause||!view.demonstrating)ui.clearInput();
  current=tab;back=()=>Rink.design.guide(fromPause,current);view.screen='bindings';
  ui.panels('Управление','',[]);
  const panel=$('panel');panel.classList.add('mapping');panel.querySelector('.list').remove();
  panel.insertAdjacentHTML('beforeend',`
   <div id="bindTabs"><button data-dev="pc">Клавиатура и мышь</button><button data-dev="pad">Геймпад</button></div>
   <div class="bindOptions">
   <div id="bindScheme" role="group" aria-label="Схема управления"><button data-scheme="casual">Казуал</button><button data-scheme="standard">Стандарт</button></div>
   <div id="bindGlyphs" role="group" aria-label="Обозначения кнопок"><button data-glyph="auto">Авто</button><button data-glyph="xbox">Xbox</button><button data-glyph="ps">PlayStation</button></div>
   </div>
   <div id="bindNote" aria-live="polite"></div><div id="bindRows"></div>
   <p id="bindHelp"></p>
   <footer><button id="bindReset">Сбросить</button><button id="bindTest">Проверить кнопки</button><button id="bindDone">Понятно</button></footer>
   <div id="bindCover" hidden><div><h3 id="bindName"></h3><b id="bindPrompt" aria-live="polite"></b><p id="bindExplanation"></p><button id="bindCancel">Отмена · Esc</button></div></div>`);
  if(presets.legacy)$('bindScheme').insertAdjacentHTML('beforeend','<button data-scheme="legacy">Мои · 03.06a</button>');
  for(const el of panel.querySelectorAll('[data-scheme],[data-glyph]'))el.onclick=()=>{
   cancel();
   if(el.dataset.scheme)select(el.dataset.scheme);
   else{glyph=el.dataset.glyph;save()}
   paint();if(!writable)note('Настройка действует до закрытия страницы','warn')
  };
  $('bindTabs').querySelectorAll('button').forEach(el=>el.onclick=()=>{
   cancel();current=el.dataset.dev;paint()
  });
  $('bindReset').onclick=()=>{
   if(!resetting){
    resetting=true;$('bindReset').textContent='Подтвердить сброс';
    note('Восстановить исходные кнопки для этой вкладки?','warn');
    expires=setTimeout(cancel,5000);return
   }
   set(current,defaults[current]);save();cancel();paint();
   note(writable?'Исходные кнопки восстановлены':'Исходные кнопки восстановлены до закрытия страницы',writable?'ok':'warn')
  };
  $('bindTest').onclick=()=>{
   cancel();testing=true;
   $('bindName').textContent='Проверка кнопок';
   $('bindPrompt').textContent='Нажми кнопку геймпада';
   $('bindExplanation').textContent='Покажем, какую кнопку видит браузер и какое действие ей назначено. Настройки сохранятся без изменений.';
   $('bindCancel').textContent='Завершить · '+label(9,'pad')+' / Esc';
   $('bindCover').hidden=false;
   $('bindCancel').focus({preventScroll:true})
  };
  $('bindDone').onclick=close;
  $('bindCancel').onclick=cancel;
  paint();
  panel.scrollTop=0;Rink.chromeUI.mount(panel,'bindings')
 }
 addEventListener('keydown',e=>{
  if(view.screen!=='bindings')return;
  if(e.code==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat&&!cancel())close();return
  }
  if(testing&&e.code==='Tab'){e.preventDefault();return}
  if(!editing)return;
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat)capture('pc',e.code)
 },true);
 addEventListener('pointerdown',e=>{
  if(!editing||e.target===$('emptyA')||e.target===$('bindCancel'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.pointerType==='mouse'&&current==='pc'){
   // Убираем перекрытие только после отпускания, чтобы щелчок не изменил соседний пункт.
   const was=editing;
   addEventListener('pointerup',up=>{
    if(editing===was){up.preventDefault();setTimeout(()=>{if(editing===was)capture('pc','Mouse'+e.button)},0)}
   },{once:true,capture:true})
  }
 },true);
 addEventListener('blur',()=>{if(view.screen==='bindings')cancel()});
 return {hint,label,lookupCode,held,show,cancel,close,capture,idle,detect,select,setMobileDeke,setMobileAssist,
  get mobileAssist(){return mobileAssist},
  inspect,get testing(){return testing},get editing(){return editing},get scheme(){return scheme},get casual(){return scheme==='casual'},get mobileDeke(){return mobileDeke}}
})();
