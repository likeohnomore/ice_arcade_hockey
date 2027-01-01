// Все игровые действия и подписи используют одну раскладку. Меню сохраняет Esc, A и B.
'use strict';
Rink.bind=(()=>{
 const {view,ui}=Rink,{$}=view;
 const key='led.input.v3';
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
 const labels={ArrowUp:'↑',ArrowLeft:'←',ArrowDown:'↓',ArrowRight:'→',Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'R Shift',Mouse0:'ЛКМ',Mouse1:'СКМ',Mouse2:'ПКМ',Backspace:'⌫',NumpadAdd:'Num +',NumpadSubtract:'Num −',NumpadMultiply:'Num ×',NumpadDivide:'Num /',NumpadEnter:'Num ↵',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Backquote:'`',Minus:'−',Equal:'=',Period:'.',Comma:',',Slash:'/',Backslash:'\\'};
 const pads=['A','B','X','Y','LB','RB','LT','RT','Back','Start','LS','RS','↑','↓','←','→'];
 const sony=['✕','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3','↑','↓','←','→'];
 const standard={pc:{...legacy.pc,pass:['KeyJ','Mouse2'],shoot:['KeyK','KeyX','Enter','Mouse0'],
    brake:['Space','KeyZ'],slap:['KeyL'],trick:['KeyE'],cut:['KeyI','KeyQ']},pad:legacy.pad};
 const casual={pc:{...legacy.pc,trick:['KeyE']},pad:{...legacy.pad}};
 delete casual.pc.cut;delete casual.pc.hit;delete casual.pad.cut;delete casual.pad.slap;
 const presets={standard,casual};
 const profiles={},schemes={},map={},lookup={},legends=new Map();
 const device=()=>view.device==='pad'?'pad':'pc';
 const selected=(dev=device())=>schemes[dev];
 const contexts={
  attack:['pass','shoot','trick','slap','cut'],
  defense:['switch','hit','poke'],
  draw:['drawPass','drawTie'],
  // These windows are mutually exclusive. Neither consumes a defensive binding.
  rebound:['finish','followSwitch'],net:['cover','netSwitch','netPoke'],
  common:['up','left','down','right','run','brake','aimL','aimR','bench','goalie','repeat','pause']
 };
 const contextOf=Object.fromEntries(Object.entries(contexts).flatMap(([k,list])=>list.map(a=>[a,k])));
 const headings={attack:'С шайбой',defense:'Без шайбы',draw:'Вбрасывание',rebound:'У чужих ворот',net:'У своих ворот',common:'Общее'};
 // В интерфейсе движение видно сразу. В раскладке оно по-прежнему действует во всех ситуациях.
 const directions=['up','left','down','right'];
 const sections=['attack','defense','draw','common','special','movement'];
 const order=[5,0,1,2,4,3];
 const titles=sections.map(k=>k==='movement'?'Движение':headings[k]||'У ворот');
 const movement=[...directions,'run','brake','aimL','aimR'];
 const sectionName=a=>movement.includes(a)?'Движение':headings[contextOf[a]];
 const names={bench:'Замены',goalie:'Снять / вернуть ВР',up:'Вверх',down:'Вниз',left:'Влево',right:'Вправо',
  get aimL(){return Rink.profiles.side?'Прицел вверх':'Прицел влево'},get aimR(){return Rink.profiles.side?'Прицел вниз':'Прицел вправо'},
  run:'Рывок',brake:'Торможение',pass:'Пас',shoot:'Бросок',slap:'Щелчок',cut:'Пас и выход',trick:'Финт',
  switch:'Смена игрока',poke:'Тычок клюшкой',hit:'Силовой / прессинг',drawPass:'Назад / на фланг',drawTie:'Борьба',
  finish:'Добивание',followSwitch:'Смена игрока',netSwitch:'Смена игрока',cover:'Блок / вынос',netPoke:'Тычок клюшкой',
  pause:'Пауза',repeat:'Повтор тренировки'};
 const actionName=a=>names[a];
 let glyph='auto',detected='xbox',mobileAssist=true,mouseLock=true;
 // Мыши могут передавать браузеру номер кнопки или клавишу из профиля драйвера.
 const rawMouse=/^Mouse(?:[0-9]|[12][0-9]|3[01])$/;
 const mouseKey=/^MouseKey:(?:Digit[0-9]|Numpad[0-9]|Key[A-Z]|Minus|Equal|NumpadAdd|NumpadSubtract|F(?:1[3-9]|2[0-4]))$/;
 const isMouse=v=>typeof v==='string'&&(rawMouse.test(v)||mouseKey.test(v));
 const physical=v=>typeof v==='string'&&v.startsWith('MouseKey:')?v.slice(9):v;
 const mouseButton=n=>Number.isInteger(n)&&n>=0&&n<=31?'Mouse'+n:null;
 // До трёх дополнительных полей в прежних пользовательских профилях.
 const extraSlots=4;
 const sensitivity=value=>Number.isFinite(value)?Math.min(250,Math.max(25,Math.round(value/5)*5)):100;
 const glyphMode=()=>glyph==='auto'?detected:glyph;
 let current='pc',category=0,back,editing,testing=false,resetting=false,expires=0,writable=true,mouseEditor=null;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const valid=(dev,code)=>dev==='pad'?Number.isInteger(code)&&code>=0&&code<pads.length:
  typeof code==='string'&&(isMouse(code)||Object.hasOwn(labels,code)||/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Enter|Backspace|CapsLock|Delete|Insert|Home|End|PageUp|PageDown)$/.test(code));
 // Явные пропуски имеют приоритет над автоматической подстановкой.
 // Сначала распределяем пользовательские кнопки, затем недостающие слоты.
 function normalize(dev,base,src){
  const out={},used=new Set();
  for(const [a,slots]of Object.entries(base)){
   const list=Array.isArray(src?.[a])?src[a]:[];
   out[a]=slots.map((_,i)=>{
    if(!Object.hasOwn(list,i))return undefined;
    const v=list[i];
    if(!valid(dev,v)||used.has(physical(v)))return null;
    used.add(physical(v));return v
   })
  }
  for(const [a,slots]of Object.entries(out))slots.forEach((v,i)=>{
   if(v!==undefined)return;
   const d=base[a][i];
   slots[i]=d!=null&&!used.has(physical(d))?d:null;
   if(slots[i]!=null)used.add(physical(d))
  });
  return out
 }
 function split(name,dev,src){
  const old=normalize(dev,presets[name][dev],src),casual=name==='casual';
  const concat=(...actions)=>actions.flatMap(a=>old[a]||[]);
  const swap=casual?old.shoot:concat('pass','cut');
  const contact=casual?concat('pass','trick'):concat('hit','trick','slap');
  const poke=casual?(dev==='pad'?[1]:['KeyC','Mouse1']):old.shoot;
  const group=copy({...old,switch:swap,hit:contact,poke,drawPass:concat('pass','cut'),drawTie:old.shoot,
   finish:concat('shoot','slap'),followSwitch:concat('pass','cut'),cover:contact,netSwitch:swap,netPoke:poke});
  // Дополнительные кнопки относятся к определённой ситуации, а не ко всем действиям сразу.
  if(dev==='pc'&&!casual){
   for(const action of ['hit','cover','slap']){
    const slots=group[action];
    if(!slots||slots.some(isMouse)||[...contexts.common,...contexts[contextOf[action]]].some(a=>group[a]?.includes('Mouse1')))continue;
    slots.push('Mouse1')
   }
  }
  return group
 }
 function set(dev,group){
  const next={},index={};
  for(const [context,items] of Object.entries(contexts)){
   const codes=index[context]=new Map();
   for(const action of items){
    if(!group[action])continue;
    next[action]=group[action].slice();
    for(const val of next[action]){
     if(val==null)continue;
     if(!valid(dev,val)||codes.has(physical(val)))return false;
     codes.set(physical(val),action)
    }
   }
  }
  for(const v of index.common.keys())if(Object.values(index).some(m=>m!==index.common&&m.has(v)))return false;
  map[dev]=next;lookup[dev]=index;legends.clear();return true
 }
 function read(k){try{return JSON.parse(Rink.storage.getItem(k))}catch{return null}}
 const v3=read(key),saved=v3||read('led.input.v2'),old=read('led.input.v1');
 // Движение и прицел используют один профиль ПК. Нажатие WASD не меняет режим подсказок.
 let savedDesktop=saved?.desktop==='pc'?'pc':'mouse',desktop=savedDesktop;
 function setDesktop(mode,persist=true){
  if(!['pc','mouse'].includes(mode)||desktop===mode&&(!persist||savedDesktop===mode))return;
  desktop=mode;
  if(persist){savedDesktop=mode;save()}
 }
 if(saved?.profiles?.legacy||old?.pc||old?.pad)presets.legacy=legacy;
 if(['xbox','ps'].includes(saved?.glyph))glyph=saved.glyph;
 const mobileSwap={attack:false,defense:false,draw:false};
 for(const k in mobileSwap)mobileSwap[k]=saved?.mobileSwap?.[k]===true;
 mobileAssist=saved?.mobileAssist!==false;
 mouseLock=saved?.mouseLock!==false;
 let mouseSpeed=sensitivity(saved?.mouseSpeed);
 function fromProfile(name,dev){
  let src=saved?.profiles?.[name]?.[dev]??(name==='legacy'?old?.[dev]:null);
  if(!v3||!src){
   // В первой версии не было отдельной кнопки щелчка на геймпаде.
   return split(name,dev,name==='legacy'&&dev==='pad'&&src&&!src.slap?{...src,slap:[null]}:src)
  }
  const base=split(name,dev),out={};
  if(name==='casual'&&!v3.desktop){
   // До 08.11 тычок в казуальном режиме по умолчанию был пустым.
   src={...src};
   for(const a of ['poke','netPoke'])if(src[a]?.length===1&&src[a][0]===null)delete src[a]
  }
  for(const items of Object.values(contexts)){
   const same=Object.fromEntries(items.filter(a=>base[a]).map(a=>[a,base[a]]));
   // Дополнительные слоты мыши не вытесняют пользовательские клавиши.
   if(dev==='pc')for(const [a,slots] of Object.entries(same)){
    const n=Array.isArray(src[a])?src[a].length:0;
    if(n>slots.length)same[a]=slots.concat(Array(Math.min(extraSlots,n-slots.length)).fill(null))
   }
   Object.assign(out,normalize(dev,same,src))
  }
  // Неполные профили не должны перекрывать общие команды.
  const global=new Set(contexts.common.flatMap(a=>out[a]||[]).map(physical));
  for(const a in out)if(contextOf[a]!=='common')out[a]=out[a].map(v=>global.has(physical(v))?null:v);
  return out
 }
 for(const name of Object.keys(presets))profiles[name]={pc:fromProfile(name,'pc'),pad:fromProfile(name,'pad')};
 function activate(name,dev){
  schemes[dev]=name;
  if(!set(dev,profiles[name][dev]))set(dev,split(name,dev))
 }
 for(const dev of ['pc','pad']){
  const name=saved?.schemes?.[dev]||saved?.scheme;
  activate(Object.hasOwn(presets,name)?name:presets.legacy?'legacy':'standard',dev)
 }
 function save(){
  for(const dev of ['pc','pad'])profiles[schemes[dev]][dev]=copy(map[dev]);
  try{Rink.storage.setItem(key,JSON.stringify({schemes,glyph,profiles,desktop:savedDesktop,mobileSwap,mobileAssist,mouseLock,mouseSpeed}));writable=true}catch{writable=false}
 }
 function select(name,dev){
  if(!Object.hasOwn(presets,name))return;
  for(const target of dev?[dev]:['pc','pad'])if(name!==schemes[target])activate(name,target);
  save()
 }
 function detect(p){
  const next=/(054c|dualsense|dualshock|playstation|sony interactive|ps[345] controller)/i.test(p?.id||'')?'ps':'xbox';
  if(next===detected)return;
  detected=next;
  if(view.screen==='bindings'&&!editing)paint();
  if(view.screen==='guideA')Rink.design.refreshGuide()
 }
 function setMobileAssist(on){
  mobileAssist=!!on;Rink.keys.defense=null;Rink.cancelContest();save();return writable
 }
 function swapMobile(group){
  if(!Object.hasOwn(mobileSwap,group))return false;
  mobileSwap[group]=!mobileSwap[group];save();return writable
 }
 function label(code,dev=current){if(code==null)return 'Не назначено';
  if(dev==='pad')return (glyphMode()==='ps'?sony:pads)[code];
  if(rawMouse.test(code))return labels[code]||'Мышь '+(Number(code.slice(5))+1);
  if(mouseKey.test(code))return 'Клавиша '+label(physical(code),'pc');
  return labels[code]||code.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ')
 }
 function resetTouch(){
  for(const key in mobileSwap)mobileSwap[key]=false;
  return setMobileAssist(true)
 }
 function hint(action,dev=device()){
  if(!map[dev]?.[action])return '';
  return legend(action,dev)||'Не назначено'
 }
 // Один источник для редактора, справки и нижней строки. Пересборка только при смене раскладки.
 function legend(action,dev=device()){
  const variant=dev==='pad'?glyphMode():desktop;
  let names=legends.get(variant);
  if(!names){
   names={};
   for(const [a,slots] of Object.entries(map[dev])){
    const mouse=dev==='pc'&&variant==='mouse'?slots.find(isMouse):null;
    const primary=mouse??slots.find(v=>v!=null&&!isMouse(v));
    names[a]=primary==null?'':label(primary,dev);
    if(dev==='pc'&&a==='pause'&&!names[a])names[a]='Esc'
   }
   if(dev==='pc'){
    const arrows=['↑','←','↓','→'];
    const rows=directions.map(a=>map.pc[a].filter(v=>v!=null&&(variant==='mouse'||!isMouse(v))).map(v=>label(v,'pc')));
    const basic=rows.every((r,i)=>r.length===2&&r[0]==='WASD'[i]&&r[1]===arrows[i]);
    names.move=basic?rows.map(r=>r[0]).join('')+' / '+arrows.join(''):
     rows.map((r,i)=>r.length?arrows[i]+' '+r.join('/'):'').filter(Boolean).join('  ')
   }else names.move='Левый стик';
   legends.set(variant,names)
  }
  return names[action]||''
 }
 const lookupCode=(dev,code,context='attack')=>lookup[dev].common.get(code)||lookup[dev][context]?.get(code);
 const assigned=(dev,code)=>Object.values(lookup[dev]).some(m=>m.has(code));
 const held=(dev,a,test)=>map[dev][a]?.some(v=>v!=null&&test(physical(v)))??false;
 const driverKey=(action,code)=>map.pc[action]?.includes('MouseKey:'+code)??false;
 function addMouse(group,action,code){
  const slots=group[action],empty=slots.indexOf(null);
  if(empty>=0)slots[empty]=code;
  else slots.push(code)
 }
 function applyMouse(group,message){
  const defaults=split(selected('pc'),'pc');
  for(const [a,slots] of Object.entries(group)){
   const n=defaults[a].length;
   while(slots.length>n&&slots.at(-1)==null)slots.pop();
   if(slots.length>n+extraSlots)return {error:'Сначала освободи одно поле во вкладке «Клавиатура».'}
  }
  if(!set('pc',group))return {error:'Назначения пересекаются. Выбери другую кнопку.'};
  save();return {message:message+(writable?'':' · До закрытия страницы')}
 }
 function assignMouse(action,code,confirmed=false){
  const context=contextOf[action];
  if(!context||!map.pc[action]||(code!==null&&!isMouse(code)))return {error:'Эта кнопка недоступна.'};
  const group=copy(map.pc),index=lookup.pc,key=physical(code),from=index[context].get(key);
  const old=group[action].filter(isMouse);
  if(code!==null){
   const conflict=context==='common'?Object.keys(contexts).find(k=>k!=='common'&&index[k].has(key)):index.common.has(key)?'common':null;
   const owner=conflict?index[conflict].get(key):from;
   if(owner&&!group[owner].includes(code))return {error:label(key,'pc')+' уже назначена на «'+names[owner]+'» на клавиатуре. Выбери свободную клавишу.'};
   if(conflict){
    const section=['rebound','net'].includes(conflict)?'У ворот':sectionName(owner);
    return {error:'Сначала освободи '+label(code,'pc')+' в «'+section+'» у команды «'+names[owner]+'».'}
   }
   if(from===action)return {message:names[action]+' · '+label(code,'pc')};
   if(from){
    const swap=old.length===1;
    if(!confirmed)return {confirm:swap?'Поменять кнопки команд «'+names[from]+'» и «'+names[action]+'»?':
     label(code,'pc')+' занята командой «'+names[from]+'». Передать её команде «'+names[action]+'»?',swap};
    group[from][group[from].indexOf(code)]=swap?old[0]:null
   }
  }
  group[action]=group[action].map(v=>isMouse(v)?null:v);
  if(code!==null)addMouse(group,action,code);
  const empty=[from,action].find(a=>a&&!group[a].some(v=>v!=null));
  return applyMouse(group,names[action]+' · '+(code===null?'Назначение снято':label(code,'pc'))+
    (empty?' · Нет кнопки для «'+names[empty]+'»':''))
 }
 function resetMouse(){
  const group=copy(map.pc),defaults=split(selected('pc'),'pc');
  for(const a in group){
   group[a]=group[a].map(v=>isMouse(v)?null:v);
   for(const v of defaults[a])if(isMouse(v))addMouse(group,a,v)
  }
  return applyMouse(group,'Исходные кнопки мыши восстановлены')
 }
 function note(text,style=''){
  const el=$('bindNote');
  if(!el)return;
  el.textContent=text;el.className=style
 }
 function idle(){
  note(current==='pc'?(mouseEditor?'Клавиши слева, кнопка мыши справа. Нажми «+», чтобы добавить кнопку мыши.':'Выбери назначение и нажми клавишу.'):
    view.connected?'Выбери назначение и нажми кнопку геймпада. Стики отвечают за движение и прицел.':'Подключи геймпад и нажми любую кнопку.')
 }
 function inspect(code,pad){
  const assignments=Object.keys(contexts).flatMap(k=>{
   const a=lookup.pad[k].get(code);
   return a?[headings[k]+' · '+names[a]]:[]
  });
  $('bindName').textContent='Геймпад '+(pad.index+1)+' · Кнопка '+code+(pad.mapping==='standard'?'':' · Нестандартная раскладка');
  $('bindPrompt').textContent=label(code,'pad')+'   ·   '+(assignments.length?'Назначения':'Не назначено');
  $('bindExplanation').textContent=assignments.join('\n')
 }
 function cancel(){
  if(!editing&&!resetting&&!testing)return false;
  testing=false;
  clearTimeout(expires);editing=null;resetting=false;
  if($('emptyA'))$('emptyA').remove();$('bindCover').hidden=true;$('bindReset').textContent='По умолчанию';
  idle();return true
 }
 function close(){
  cancel();$('panel').classList.remove('mapping');back()
 }
 const columns={
  attack:[['Передача и бросок',['pass','shoot']],['Техника',['trick','slap','cut']]],
  defense:[['Выбор игрока',['switch']],['Отбор шайбы',['hit','poke']]],
  draw:[['Выиграть шайбу',['drawPass']],['Связать клюшку',['drawTie']]],
  movement:[['Направление',directions],['Движение и прицел',['run','brake','aimL','aimR']]],
  common:[['Управление матчем',['bench','goalie']],['Общее',['repeat','pause']]],
  special:[['У чужих ворот',contexts.rebound],['У своих ворот',contexts.net]]
 };
 const help={
  attack:'Нажми «Бросок» до приёма паса, чтобы бросить с ходу. За своей синей короткий бросок даёт вынос. Для точного выноса удерживай бросок, задай направление и нажми пас.',
  defense:'Эти команды работают и при свободной шайбе. Нажми коротко для силового или удерживай от 0,18 с для прессинга. Блок, вынос и добивание настраиваются отдельно во вкладке «У ворот».',
  draw:'Нажми по сигналу «Сейчас!». Для паса на фланг укажи направление поперёк льда. Смена назначений здесь не влияет на пас и бросок в матче.',
  common:'Эти кнопки работают во всех игровых ситуациях. Чтобы использовать их в другой вкладке, сначала освободи здесь.',
  special:'При отскоке у чужих ворот нажми «Добивание» до подбора. У своих ворот одна кнопка ставит блок на линии броска или заказывает вынос до подбора. После подбора снова действуют кнопки атаки.'
 };
 function keyFields(action,slots,title,defaults){
  const keyboard=slots.map((code,i)=>({code,i})).filter(({code})=>!isMouse(code));
  const count=defaults.filter(c=>!isMouse(c)).length||1;
  const keys=keyboard.filter(({code},i)=>code!=null||i<count);
  if(!keys.length)keys.push({code:null,i:slots.length});
  const keycaps=keys.map(({code,i})=>
   '<button class="cap'+(code==null?' emptyKey':'')+'" data-action="'+action+'" data-idx="'+i+'" aria-label="'+title+' · '+names[action]+' · '+(i+1)+' · '+label(code)+'">'+label(code)+'</button>').join('');
  if(!mouseEditor)return keycaps;
  const buttons=slots.filter(isMouse).map(b=>label(b,'pc')).join(' / ');
  const caption=buttons||'Назначить';
  const icon='<svg aria-hidden="true" width="13" height="17" viewBox="0 0 16 22" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="1.5" y="1" width="13" height="20" rx="6.5"/><path d="M8 1v7M2 9h12"/></svg>';
  return keycaps+'<button class="mouseAction'+(buttons?' bound':'')+'" data-mouse="'+action+'" aria-haspopup="dialog" aria-label="'+names[action]+' · Мышь · '+caption+'">'+icon+'<span>'+(buttons||'+')+'</span></button>'
 }
 function paint(){
  const section=sections[category],scheme=selected(current),group=map[current];
  const defaults=split(scheme,current);mouseEditor?.stopReset();
  const missing=['pass','shoot','switch','hit','drawPass','drawTie','finish','cover','pause','run','brake',...(current==='pc'?['up','down','left','right']:[])].filter(a=>!group[a]?.some(v=>v!=null&&(mouseEditor||!isMouse(v))));
  const warning=$('bindWarning');
  warning.hidden=!missing.length;
  warning.textContent=missing.length?'Нет кнопки — '+missing.map(a=>names[a]).join(', ')+'.':'';
  for(const el of $('bindModes').querySelectorAll('button')){
   const i=+el.dataset.context;
   el.setAttribute('aria-pressed',String(i===category));
   el.classList.toggle('missing',columns[sections[i]].some(([,actions])=>actions.some(a=>missing.includes(a))))
  }
  $('bindRows').innerHTML=columns[section].map(([title,items])=>'<section><h3>'+title+'</h3>'+items.filter(a=>group[a]).map(a=>
    '<div class="bindRow"><span>'+actionName(a)+'</span><div>'+keyFields(a,group[a],title,defaults[a])+'</div></div>').join('')+'</section>').join('');
  for(const el of $('bindRows').querySelectorAll('button')){
   const a=el.dataset.mouse;
   el.onclick=a?()=>{
    cancel();mouseEditor.begin(sectionName(a),{action:a,name:names[a],buttons:group[a].filter(isMouse)})
   }:()=>begin(el.dataset.action,Number(el.dataset.idx))
  }
  for(const tab of $('bindTabs').querySelectorAll('button'))tab.setAttribute('aria-pressed',String(tab.dataset.dev===(mouseEditor?'mouse':current)));
  $('bindTest').hidden=$('bindGlyphs').hidden=current!=='pad';
  for(const el of $('bindScheme').querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.scheme===scheme));
  for(const el of $('bindGlyphs').querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.glyph===glyph));
  $('bindHelp').textContent=(section==='movement'?help.common:help[section])+(section==='common'?(current==='pc'?' Esc открывает паузу.':' В меню '+label(0)+' подтверждает выбор, '+label(1)+' возвращает назад.'):'');
  idle()
 }
 function restoreFocus(action,index){
  $('bindRows').querySelector('[data-action="'+action+'"][data-idx="'+index+'"]')?.focus({preventScroll:true})
 }
 function begin(action,index){
  cancel();editing={action,index,dev:current};
  $('bindCover').hidden=false;
  $('bindCancel').textContent='Отмена · Esc';
  if(!$('emptyA'))$('bindCancel').insertAdjacentHTML('beforebegin','<button class="btn" id="emptyA">Очистить</button>');
  $('emptyA').onclick=()=>{
   if(!editing)return;
   const group=copy(map[current]);group[action][index]=null;
   if(set(current,group)){save();cancel();paint();note(actionName(action)+' · '+hint(action,current)+(writable?'':' · Только до закрытия страницы'),'warn');restoreFocus(action,index)}
  };
  $('bindExplanation').textContent='Занятая кнопка перейдёт к этой команде только в текущей ситуации.'+(current==='pad'?' Чтобы очистить это поле, держи любую кнопку геймпада одну секунду.':'');
  $('bindName').textContent=sectionName(action)+' · '+actionName(action);
  $('bindPrompt').textContent=current==='pc'?'Нажми клавишу':'Нажми кнопку геймпада';
  expires=setTimeout(cancel,14000)
 }
 function capturePad(buttons,press,now){
  // Смена назначения после отпускания позволяет очистить поле без мыши.
  if(!editing)return;
  if(editing.code==null){
   const code=buttons.findIndex((v,i)=>press(i));
   if(code<0)return;
   if(editing.dev!=='pad'||!valid('pad',code)){capture('pad',code);return}
   editing.code=code;editing.since=now;
   $('bindPrompt').textContent=label(code,'pad')+' · отпусти для назначения'
  }
  const code=editing.code;
  if(now-editing.since>=1000){$('emptyA').click();return}
  if(!buttons[code]){delete editing.code;capture('pad',code)}
 }
 function capture(dev,code){
  if(!editing)return false;
  if(dev!==current||!valid(dev,code)){
   $('bindPrompt').textContent=dev!==current?(current==='pc'?'Жду клавишу или кнопку мыши':'Жду кнопку геймпада'):'Эта кнопка недоступна. Выбери другую.';
   return true
  }
  const {action,index}=editing,group=copy(map[current]),context=contextOf[action];
  const conflict=context==='common'?Object.keys(contexts).find(k=>k!=='common'&&lookup[dev][k].has(code)):lookup[dev].common.has(code)?'common':null;
  if(conflict){
   $('bindPrompt').textContent=label(code)+' · занято';
   const owner=lookup[dev][conflict].get(code);
   $('bindExplanation').textContent='Сначала освободи кнопку в разделе «'+(['net','rebound'].includes(conflict)?'У ворот':sectionName(owner))+'» у команды «'+names[owner]+'». Общие кнопки действуют во всех ситуациях.';
   return true
  }
  const from=lookup[dev][context].get(code);
  if(from)group[from][group[from].findIndex(v=>physical(v)===code)]=null;
  group[action][index]=code;
  if(!set(dev,group))return true;
  save();cancel();paint();
  const msg=from&&from!==action?actionName(action)+' — '+label(code)+'   ·   '+actionName(from)+' — '+hint(from,current):actionName(action)+' — '+label(code);
  note(msg+(writable?'  ✓':'  ·  Только до закрытия страницы'),writable?'ok':'warn');
  restoreFocus(action,index);
  return true
 }
 function show(fromPause,tab=device()==='pc'?desktop:'pad',initial=5){
  if(!fromPause||!view.demonstrating)ui.clearInput();
  $('home').hidden=true;
  setDesktop(tab,false);current=tab==='mouse'?'pc':tab;category=initial;back=()=>Rink.design.closeControls(fromPause);view.screen='bindings';
  ui.panels('Управление','',[]);
  const panel=$('panel');panel.classList.add('mapping');panel.querySelector('.list').remove();
  panel.insertAdjacentHTML('beforeend',`
   ${Rink.design.controlTabs(tab)}
   <div class="bindOptions">
   <div id="bindScheme" role="group" aria-label="Схема управления"><button data-scheme="casual">Казуал</button><button data-scheme="standard">Стандарт</button></div>
   <div id="bindGlyphs" role="group" aria-label="Обозначения кнопок"><button data-glyph="auto">Авто</button><button data-glyph="xbox">Xbox</button><button data-glyph="ps">PlayStation</button></div>
   </div>
   <div id="bindModes" role="group" aria-label="Ситуация"></div>
   <div id="bindWarning" role="status" hidden></div>
   <div id="bindNote" aria-live="polite"></div><div id="bindRows"></div>
   ${tab==='mouse'?Rink.mouseMenu.commands:''}
   <p id="bindHelp"></p>
   <footer><button id="bindTips">Подсказки</button><button id="bindReset">По умолчанию</button><button id="bindTest">Проверить кнопки</button><button id="bindDone">Назад</button></footer>
   <div id="bindCover" hidden><div><h3 id="bindName"></h3><b id="bindPrompt" aria-live="polite"></b><p id="bindExplanation"></p><button id="bindCancel">Отмена · Esc</button></div></div>`);
  mouseEditor=tab==='mouse'?Rink.mouseMenu.mount(paint,note):null;
  order.forEach(i=>{
   const b=document.createElement('button');b.textContent=titles[i];b.dataset.context=i;
   b.onclick=()=>{cancel();category=i;paint()};$('bindModes').append(b)
  });
  if(presets.legacy)$('bindScheme').insertAdjacentHTML('beforeend','<button data-scheme="legacy">Мои · 03.06a</button>');
  for(const el of panel.querySelectorAll('[data-scheme],[data-glyph]'))el.onclick=()=>{
   cancel();
   if(el.dataset.scheme)select(el.dataset.scheme,current);
   else{glyph=el.dataset.glyph;save()}
   paint();if(!writable)note('Настройка действует до закрытия страницы','warn')
  };
  Rink.design.wireControls(fromPause,()=>category);
  $('bindTips').onclick=()=>{
   cancel();panel.classList.remove('mapping');Rink.design.guide(fromPause,tab,category)
  };
  $('bindReset').onclick=()=>{
   if(!resetting){
    resetting=true;$('bindReset').textContent='Подтвердить сброс';
    note(current==='pc'&&!mouseEditor?'Вернуть клавиши по умолчанию? Кнопки мыши сохранятся.':
     'Сбросить все ситуации для '+(current==='pad'?'геймпада':'клавиатуры и мыши')+' в этой схеме?','warn');
    expires=setTimeout(cancel,5000);return
   }
   const defaults=split(selected(current),current);
   if(current==='pc'&&!mouseEditor){
    for(const a in defaults){
     defaults[a]=defaults[a].map(v=>isMouse(v)?null:v);
     for(const v of map.pc[a].filter(isMouse))addMouse(defaults,a,v)
    }
   }
   if(!set(current,defaults)){cancel();note('Назначения пересекаются. Выбери другую кнопку.','warn');return}
   save();cancel();paint();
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
  panel.scrollTop=0;Rink.chromeUI.mount(panel,'bindings');
  $('bindTabs').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
 }
 addEventListener('keydown',e=>{
  if(view.screen!=='bindings'||$('mouseListen')?.open)return;
  if(e.code==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();
   if(!e.repeat&&!cancel())close();return
  }
  if(testing&&e.code==='Tab'){e.preventDefault();return}
  if(!editing)return;
  if(e.code==='Delete'&&current==='pad'){e.preventDefault();$('emptyA').click();return}
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat)capture('pc',e.code)
 },true);
 addEventListener('pointerdown',e=>{
  if(!editing||e.target===$('emptyA')||e.target===$('bindCancel'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.pointerType==='mouse'&&current==='pc')$('bindPrompt').textContent='Нажми клавишу';
 },true);
 addEventListener('blur',()=>{if(view.screen==='bindings')cancel()});
 return {hint,label,lookupCode,assigned,selected,held,show,cancel,close,capture,capturePad,idle,detect,select,swapMobile,setMobileAssist,
  mouseButton,driverKey,assignMouse,resetMouse,order,titles,legend,resetTouch,setDesktop,get desktop(){return desktop},
  get mouseSpeed(){return mouseSpeed},setMouseSpeed(value){mouseSpeed=sensitivity(value);save();return writable},
  get mouseLock(){return mouseLock},setMouseLock(on){mouseLock=!!on;save();return writable},
  get mobileAssist(){return mobileAssist},
  inspect,get testing(){return testing},get editing(){return editing},get scheme(){return selected()},get casual(){return selected()==='casual'},isSwapped:group=>mobileSwap[group]===true}
})();
