'use strict';
// Один независимый слот турнира. До подтверждения новой сетки прежняя остаётся доступной.
Rink.cupPanel=(()=>{
 const {state:s,view,ui,cup:C,official:o,checkpoint:save,rosterPanel:cards}=Rink,{$}=view;
 const key='led.cup.0502',rnd=()=>Math.floor(Math.random()*4294967296);
 let cup=null,draft,playing=false,previousLevel,goBack,warning='',stored,damaged=false,restoring=false;
 const club=C.club,rank=id=>cards.round(club(id)),nTeams=n=>n===16?'16 клубов':'32 клуба';
 const stage=(c,k=c.rounds.length)=>C.title(c.field.length/2**k);
 const suffix=ot=>ot?' · '+(ot>1?ot+' ':'')+'ОТ':'';
 const result=g=>g.join(' : ');
 const fmt=r=>o.profiles[r.rulesetId]+' · '+r.periods+' × '+r.length+' мин';
 function refresh(){
  $('cupStage').textContent=!cup?'16 / 32':C.champion(cup)?C.champion(cup)===cup.user?'Чемпион':'Итоги':'Продолжить'
 }
 function load(){
  try{
   stored=localStorage.getItem(key)??null;
   if(!stored)return;
   const data=JSON.parse(stored);
   if(!C.valid(data)){damaged=true;return}
   data.cfg=o.config(data.cfg);
   if(data.checkpoint){
    const v=save.decode(data.checkpoint),ids=C.pair(data);
    if(!v||!ids||v.n!==5||v.cfg.stage!=='cup'||!ids.every((id,i)=>v.clubs?.[i]===id)||
       ['rulesetId','periods','length'].some(k=>v.cfg[k]!==data.cfg[k])){
     data.checkpoint=null;warning='Сетка восстановлена. Повреждённую запись матча придётся начать заново.'
    }
   }
   cup=data
  }catch{damaged=!!stored;if(!damaged)warning='Нет доступа к памяти браузера. Прогресс доступен только на этой странице.'}
 }
 function persist(){
  refresh();
  try{
   if(stored!==undefined&&(localStorage.getItem(key)??null)!==stored){
    warning='Другая вкладка изменила Кубок. Здесь прогресс остаётся только в памяти. Обнови страницу для загрузки сохранённой сетки.';
    return false
   }
   const raw=JSON.stringify(cup);
   localStorage.setItem(key,raw);stored=raw;warning='';damaged=false;return true
  }catch{warning='Браузер не сохранил Кубок. Прогресс доступен только до закрытия страницы.';return false}
 }
 function show(title,note,options,back,tag='Кубок  /  Плей-офф',focus=0){
  goBack=back;view.screen='cup';$('home').hidden=$('hud').hidden=$('pad').hidden=true;
  const notice=warning?'<p class="cupWarn">'+warning+'</p>':'';
  ui.panels(title,notice+note,options,tag);
  const el=$('panel').querySelectorAll('button')[focus];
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
  const note='<div class="cupHero"><div><small>Твоя команда</small><b>'+club(d.user).name+'</b></div><strong>'+rank(d.user)+'</strong></div>'+
   '<div class="cupFacts"><b>5×5</b> · '+(n===16?'4 победы':'5 побед')+' до трофея · один матч на вылет<br>'+
   (r.periods===1?'Сокращённый матч · ':'')+r.periods+' × '+r.length+' мин чистого времени. Каждый период на табло длится 20 минут. При ничьей играем дополнительные периоды до гола.</div>';
  const cancel=cup?()=>hub():home;
  show('Новый Кубок',note,[
   ...[16,32].map((size,i)=>[nTeams(size),()=>{d.size=size;configure(i)},n===size?'activeLevel':'muted']),
   ['Выбрать клуб',()=>cards.browse([club(d.user)],c=>{if(c)d.user=c.id;configure(2)},true),'full'],
   ['Правила · '+o.profiles[r.rulesetId],()=>change({rulesetId:cycle(Object.keys(o.profiles),r.rulesetId)},3),'','Сменить профиль'],
   ['Период · '+r.length+' мин',()=>change({length:cycle(o.minutes,r.length)},4),'','Сменить длительность'],
   ...(r.rulesetId==='simple'?[[r.periods===1?'Один период':'Три периода',()=>change({periods:r.periods===1?3:1},5),'full']]:[]),
   ['Сложность · '+ui.levels[d.difficulty],()=>{d.difficulty=cycle(Object.keys(ui.levels),d.difficulty);configure(r.rulesetId==='simple'?6:5)},'full'],
   ['Жеребьёвка',draw,'hot full'],['Назад',cancel,'muted full']
  ],cancel,'Кубок  /  Настройки',focus)
 }
 function draw(){
  const d=draft,temp=C.create(d.size,d.user,{...d.cfg,difficulty:d.difficulty},d.seed);
  const note=versus(C.pair(temp))+'<p>'+nTeams(d.size)+' · '+fmt(temp.cfg)+' · '+ui.levels[d.difficulty]+'</p>'+
   (cup||damaged?'<p class="cupWarn">Начало нового турнира заменит '+(damaged?'повреждённое сохранение.':'предыдущий Кубок. До подтверждения он сохранён.')+'</p>':'');
  show('Первая встреча',note,[
   [cup||damaged?'Заменить Кубок и начать':'Начать Кубок',()=>{cup=temp;persist();hub()},'hot full'],
   ['Вся сетка',()=>bracket(temp,0,draw)],['Перемешать',()=>{d.seed=rnd();draw()}],
   ['К настройкам',()=>configure(),'muted full']
  ],()=>configure(),stage(temp)+'  /  Жеребьёвка')
 }
 function versus(ids){
  const team=(id,t)=>{
   const c=club(id);
   return '<div class="cupSide t'+t+'"><small>'+(t?'Соперник':'Твой клуб')+'</small><b>'+c.name+'</b><strong>'+rank(id)+'</strong>'+
    '<span>'+c.units.map((n,j)=>['АТК','ЗЩ','ВР'][j]+' '+Math.round(n)).join(' · ')+'</span></div>'
  };
  return '<div class="cupVersus">'+team(ids[0],0)+team(ids[1],1)+'</div>'
 }
 function route(c){
  const history=C.run(c);
  return history.length?'<div class="cupRoute">'+history.map(m=>'<div><small>'+stage(c,m.round)+'</small><span>'+club(m.rival).name+
   '</span><b class="'+(m.goals[0]>m.goals[1]?'won':'lost')+'">'+result(m.goals)+suffix(m.ot)+'</b></div>').join('')+'</div>':''
 }
 function hub(stats=''){
  const c=cup,ids=C.pair(c),champ=C.champion(c),win=champ===c.user,log=C.run(c),last=log.at(-1),v=c.checkpoint;
  const k=champ?log.length-1:c.rounds.length;
  const title=win?'Кубок твой!':champ?'Вылет из Кубка':stage(c);
  const info=champ?'<div class="cupHero trophy">'+($('cup').querySelector?.('svg')?.outerHTML||'')+
   '<div><small>Обладатель Кубка</small><b>'+club(champ).name+'</b></div></div>'+
   '<p>'+club(c.user).name+' · '+(win?'Победа в финале':'Последний раунд — '+stage(c,k))+'</p>':versus(ids)+
   '<p>'+fmt(c.cfg)+' · '+ui.levels[c.difficulty]+(v?'<br>Сохранено · '+(v.ot?'ОТ '+v.otNumber:v.period+'-й период')+' · '+result(v.score):'')+'</p>';
  const left=Math.log2(c.field.length)-k;
  const caption=champ?'Итоги':('До трофея · '+left+(left===1?' победа':left===5?' побед':' победы'));
  const victory=last&&!champ&&!v?'<p class="won">Победа над командой «'+club(last.rival).name+'» · '+result(last.goals)+suffix(last.ot)+'</p>':'';
  const controls=[
   ...(ids?[[v?'Продолжить матч':'Играть 5×5',start,'hot full']]:[]),
   ['Сетка Кубка',()=>bracket(c,champ?c.rounds.length-1:k,()=>hub(stats)),champ?'hot full':''],
   ...(ids?[['Составы',()=>cards.browse(ids.map(club),()=>hub(stats))]]:[]),
   ...(stats?[['Статистика матча',()=>show('Статистика',stats,[['К Кубку',()=>hub(stats),'full']],()=>hub(stats),club(c.user).abbr+'  '+result(last.goals)+'  '+club(last.rival).abbr),'full']]:[]),
   ['Новый Кубок',setup,'muted'],['Главное меню',home,'muted']
  ];
  show(title,victory+info+route(c),controls,home,'Кубок  /  '+c.field.length+'  /  '+caption)
 }
 // Соседние строки соединяются в пару следующего раунда. Показываем и будущие связи.
 function bracket(c,k,done,page,focus=0){
  const max=Math.log2(c.field.length)-1,ids=k<=c.rounds.length?C.entrants(c,k):null;
  const n=c.field.length/2**(k+1),round=c.rounds[k],rows=[];
  const perPage=4,pages=Math.ceil(n/perPage);
  const part=page??Math.max(0,Math.floor((ids?.indexOf(c.user)??-1)/(perPage*2)));
  for(let i=part*perPage;i<Math.min(n,(part+1)*perPage);i++){
   const game=round?.[i],mine=ids?.slice(i*2,i*2+2).includes(c.user);
   const name=j=>{
    const id=ids?.[i*2+j],winner=game&&game.score[j]>game.score[1-j];
    return '<span class="'+(winner?'won ':'')+(id===c.user?'myClub':'')+'">'+
     (id?club(id).name:'Победитель №'+(2*i+j+1))+'</span>'
   };
   rows.push('<div class="cupGame'+(mine?' mine':'')+'"><small>№'+(i+1)+'</small>'+name(0)+
    '<b>'+(game?result(game.score)+(game.ot?'<small>'+(game.ot>1?game.ot+' ':'')+'ОТ'+'</small>':''):'×')+'</b>'+name(1)+'</div>')
  }
  const note='<div class="cupSheet">'+rows.join('')+'</div>'+(n>1?'<p>Победители соседних матчей встречаются в следующем раунде.</p>':'');
  show(stage(c,k),note,[
   ['‹ '+stage(c,k===0?max:k-1),()=>bracket(c,k===0?max:k-1,done),'muted'],
   [stage(c,k===max?0:k+1)+' ›',()=>bracket(c,k===max?0:k+1,done),'muted'],
   ...(pages>1?[['‹ Матчи',()=>bracket(c,k,done,(part+pages-1)%pages,2)],
    ['Матчи ›',()=>bracket(c,k,done,(part+1)%pages,3)]]:[]),
   ['Назад',done,'full']
  ],done,'Сетка  /  Раунд '+(k+1)+' из '+(max+1)+(pages>1?'  /  Стр. '+(part+1)+' из '+pages:''),focus)
 }
 function resumeData(){
  return cup.checkpoint&&save.decode(JSON.parse(JSON.stringify(cup.checkpoint)))
 }
 function start(){
  const ids=C.pair(cup);if(!ids||playing)return;
  previousLevel=s.difficulty;ui.setLevel(cup.difficulty,false);playing=true;
  const v=resumeData();
  if(v){restoring=true;try{save.restore(v)}finally{restoring=false}}
  else ui.startGame('match',false,5,null,{...cup.cfg,clubs:ids})
 }
 function leave(){
  if(!playing)return;
  playing=false;ui.setLevel(previousLevel,false)
 }
 function checkpoint(){
  if(!playing||restoring||s.rules?.stage!=='cup'||s.penaltyShot||s.rules.award||s.rules.box.pending.length||
   !['live','ready'].includes(s.phase)||s.time<1e-8)return false;
  // Отделяем массивы от живой симуляции до следующей записи.
  cup.checkpoint=JSON.parse(JSON.stringify(save.snapshot()));return persist()
 }
 function updateRules(){
  if(!playing)return;
  cup.cfg=o.config(s.rules);
  if(cup.checkpoint)cup.checkpoint.cfg=cup.cfg;
  persist()
 }
 function exitOption(){
  const safe=['live','ready'].includes(s.phase)&&!s.penaltyShot&&!s.rules.award&&!s.rules.box.pending.length&&s.time>1e-8;
  return safe?['К сетке Кубка',()=>{checkpoint();leave();hub()},'cupExit',
   warning||'Продолжишь с вбрасывания. Время, счёт и удаления сохранятся.']:
   ['Доиграть эпизод',ui.resumeGame,'muted','Выход в сетку доступен после остановки или штрафного броска.']
 }
 function finish(stats){
  if(!playing||s.phase!=='end')return;
  cup=C.advance(cup,s.clubs.map(c=>c.id),s.score,s.rules.otNumber);
  leave();persist();hub(stats)
 }
 load();refresh();
 $('cup').onclick=open;
 addEventListener('pagehide',()=>{if(playing)checkpoint()});
 return {open,back,checkpoint,finish,leave,updateRules,exitOption,matchTitle:()=>stage(cup)+' · Пауза'}
})();
