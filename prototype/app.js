// Вся навигация макета живёт в памяти этой вкладки. Нет обращений к сохранениям игры.
const app=document.getElementById('app');
const state={screen:'home',quick:[0,1],pick:0,round:0,cup:false,outcome:null,fromIce:false,line:0,device:0,
 length:1,speed:'0,75×',league:'КХЛ',stat:false};
const stages=['Четвертьфинал','Полуфинал','Финал'];
const strengths=[46,94,81],energyByCenter=[49,92,86];
const icons={
 forward:'M4 12h16m-7-7 7 7-7 7', back:'M20 12H4m7-7-7 7 7 7',
 more:'m9 6 6 6-6 6', close:'M5 5l14 14M5 19 19 5', ok:'m4 12 5 5L20 6',
 options:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
 swap:'M3 8h17l-4-4M21 16H4l4 4', pause:'M8 5v14m8-14v14',
 leave:'M14 4H4v16h10m-3-8h10l-4-4m4 4-4 4', link:'M5 19 19 5M7 5h12v12',
 cup:'M6 4h12c0 7-.8 11-6 11S6 11 6 4Zm6 11v5m-4 0h8M6 6H2q0 7 6 7m10-7h4q0 7-6 7',
 chart:'M5 20v-6m7 6V4m7 16V9', whistle:'M5 11h5V7h11v4l-6 2a6 6 0 1 1-10-2ZM5 4l1 2M2 8l2 1'
};
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="i ${name}" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
const btn=(id,body,cls='',label='',attrs='')=>`<button type="button" class="${cls}" data-id="${id}" ${label?'aria-label="'+label+'"':''} ${attrs}>${body}</button>`;
const cta=(id,text)=>btn(id,`<span>${text}</span>${icon('forward')}`,'primary');
const gameLink=`<a href="https://likeohnomore.github.io/ice_arcade_hockey/Rev_05.07a/" target="_blank" rel="noopener">Играть в 05.07a ${icon('link')}</a>`;
const label=t=>`<small>${t}</small>`;
const pair=()=> (state.cup?[0,1+state.round]:state.quick).map(i=>data.clubs[i]);
const fixture=()=>data.pairs[pair().map(c=>c.id).join('-')];
const cupTitle=()=>state.outcome?(state.outcome==='win'?'Кубок наш!':'Итоги Кубка'):stages[state.round];
const matchTitle=()=>state.cup?stages[state.round]:'Быстрый матч';
const logo=`<b class="brand"><i></i>ЛЁД</b>`;
function header(home=false){
 return `<header>${home?logo+label('Аркадный хоккей'):btn('back',icon('back')+'Назад','backbtn')}
 <div class="grow"></div>${label('Макет 06.01')}${home?btn('settings',icon('options'),'square','Настройки матча'):logo}</header>`;
}
const artCup=`<svg class="art trophy" viewBox="0 0 160 148" fill="none" aria-hidden="true">
 <defs><linearGradient id="gold"><stop stop-color="#f99631"/><stop offset=".25" stop-color="#ffe3a2"/><stop offset=".36" stop-color="#fffad5"/><stop offset=".7" stop-color="#ef9b27"/><stop offset="1" stop-color="#ffd67b"/></linearGradient></defs>
 <g transform="rotate(10 80 74)">
 <path d="M56 29H20Q21 77 70 77M103 29h36Q138 77 90 77" stroke="url(#gold)" stroke-width="9"/>
 <path fill="url(#gold)" d="M42 13h76l-7 44Q108 76 90 84L87 99l11 8v7H62v-7l11-8-3-15Q52 76 49 57Z"/>
 <path fill="#8a390d" opacity=".34" d="M107 13h11l-7 44Q106 81 83 84Q104 69 107 13M74 89h12l-1 6H75Z"/>
 <path fill="#a24a18" d="m80 29 5 11 13 1-10 9 2 12-10-6-10 6 2-12-10-9 13-1Z"/>
 <path fill="#251e35" stroke="#ffce77" stroke-width="3" d="M54 111h52l5 22H49Z"/>
 <path fill="url(#gold)" d="M63 117h34v10H63Z"/><path stroke="#fff1cd" stroke-width="6" d="M39 14h82"/></g></svg>`;
