'use strict';
Rink.design=(()=>{
 const {view,state,ui}=Rink,{$}=view;
 let exit,section='playA',training=0,pauseTab=0;
 function resetPause(){pauseTab=0}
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
  ui.refreshMenu?.();section=id;$('home').scrollTop=0;
  for(const b of $('home').querySelectorAll('[data-front]')){
   $(b.dataset.front).hidden=b.dataset.front!==id;
   b.setAttribute('aria-pressed',String(id===b.dataset.front))
  }
 }
 function back(){
  if(view.screen==='confirmExit'){ui.pauseGame();return true}
  if(['catalog','guideA','end'].includes(view.screen)&&exit){const fn=exit;exit=null;fn();return true}
  if(view.screen==='home'&&section!=='playA'){front('playA');focus($('playFive'));return true}
  return false
 }
 function home(clubs,pair){
  clubs.forEach((club,i)=>{
   const b=$('choose'+i),set=pair.sets[i],role=i?'Соперник':'Твой клуб';
   b.setAttribute('aria-label',role+' · '+club.name+' · '+round(club)+' · Выбрать клуб');
   b.style?.setProperty?.("--uniform",Rink.kits.hex(set.main));
   b.innerHTML=`<small>${role} <span>⌄</span></small><span class="uniformA">${Rink.kitPanel.shirt(set)}<em>${round(club)}</em></span><strong>${club.name}</strong>`
  });
  $('styleA').textContent=pair.switched?'Форма · контраст ›':'Форма ›'
 }
 function chooseClub(n,c){
  const roster=Rink.rosterPanel,ids=roster.ids();
  if(ids[1-n]===c.id)ids.reverse();else ids[n]=c.id;
  roster.apply(ids)
 }
 function choose(side,cupClub,done,preview,fitting){
  const pair=fitting||Rink.rosterPanel.selected();
  const current=cupClub||pair[side],other=cupClub||pair[1-side];
  const info=cupClub?'Кубок':(side?'Твой клуб':'Соперник')+' · '+other.name+' · '+round(other);
  $('home').hidden=true;view.screen='catalog';
  const finish=c=>{exit=null;done(c)};
  exit=()=>finish();
  ui.panels(cupClub||side===0?'Твой клуб':'Соперник',
   `<div class="searchA"><input type="search" autocomplete="off" id="queryA" aria-label="Найти клуб" placeholder="Найти клуб"><button id="resetA">Сброс</button></div>
    ${tabs('Подбор команды',['По силе','А — Я','Близкие'])}<div id="countA" aria-live="polite"></div><div id="poolA"></div>`,
   [['Назад',exit,'backA'],...(preview?[['Участники Кубка',()=>{exit=null;preview()}]]:[])],info);
  const input=$('queryA'),list=$('poolA');
  let sort=0;
  function paint(){
   const q=norm(input.value),gap=c=>Math.abs(other.average-c.average);
   let clubs=Rink.rosters.ranked.slice();
   if(sort===1)clubs.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
   if(sort===2)clubs=clubs.filter(c=>!!q||c.id!==other.id).sort((a,b)=>gap(a)-gap(b));
   clubs=clubs.filter(c=>norm(c.name+' '+c.abbr).includes(q));
   $('countA').textContent=(sort===2?'По разнице с «'+other.name+'»':'Клубы')+' · '+clubs.length;
   list.innerHTML=clubs.map(c=>`<button class="clubA" data-id="${c.id}" aria-pressed="${c.id===current.id}">${Rink.kitPanel.badge(c)}
    <span><strong>${c.name}</strong><small>${!cupClub&&c.id===other.id?'⇄ Поменять местами':c.units.map((x,j)=>['АТК','ЗЩ','ВР'][j]+' '+Math.round(x)).join('  ·  ')}</small></span><b>${round(c)}</b></button>`).join('')||'<p>Нет совпадений. Попробуй другое название или нажми «Сброс».</p>';
   list.scrollTop=0;
   list.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>finish(clubs[i]))
  }
  input.oninput=paint;
  input.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='Escape'&&input.value){e.preventDefault();input.value='';paint();return}
   if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();focus(list.querySelector('button'))}
  };
  const row=$('panel').querySelector('.tabsA');
  wire(row,i=>{sort=i;paint()});
  $('resetA').onclick=()=>{input.value='';row.querySelector('button').click()};
  paint();focus(row.querySelector('button'))
 }
 function guide(paused,device=view.touch?'touch':view.device==='pad'?'pad':'pc',category=0){
  const bind=Rink.bind,devices=['touch','pc','pad'],mobile=device==='touch';
  const info=(action,text)=>mobile?text:bind.hint(action,device);
  const casual=mobile||bind.selected(device)==='casual';
  const format=paused&&state.mode==='match'&&state.skaterCount===3?'В 3×3 вместо вратаря выйдет четвёртый полевой.':'Выбери звено, игрока или вратаря.';
  function topics(){
   const shot=info('shoot','Бросок'),contact=info('hit','Силовой'),drawKey=info('drawPass','Пас');
   return [
   [['Пас',info('pass','Пас'),'Укажи партнёра или доверь выбор игре. На свободном льду пас пойдёт на ход.'],
    ['Бросок',shot,'Нажми коротко для броска низом или удерживай для верхового. Пока пас в пути, нажми для броска с ходу.'],
    ['Вынос',shot,'За своей синей нажми коротко и укажи борт. Для броска удерживай.'],
    ['Финт',casual?(device==='pc'?'Движение':device==='pad'?'Левый стик':'Стик'):info('trick'),casual?'Едешь вправо → коротко смени курс влево и сразу вернись вправо. Финт работает и на рывке.':'Нажми с направлением. Удерживай для связки финтов.'],
    ...(!mobile&&info('slap')?[['Щелчок',info('slap'),'Сразу начинай сильный бросок.']]:[]),
    ...(!mobile&&info('cut')?[['Пас и выход',info('cut'),'Партнёр откроется для обратной передачи.']]:[])],
   [['Силовой',contact,'Сблизься с соперником. Коротко нажми и отпусти.'],
    ['Прессинг',contact,'Удерживай кнопку силового, чтобы преследовать соперника и отбирать шайбу клюшкой. Отпусти для выхода.'],
    ['Смена игрока',info('switch','Смена'),'Переключает управление на партнёра. Действует и при свободной шайбе.'],
    ...(!mobile?[['Тычок клюшкой',info('poke'),'Нажми и отпусти рядом с шайбой соперника.']]:[])],
   [['Пас назад',drawKey,'Нажми по сигналу «Сейчас!».'],
    ['На фланг',drawKey,'По сигналу одновременно укажи направление поперёк льда '+(Rink.profiles.side?'↑ или ↓.':'← или →.')],
    ['Борьба',info('drawTie','Борьба'),'По сигналу свяжи клюшку соперника. За свободную шайбу поборются крайние.']],
   [['Замены',info('bench','⇄ Замены'),(mobile?'У табло или в паузе. ':'Скамейка также доступна в паузе. ')+format],
    ['Движение',mobile?'Стик':device==='pad'?'Левый стик':['up','left','down','right'].map(a=>info(a)).join(' '),'Под выбранным игроком видна дуга выносливости. Атака '+(Rink.profiles.side?'вправо →.':'вверх ↑.')],
    ['Рывок',info('run','Край стика'),mobile?'Выведи палец за круг стика.':casual&&device==='pad'?'Отклони левый стик до края или удерживай кнопку рывка.':'Удерживай во время движения.'],
    ...(!mobile?[['Торможение',info('brake'),'Удерживай, чтобы резко снизить скорость.']]:[]),
    ['Пауза',device==='pc'?'Esc':info('pause','Ⅱ'),'Замены, тактика и параметры матча.']],
   [['Добивание',info('finish','Добить'),'У чужих ворот нажми до подбора шайбы.'],
    ['Смена в атаке',info('followSwitch','Смена'),'Выбери другого игрока у чужих ворот при отскоке.'],
    ['Блок / вынос',info('cover','Блок / Вынос'),'У своих ворот встань на линию броска или закажи вынос до подбора.'],
    ['Смена в обороне',info('netSwitch','Смена'),'Выбери другого игрока, когда доступен блок или вынос.'],
    ...(!mobile?[['Тычок у ворот',info('netPoke'),'Выбей шайбу клюшкой при угрозе своим воротам.']]:[])]
  ]}
  view.screen='guideA';$('home').hidden=true;
  exit=paused?ui.pauseGame:ui.lobby;
  const options=mobile?[['Настроить кнопки',()=>ui.mobileHelp(paused,category)]]:[['Настроить кнопки',()=>bind.show(paused,device,category)]];
  const aid=mobile||casual?'<button id="gestureC" aria-expanded="false">Помощь и жесты ⌄</button><div id="helpersC" hidden>'+
   (mobile?'<button id="assistC"></button>':'')+'<button id="looseC"></button></div>':'';
  const capture=device==='pc'?'<div class="mouseD"><button id="lockD"></button><p id="lockTipD"></p></div>':'';
  ui.panels('Управление',tabs('Устройство',['Телефон','Клавиатура','Геймпад'],devices.indexOf(device))+
    '<div class="subA">'+(casual?'Казуал':bind.selected(device)==='standard'?'Стандарт':'Моя схема')+'</div>'+
    tabs('Ситуация',['С шайбой','Без шайбы','Вбрасывание','Общее','У ворот'],category)+'<div id="commandsA"></div>'+capture+aid,
   [...options.map(([txt,fn])=>[txt,()=>{exit=null;fn()},'hot']),['Назад',()=>back()]],'Лёд   /   Подсказки');
  if(capture){
   const b=$('lockD'),tip=$('lockTipD'),ok=Rink.mouseLock.supported;
   const show=(saved=true)=>{
    const on=ok&&bind.mouseLock;
    b.disabled=!ok;b.setAttribute('aria-pressed',String(on));
    b.textContent='Захват мыши · '+(ok?(on?'Вкл':'Выкл'):'Недоступен');
    tip.textContent=(!ok?'В этом браузере курсор свободен.':on?'Щёлкни по льду для захвата. Esc освобождает курсор и ставит игру на паузу.':'Курсор может выходить за границы игры.')+(saved?'':' Выбор действует до закрытия страницы.')
   };
   b.onclick=()=>{show(bind.setMouseLock(!bind.mouseLock));Rink.mouseLock.sync()};
   show()
  }
  if(aid){
   const paint=()=>{
    if(mobile)$('assistC').textContent='Помощь в защите · '+(bind.mobileAssist?'Вкл':'Выкл');
    $('looseC').textContent='Прокидка стиком · '+(Rink.dekeSchool.allowLoose?'Вкл':'Выкл')
   };
   $('gestureC').onclick=()=>{
    const h=$('helpersC');h.hidden=!h.hidden;
    $('gestureC').setAttribute('aria-expanded',String(!h.hidden));
    if(!h.hidden)h.scrollIntoView({block:'nearest'})
   };
   if(mobile)$('assistC').onclick=()=>{bind.setMobileAssist(!bind.mobileAssist);paint()};
   $('looseC').onclick=()=>{Rink.dekeSchool.toggleLoose();paint()};
   paint()
  }
  const rows=$('panel').querySelectorAll('.tabsA');
  const draw=i=>{
   category=i;
   $('commandsA').innerHTML=topics()[i].map(([title,key,detail])=>{
    const missing=!key||key==='Не назначено';
    return `<div><b>${title}</b><kbd${missing?' class="missingKey"':''}>${key||'Не назначено'}</kbd><p>${missing?'Открой «Настроить кнопки» и выбери свободную кнопку.':detail}</p></div>`
   }).join('')
  };
  wire(rows[0],i=>guide(paused,devices[i],category));wire(rows[1],draw);draw(category);
  if(device==='pad')$('commandsA').refreshGlyphs=()=>draw(category);
  focus(rows[0].querySelector('[aria-pressed="true"]'))
 }
  const stat=(name,values)=>`<div class="statA"><b>${values[0]}</b>${name}<b>${values[1]}</b></div>`;
 function result(data,full,replay,leave){
  const summary=()=>result(data,full,replay,leave),tot=data.totals;
  const [a,b]=tot.score;
  const club=t=>{
   const c=Rink.rosters.clubs.find(c=>c.id===data.clubs[t].id);
   return `<div>${Rink.kitPanel.badge(c)}<strong>${c.name}</strong></div>`
  };
  const score=`<div class="scoreA">${club(0)}<span>${a} : ${b}</span>${club(1)}</div>`;
  const basic=stat('Броски',tot.shots)+(data.possession?.percent?stat(data.tracking?.partial?'Владение*':'Владение',data.possession.percent.map(v=>v==null?'—':Math.round(v)+'%')):'')+
   stat('Точность пасов',tot.pass.map((n,t)=>n?Math.round(tot.complete[t]*100/n)+'%':'—'))+stat('Сейвы',tot.saves);
  $('home').hidden=true;view.screen='end';exit=leave;
  const options=Rink.review.options(summary,data,full);
  options[0][0]='Расширенная статистика';
  ui.panels(a===b?'Ничья':a>b?'Победа!':'Поражение',score+basic+(data.tracking?.partial?'<p class="partial">* Владение за время ведения журнала. Полный счёт сохранён.</p>':''),
    [...(replay?[['Реванш',()=>{exit=null;replay()},'hot']]:[]),...options,
     [replay?'В главное меню':'К Кубку',()=>back(),replay?'':'hot']],
    (replay?'Матч':'Кубок')+'   /   '+(data.ot?'Овертайм':'Финальная сирена'))
 }
 function confirmExit(leaving,replace,message=''){
  const cp=Rink.checkpoint,slot=cp.read(),canSave=cp.saveOption().length>0;
  const old=slot&&((slot.clubs?Rink.rosters.pair(slot.clubs).map(c=>c.abbr).join(' — '):slot.n+'×'+slot.n)+' · '+slot.score.join(' : ')+' · '+(slot.ot?'ОТ':slot.period+'-й период'));
  const close=()=>{front('playA');ui.lobby()};
  const guard=performance.now()+430;
  function save(){
   if(performance.now()<guard)return;
   if(cp.read()&&!replace){confirmExit(leaving,true);return}
   if(!cp.save()){confirmExit(leaving,replace,'Не удалось записать матч. Проверь доступ к памяти браузера.');return}
   Rink.audio?.event('save');
   if(leaving)close();else{ui.pauseGame();const b=$('panel').querySelector('.saveMatch');if(b){b.textContent='Матч сохранён';b.disabled=true}}
  }
  view.screen='confirmExit';
  ui.panels(replace?'Заменить сохранение?':'Выйти из матча?',
   '<div class="ruleCard"><b>'+state.clubs.map(c=>c.name).join(' — ')+'</b>'+state.score.join(' : ')+' · '+(state.ot?'ОТ':state.rules.period+'-й период')+'</div>'+
   (message?'<p role="alert">'+message+'</p>':'')+(replace?'В слоте · '+old+'. Предыдущая запись будет заменена.':canSave?'После загрузки начнём с вбрасывания.':'Сейчас сохранить нельзя. Доиграй эпизод.'),
   [['К паузе',ui.pauseGame,'backA'],
    ['Вернуться в матч',ui.resumeGame,'hot safeExitC'],
    ...(canSave?[[replace?(leaving?'Заменить и выйти':'Заменить запись'):'Сохранить и выйти',save,'saveExitC']]:[]),
    ...(leaving&&!replace?[['Выйти без сохранения',()=>{if(performance.now()>=guard)close()},'dangerB']]:[])],
    'Быстрый матч');
  $('panel').querySelector?.('.safeExitC')?.focus?.({preventScroll:true})
 }
 function group(panel,screen){
  if(screen!=='drills'&&screen!=='pause')return;
  const list=panel.querySelector?.('.list');if(!list)return;
  const buttons=[...list.children],drills=screen==='drills',note=panel.querySelector('.note');
  if(!drills&&(!list.querySelector('.resumeMatch')||!state.rules||!state.clubs||state.contactLab||state.penaltyPractice||state.benchPractice))return;
  const groups=['basics','attack','skill','rules'];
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
  list.insertAdjacentHTML('beforebegin',tabs('Раздел',labels,drills?training:pauseTab));
  if(!drills){
   const bench=list.querySelector('.benchBtn');
   if(bench)list.children[0].after(bench);
   const review=list.querySelector('.matchReview'),why=list.querySelector('.whyCall');
   if(review&&why)review.after(why);
   if(why&&!state.rules?.last)why.innerHTML='<span>Свистки и правила</span><i>›</i>';
   const q=Rink.main.frameStats?.();
   if(q&&q.ms>=999){
    const row=document.createElement('div');
    row.className='framesB';
    row.textContent=Math.round(q.fps)+' кадр/с за '+(q.ms/1000).toFixed(1).replace('.',',')+' с · пик '+Math.round(q.max)+' мс · '+q.slow+' из '+q.frames+' дольше 25 мс';
    row.title='Последние '+(q.ms/1000).toFixed(1)+' с активной игры. Интервалы между отрисовками.';
    note.append(row)
   }
   const save=list.querySelector('.saveMatch');
   if(save){
    const original=save.onclick;
    save.onclick=function(){
     if(Rink.checkpoint.read()){confirmExit(false,true);return}
     original.call(this);if(this.textContent.startsWith('Сохранено'))this.disabled=true
    }
   }
   const quit=list.querySelector('.muted:last-child');
   if(quit&&quit.textContent.includes('В главное меню'))quit.onclick=()=>confirmExit(true,false)
  }
  function show(i){
   if(drills){
    training=i;
    for(const b of buttons){
     const section=b.dataset.group||'basics';
     b.hidden=section!=='back'&&section!==groups[i];
     b.classList.remove('hot')
    }
   }else{
    const heat=note.querySelector('.temperature');
    if(heat){
     heat.hidden=i!==1;
     note.querySelector('.heatBriefA').hidden=i===1
    }
    panel.dataset.tab=i;pauseTab=i;
    const frames=note.querySelector('.framesB');
    if(frames)frames.hidden=i!==2;
    buttons.forEach((btn,k)=>{
     const tab=btn.matches('.benchBtn,.cardsBtn,.pausePlan')?1:btn.matches('.pausePace,.pauseGraphics,.pauseAir,.pausedRules')||/^(Камера|Сложность|Управление|Звук)/.test(btn.textContent.trim())?2:0;
     btn.hidden=k>0&&!btn.matches('.benchBtn')&&tab!==i
    })
   }
   (panel.querySelector('.bodyC')||panel).scrollTop=0
  }
  wire(panel.querySelector('.tabsA'),show);show(drills?training:pauseTab)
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
  if(btn.id==='playBackC')back();
  if(btn.id==='flipA')Rink.rosterPanel.apply(Rink.rosterPanel.ids().reverse());
  if(btn.id==='styleA')Rink.rosterPanel.studio();
 });
 return {home,resetPause,back,choose,chooseClub,guide,group,result,refreshGuide(){ $('commandsA')?.refreshGlyphs?.() }}
})();
