'use strict';
// One shell for menu dialogs. Reparent real controls so callbacks, disabled
// state and gamepad bindings stay attached. Nothing here runs on match frames.
Rink.chromeUI=(()=>{
 const iconPaths={
  left:'M20 12H4l7-7m-7 7 7 7',right:'M4 12h16l-7-7m7 7-7 7',
  play:'M6 4v16l13-8Z',check:'m4 12 5 5L20 6',
  chart:'M4 20V9h3v11zm7 0V4h3v16zm7 0v-8h3v8z',
  swap:'M3 8h17l-5-5M21 16H4l5 5',
  fans:'M9 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0M6 20v-1a6 6 0 0 1 12 0v1M6 5a2.5 2.5 0 0 0 0 5m12-5a2.5 2.5 0 0 1 0 5M1 18a6 6 0 0 1 5-6m17 6a6 6 0 0 0-5-6',
  jersey:'M8 3Q12 10 16 3l6 4-3 5-2-1v10H7V11l-2 1-3-5Z',
  tactic:'M4 21q0-15 16-15l-4-4m4 4-4 4m-5 5 6 6m-6 0 6-6M3 5a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
  clock:'M12 5a8 8 0 1 0 .1 0M12 9v5l3 1M9 2h6',
  save:'M4 3h12l5 5v13H4zM8 3v6h7V3M8 21v-7h9v7',
  whistle:'M6 8a6 6 0 1 0 7 7l8-3V8h-6v2h-3V8H6zm-1 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3 3l2 2M9 2v3',
  exit:'M12 3H4v18h8m-2-9h12l-5-5m5 5-5 5',
  screen:'M2 4h20v13H2zm10 13v4m-5 0h10',
  video:'M2 6h13v12H2zm13 4 7-4v12l-7-4',
  sound:'M3 9h4l5-5v16l-5-5H3zm13 0q3 3 0 6m3-9q6 6 0 12',
  pad:'M7 6h10q4 0 5 11 0 5-6-2H8q-6 7-6 2Q3 6 7 6zm-2 5h4m-2-2v4m8-1h.1m2-2h.1',
  tune:'M3 6h4m4 0h10M3 17h10m4 0h4M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  star:'m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
  user:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-2a8 5 0 0 1 16 0v2Z',
  net:'M3 20V8q0-4 4-4h10q4 0 4 4v12Zm4-12 8 8m-8 0 8-8m-2 0 4 4m-4 4 4-4',
  speed:'M2 18a10 10 0 1 1 20 0M12 16l5-6M6 13l1 1M12 8v1',
  injury:'M8 3h8v5h5v8h-5v5H8v-5H3V8h5Z'
 };
 function icon(type){
  return '<svg class="symbolC" viewBox="0 0 24 24" fill="'+(type==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+iconPaths[type]+'"/></svg>'
 }
 // The rink and puck share one SVG per open dialog. No external images or filters.
 const art=`<svg class="artC" viewBox="0 0 444 116" fill="none" aria-hidden="true">
 <defs>
  <linearGradient id="tailC"><stop stop-color="#278ad6" stop-opacity="0"/><stop offset="1" stop-color="#58f6e1"/></linearGradient>
  <linearGradient id="edgeC"><stop stop-color="#54dce3"/><stop offset=".04" stop-color="#265678"/><stop offset=".22" stop-color="#0f2945"/><stop offset=".67" stop-color="#040d21"/><stop offset=".95" stop-color="#142d47"/><stop offset="1" stop-color="#7eabca"/></linearGradient>
  <linearGradient id="rubberC" x2=".28" y2="1"><stop stop-color="#608aad"/><stop offset=".44" stop-color="#234561"/><stop offset="1" stop-color="#0b1c34"/></linearGradient>
  <pattern id="knurlC" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0l5 5M0 5l5-5" stroke="#90cbed" stroke-width=".58"/></pattern>
 </defs>
 <g transform="skewX(-25)" fill="#398fde"><path opacity=".13" d="M289 0h38v116h-38zm87 0h90v116h-90Z"/><path opacity=".33" d="M470 0h10v116h-10zm-111 0h5v116h-5Z"/></g>
 <g transform="translate(358 67) rotate(-17)" stroke="#74dbff" opacity=".23">
  <circle r="88"/><circle r="79" stroke-width="2"/><path d="M-148 0h244M0-94v180M-13-83v8m26-8v8M-13 83v-8m26 8v-8"/>
 </g>
 <g transform="translate(341 55) rotate(-16)">
  <path d="M-301-12H0v6Zm-24 13H0v15Zm48 23H0v3Z" opacity=".7" fill="url(#tailC)"/>
  <path d="M-178-17h92m-124 30h97m-3 6h29m-82 14h92" stroke="url(#tailC)" stroke-width="2"/>
  <path d="M-65-12v25a65 23 0 0 0 130 0v-25Z" fill="url(#edgeC)" stroke="#5993b2"/>
  <path d="M-65-9v21a65 23 0 0 0 130 0V-9Z" fill="url(#knurlC)" opacity=".37"/>
  <ellipse cy="-12" rx="65" ry="23" fill="url(#rubberC)" stroke="#97d3f0" stroke-width="1.5"/>
  <ellipse cy="-12" rx="58" ry="18" stroke="#0c253e" stroke-width="2"/>
  <ellipse cy="-12" rx="56" ry="17" stroke="#8fd0f8" opacity=".45"/>
  <path d="M-22-5l12-14H2L-10-5Zm18 0L8-19h12L8-5Z" fill="#9addec"/>
  <path d="M-65-12q0 17 42 21" stroke="#cbffff" stroke-width="2.5"/>
  <path d="M-75-18l-11-3 4 7zm-35 22 7-5 3 6zm-24 14-9-5 2 6zm53 7 7-2 4 6zm-43-34-5 3-6-4Z" fill="#b9f4ff"/>
 </g></svg>`;
 const types=[[/Замены|Сменить|Автосмена/,'swap'],[/Состав|Заявка|Форма/,'jersey'],[/Тактик|Спецбригад|Атак|Оборон/,'tactic'],
  [/Статистик|Разбор|Отчёт|Автотест/,'chart'],[/Сохран/,'save'],[/Суд|Правил|Свист|наруш|штраф/i,'whistle'],[/травм/i,'injury'],
  [/меню|Выйти|выход/,'exit'],[/Скорость|Темп/,'speed'],[/Звук/,'sound'],[/Управлен|кнопки/,'pad'],[/Сложность|Настрой/,'tune'],
  [/Графика/,'screen'],[/Камера/,'video'],[/Справка|урок|упражнен/,'book'],[/вратар/i,'net'],[/Кубок/,'star'],[/Матч|играт/i,'play']];
 function name(b){return b.querySelector('span')?.firstChild?.textContent?.trim()||b.textContent.trim()}
 function mount(panel,screen){
  const title=panel.querySelector?.('h2'),kicker=panel.querySelector?.('.kicker');
  if(!title||!kicker||screen==='scrum'||(screen==='bindings'&&!panel.querySelector('#bindDone')))return;
  const make=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls});
  const header=make('header','mastC'),body=make('div','bodyC'),dock=make('footer','dockC');
  const list=panel.querySelector('.list'),items=[...(list?.children||[])];
  panel._items=items;panel._actions=[...panel.querySelectorAll('button')];
  panel.dataset.screen=screen;
  if(!kicker.textContent.trim()||/Rev |Аркадный хоккей|^Лёд\s*·\s*06\./i.test(kicker.textContent)){
   kicker.textContent='Лёд  /  '+({drills:'Хоккейная школа',pause:'Матч на льду',bindings:'Настройка кнопок',help:'Управление',graphics:'Изображение',bench:'Скамейка',cup:'Турнир',roster:'Клуб',injury:'Медицинская служба'}[screen]||'Параметры')
  }
  header.append(kicker,title);header.insertAdjacentHTML('beforeend',art);
  const old=panel.querySelector(':scope > footer'),cover=panel.querySelector('#bindCover');
  body.append(...Array.from(panel.children).filter(el=>el!==cover));
  panel.append(header,body,dock);if(cover)panel.append(cover);
  const move=(btn,where,text,glyph)=>{
   if(!btn||dock.querySelector('.'+where+'C'))return;
   const prev=name(btn);btn.classList.add(where+'C');
   btn.dataset.original=prev;
   if(text&&text!==prev)btn.title=prev;
   btn.replaceChildren();const span=make('span','labelC');span.textContent=text||prev;
   btn.append(span);
   btn.insertAdjacentHTML(where==='back'?'afterbegin':'beforeend',icon(glyph||(where==='back'?'left':'right')));
   if(where==='back')dock.prepend(btn);else dock.append(btn)
  };
  if(old&&screen==='bindings'){
   move(old.querySelector('#bindDone'),'back','Назад');
   dock.append(old.querySelector('#bindReset'));
   old.className='bindToolsC'
  }
  const find=re=>items.find(b=>re.test(name(b)));
  if(screen==='pause'){
   move(find(/^Продолжить/),'next','Продолжить','play');
   const bench=list.querySelector('.benchBtn');
   if(bench)move(bench,'back','Замены','swap');
   else if(!panel.classList.contains('groupedA')){
    const lesson=find(/^К (уроку|урокам|эпизодам|упражнениям|тренировкам)/);
    if(lesson)move(lesson,'back',name(lesson).length>14?'Назад':name(lesson))
   }
  }else if(screen==='bench'){
   move(find(/^Назад|^Выбрать другого/),'back','Назад');
   move(find(/^Продолжить/),'next','Продолжить','play')
  }else if(screen!=='injury'){
   const ret=(screen==='ruleReference'&&find(/^К решению/))||items.find(b=>b.matches('.backA,.reviewBack'))||find(/^(Назад|Отмена|К (настройкам|заявке|эпизодам|уроку|паузе|Кубку|параметрам|составу|примерке|выбору|тренировкам|урокам|упражнениям|списку|упражнению|школе|заданиям)|Все уроки|В главное меню|Главное меню)/)
    ||(screen!=='rules'&&find(/^Готово/));
   if(ret)move(ret,'back',/меню/.test(name(ret))?'В меню':/Отмена/.test(name(ret))?'Отмена':'Назад');
   const next=['guideA','rules'].includes(screen)?items[0]:
    (screen==='cup'&&find(/^(Жеребьёвка|Мой клуб$)/))||
    (['report','dekeResult','ruleSchool','example'].includes(screen)&&items.find(b=>b!==ret&&b.matches('.hot')&&/^(На лёд|Матч |Далее|Следующ|К результатам|Повторить|Второй момент|К заданию|Попробовать|Новая )/.test(name(b))))||
    find(/^(Продолжить|Сохранить|Применить|Начать Кубок|Заменить Кубок|Жеребьёвка|Играть |Выбрать пару|Участники Кубка|Выбрать клуб|Реванш|Повторить$|На лёд$)/)
    ||(screen==='end'&&find(/^Расширенная/))||items.find(b=>b.matches('.reviewExport'));
   if(next&&next!==ret&&screen!=='confirmNew'){
    const t=name(next);
    const short=/^Далее ·/.test(t)?'Далее':screen==='guideA'?(/Помощь/.test(t)?'Помощь и финты':'Настроить кнопки'):
     /^Расширенная/.test(t)?'Подробнее':/^Заменить Кубок/.test(t)?'Заменить Кубок':next.matches('.reviewExport')?'Скачать JSON':'';
    move(next,'next',short,/^Сохран|Готово|Применить/.test(t)?'check':/Играть|Реванш|Продолжить|Повторить/.test(t)?'play':'right')
   }
  }
  if(screen==='help'){
   const reset=list.querySelector('.touchReset');
   if(reset)dock.append(reset)
  }
  if(screen==='rules'){
   const note=body.querySelector('.note'),discipline=note?.querySelector('.fairPlay');
   if(discipline&&note.querySelector('.minutes')){
    const left=make('div','ruleGroupC'),right=make('div','ruleGroupC');
    for(const node of [...note.children]){
     (node===discipline||right.children.length?right:left).append(node)
    }
    note.append(left,right);note.classList.add('columnsC')
   }
  }
  if(screen==='pause'){
   const stats=body.querySelector('.splitStats');
   if(stats){stats.hidden=false;stats.classList.add('breakC')}
  }
  if(screen==='bench'){
   for(const el of body.querySelectorAll('.jersey')){
    const num=el.firstChild.textContent;
    const badge=make('b','sweaterC');badge.textContent=num;el.firstChild.replaceWith(badge)
   }
   for(const el of body.querySelectorAll('.avgB')){
    const pct=parseInt(el.textContent,10);
    if(!Number.isFinite(pct))continue;
    const line=el.closest('button');
    line.classList.add('energyC');line.style.setProperty('--energy',pct+'%');
    line.style.setProperty('--fuel',pct<30?'#ff8b79':pct<60?'#ffce79':'#62edc7')
   }
  }
  if(screen==='pace'||screen==='difficulty'){
   const speed=screen==='pace';
   for(const [i,b] of items.filter(b=>b.parentNode===list).slice(-3).entries()){
    const mark=make('span','gaugeC');mark.setAttribute('aria-hidden','true');
    const slots=speed?4:3,fills=speed?[2,3,4][i]:i+1;
    mark.innerHTML=Array.from({length:slots},(_,n)=>'<i'+(n<fills?' class="onC"':'')+'></i>').join('');
    b.append(mark)
   }
  }
  if(screen==='graphics'||screen==='pace'||screen==='difficulty'){
   const marks={graphics:['video','tune','screen','speed','star','jersey','tactic'],difficulty:['user','tactic','star'],pace:['clock','speed','play']};
   items.forEach((b,i)=>{
    if(b.parentNode!==list)return;
    const mark=b.matches('.airEntry,.airTry')?'star':b.matches('.airMode')?['speed','play','video'][i]:b.matches('.replayEntry')?'video':b.matches('.crowdEntry')?'fans':b.matches('.crowdMode')?['speed','fans','jersey','video','screen'][i]:
     marks[screen][i-(screen==='pace'&&items[0].matches('.sessionStart,.sessionSave')?1:0)-(screen==='graphics'&&items[0].matches('.crowdEntry')?(items[1]?.matches('.airEntry')?3:1):0)]||'tune';
    b.insertAdjacentHTML('afterbegin',icon(mark))
   })
  }
  for(const btn of items){
   if(btn.parentNode!==list)continue;
   const t=name(btn),type=types.find(([re])=>re.test(t))?.[1];
   if(screen==='drills'){
    btn.insertAdjacentHTML('afterbegin','<span aria-hidden="true" class="noC"></span>')
   }else if(['pause','graphics','pace','rules','end','bench','cup','strategy','specialPlan','benchDrills','ruleSchool'].includes(screen)&&
     !btn.querySelector('.symbolC')&&!btn.matches('.linePick,.planChoice,.reselectB')&&(type||screen==='pause')){
    btn.insertAdjacentHTML('afterbegin',icon(type||'book'));
    if(type==='exit')btn.classList.add('exitC')
   }
  }
  if(screen==='end'){
   for(const row of body.querySelectorAll('.statA')){
    const [a,b]=[...row.querySelectorAll('b')].map(e=>Number.parseFloat(e.textContent.replace(',','.')));
    if(a+b>0)row.style.setProperty('--share',100*a/(a+b)+'%')
   }
  }
  if(screen==='pause'||screen==='end')dock.querySelector('.nextC')?.focus({preventScroll:true});
  if(!dock.children.length)dock.hidden=true;
  const back=dock.querySelector('.backC'),next=dock.querySelector('.nextC');
  if(back&&screen!=='pause')back.setAttribute('aria-label',back.textContent+(back.textContent!==back.dataset.original?' · '+back.dataset.original:''));
  if(next&&next.title)next.setAttribute('aria-label',next.textContent+' · '+next.title);
  if(screen==='review'){
   const nav=body.querySelector('.reviewSwitch');
   nav?.addEventListener('click',()=>{body.scrollTop=0})
  }
  if(screen==='catalog')body.querySelector('#queryA')?.addEventListener('keydown',e=>{
   if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.stopPropagation()
  });
  if(list&&!list.children.length)list.hidden=true;
 }
 // Menus can be scrolled farther than the stationary footer. Use a virtual
 // last row for navigation regardless of the current scroll position.
 function point(button){
  const r=button.getBoundingClientRect();
  return {b:button,x:r.left+r.width/2,y:button.closest?.('.dockC')?Number.MAX_SAFE_INTEGER:r.top+r.height/2}
 }
 return {mount,point}
})();