const artSchool=`<svg class="art school" viewBox="0 0 160 148" fill="none" aria-hidden="true">
 <g transform="rotate(17 75 84)"><rect x="34" y="12" width="93" height="132" rx="11" fill="#095376" stroke="#91f7ff" stroke-width="4"/>
 <path d="M39 89h83M39 82h83" stroke="#599cc1" stroke-width="2"/><rect x="60" y="4" width="42" height="17" rx="4" fill="#cdf9fc"/>
 <g stroke="#70f8fa" stroke-width="4"><circle cx="57" cy="105" r="7"/><circle cx="100" cy="52" r="7"/><path d="m53 42 13 13m0-13L53 55m43 52 13 13m0-13-13 13"/></g>
 <path d="M70 105C95 94 65 79 90 62" stroke="white" stroke-width="3" stroke-dasharray="6 4"/><path fill="white" d="m78 62 17-5-5 17Z"/></g></svg>`;
function team(c,n){
 const kit=fixture().kits[n];
 return btn('pick-'+n,`${label(n?'Соперник':'Моя команда')}<div class="uniform">${c.shirts[kit]}</div>
 <strong>${c.name} ${icon('more')}</strong><span class="rating">${kit?'Выездная':'Домашняя'} <b>${c.rating}</b></span>`,
 'team','Сменить '+(n?'соперника':'команду')+' · '+c.name);
}
function home(){
 const [a,b]=pair();
 return `<div class="hub">${header(true)}
 <div class="layout"><section class="ticket">
 <div class="ticketTitle"><h1>Быстрый матч</h1>${btn('settings',`5×5 <em>·</em> ${state.league} <em>·</em> 3×${state.length} мин <em>·</em> ${state.speed} ${icon('more')}`,'meta','Параметры быстрого матча')}</div>
 <div class="teams">${team(a,0)}${btn('swap',icon('swap'),'square switch','Поменять команды местами')}${team(b,1)}</div>
 ${cta('start','На лёд')}</section>
 <div class="side">
 ${btn('cup',artCup+`<div>${label('16 клубов')}<strong>Кубок</strong><span>${cupTitle()} ${icon('more')}</span></div>`,'tile gold')}
 ${btn('school',artSchool+`<div>${label('Казуал')}<strong>Школа</strong><span>Управление ${icon('more')}</span></div>`,'tile blue')}
 </div></div><footer><span>Демо интерфейса</span>${gameLink}</footer></div>`;
}
const page=(tag,title,body)=>`<div class="sub">${header()}<section class="sheet">${label(tag)}<h1>${title}</h1>${body}</section></div>`;
function pick(){
 return page('Быстрый матч',state.pick?'Соперник':'Моя команда',
 `<div class="rows">${data.clubs.map((c,i)=>{
 const active=state.quick[state.pick]===i,opposite=state.quick[1-state.pick]===i;
 return btn('club-'+i,`${c.badge}<b>${c.name}</b> <span>${opposite?'Обмен':c.rating}</span> ${icon(active?'ok':opposite?'swap':'more')}`,active?'chosen':'');
 }).join('')}</div><p>Четыре клуба для примерки. Контрастная форма подбирается автоматически.</p>`);
}
function choices(title,key,values,current){
 return `<fieldset><legend>${title}</legend><div class="choices">${values.map((v,n)=>btn(key+'-'+n,v,v===current?'chosen':'','','aria-pressed="'+(v===current)+'"')).join('')}</div></fieldset>`;
}
const options={league:['КХЛ','NHL'],speed:['0,5×','0,75×','1×'],length:[1,2,3,5,10,20]};
function settings(){
 return page('Быстрый матч  /  5×5','Настройки',choices('Правила','league',options.league,state.league)+
 choices('Минут в периоде','length',options.length,state.length)+choices('Скорость','speed',options.speed,state.speed)+
 `<p>Период длится ${state.length} мин без остановок. На табло — 20:00. Выбор изменит карточку матча до перезагрузки макета.</p>${cta('back','К матчу')}`);
}
function school(){
 const modes=['Телефон','Клавиатура','Геймпад'];
 const [move,pass,shot]=[['Стик','Пас','Бросок'],['WASD','Пробел','X'],['Левый стик','A / ✕','X / □']][state.device];
 return page('Школа  /  Казуал','Управление',choices('Устройство','device',modes,modes[state.device])+
 `<div class="lessons">${[[move,state.device===1?'Двигайся, удерживай Shift для рывка.':'Веди игрока. Для рывка отклони стик до края.'],
 [pass,'На «Сейчас!» выиграй вбрасывание назад. В атаке отдай пас. В защите нажми для силового или удерживай для прессинга.'],
 [shot,'С шайбой брось низом или удерживай для броска верхом. За своей синей короткое нажатие даёт вынос. В защите смени игрока.']].map(([k,t])=>`<div><b>${k}</b><span>${t}</span></div>`).join('')}</div><p>Раскладку своей игры можно проверить в меню «Управление».</p>${gameLink}`);
}
function cup(){
 const next=!!state.outcome?null:data.clubs[state.round+1];
 return page('Кубок  /  16 клубов',cupTitle(),`<div class="bracket">
 ${['1/8 финала',...stages].map((r,n)=>{
 const won=n<=state.round||state.outcome==='win',lost=n===state.round+1&&state.outcome==='loss',now=n===state.round+1&&!state.outcome;
 return `<div class="round ${now?'now':''}">${label(r)}<b>${n===0?'Горные Рыси':data.clubs[n].name}</b>
 <span>${won?(n?'3 : 2':'4 : 1'):lost?'1 : 2':now?'Далее':'—'}</span></div>`;
 }).join('')}</div>
 <p>${next?'«Стальные Волки» — «'+next.name+'».':state.outcome==='win'?'Стальные Волки выиграли турнир.':'Стальные Волки выбыли из турнира.'}
 Демо с четвертьфинала. Сохранение игры не меняется.</p>${cta(next?'next':'reset',next?'На лёд':'Повторить путь')}`);
}
function score(){
 const [a,b]=pair();
 return `<div class="score"><div class="board">${a.badge} ${a.abbr} <b>1</b><i></i><b>1</b> ${b.abbr} ${b.badge}</div>
 <div class="clock">2-й период <strong>08:42</strong><span>5×5</span></div><div class="freeze">Демо · стоп-кадр</div></div>`;
}
function ice(){
 const c=pair()[0],p=c.lines[state.line][0],energy=energyByCenter[state.line];
 return `<div class="ice"><img class="rink" alt="Вбрасывание в центре площадки" src="data:image/webp;base64,${fixture().frames[state.line]}">
 ${score()}${btn('pause',icon('pause')+'<span>Пауза</span>','pauseBtn','Пауза')}
 <div class="bottom"><div class="who"><b>№${p[0]}  ${p[1]}</b><span>Звено ${state.line+1} · Силы ${energy}%</span><i style="width:${energy}%"></i></div>
 ${btn('finish','Итог демоматча '+icon('more'),'demo','Итог демоматча')}</div></div>`;
}
function pause(){
 const [a,b]=pair();
 const gauges=[a,b].map((c,n)=>`<div>${c.abbr}<meter min="0" max="100" value="${n?38:63}"></meter>${n?38:63}%</div>`).join('');
 return page(matchTitle()+'  /  '+(state.cup?'Кубок':state.league),'Пауза',`<div class="matchinfo">${a.badge} <b>${a.abbr} 1 : 1 ${b.abbr}</b> ${b.badge}<span>2-й период · 08:42</span></div>
 <div class="heat">${label('Напряжение команд')}${gauges}</div>
 <h2>Замены · силы звена</h2><div class="lines">${a.lines.map((l,i)=>btn('line-'+i,`<b>Звено ${i+1}</b> <span>${strengths[i]}%</span><small>${i===state.line?'На льду':'Выпустить'}</small>`,i===state.line?'chosen':'')).join('')}</div>
 <p>Выбери звено по запасу сил и сразу вернись на лёд.</p>${cta('resume','Продолжить')}
 <div class="extras">${btn('exit',icon('leave')+(state.cup?'К сетке':'В меню'))}${btn('end','Итог демоматча '+icon('more'))}</div>`);
}
function end(){
 return page(matchTitle(),'Итог демоматча',`<p>Выбери исход, чтобы посмотреть следующий экран. В макете матч не разыгрывается.</p>
 <div class="rows">${btn('victory','Победа <b>3 : 2</b>'+icon('more'))}${btn('defeat','Поражение <b>1 : 2</b>'+icon('more'))}</div>`);
}
function result(){
 const [a,b]=pair();
 return page('Быстрый матч',state.stat?'Победа':'Поражение',`<div class="matchinfo">${a.badge}<b>${a.abbr} ${state.stat?'3 : 2':'1 : 2'} ${b.abbr}</b>${b.badge}</div>
 <p>Демонстрационный результат. Для полноценной игры открой версию 05.07a.</p>${cta('start','Реванш')}<div class="extras">${btn('exit','В меню')}${gameLink}</div>`);
}
const screens={home,pick,school,settings,cup,ice,pause,end,result};
function render(focus){
 app.innerHTML=screens[state.screen]();
 document.title='Лёд · '+((app.querySelector('h1')||{}).textContent||'Демо матча')+' · 06.01';
 const target=focus&&app.querySelector('[data-id="'+focus+'"]');
 (target||app).focus({preventScroll:true});
 if(!focus)window.scrollTo(0,0);
}
function go(screen){if(screen==='home')state.cup=false;state.screen=screen;render()}
function act(id){
 const [key,digit]=id.split('-'),n=Number(digit);
 if(key==='device'||Object.prototype.hasOwnProperty.call(options,key)){
  state[key]=key==='device'?n:options[key][n];render(id);return;
 }
 switch(key){
  case 'back':go(({ice:'pause',pause:'ice',end:state.fromIce?'ice':'pause'})[state.screen]||'home');break;
  case 'school':case 'settings':case 'cup':case 'pause':case 'end':state.fromIce=false;go(key);break;
  case 'pick':state.pick=n;go('pick');break;
  case 'swap':state.quick.reverse();render('swap');break;
  case 'club':
   if(state.quick[1-state.pick]===n)state.quick.reverse();
   else state.quick[state.pick]=n;
   go('home');break;
  case 'start':case 'next':state.cup=key==='next';state.line=0;go('ice');break;
  case 'line':state.line=n;go('ice');break;
  case 'resume':go('ice');break;
  case 'finish':state.fromIce=true;go('end');break;
  case 'exit':go(state.cup?'cup':'home');break;
  case 'victory':case 'defeat':
   state.stat=key==='victory';
   if(!state.cup){go('result');break}
   if(!state.stat)state.outcome='loss';
   else if(state.round===2)state.outcome='win';
   else state.round++;
   go('cup');break;
  case 'reset':state.round=0;state.outcome=null;go('cup');break;
 }
}
app.addEventListener('click',e=>{
 const button=e.target.closest('button[data-id]');
 if(button)act(button.dataset.id);
});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'||(e.code==='KeyP'&&['ice','pause'].includes(state.screen))){
  e.preventDefault();if(!e.repeat&&state.screen!=='home')act('back');return;
 }
 const keys=['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
 if(keys.includes(e.key)){
  e.preventDefault();
  const targets=Array.from(app.querySelectorAll('button,a')),i=targets.indexOf(document.activeElement);
  const next=i<0?0:(i+(keys.indexOf(e.key)<2?-1:1)+targets.length)%targets.length;
  targets[next].focus();
 }
 if(e.key==='Enter'&&document.activeElement===app&&!e.repeat){
  const button=app.querySelector('.primary,.pauseBtn');
  if(button){e.preventDefault();button.click()}
 }
});
render();
