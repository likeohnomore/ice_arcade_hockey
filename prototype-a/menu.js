'use strict';
Rink.design=(()=>{
 const {view,state,ui}=Rink,{$}=view;
 let exit,section='playA',training=0;
 const round=c=>c.average.toFixed(1).replace('.',',');
 const focus=el=>el?.focus?.({preventScroll:true});
 const norm=s=>s.trim().toLowerCase().replace(/ё/g,'е');
 const tabs=(name,titles,current=0)=>`<div class="tabsA" role="group" aria-label="${name}">${titles.map((t,i)=>`<button aria-pressed="${i===current}">${t}</button>`).join('')}</div>`;
 function wire(node,fn){
  const btns=[...node.querySelectorAll('button')];
  btns.forEach((b,i)=>b.onclick=()=>{
   btns.forEach(q=>q.setAttribute('aria-pressed',String(q===b)));fn(i)
  })
 }
 function front(id){
  section=id;
  for(const b of $('home').querySelectorAll('[data-front]')){
   $(b.dataset.front).hidden=b.dataset.front!==id;
   b.setAttribute('aria-pressed',String(id===b.dataset.front))
  }
 }
 function back(){
  if(['catalog','guideA','end'].includes(view.screen)&&exit){const fn=exit;exit=null;fn();return true}
  if(view.screen==='home'&&section!=='playA'){front('playA');focus($('playFive'));return true}
  return false
 }
 function home(clubs,pair){
  clubs.forEach((club,i)=>{
   const b=$('choose'+i),set=pair.sets[i],role=i?'Соперник':'Твой клуб';
   b.setAttribute('aria-label',role+' · '+club.name+' · '+round(club)+' · Выбрать клуб');
   b.innerHTML=`<small>${role} <span>⌄</span></small><span class="uniformA">${Rink.kitPanel.shirt(set)}<em>${round(club)}</em></span><strong>${club.name}</strong>`
  });
  $('styleA').textContent=pair.switched?'Форма · авто ›':'Форма ›'
 }
 function chooseClub(n,c){
  const roster=Rink.rosterPanel,ids=roster.ids();
  if(ids[1-n]===c.id)ids.reverse();else ids[n]=c.id;
  roster.apply(ids)
 }
 function choose(side,cupClub,done,preview){
  const pair=Rink.rosterPanel.selected();
  const current=cupClub||pair[side],other=cupClub||pair[1-side];
  const info=cupClub?'Кубок':(side?'Твой клуб':'Соперник')+' · '+other.name+' · '+round(other);
  $('home').hidden=true;view.screen='catalog';
  const finish=c=>{exit=null;done(c)};
  exit=()=>finish();
  ui.panels(cupClub||side===0?'Твой клуб':'Соперник',
   `<div class="searchA"><input type="search" autocomplete="off" id="queryA" aria-label="Найти клуб" placeholder="Название или сокращение"><button id="resetA">Сброс</button></div>
    ${tabs('Подбор команды',['По силе','А — Я','Близкие'])}<div id="countA" aria-live="polite"></div><div id="poolA"></div>`,
   [['Назад',exit,'backA'],...(preview?[['Участники Кубка',()=>{exit=null;preview()}]]:[])],info);
  const input=$('queryA'),list=$('poolA');
  let sort=0;
  function paint(){
   const q=norm(input.value),gap=c=>Math.abs(other.average-c.average);
   let clubs=Rink.rosters.ranked.slice();
   if(sort===1)clubs.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
   if(sort===2)clubs=clubs.filter(c=>c.id!==other.id).sort((a,b)=>gap(a)-gap(b)).slice(0,8);
   clubs=clubs.filter(c=>norm(c.name+' '+c.abbr).includes(q));
   $('countA').textContent=(sort===2?'Близкие к «'+other.name+'»':'Клубы')+' · '+clubs.length;
   list.innerHTML=clubs.map(c=>`<button class="clubA" data-id="${c.id}" aria-pressed="${c.id===current.id}">${Rink.kitPanel.badge(c)}
    <span><strong>${c.name}</strong><small>${!cupClub&&c.id===other.id?'⇄ Поменять местами':c.units.map((x,j)=>['АТК','ЗЩ','ВР'][j]+' '+Math.round(x)).join('  ·  ')}</small></span><b>${round(c)}</b></button>`).join('')||'<p>Нет совпадений. Попробуй другое название или нажми «Сброс».</p>';
   list.scrollTop=0;
   list.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>finish(clubs[i]))
  }
  input.oninput=paint;
  input.onkeydown=e=>{if(!e.isComposing&&['ArrowDown','Enter'].includes(e.key)){e.preventDefault();focus(list.querySelector('button'))}};
  const row=$('panel').querySelector('.tabsA');
  wire(row,i=>{sort=i;paint()});
  $('resetA').onclick=()=>{input.value='';row.querySelector('button').click()};
  paint();focus(row.querySelector('button'))
 }
 function guide(paused,device=view.touch?'touch':view.device==='pad'?'pad':'pc',category=0){
  const bind=Rink.bind,devices=['touch','pc','pad'],mobile=device==='touch';
  const info=(action,text)=>mobile?text:bind.hint(action,device);
  const pass=info('pass','Пас'),shot=info('shoot','Бросок');
  const contact=mobile?'Силовой':bind.casual?pass:info(device==='pc'?'hit':'trick');
  const topics=[
   [['Пас',pass,'Укажи партнёра или отпусти направление для автоматического выбора.'],
    ['Бросок',shot,'Нажми коротко для броска низом. Удерживай для верхового.'],
    ['Вынос',shot,'В своей зоне нажми коротко. Направлением выбери борт.'],
    ['Финт',mobile?'Стик':info('trick'),mobile||bind.casual?'На ходу быстро смени направление и вернись обратно.':'Нажми с направлением. Удерживай для связки финтов.']],
   [['Силовой',contact,'Подъедь к сопернику и коротко нажми.'],
    ['Прессинг',contact,'Удерживай ту же кнопку, чтобы сблизиться и побороться за шайбу.'],
    ['Смена игрока',mobile?'Смена':bind.casual?shot:pass,'Выбери партнёра, который лучше встречает атаку.']],
   [['Назад',pass,'Нажми по сигналу «Сейчас!».'],
    ['На фланг',pass,'Одновременно укажи направление поперёк площадки.'],
    ['Борьба',mobile?'Борьба':shot,'Свяжи клюшку соперника. Шайбу подберёт партнёр.']],
   [['Движение',mobile?'Стик':device==='pad'?'Левый стик':['up','left','down','right'].map(a=>info(a)).join(' '),'Веди игрока по направлению движения.'],
    ['Рывок',info('run','Край стика'),mobile?'Выведи палец за круг стика.':'Удерживай во время движения.'],
    ['Пауза',info('pause','Ⅱ'),'Замены, тактика и параметры матча.']]
  ];
  view.screen='guideA';$('home').hidden=true;
  exit=paused?ui.pauseGame:ui.lobby;
  const options=mobile?[['Помощь при отборе и финты',()=>ui.mobileHelp(paused)]]:[['Настроить кнопки',()=>bind.show(paused,device)]];
  ui.panels('Управление',tabs('Устройство',['Телефон','Клавиатура','Геймпад'],devices.indexOf(device))+
    '<div class="subA">'+(mobile?'Казуал':bind.casual?'Казуал':bind.scheme==='standard'?'Стандарт':'Моя схема')+'</div>'+
    tabs('Ситуация',['С шайбой','Без шайбы','Вбрасывание','Общее'],category)+'<div id="commandsA"></div>',
   [...options.map(([txt,fn])=>[txt,()=>{exit=null;fn()},'hot']),['Назад',()=>back()]],'Лёд   /   Подсказки');
  const rows=$('panel').querySelectorAll('.tabsA');
  const draw=i=>{
   category=i;
   $('commandsA').innerHTML=topics[i].map(([title,key,detail])=>`<div><b>${title}</b><kbd>${key||'Не назначено'}</kbd><p>${detail}</p></div>`).join('')
  };
  wire(rows[0],i=>guide(paused,devices[i],category));wire(rows[1],draw);draw(category);
  focus(rows[0].querySelector('[aria-pressed="true"]'))
 }
  const stat=(name,values)=>`<div class="statA"><b>${values[0]}</b>${name}<b>${values[1]}</b></div>`;
 function result(data,full,replay,leave,sample=false){
  const summary=()=>result(data,full,replay,leave,sample),tot=data.totals;
  const [a,b]=tot.score;
  const club=t=>{
   const c=Rink.rosters.clubs.find(c=>c.id===data.clubs[t].id);
   return `<div>${Rink.kitPanel.badge(c)}<strong>${c.name}</strong></div>`
  };
  const score=`<div class="scoreA">${club(0)}<span>${a} : ${b}</span>${club(1)}</div>`;
  const basic=stat('Броски',tot.shots)+(data.possession?.percent?stat('Владение',data.possession.percent.map(v=>v==null?'—':Math.round(v)+'%')):'')+
   stat('Точность пасов',tot.pass.map((n,t)=>n?Math.round(tot.complete[t]*100/n)+'%':'—'))+stat('Сейвы',tot.saves);
  $('home').hidden=true;view.screen='end';exit=leave;
  const options=Rink.review.options(summary,data,full);
  options[0][0]='Расширенная статистика';
  ui.panels(sample?'Итоги матча':a===b?'Ничья':a>b?'Победа!':'Поражение',score+basic,
    [...(replay?[['Реванш',()=>{exit=null;replay()},'hot']]:[]),...options,
     [sample?'К параметрам':replay?'В главное меню':'К Кубку',()=>back(),sample||replay?'':'hot']],
    sample?'Пример   /   Симуляция':(replay?'Матч':'Кубок')+'   /   '+(data.ot?'Овертайм':'Финальная сирена'))
 }
 function group(panel,screen){
  if(screen!=='drills'&&screen!=='pause')return;
  const list=panel.querySelector?.('.list');if(!list)return;
  const buttons=[...list.children],drills=screen==='drills',note=panel.querySelector('.note');
  if(drills?buttons.length!==22:!list.querySelector('.matchReview'))return;
  const order=[[17,16,18,19,4],[0,20,10,15,2,3],[9,6,12,13,14],[5,7,8,1,11]];
  const labels=drills?['Основы','Атака','Техника','Правила']:['Матч','Команда','Параметры'];
  panel.classList.add('groupedA');
  if(drills)note.hidden=true;
  else{
   const first=note.firstElementChild;
   const heat=note.querySelector('.temperature');
   if(heat){
    const row=document.createElement('div');
    row.className='gameFacts heatBriefA';
    row.textContent='Напряжение · '+state.clubs.map((club,t)=>club.abbr+' '+Rink.reactions.tension(t)).join('  /  ');
    note.append(row)
   }
   for(const el of note.children)if(el!==first&&!el.matches('.gameFacts,.ruleCard'))el.hidden=true
  }
  list.insertAdjacentHTML('beforebegin',tabs('Раздел',labels,drills?training:0));
  const b=Rink.bench;
  if(!drills&&list.querySelector('.benchBtn')&&b.open()&&!b.blocked(0)){
   const current=b.entry(0);
   list.insertAdjacentHTML('beforebegin','<div class="quickA">'+[0,1,2].map(k=>{
    const ids=b.available(0,b.line(0,k),Rink.penalties.sizes()[0]);
    const avg=state.stamina?' · '+Math.round(Rink.stamina.mean(0,ids))+'%':'';
    const chosen=k===current.index&&b.line(0,k).slice(0,state.skaterCount).every((n,i)=>n===current.order[i]);
    return `<button aria-pressed="${chosen}">Звено ${k+1}${avg}</button>`
   }).join('')+'</div>');
   panel.querySelectorAll('.quickA button').forEach((btn,k)=>btn.onclick=()=>{if(b.choose(0,k))ui.resumeGame();else Rink.benchPanel.open()})
  }
  function show(i){
   if(drills){
    training=i;
    buttons.forEach((b,k)=>{b.hidden=k!==21&&!order[i].includes(k);b.classList.remove('hot')});
    for(const k of [...order[i],21])list.append(buttons[k])
   }else{
    const heat=note.querySelector('.temperature');
    if(heat){
     heat.hidden=i!==1;
     note.querySelector('.heatBriefA').hidden=i===1
    }
    const quick=panel.querySelector('.quickA');
    if(quick)quick.hidden=i!==1;
    buttons.forEach((btn,k)=>{
     const tab=btn.matches('.benchBtn,.cardsBtn,.pausePlan')?1:btn.matches('.pausePace,.pauseGraphics,.pausedRules')||/^(Камера|Сложность|Управление|Звук)/.test(btn.textContent.trim())?2:0;
     btn.hidden=k>0&&tab!==i
    })
   }
   panel.scrollTop=0
  }
  wire(panel.querySelector('.tabsA'),show);show(drills?training:0)
 }
 document.addEventListener('click',e=>{
  const btn=e.target.closest?.('#home button');if(!btn)return;
  if(btn.dataset.front)front(btn.dataset.front);
  if(btn.dataset.team!==undefined){
   const side=Number(btn.dataset.team);
   choose(side,null,c=>{
    if(c)chooseClub(side,c);
    view.screen='home';$('shade').hidden=true;$('home').hidden=false;focus(btn)
   })
  }
  if(btn.id==='flipA')Rink.rosterPanel.apply(Rink.rosterPanel.ids().reverse());
  if(btn.id==='styleA')Rink.rosterPanel.studio();
  if(btn.id==='sampleA'){
   const data=/*SAMPLE*/;
   const facts=['hits','draws','intercept','blocks','pokes','steals','offside','icing','penalties','minutes','changes']
    .map((key,i)=>stat(['Силовые','Вбрасывания','Перехваты','Блоки','Попытки отбора','Отборы','Офсайды','Пробросы','Удаления','Штраф, мин','Замены'][i],data.totals[key])).join('');
   result(data,facts,null,ui.lobby,true)
  }
 });
 return {home,back,choose,chooseClub,guide,group,result}
})();
