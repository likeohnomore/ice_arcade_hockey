'use strict';
// Один независимый слот турнира. До подтверждения новой сетки прежняя остаётся доступной.
Rink.cupPanel=(()=>{
 const {state:s,view,ui,cup:C,official:o,checkpoint:save,rosterPanel:cards}=Rink,{$}=view;
 const Q=Rink.squad;
 const key='led.cup.0502',rnd=()=>Math.floor(Math.random()*4294967296);
 let lastReview=null,cup=null,draft,playing=false,previousLevel,goBack,warning='',stored,damaged=false,restoring=false;
 const club=C.club,rank=id=>cards.round(club(id)),nTeams=n=>n===16?'16 клубов':'32 клуба';
 const stage=(c,k=c.rounds.length)=>C.title(c.field.length/2**k);
 const suffix=ot=>ot?' · '+(ot>1?ot+' ':'')+'ОТ':'';
 const result=g=>g.join(' : ');
 const fmt=r=>o.profiles[r.rulesetId]+' · '+r.periods+' × '+r.length+' мин';
 function refresh(){
  $('cupStage').textContent=!cup?'16 или 32 клуба':C.champion(cup)?C.champion(cup)===cup.user?'Чемпион':'Итоги':club(cup.user).name+' · '+stage(cup).replace(' финала','')+(cup.checkpoint?' · '+cup.checkpoint.score.join(':')+' · '+(cup.checkpoint.ot?'ОТ':cup.checkpoint.period+' пер.'):'')
 }
 function load(){
  try{
   stored=Rink.storage.getItem(key)??null;
   if(!stored)return;
   const data=JSON.parse(stored);
   if(!C.valid(data)){damaged=true;return}
   data.cfg=o.config(data.cfg,true);
   if(data.squads){
    const checked={};
    for(const id of data.field)if(Object.hasOwn(data.squads,id)){
     if(Q.valid(club(id),data.squads[id]))checked[id]=Q.copy(data.squads[id]);
     else warning='Сетка сохранена. Повреждённая заявка заменена базовым составом.'
    }
    data.squads=checked
   }
   if(data.checkpoint){
    const v=save.decode(data.checkpoint),ids=C.pair(data);
    if(!v||!ids||v.n!==5||v.cfg.stage!=='cup'||!ids.every((id,i)=>v.clubs?.[i]===id)||
       ['rulesetId','periods','length'].some(k=>v.cfg[k]!==data.cfg[k])){
     data.checkpoint=null;warning='Сетка восстановлена. Повреждённую запись матча придётся начать заново.'
    }else data.checkpoint.cfg=v.cfg;
   }
   cup=data
  }catch{damaged=!!stored;if(!damaged)warning='Нет доступа к памяти браузера. Прогресс доступен только на этой странице.'}
 }
 function persist(){
  refresh();
  try{
   if((Rink.storage.getItem(key)??null)!==(stored??null)){
    warning='Другая вкладка изменила Кубок. Здесь прогресс остаётся только в памяти. Обнови страницу для загрузки сохранённой сетки.';
    return false
   }
   const raw=JSON.stringify(cup);
   if(raw!==stored)Rink.storage.setItem(key,raw);
   stored=raw;warning='';damaged=false;return true
  }catch{warning='Браузер не сохранил Кубок. Прогресс доступен только до закрытия страницы.';return false}
 }
 function show(title,note,options,back,tag='Кубок  /  Плей-офф',focus=0){
  goBack=back;view.screen='cup';$('home').hidden=$('hud').hidden=$('pad').hidden=true;
  const notice=warning?'<p class="cupWarn">'+warning+'</p>':'';
  ui.panels(title,notice+note,options,tag);
  const el=($('panel')._actions||$('panel').querySelectorAll('button'))[focus];
  el?.focus?.({preventScroll:true});
  if(focus)el?.scrollIntoView?.({block:'nearest'})
 }
 function back(){goBack?.()}
 function home(){ui.lobby();$('cup').focus?.()}
 function open(){if(cup)hub();else setup()}
 function setup(){
  draft={user:cup?.user??cards.ids()[0],size:cup?.field.length??16,cfg:o.config({...Rink.rulePanel.selected,stage:'cup'}),
   difficulty:s.difficulty,seed:rnd()};
  configure()
 }
 function configure(focus=0){
  const d=draft,r=d.cfg,n=d.size;
  const change=(patch,i)=>{d.cfg=o.config({...r,...patch});configure(i)};
  const cycle=(list,v)=>list[(list.indexOf(v)+1)%list.length];
  const note='<div class="cupHero" style="border-top-color:'+Rink.kits.hex(Rink.kits.get(club(d.user)).main)+'">'+Rink.kitPanel.badge(club(d.user))+'<div><small>Твой клуб</small><b>'+club(d.user).name+'</b></div><strong>'+rank(d.user)+'</strong></div>'+
   '<div class="cupFacts"><b>5×5</b> · Стандартные правила<br>'+(n===16?'4 победы':'5 побед')+' до трофея · один матч на вылет<br>'+
   r.periods+' × '+r.length+' мин чистого времени. Каждый период на табло длится 20 минут. При ничьей играем дополнительные периоды до гола.</div>';
  const cancel=cup?()=>hub():home;
  show('Новый Кубок',note,[
   ...[16,32].map((size,i)=>[nTeams(size),()=>{d.size=size;configure(i)},n===size?'activeLevel':'muted']),
   ['Выбрать клуб',()=>cards.browse([club(d.user)],c=>{if(c)d.user=c.id;configure(2)},true),'full'],
   ['Период · '+r.length+' мин',()=>change({length:cycle(o.minutes,r.length)},3),'full','Сменить длительность'],
   ['Сложность · '+ui.levels[d.difficulty],()=>{d.difficulty=cycle(Object.keys(ui.levels),d.difficulty);configure(4)},'full'],
   ['Жеребьёвка',draw,'hot full'],['Назад',cancel,'muted full']
  ],cancel,'Кубок  /  Настройки',focus)
 }
 function draw(){
  const d=draft,temp=C.create(d.size,d.user,{...d.cfg,difficulty:d.difficulty},d.seed);
  const guard=performance.now()+430;
  function accept(){
   if(playing||view.screen!=='cup'||cup===temp||((cup||damaged)&&performance.now()<guard))return;
   const old=cup;
   cup=temp;
   if(!persist()&&(old||damaged)){
    cup=old;refresh();
    show('Кубок не заменён','Прежний турнир остался на месте.',[
     ['Повторить попытку',accept,'hot full'],['Назад',draw,'muted full']
    ],draw);return
   }
   hub()
  }
  const note=versus(C.pair(temp),temp)+'<p>'+nTeams(d.size)+' · '+fmt(temp.cfg)+' · '+ui.levels[d.difficulty]+'</p>'+
   (cup||damaged?'<p class="cupWarn">Начало нового турнира заменит '+(damaged?'повреждённое сохранение.':'предыдущий Кубок. До подтверждения он сохранён.')+'</p>':'');
  show('Первая встреча',note,[
   [cup||damaged?'Заменить Кубок и начать':'Начать Кубок',accept,'hot full'],
   ['Вся сетка',()=>bracket(temp,0,draw)],['Перемешать',()=>{d.seed=rnd();draw()}],
   ['К настройкам',()=>configure(),'muted full']
  ],()=>configure(),stage(temp)+'  /  Жеребьёвка')
 }
 function actual(c,id,t){
  const a=c.checkpoint?.medical?.plans?.[t];
  return a?Q.team(club(id),a):C.team(c,id)
 }
 function versus(ids,event){
  const kits=Rink.kits.resolve(ids.map(club),C.host(event),event.checkpoint?.uniform);
  const team=(id,t)=>{
   const c=event?actual(event,id,t):club(id);
   const k=kits.sets[t];
   return '<div class="cupSide t'+t+'" style="--cloth:'+Rink.kits.hex(k.main)+'"><small>'+(t?'Соперник':'Твой клуб')+' · '+Rink.kits.venue(kits,t)+'</small>'+Rink.kitPanel.shirt(k)+'<b>'+Rink.kitPanel.badge(c,true)+c.name+'</b><strong>'+cards.round(c)+'</strong>'+
    '<span>'+k.label+' · '+k.color.toLowerCase()+'</span><span>'+c.units.map((n,j)=>['АТК','ЗЩ','ВР'][j]+' '+Math.round(n)).join(' · ')+'</span></div>'
  };
  return '<div class="cupVersus">'+team(ids[0],0)+team(ids[1],1)+'</div>'+Rink.kitPanel.notice(kits)
 }
 function route(c){
  const history=C.run(c);
  return history.length?'<div class="cupRoute">'+history.map(m=>'<div><small>'+stage(c,m.round)+'</small><span>'+Rink.kitPanel.badge(club(m.rival),true)+club(m.rival).name+
   '</span><b class="'+(m.goals[0]>m.goals[1]?'won':'lost')+'">'+result(m.goals)+suffix(m.ot)+'</b></div>').join('')+'</div>':''
 }
 function warningList(c,a){
  const map=Q.pool(c),entries=a.out.map(q=>{
   const player=map.get(q.n);
   return '<div><b>№'+q.n+' '+player.name+'</b><span>'+Q.label(q.left)+'</span></div>'
  });
  return entries.length?'<div class="rosterOut"><small>Вне заявки · травмы</small>'+entries.join('')+'</div>':''
 }
 function squadNote(c){
  const base=club(c.user),plan=C.plan(c,c.user),map=Q.pool(base);
  const back=Array.isArray(c.back)?c.back.filter(n=>map.get(n)?.pos<3&&!plan.numbers.includes(n)).map(n=>'№'+n+' '+map.get(n).name):[];
  return warningList(base,plan)+(back.length?'<p class="won">Снова доступны в резерве · '+back.join(', ')+'</p>':'')
 }
 // Редактируется копия. Переход назад не меняет ни заявку, ни сохранённую сетку.
 function manage(stats){
  if(cup.checkpoint||!C.pair(cup))return;
  const c=club(cup.user),map=Q.pool(c),a=C.plan(cup,cup.user);
  const back=()=>hub(stats);
  const tag=stage(cup)+'  /  '+c.name;
  const name=m=>'№'+m.number+' '+m.name;
  const spot=i=>['Центр','Левый край','Правый край','Защита слева','Защита справа'][i%5];
  const info=m=>Q.pos[m.pos]+' · '+Math.round(m.grade)+' · '+(m.hand===1?'правый':'левый')+' хват';
  function submit(){
   if(cup.checkpoint||!Q.valid(c,a))return;
   cup.squads={...cup.squads,[c.id]:Q.copy(a)};
   const storedOk=persist();hub(stats,true);Rink.audio?.event(storedOk?'save':'deny')
  }
  function page(k,focus=k){
   const team=Q.team(c,a),slots=a.numbers.slice(k*5,k*5+5).map(n=>map.get(n));
   const note='<div class="lineSummary"><span>Сила состава <b>'+cards.round(team)+'</b></span><span>Звено <b>'+
    Math.round(slots.reduce((sum,m)=>sum+m.grade,0)/5)+'</b></span></div>'+
    warningList(c,a)+'<p>Выбери полевого для обмена или нажми на вратаря, чтобы сменить стартового.</p>';
   const goal=map.get(a.goal),second=map.get(a.goal===1?30:1);
   show('Заявка на матч',note,[
    ...[0,1,2].map(j=>['Звено '+(j+1),()=>page(j),j===k?'lineTab activeLevel':'lineTab']),
    ...slots.map((m,j)=>[name(m),()=>pick(5*k+j),'lineSlot full',spot(j+5*k)+' · '+Math.round(m.grade)+(m.youth?' · молодёжка':m.reserve?' · резерв':'')]),
    [name(goal),()=>{a.goal=second.number;page(k,8)},'lineSlot net full','ВР · '+Math.round(goal.grade)+' → №'+second.number+' '+second.name],
    ['Сохранить заявку',submit,'hot full'],['Отмена',back,'muted full']
   ],back,tag,focus)
  }
  function pick(i,internal=false){
   const old=map.get(a.numbers[i]),k=Math.floor(i/5),leave=()=>page(k,3+i%5);
   const options=internal?a.numbers.filter(n=>n!==old.number).map(n=>map.get(n)):Q.options(c,a,i);
   const youth=!internal&&options[0]?.youth;
   const note='<b>'+name(old)+'</b> · '+info(old)+'<br>Звено '+(k+1)+' · '+spot(i)+
    (youth?'<p class="cupWarn">Свободных запасных нет. Можно вызвать игрока из молодёжки.</p>':'')+
    '<p>'+(internal?'Выбери, с кем поменяться местами.':'Первым показан подходящий по позиции и рейтингу игрок.')+'</p>';
   show(internal?'Обмен в составе':'Кого выпустить?',note,[
    ['Резерв',()=>pick(i),internal?'muted':'activeLevel'],['Из звеньев',()=>pick(i,true),internal?'activeLevel':'muted'],
    ...options.map(m=>[name(m),()=>{if(Q.exchange(c,a,i,m.number))leave()},'lineSlot full',info(m)+
     (internal?' · зв. '+(1+Math.floor(a.numbers.indexOf(m.number)/5)):m.youth?' · молодёжка':'')]),
    ['К заявке',leave,'muted full']
   ],leave,tag,internal?1:0)
  }
  page(0)
 }
 function hub(stats='',saved=false){
  const c=cup,ids=C.pair(c),champ=C.champion(c),win=champ===c.user,log=C.run(c),last=log.at(-1),v=c.checkpoint;
  const k=champ?log.length-1:c.rounds.length;
  const title=win?'Кубок твой!':champ?'Вылет из Кубка':stage(c);
  const info=champ?'<div class="cupHero trophy">'+($('cup').querySelector?.('svg')?.outerHTML||'')+
   Rink.kitPanel.badge(club(champ))+'<div><small>Обладатель Кубка</small><b>'+club(champ).name+'</b></div></div>'+
   '<p class="cupOutcome">'+Rink.kitPanel.badge(club(c.user),true)+club(c.user).name+' · '+(win?'Победа в финале':'Последний раунд — '+stage(c,k))+'</p><p class="finalPair">'+club(c.user).abbr+' '+result(last.goals)+' '+club(last.rival).abbr+suffix(last.ot)+'</p>':versus(ids,c)+
   '<p>'+fmt(c.cfg)+' · '+ui.levels[c.difficulty]+(v?'<br>'+(warning?'На этой странице':'Сохранено')+' · '+(v.ot?'ОТ '+v.otNumber:v.period+'-й период')+' · '+result(v.score):'')+'</p>';
  const left=Math.log2(c.field.length)-k;
  const caption=champ?'Итоги':('До трофея · '+left+(left===1?' победа':left===5?' побед':' победы'));
  const victory=last&&!champ&&!v?'<p class="won">Победа над командой «'+club(last.rival).name+'» · '+result(last.goals)+suffix(last.ot)+'</p>':'';
  const controls=[
   ...(ids?[[v?'Продолжить матч':'Играть 5×5',start,'hot full']]:[]),
   ...(ids&&!v?[['Управление составом',()=>manage(stats),'full squadEntry','Звенья, резерв и стартовый вратарь']]:[]),
   ['Сетка Кубка',()=>bracket(c,champ?c.rounds.length-1:k,()=>hub(stats)),champ?'hot full':''],
   ...(ids?[['Составы',()=>cards.browse(ids.map((id,t)=>actual(c,id,t)),()=>hub(stats),false,C.host(c),v?.uniform)]]:[]),
   ...(stats?Rink.review.options(()=>hub(stats),lastReview,stats):[]),
    ['Новый Кубок',setup,'muted'],['Главное меню',home,'muted']
  ];
  const savedNote=saved?'<p class="won">'+(warning?'Заявка применена на этой странице':'Заявка сохранена')+'</p>':'';
  show(title,savedNote+victory+info+(ids&&!v?squadNote(c):v?.medical?.choice?'<p>Травма · выбери сменщика при продолжении</p>':v?.medical?.log.length?'<p>Травмы в матче · '+v.medical.log.length+'</p>':'')+route(c),controls,home,'Кубок  /  '+c.field.length+'  /  '+caption)
 }
 // The link opens a saved cup or an unsaved draw, without touching the browser slot.
 function preview(){
  if(cup){
   bracket(cup,Math.min(cup.rounds.length,Math.log2(cup.field.length)-1),()=>hub());
   return
  }
  draft={user:cards.ids()[0],size:32,cfg:o.config({...Rink.rulePanel.selected,stage:'cup'}),difficulty:s.difficulty,seed:rnd()};
  const temp=C.create(32,draft.user,{...draft.cfg,difficulty:draft.difficulty},draft.seed);
  bracket(temp,0,draw)
 }
 // Read-only cup tree. The initial seed is a stable coordinate through every round.
 function bracket(c,k,done){
  const count=c.field.length,final=Math.log2(count)-1,played=c.rounds.length;
  const champion=C.champion(c),seed=c.field.indexOf(c.user),last=C.run(c).length;
  const mine=champion?last-1:played;
  const rounds=Array.from({length:final+1},(_,r)=>({
   title:stage(c,r),size:count>>(r+1),ids:r<=played?C.entrants(c,r):[]
  }));
  const number=(r,i)=>count-2*rounds[r].size+i+1;
  const clubAt=(r,i)=>rounds[r].ids.slice(2*i,2*i+2);
  const title=r=>r===final?'Финал':'1/'+rounds[r].size;
  const gameAt=(r,i)=>c.rounds[r]?.[i];
  const pos=(n,r)=>n>>(r+1);
  const source=$('panel');
  const opener=source._items?.findIndex(b=>/^(Вся сетка|Сетка Кубка)/.test(Rink.i18n.raw(b).trim()))??-1;
  const backToCup=()=>{
   done();
   const b=source._items[opener]||source._items.find(el=>/^(Вся сетка|Сетка Кубка)/.test(Rink.i18n.raw(el).trim()));
   if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'})}
  };
  const top=champion?'Обладатель Кубка':c.checkpoint?(warning?'Матч на паузе':'Матч сохранён'):'Твой клуб';
  const leader=club(champion||c.user);
  const hero=`<div class="leaderE${champion?' goldE':''}">${Rink.kitPanel.badge(leader,true)}<div><small>${top}</small><strong>${leader.name}</strong></div></div>`;
  const tabs=rounds.map((o,r)=>`<button type="button" data-stage="${r}" aria-label="${o.title}${r<played?', завершён':r===played?', текущий раунд':''}">
   <span class="longE">${o.title}</span><span class="shortE">${title(r)}</span>${r<played?'<i aria-hidden="true">✓</i>':r===played?'<i class="liveE" aria-hidden="true"></i>':''}</button>`).join('');
  show('Сетка плей-офф',`<section class="boardE" aria-label="Сетка Кубка">
   <nav class="stagesE" aria-label="Раунды Кубка">${tabs}</nav>
   <div class="columnsE" aria-hidden="true"></div>
   <div class="scrollE"><div class="treeE"></div><div class="trackE" aria-hidden="true"><div></div></div></div></section>`,[['Назад',backToCup,'full'],['Мой клуб',()=>jump(mine,seed),'full']],backToCup,'Кубок  /  '+nTeams(count));
  const board=source.querySelector('.boardE'),nav=board.querySelector('.stagesE'),tree=board.querySelector('.treeE');
  const footer=source.querySelector('.dockC'),backBtn=footer.querySelector('.backC'),myBtn=footer.querySelector('.nextC');
  const header=source.querySelector('.mastC');
  header.insertAdjacentHTML('beforeend',hero);
  if(champion)board.querySelector('.columnsE').insertAdjacentHTML('beforebegin',hero);
  const trophy=`<svg class="art trophy" viewBox="0 0 160 148" fill="none" aria-hidden="true">
 <defs><linearGradient id="gold"><stop stop-color="#f99631"/><stop offset=".25" stop-color="#ffe3a2"/><stop offset=".36" stop-color="#fffad5"/><stop offset=".7" stop-color="#ef9b27"/><stop offset="1" stop-color="#ffd67b"/></linearGradient></defs>
 <g transform="rotate(10 80 74)">
 <path d="M56 29H20Q21 77 70 77M103 29h36Q138 77 90 77" stroke="url(#gold)" stroke-width="9"/>
 <path fill="url(#gold)" d="M42 13h76l-7 44Q108 76 90 84L87 99l11 8v7H62v-7l11-8-3-15Q52 76 49 57Z"/>
 <path fill="#8a390d" opacity=".34" d="M107 13h11l-7 44Q106 81 83 84Q104 69 107 13M74 89h12l-1 6H75Z"/>
 <path fill="#a24a18" d="m80 29 5 11 13 1-10 9 2 12-10-6-10 6 2-12-10-9 13-1Z"/>
 <path fill="#251e35" stroke="#ffce77" stroke-width="3" d="M54 111h52l5 22H49Z"/>
 <path fill="url(#gold)" d="M63 117h34v10H63Z"/><path stroke="#fff1cd" stroke-width="6" d="M39 14h82"/></g></svg>`;
  header.querySelector('.artC')?.remove();
  header.insertAdjacentHTML('beforeend',trophy.replaceAll('gold','bracketGold'));
  const allTabs=[...nav.children];
  let anchor=seed,first,deep,narrow;
  const compact=matchMedia('(max-width:739px), (max-height:510px)');
  const track=board.querySelector('.trackE'),thumb=track.firstChild;
  function syncScroll(){
   const range=tree.scrollHeight-tree.clientHeight;
   track.hidden=range<2;
   if(track.hidden)return;
   const h=Math.max(22,track.clientHeight*tree.clientHeight/tree.scrollHeight);
   thumb.style.height=h+'px';
   thumb.style.transform='translateY('+Math.round((track.clientHeight-h)*tree.scrollTop/range)+'px)'
  }
  tree.onscroll=syncScroll;
  function seek(e){
   const b=track.getBoundingClientRect(),height=thumb.offsetHeight;
   tree.scrollTop=(e.clientY-b.top-height/2)*(tree.scrollHeight-tree.clientHeight)/Math.max(1,b.height-height)
  }
  track.onpointerdown=e=>{track.setPointerCapture(e.pointerId);seek(e)};
  track.onpointermove=e=>{if(track.hasPointerCapture(e.pointerId))seek(e)};
  const get=(r,i)=>tree.querySelector('.matchE[data-round="'+r+'"][data-index="'+i+'"]');
  const selected=()=>get(k,pos(anchor,k));
  const focus=b=>{b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})};
  function card(r,i){
   const ids=clubAt(r,i),game=gameAt(r,i),own=ids.includes(c.user),num=number(r,i);
   const saved=!game&&own&&c.checkpoint,ot=game?.ot;
   const status=ot?(ot>1?ot+' ОТ':'ОТ'):saved?'Пауза':own&&!game?'Твой матч':r===final&&game?'Итог':'';
   const row=j=>{
    const id=ids[j],team=id&&club(id),win=game&&game.score[j]>game.score[1-j];
    const label=team?.name||'Победитель №'+number(r-1,2*i+j);
    const crest=team?Rink.kitPanel.badge(team,true):'<i class="unknownE" aria-hidden="true">?</i>';
    const victor=win&&r===final;
    const score=game?game.score[j]:saved?saved.score[Number(id!==c.user)]:'';
    return ` <span class="sideE${win?' wonE':''}${id===c.user?' userE':''}">${crest}<span class="nameE">${label}</span> ${victor?'<span class="crownE" aria-label="Чемпион">★</span> ':id===c.user?'<small>Ты</small> ':''}<b>${score}</b></span>`
   };
   const end=r===final,highlight=own?' ownE':end&&game?' goldE':'';
   return `<button type="button" class="matchE${highlight}${game?' doneE':''}${!ids.length?' pendingE':''}" data-round="${r}" data-index="${i}" data-num="${num}" style="grid-column:${r-first+1};grid-row:${(i%((1<<deep)>>(r-first)))*(1<<(r-first))+1} / span ${1<<(r-first)}">
    <span class="metaE"><span>№${num} <span class="roundE">· ${rounds[r].title}</span></span><strong>${status}</strong></span>
    ${row(0)}${row(1)}</button>`
  }
  function mark(r,i){
   // Keep the user's completed path and stop at elimination.
   const isOwn=clubAt(r,i).includes(c.user);
   if(pos(anchor,r)!==i)anchor=isOwn?seed:i<<(r+1);
   for(const node of tree.querySelectorAll('.matchE,.jointE')){
    const next=+node.dataset.round,index=+node.dataset.index;
    const onPath=isOwn?index===pos(seed,next)&&(!champion||next<=mine):index===pos(anchor,next)&&next>=r;
    node.classList.toggle('pathE',onPath);
    node.classList.toggle('feederE',next===r-1&&(index>>1)===i);
    if(node.classList.contains('jointE')){
     const linked=onPath&&(next>r||isOwn);
     node.classList.toggle('linkedE',linked);
     node.dataset.arm=linked?String(pos(isOwn?seed:anchor,next-1)%2):''
    }
   }
  }
  function drawTree(){
   narrow=compact.matches;
   deep=narrow?1:2;first=Math.max(0,Math.min(narrow?k:k-1,final-deep));
   const n=1<<deep,parts=[];
   for(let i=0;i<rounds[first].size;i+=n){
    const members=[];
    for(let d=0;d<=deep;d++){
     for(let j=0;j<(n>>d);j++){
      const index=(i>>d)+j,r=first+d;
      if(d)members.push(`<span class="jointE" aria-hidden="true" data-round="${r}" data-index="${index}" style="grid-column:${d+1};grid-row:${(j<<d)+1}/span ${1<<d}"><i></i><i></i></span>`);
      members.push(card(r,index))
     }
    }
    parts.push('<div class="laneE">'+members.join('')+'</div>')
   }
   board.querySelector('.columnsE').innerHTML=rounds.slice(first,first+deep+1).map((o,j)=>`<span class="${first+j===k?'activeE':''}">${o.title}</span>`).join('');
   tree.innerHTML=parts.join('');
   board.classList.toggle('lastE',k===final);
   tree.setAttribute('aria-label',rounds[k].title);
   allTabs.forEach((b,r)=>b.setAttribute('aria-pressed',String(r===k)));
   for(const b of tree.querySelectorAll('.matchE')){
    const r=+b.dataset.round,i=+b.dataset.index;
    const teams=[...b.querySelectorAll('.sideE')].map(e=>e.textContent.trim().replace('★','чемпион').replace(/\s+/g,' '));
    b.setAttribute('aria-label',rounds[r].title+' · №'+b.dataset.num+' · '+teams.join(' — ')+' '+b.querySelector('.metaE strong').textContent);
    b.onfocus=()=>mark(r,i);
    b.onclick=()=>{
     mark(r,i);
     if(r===k&&r<final)jump(r+1,anchor);
     else jump(r,anchor)
    }
   }
  }
  function jump(r,n,tab=false){
   k=r;anchor=n;
   drawTree();
   const hit=selected(),lane=hit.closest('.laneE');
   const target=lane.offsetHeight<=tree.clientHeight+1?lane:hit;
   let center=target.getBoundingClientRect().top+target.offsetHeight/2;
   if(!narrow&&target===hit&&r===first){
    const partner=get(r,pos(anchor,r)^1);
    if(partner&&hit.offsetHeight+partner.offsetHeight+18<tree.clientHeight){
     center=(center+partner.getBoundingClientRect().top+partner.offsetHeight/2)/2
    }
   }
   tree.scrollTop+=center-tree.getBoundingClientRect().top-tree.clientHeight/2;
   syncScroll();mark(r,pos(anchor,r));
   (tab?allTabs[k]:hit).focus({preventScroll:true})
  }
  allTabs.forEach((b,r)=>b.onclick=()=>jump(r,anchor,true));
  // Keyboard and controller share links by seed, independent of scrolling.
  board.step=(el,dx,dy)=>{
   if(nav.contains(el)){
    const r=+el.dataset.stage;
    return dx?allTabs[r+dx]||el:dy>0?selected():el
   }
   if(footer.contains(el))return dy<0?selected():dx>0?myBtn:dx<0?backBtn:el;
   if(!tree.contains(el))return selected();
   const r=+el.dataset.round,i=+el.dataset.index;
   if(dy){
    if(narrow&&matchMedia('(max-width:539px)').matches){
     const rows=[...tree.querySelectorAll('.matchE')];
     return rows[rows.indexOf(el)+dy]||(dy<0?allTabs[k]:myBtn)
    }
    return get(r,i+dy)||(dy<0?allTabs[k]:myBtn)
   }
   if(r+dx<0||r+dx>final)return el;
   const next=get(r+dx,pos(anchor,r+dx));
   if(next)return next;
   jump(r+dx,anchor);return selected()
  };
  board.resize=()=>{
   if(narrow===compact.matches){
    syncScroll();
    if(tree.contains(document.activeElement))focus(document.activeElement);
    return
   }
   const active=document.activeElement,r=tree.contains(active)?+active.dataset.round:k;
   jump(r,anchor,nav.contains(active));
   if(footer.contains(active))active.focus({preventScroll:true})
  };
  // Only this instance owns the key listener. It disappears with the body.
  const key=e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||!e.code.startsWith('Arrow'))return;
   e.preventDefault();e.stopPropagation();Rink.controls.device('keyboard');
   const dx=Number(e.code==='ArrowRight')-Number(e.code==='ArrowLeft');
   const dy=Number(e.code==='ArrowDown')-Number(e.code==='ArrowUp');
   const next=board.step(document.activeElement,dx,dy);
   if(next!==document.activeElement)focus(next)
  };
  board.onkeydown=footer.onkeydown=key;
  jump(k,seed)
 }
 addEventListener('resize',()=>{if(view.screen==='cup')$('panel').querySelector('.boardE')?.resize()});

  function resumeData(){
  return cup.checkpoint&&save.decode(JSON.parse(JSON.stringify(cup.checkpoint)))
 }
 function start(){
  const ids=C.pair(cup);if(!ids||playing)return;
  previousLevel=s.difficulty;ui.setLevel(cup.difficulty,false);playing=true;
  const v=resumeData();
  if(v){restoring=true;try{save.restore(v,C.host(cup))}finally{restoring=false}}
  else{
   ui.startGame('match',false,5,null,{...cup.cfg,resumePeriod:true,clubs:ids,host:C.host(cup),medical:{plans:ids.map(id=>C.plan(cup,id))}});
   Rink.broadcast.entrance(C.entrants(cup).length)
  }
 }
 function leave(){
  if(!playing)return;
  playing=false;ui.setLevel(previousLevel,false)
 }
 function checkpoint(){
  if(!playing||restoring||s.rules?.stage!=='cup'||s.penaltyShot||s.rules.award||s.rules.box.pending.length||
   (!['live','ready'].includes(s.phase)&&!(s.phase==='whistle'&&s.medical?.choice))||s.time<1e-8)return false;
  // Отделяем массивы от живой симуляции до следующей записи.
  const copy=JSON.parse(JSON.stringify(save.snapshot()));
  if(!save.decode(copy)){warning='Сейчас сохранить нельзя. Доиграй эпизод до вбрасывания.';return false}
  cup.checkpoint=copy;return persist()
 }
 function updateRules(){
  if(!playing)return;
  cup.cfg=o.config(s.rules,true);
  if(cup.checkpoint)cup.checkpoint.cfg=cup.cfg;
  persist()
 }
 function exitOption(){
  const safe=['live','ready'].includes(s.phase)&&!s.penaltyShot&&!s.rules.award&&!s.rules.box.pending.length&&s.time>1e-8;
  function exit(){
   if(!playing||!['pause','confirmExit'].includes(view.screen))return;
   const old=cup.checkpoint;
   if(checkpoint()){leave();hub();return}
   // При отказе записи оставляем матч на паузе. Выход с копией в
   // памяти доступен только если снимок текущего эпизода валиден.
   const guard=performance.now()+430;
   view.screen='confirmExit';
   ui.panels('Кубок не сохранён','<p role="alert" class="saveWarningE">'+warning+'</p>',[
    ['К паузе',ui.pauseGame,'backA'],
    ['Повторить запись',exit,'hot retryCupE'],
    ...(cup.checkpoint!==old?[['К сетке без записи',()=>{
     if(!playing||performance.now()<guard||view.screen!=='confirmExit')return;
     leave();hub()
    },'dangerB','Продолжить можно только до закрытия страницы.']]:[])
   ],'Лёд  /  Кубок');
   $('panel').querySelector?.('.retryCupE')?.focus?.({preventScroll:true})
  }
  return safe?['К сетке Кубка',exit,'cupExit',
   warning||'Продолжишь с вбрасывания. Время, счёт и удаления сохранятся.']:
   ['Доиграть эпизод',ui.resumeGame,'muted','Выход в сетку доступен после остановки или штрафного броска.']
 }
 function finish(stats){
  if(!playing||s.phase!=='end')return;
  // При вылете advance досчитывает оставшиеся пары. Стадия нужна до этого шага.
  const playedSize=C.entrants(cup).length;
  cup=C.advance(cup,s.clubs.map(c=>c.id),s.score,s.rules.otNumber,s.medical);
  lastReview=Rink.review.capture();
  leave();persist();
  const won=s.score[0]>s.score[1];Rink.post.final(()=>{if(lastReview)Rink.design.result(lastReview,stats,null,()=>hub(stats));else hub(stats);Rink.audio?.event(won?'win':'loss')},playedSize)
 }
 load();refresh();
 $('cup').onclick=open;
 return {open,back,preview,checkpoint,finish,leave,updateRules,exitOption,matchTitle:()=>stage(cup)+' · Пауза'}
})();
