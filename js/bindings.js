// Все игровые действия и подписи используют одну раскладку. Меню сохраняет Esc, A и B.
'use strict';
Rink.bind=(()=>{
 const {view,ui}=Rink,{$}=view;
 const key='led.input.v1';
 const defaults={
  pc:{
   up:['KeyW','ArrowUp'],left:['KeyA','ArrowLeft'],down:['KeyS','ArrowDown'],right:['KeyD','ArrowRight'],
   run:['ShiftLeft','ShiftRight'],brake:['KeyZ'],aimL:['KeyU'],aimR:['KeyO'],
   pass:['Space','KeyJ','Mouse2'],shoot:['KeyX','KeyK','Enter','Mouse0'],
   trick:['KeyE','KeyL'],cut:['KeyQ'],hit:['KeyC'],pause:['KeyP'],repeat:['KeyR']
  },
  pad:{
   up:[12],left:[14],down:[13],right:[15],run:[7],brake:[6],
   pass:[0,11],shoot:[2,5],trick:[4],slap:[1],cut:[3],pause:[9],repeat:[8]
  }
 };
 const names={up:'Вверх',down:'Вниз',left:'Влево',right:'Вправо',get aimL(){return Rink.profiles.side?'Прицел вверх':'Прицел влево'},get aimR(){return Rink.profiles.side?'Прицел вниз':'Прицел вправо'},run:'Рывок',brake:'Торможение',pass:'Пас / смена',shoot:'Бросок / тычок',slap:'Щелчок / силовой',cut:'Пас и выход',trick:'Финт / силовой',hit:'Силовой приём',pause:'Пауза',repeat:'Повтор тренировки'};
 const labels={ArrowUp:'↑',ArrowLeft:'←',ArrowDown:'↓',ArrowRight:'→',Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'R Shift',Mouse0:'ЛКМ',Mouse1:'СКМ',Mouse2:'ПКМ',Backspace:'⌫',NumpadAdd:'Num +',NumpadSubtract:'Num −',NumpadMultiply:'Num ×',NumpadDivide:'Num /',NumpadEnter:'Num ↵',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Backquote:'`',Minus:'−',Equal:'=',Period:'.',Comma:',',Slash:'/',Backslash:'\\'};
 const pads=['A','B','X','Y','LB','RB','LT','RT','Back','Start','LS','RS','↑','↓','←','→'];
 const map={},lookup={pc:new Map(),pad:new Map()};
 let current='pc',back,editing,resetting=false,expires=0,writable=true;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const valid=(dev,code)=>dev==='pad'?Number.isInteger(code)&&code>=0&&code<pads.length:
  typeof code==='string'&&(Object.hasOwn(labels,code)||/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Enter|Backspace|CapsLock|Delete|Insert|Home|End|PageUp|PageDown)$/.test(code));
 function set(dev,group){
  const fresh=new Map();
  for(const [a,items] of Object.entries(defaults[dev])){
   const list=group?.[a];
   if(!Array.isArray(list)||list.length!==items.length)return false;
   for(const val of list){
    if(!valid(dev,val)||fresh.has(val))return false;
    fresh.set(val,a)
   }
  }
  map[dev]=Object.fromEntries(Object.keys(defaults[dev]).map(a=>[a,group[a].slice()]));
  lookup[dev]=fresh;return true
 }
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 // Раскладка V03.5 остаётся рабочей. Новую команду ставим на незанятую кнопку.
 if(saved?.pad&&typeof saved.pad==='object'&&!saved.pad.slap){
  const taken=Object.values(saved.pad).flat();
  saved.pad.slap=[pads.findIndex((_,i)=>!taken.includes(i))]
 }
 for(const dev of ['pc','pad'])if(!set(dev,saved?.[dev]))set(dev,defaults[dev]);
 function save(){
  try{localStorage.setItem(key,JSON.stringify(map));writable=true}catch{writable=false}
 }
 function label(code,dev=current){
  if(dev==='pad')return pads[code];
  return labels[code]||code.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ')
 }
 function hint(action,dev=view.device==='pad'?'pad':'pc'){
  return label(map[dev][action][0],dev)
 }
 const lookupCode=(dev,code)=>lookup[dev].get(code);
 const held=(dev,a,test)=>map[dev][a].some(test);
 function note(text,style=''){
  const el=$('bindNote');
  if(!el)return;
  el.textContent=text;el.className=style
 }
 function idle(){
  note(current==='pc'?'Выбери кнопку и нажми новую клавишу или кнопку мыши.':
    view.connected?'Выбери действие и нажми кнопку геймпада. Стики управляют движением и прицелом.':'Подключи геймпад и нажми любую кнопку.')
 }
 function cancel(){
  if(!editing&&!resetting)return false;
  clearTimeout(expires);editing=null;resetting=false;
  $('bindCover').hidden=true;$('bindReset').textContent='Сбросить';
  idle();return true
 }
 function close(){
  cancel();$('panel').classList.remove('mapping');back()
 }
 function paint(){
  const groups=[['Движение',['up','left','down','right','run','brake','aimL','aimR']],['Действия',['pass','shoot','slap','trick','cut','hit','repeat','pause']]];
  $('bindRows').innerHTML=groups.map(([group,items])=>'<section><h3>'+group+'</h3>'+items.filter(a=>map[current][a]).map(a=>
    '<div class="bindRow"><span>'+names[a]+'</span><div>'+map[current][a].map((code,i)=>
     '<button class="cap" data-action="'+a+'" data-idx="'+i+'" aria-label="'+names[a]+' · '+label(code)+'">'+label(code)+'</button>').join('')+'</div></div>').join('')+'</section>').join('');
  for(const el of $('bindRows').querySelectorAll('button')){
   el.onclick=()=>begin(el.dataset.action,Number(el.dataset.idx))
  }
  for(const tab of $('bindTabs').querySelectorAll('button'))tab.setAttribute('aria-pressed',String(tab.dataset.dev===current));
  $('bindHelp').textContent=current==='pc'?'Короткое нажатие — кистевой бросок, удержание — щелчок. Мышью можно выбрать угол. Esc всегда открывает паузу.':'Левый стик задаёт движение и направление. Правый уточняет прицел '+(Rink.profiles.side?'вверх или вниз.':'влево или вправо.')+' В меню A подтверждает выбор, B возвращает назад.';
  idle()
 }
 function begin(action,index){
  cancel();editing={action,index,dev:current};
  $('bindCover').hidden=false;
  $('bindName').textContent=names[action];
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
  const from=lookupCode(dev,code),old=group[action][index];
  if(from)group[from][group[from].indexOf(code)]=old;
  group[action][index]=code;
  if(!set(dev,group))return true;
  save();cancel();paint();
  const msg=from&&from!==action?names[action]+' — '+label(code)+'   ·   '+names[from]+' — '+label(old):names[action]+' — '+label(code);
  note(msg+(writable?'  ✓':'  ·  Только до закрытия страницы'),writable?'ok':'warn');
  $('bindRows').querySelector('[data-action="'+action+'"][data-idx="'+index+'"]').focus({preventScroll:true});
  return true
 }
 function show(fromPause,tab=view.device==='pad'?'pad':'pc'){
  if(!fromPause||!view.demonstrating)ui.clearInput();
  current=tab;back=fromPause?ui.pauseGame:ui.lobby;view.screen='bindings';
  ui.panels('Управление','',[]);
  const panel=$('panel');panel.classList.add('mapping');panel.querySelector('.list').remove();
  panel.insertAdjacentHTML('beforeend',`
   <div id="bindTabs"><button data-dev="pc">Клавиатура и мышь</button><button data-dev="pad">Геймпад</button></div>
   <div id="bindNote" aria-live="polite"></div><div id="bindRows"></div>
   <p id="bindHelp"></p>
   <footer><button id="bindReset">Сбросить</button><button id="bindDone">Понятно</button></footer>
   <div id="bindCover" hidden><div><h3 id="bindName"></h3><b id="bindPrompt"></b><p>Если кнопка занята, действия обменяются кнопками.</p><button id="bindCancel">Отмена · Esc</button></div></div>`);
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
  $('bindDone').onclick=close;
  $('bindCancel').onclick=cancel;
  paint();
  panel.scrollTop=0
 }
 addEventListener('keydown',e=>{
  if(view.screen!=='bindings')return;
  if(e.code==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat&&!cancel())close();return
  }
  if(!editing)return;
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat)capture('pc',e.code)
 },true);
 addEventListener('pointerdown',e=>{
  if(!editing||e.target===$('bindCancel'))return;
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
 return {hint,label,lookupCode,held,show,cancel,close,capture,idle,get editing(){return editing}}
})();
