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
 function closeLanguages(){
  if(view.screen!=='language')return;
  view.screen='home';$('shade').hidden=true;$('home').hidden=false;
  focus($('langChoice'))
 }
 function languages(){
  if(view.screen!=='home')return;
  const select=$('langChoice'),rows=Array.from(select.options).filter(o=>Rink.i18n.codes.includes(o.value));
  view.screen='language';$('home').hidden=true;
  const items=rows.map(o=>[o.textContent,()=>{
   if(view.screen!=='language')return;
   select.value=o.value;select.dispatchEvent(new Event('change',{bubbles:true}));closeLanguages()
  },'languageOption'+(o.selected?' hot':'')]);
  ui.panels('Язык','',[...items,['Назад',closeLanguages,'backA']],'Лёд  /  Параметры');
  const buttons=$('panel').querySelectorAll('.languageOption');
  buttons.forEach((b,i)=>{
   b.lang=rows[i].lang;b.dataset.id=rows[i].value;
   b.setAttribute('aria-pressed',String(rows[i].selected));
   if(rows[i].selected){focus(b);b.scrollIntoView({block:'nearest'})}
  })
 }
 function back(){
  if(view.screen==='autotest'){Rink.main.matchTest.close();return true}
  if(view.screen==='language'){closeLanguages();return true}
  if(view.screen==='confirmNew'||view.screen==='resumeChoice'){ui.lobby();focus($('resumeQuick'));return true}
  if(view.screen==='confirmExit'){ui.pauseGame();return true}
  if(['catalog','guideA','end'].includes(view.screen)&&exit){const fn=exit;exit=null;fn();return true}
  if(view.screen==='home'&&section!=='playA'){front('playA');focus(Rink.interface.preferredStart());return true}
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
   if(sort===1)clubs.sort((a,b)=>Rink.i18n.sortName(a).localeCompare(Rink.i18n.sortName(b),Rink.i18n.language));
   if(sort===2)clubs=clubs.filter(c=>!!q||c.id!==other.id).sort((a,b)=>gap(a)-gap(b));
   clubs=clubs.filter(c=>Rink.i18n.matches(c,q));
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
 const devices=['pc','mouse','pad','touch'];
 const deviceNames=['Клавиатура','Мышь','Геймпад','Телефон'];
 function controlTabs(device){
  return '<div id="bindTabs" role="group" aria-label="Устройство">'+devices.map((d,i)=>
   '<button data-dev="'+d+'" aria-pressed="'+(d===device)+'">'+deviceNames[i]+'</button>').join('')+'</div>'
 }
 function wireControls(paused,category){
  for(const button of $('bindTabs').querySelectorAll('button'))button.onclick=()=>{
   if(button.getAttribute('aria-pressed')!=='true')editControls(paused,button.dataset.dev,category())
  }
 }
 function closeControls(paused){
  if(paused){ui.pauseGame();focus($('panel').querySelector('.pauseControls'));return}
  view.screen='home';$('shade').hidden=true;$('home').hidden=false;focus($('help'))
 }
 function editControls(paused,device=view.touch?'touch':view.device==='pad'?'pad':'pc',category=5){
  if(view.screen==='bindings')Rink.bind.cancel();
  $('panel').classList.remove('mapping');$('home').hidden=true;exit=null;
  if(device==='touch')return ui.mobileHelp(paused,category);
  if(device==='mouse')return guide(paused,device,category);
  Rink.bind.show(paused,device,category)
 }
 function guide(paused,device=view.touch?'touch':view.device==='pad'?'pad':'pc',category=0){
  const startCategory=category;
  if(device!=='mouse'&&category===5)category=3;
  const editorTab=()=>startCategory===5&&category===3?5:category;
  const bind=Rink.bind,mobile=device==='touch',mouse=device==='mouse',profile=mouse?'pc':device;
  const info=(action,text)=>mobile?text:bind.legend(action,profile)||bind.hint(action,profile);
  const casual=mobile||bind.selected(profile)==='casual';
  const format=paused&&state.mode==='match'&&state.skaterCount===3?'В 3×3 вместо вратаря выйдет четвёртый полевой.':'Выбери звено, игрока или вратаря.';
  function topics(){
   const shot=info('shoot','Бросок'),contact=info('hit','Силовой'),drawKey=info('drawPass','Пас');
   const flank=Rink.profiles.side?['up','down']:['left','right'];
   const lane=device==='pc'?flank.map(a=>bind.legend(a,profile)).filter(Boolean).join(' / '):'';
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
    ['На фланг',device!=='pc'?drawKey:lane&&drawKey!=='Не назначено'?'('+lane+') + '+drawKey:'Не назначено','По сигналу одновременно укажи направление поперёк льда '+(Rink.profiles.side?'↑ или ↓.':'← или →.')],
    ['Борьба',info('drawTie','Борьба'),'По сигналу свяжи клюшку соперника. За свободную шайбу поборются крайние.']],
   [['Замены',info('bench','⇄ Замены'),(mobile?'У табло или в паузе. ':'Скамейка также доступна в паузе. ')+format],
    ['Движение',mobile?'Стик':bind.legend('move',profile)||'Не назначено','Под выбранным игроком видна дуга выносливости. Атака '+(Rink.profiles.side?'вправо →.':'вверх ↑.')],
    ['Рывок',info('run','Край стика'),mobile?'Выведи палец за круг стика.':casual&&device==='pad'?'Отклони левый стик до края или удерживай кнопку рывка.':'Удерживай во время движения.'],
    ...(!mobile?[['Торможение',info('brake'),'Удерживай, чтобы резко снизить скорость.']]:[]),
    ['Пауза',info('pause','Ⅱ'),'Замены, тактика и параметры матча.']],
   [['Добивание',info('finish','Добить'),'У чужих ворот нажми до подбора шайбы.'],
    ['Смена в атаке',info('followSwitch','Смена'),'Выбери другого игрока у чужих ворот при отскоке.'],
    ['Блок / вынос',info('cover','Блок / Вынос'),'У своих ворот встань на линию броска или закажи вынос до подбора.'],
    ['Смена в обороне',info('netSwitch','Смена'),'Выбери другого игрока, когда доступен блок или вынос.'],
    ...(!mobile?[['Тычок у ворот',info('netPoke'),'Выбей шайбу клюшкой при угрозе своим воротам.']]:[])]
  ]}
  view.screen='guideA';$('home').hidden=true;
  exit=mouse?()=>closeControls(paused):()=>editControls(paused,device,editorTab());
  const options=mouse?[]:[['Настроить кнопки',()=>editControls(paused,device,editorTab())]];
  const aid=!mouse&&(mobile||casual)?'<button id="gestureC" aria-expanded="false">Помощь и жесты ⌄</button><div id="helpersC" hidden>'+
   (mobile?'<button id="assistC"></button>':'')+'<button id="looseC"></button></div>':'';
  const sections=mouse?bind.order:[0,1,2,3,4];
  ui.panels(mouse?'Управление':'Подсказки',tabs('Устройство',deviceNames,devices.indexOf(device))+
    '<div class="subA">'+(casual?'Казуал':bind.selected(profile)==='standard'?'Стандарт':'Моя схема')+'</div>'+
    (mouse?Rink.mouseMenu.settings:'')+tabs('Ситуация',sections.map(i=>bind.titles[i]),sections.indexOf(category))+(mouse?Rink.mouseMenu.commands:'<div id="commandsA"></div>')+aid,
   [...options.map(([txt,fn])=>[txt,()=>{exit=null;fn()},'hot']),['Назад',()=>back()]],mouse?'Настройка кнопок':'Лёд   /   Подсказки');
  $('panel').classList.toggle('mouseEditor',mouse);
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
  const mouseDraw=mouse&&Rink.mouseMenu.mount();
  const draw=i=>{
   category=i;
   if(mouse)return mouseDraw(i);
   $('commandsA').innerHTML=topics()[i].map(([title,key,detail])=>{
    const missing=!key||key==='Не назначено';
    return `<div><b>${title}</b><kbd${missing?' class="missingKey"':''}>${key||'Не назначено'}</kbd><p>${missing?'Открой «Настроить кнопки» и выбери свободную кнопку.':detail}</p></div>`
   }).join('')
  };
  wire(rows[0],i=>editControls(paused,devices[i],mouse?category:editorTab()));wire(rows[1],i=>draw(sections[i]));draw(category);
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
  ui.panels(a===b?'Ничья':a>b?'Победа!':'Поражение',score+basic+(Rink.main.matchTest?.result()||'')+(data.tracking?.partial?'<p class="partial">* Владение за время ведения журнала. Полный счёт сохранён.</p>':''),
    [...(replay?[['Реванш',()=>{exit=null;replay()},'hot']]:[]),...(Rink.main.matchTest?.actions()||[]),...options,
     [replay?'В главное меню':'К Кубку',()=>back(),replay?'':'hot']],
    (replay?'Матч':'Кубок')+'   /   '+(data.ot?'Овертайм':'Финальная сирена'))
 }
 function saveMatch(button){
  if(view.screen!=='pause'||button.disabled)return;
  const cp=Rink.checkpoint,slot=cp.slot();
  if(slot.raw!=null){confirmExit(false,true);return}
  const ok=!slot.unavailable&&cp.save(null);
  if(!ok){confirmExit(false,false,'Не удалось записать матч. Проверь доступ к памяти браузера.');return}
  Rink.audio?.event('save');button.textContent='Матч сохранён';button.disabled=true;
  $('panel').querySelector?.('.backupE')?.remove()
 }
 function confirmExit(leaving,replace,message=''){
  const cp=Rink.checkpoint,slot=cp.slot(),canSave=cp.canSave();
  replace=!!(replace&&slot.raw!=null);
  const old=slot.value?cp.describe(slot.value):'Повреждённая запись';
  const close=()=>{front('playA');ui.lobby()};
  const guard=performance.now()+430;
  let handled=false;
  function once(fn){
   return ()=>{
    if(handled||view.screen!=='confirmExit'||performance.now()<guard)return;
    handled=true;fn()
   }
  }
  function save(){
   const fresh=cp.slot();
   if(fresh.unavailable){confirmExit(leaving,replace,'Нет доступа к памяти браузера. Матч остаётся на паузе.');return}
   if(fresh.raw!==slot.raw){
    confirmExit(leaving,fresh.raw!=null,'Сохранение изменилось в другой вкладке. Проверь запись ещё раз.');return
   }
   if(fresh.raw!=null&&!replace){confirmExit(leaving,true);return}
   if(!cp.save(fresh.raw)){
    confirmExit(leaving,replace,'Не удалось сохранить матч. Освободи место или разреши запись и повтори попытку.');return
   }
   Rink.audio?.event('save');
   if(leaving)close();else{ui.pauseGame();const b=$('panel').querySelector('.saveMatch');if(b){b.textContent='Матч сохранён';b.disabled=true}}
  }
  const action=replace?(leaving?'Заменить и выйти':'Заменить запись'):leaving?'Сохранить и выйти':'Сохранить матч';
  const current=cp.describe({clubs:state.clubs?.map(c=>c.id),n:state.skaterCount,score:state.score,
   time:state.time,period:state.rules.period,ot:state.ot,cfg:state.rules});
  view.screen='confirmExit';
  ui.panels(replace?'Заменить сохранение?':leaving?'Выйти из матча?':'Сохранить матч?',
   (message?'<p class="saveWarningE" role="alert">'+message+'</p>':'')+
   '<div class="ruleCard"><b>Сейчас на льду</b>'+current+'</div>'+
   (replace?'<div class="ruleCard oldSlotE"><b>Будет заменено</b>'+old+'</div>':
    canSave?'После загрузки начнём с вбрасывания.':'Сейчас сохранить нельзя. Доиграй эпизод до вбрасывания.')+
   (leaving&&!replace&&cp.hasBackup()?'<p>При выходе без сохранения автокопия этого матча удалится.</p>':''),
   [['К паузе',ui.pauseGame,'backA'],
    ['Вернуться в матч',ui.resumeGame,'hot safeExitC'],
    ...(canSave?[[action,once(save),'saveExitC']]:[]),
    ...(leaving&&!replace?[['Выйти без сохранения',once(()=>{
     if(cp.discard())close();else confirmExit(true,false,'Автокопия недоступна. Закрыть её не удалось.')
    }),'dangerB']]:[])],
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
     const tab=btn.matches('.benchBtn,.cardsBtn,.pausePlan')?1:btn.matches('.pausePace,.pauseGraphics,.pauseAir,.pausedRules')||/^(Камера|Сложность|Управление|Звук)/.test(Rink.i18n.raw(btn).trim())?2:0;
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
 return {home,resetPause,back,languages,saveMatch,confirmExit,choose,chooseClub,guide,controlTabs,wireControls,editControls,closeControls,group,result,refreshGuide(){ $('commandsA')?.refreshGlyphs?.() }}
})();
