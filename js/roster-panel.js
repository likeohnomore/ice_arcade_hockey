'use strict';
// Заявка перед матчем и на паузе. Во время игры разрешён только просмотр.
Rink.rosterPanel=(()=>{
 const {state:s,view,ui,rosters:r}=Rink,{$}=view,key='led.clubs.0501';
 const round=c=>c.average.toFixed(1).replace('.',','),grade=m=>Math.round(m.grade);
 const pos=['Крайний','Центр','Защитник','Вратарь'],short=['КР','Ц','ЗЩ','ВР'];
 const kit=Rink.kitPanel,K=Rink.kits,tag=kit.role;
 let choice,context,paused=false,side=0,cursor=0,page='list';
 try{choice=JSON.parse(localStorage.getItem(key))}catch{}
 const selected=()=>r.pair(choice),ids=()=>selected().map(c=>c.id);
 const teams=()=>context?context.clubs:paused?s.clubs:selected();
 function home(){
  const [a,b]=selected(),button=$('clubs');
  const pair=K.resolve([a,b]);
  if(s.aiOnly)s.uniform=pair;
  button.innerHTML=[a,b].map((c,t)=>'<b style="--cloth:'+K.hex(pair.sets[t].main)+'">'+kit.badge(c,true)+c.abbr+'<small>'+round(c)+'</small></b>').join('<span>×</span>')+'<em>Составы ›</em>';
  button.setAttribute('aria-label','Составы · '+a.name+' против команды «'+b.name+'»')
 }
 function show(title,note,options,label,focus=0){
  view.screen='roster';
  ui.panels(title,note,options,label);
  const el=$('panel').querySelectorAll('.list button')[focus];
  el?.focus?.({preventScroll:true});
  if(focus>1)el?.scrollIntoView?.({block:'nearest'})
 }
 function open(inGame=false){
  context=null;paused=inGame;side=0;cursor=0;
  $('home').hidden=true;list()
 }
 // Коллекция Кубка изолирована от быстрых матчей.
 function browse(clubs,done,choose,host=0,uniform=null){
  paused=false;side=0;cursor=0;context={clubs,done,choose,host,uniform};
  if(choose)pick();else list()
 }
 function closeContext(c){
  const done=context.done;context=null;done(c)
 }
 // Примерочная редактирует черновик. Отмена не меняет быстрый матч и Кубок.
 let draft,detail=false,rear=false,direct=false;
 function studio(fromLink=true){
  context=null;paused=false;direct=fromLink;draft=selected();detail=false;rear=false;
  $('home').hidden=true;
  if(direct)side=0;
  dress()
 }
 function leaveStudio(apply){
  if(apply){
   choice=draft.map(c=>c.id);
   try{localStorage.setItem(key,JSON.stringify(choice))}catch{}
   home()
  }
  draft=null;cursor=0;
  if(direct||apply){ui.lobby();$('clubs').focus?.()}
  else list()
 }
 function gallery(focus){
  page='gallery';
  const options=r.clubs.map((c,i)=>[kit.badge(c)+'<b>'+c.name+'</b>',()=>{
   draft[side]=c;dress(side)
  },'catalogClub'+(c===draft[side]?' activeLevel':'')]);
  options.push(['К примерке',()=>dress(side),'muted full']);
  show('Все клубы','Выбери команду для примерки.',options,'Форма  /  '+kit.role(side),focus??r.clubs.indexOf(draft[side]))
 }
 function dress(focus=0){
  page='dress';
  const pair=K.resolve(draft),active=draft[side],turn=(delta,i)=>{
   const a=r.clubs;
   draft[side]=a[(a.indexOf(active)+a.length+delta)%a.length];dress(i)
  };
  const display=detail?[K.get(active,0),K.get(active,1)]:pair.sets;
  const strip=display.map((k,i)=>{
   const c=detail?active:draft[i];
   const role=detail?k.label:kit.role(i)+' · '+K.venue(pair,i);
   return '<div class="locker" style="--cloth:'+K.hex(k.main)+';--trim:'+K.hex(k.trim)+'">'+
    '<small>'+role+'</small>'+kit.shirt(k,rear?c.cards[0].number:null)+
    '<div class="kitName">'+kit.badge(c)+'<b>'+c.name+'</b></div>'+
    '<span>'+(detail?k.color:k.label+' · '+k.color.toLowerCase())+'</span></div>'
  }).join('');
  const note='<div class="fitting" aria-live="polite">'+strip+'</div>'+
   (detail?'<div class="kitNotice">'+active.style+'</div>':kit.notice(pair)||'<div class="kitNotice">Хозяева в домашней форме, гости в выездной</div>');
  const controls=draft.map((c,i)=>[kit.badge(c,true)+kit.role(i)+' · '+c.abbr,()=>{side=i;dress(i)},'targetClub'+(i===side?' activeLevel':'')]);
  controls.push(['‹ Предыдущий',()=>turn(-1,2),'muted'],['Следующий ›',()=>turn(1,3),'muted'],
   ['Все 32 клуба',()=>gallery(),'pickClub'],[rear?'Вид спереди':'Вид со спины',()=>{rear=!rear;dress(5)},'muted'],
   [detail?'Сравнить соперников':'Обе формы · '+active.name,()=>{detail=!detail;dress(6)},'full'],
   ['Выбрать пару',()=>leaveStudio(true),'hot'],['Отмена',()=>leaveStudio(false),'muted']);
  show(detail?'Домашняя и выездная':'Форма на матч',note,controls,'Клубы  /  Примерочная',focus)
 }
 function back(){
  if(page==='gallery'){dress(4);return}
  if(page==='dress'){leaveStudio(false);return}
  if(context&&page!=='card'){closeContext();return}
  if(page==='preview'){returnToPicker();return}
  if(page!=='list'){list(page==='card');return}
  if(paused)ui.pauseGame();
  else{view.screen='home';$('shade').hidden=true;$('home').hidden=false;home();$('clubs').focus?.()}
 }
 const stars=c=>'<span class="starStrip" role="img" aria-label="'+String(c.stars).replace('.',',')+' из 5 звёзд" style="--fill:'+c.stars*20+'%">★★★★★</span>';
 const lines=c=>['АТК','ЗЩ','ВР'].map((label,i)=>label+' <b>'+Math.round(c.units[i])+'</b>').join(' ');
 const score=c=>'<span class="clubRank">'+stars(c)+'<strong>'+round(c)+'</strong></span>';
 let drawSeed=0,returnToPicker;
 function preview(size=16,focus=0){
  page='preview';
  const user=selected()[0],field=r.cupField(size,user.id,drawSeed);
  const rows=field.map((c,i)=>'<div'+(user===c?' class="mine"':'')+'><small>'+(i+1)+'</small>'+kit.badge(c,true)+'<span>'+c.name+
   (user===c?' ✓':'')+'</span><b>'+round(c)+'</b></div>').join('');
  const note='<b>Предпросмотр участников</b> · '+(size===16?'По одному клубу из каждой пары соседей в рейтинге.':'Все клубы в порядке силы.')+
   ' Твой клуб отмечен галочкой. Чтобы начать турнир, открой «Кубок» в главном меню.<div class="cupPool">'+rows+'</div>';
  show('Кубок',note,[
   ...[16,32].map((n,i)=>[n===16?'16 клубов':'32 клуба',()=>preview(n,i),n===size?'activeLevel':'muted']),
   ...(size===16?[['Другой состав',()=>{drawSeed++;preview(16,2)},'pickClub']]:[]),
   ['К выбору клуба',back,'muted'+(size===32?' full':'')]
  ],user.name+'  /  '+round(user),focus)
 }
 function pick(close=false,part,focus){
  page='pick';
  const current=teams()[side],other=context?current:teams()[1-side],gap=c=>Math.abs(other.average-c.average);
  const pool=close?r.ranked.filter(c=>c!==other).sort((a,b)=>gap(a)-gap(b)).slice(0,8):r.ranked;
  const pages=pool.length/8,index=part??Math.max(0,Math.floor(pool.indexOf(current)/8));
  const options=[
   ['Все клубы · 32',()=>pick(false,undefined,0),close?'muted':'activeLevel'],
   ['Близкие по силе',()=>pick(true,0,1),close?'activeLevel':'muted']
  ];
  if(!close){
   const turn=dir=>pick(false,(index+dir+pages)%pages,dir<0?2:3);
   options.push(['‹ Предыдущие',()=>turn(-1),'muted'],['Следующие ›',()=>turn(1),'muted'])
  }
  const visible=pool.slice(index*8,index*8+8);
  const note=(context?'Твой клуб':'Сравнение с клубом')+' · <b>'+other.name+' · '+round(other)+'</b><br>'+
   (close?'8 ближайших соперников по среднему рейтингу.':'По рейтингу · страница '+(index+1)+' из '+pages)+
   '<br>АТК — атака, ЗЩ — защита, ВР — вратари.';
  const first=options.length;
  for(const c of visible)options.push([
   '<b class="teamName">'+kit.badge(c,true)+c.name+(current===c?' ✓':'')+'</b>'+score(c),()=>{
    if(context){closeContext(c);return}
    choice=ids();choice[side]=c.id;
    try{localStorage.setItem(key,JSON.stringify(choice))}catch{}
    home();cursor=0;list()
   },'teamPick'+(current===c?' activeLevel':''),lines(c)
  ]);
  const cupIndex=options.length;
  if(context)options.push(['Назад',back,'muted full']);
  else options.push(['Участники Кубка',()=>{
   returnToPicker=()=>pick(close,index,cupIndex);preview()
  },'pickClub'],['Назад',back,'muted']);
  show('Выбор клуба',note,options,context?'Кубок  /  Твоя команда':tag(side),focus??first+Math.max(0,visible.indexOf(current)))
 }
 function list(focus=false){
  page='list';
  const [a,b]=teams(),c=teams()[side];
  const pair=paused?s.uniform:K.resolve([a,b],context?.host,context?.uniform);
  const options=[...[a,b].map((club,i)=>[
   kit.badge(club,true)+club.abbr+' · '+round(club),()=>{side=i;cursor=0;list()},'clubTab t'+i+(side===i?' current':''),i?'Соперник':'Твоя команда'
  ]),...(!paused&&!context?[['Выбрать клуб',()=>pick(),'pickClub']]:[]),[context?'К Кубку':paused?'К паузе':'Готово',back,'muted'+(paused||context?' full':'')]];
  const start=options.length;
  c.cards.forEach((m,i)=>{
   const ice=paused&&[...s.men,...s.keepers].some(x=>x.t===side&&x.card===m);
   const box=paused&&s.rules.box.calls.some(q=>q.t===side&&q.number===m.number);
   const hint=(m.pos===3?(i===15?'ВР · осн.':'ВР · зап.'):short[m.pos]+' · '+(m.line+1)+' зв.')+' · '+m.role+(paused&&s.stamina&&m.pos!==3?' · сил '+Rink.stamina.percent(side,m.number)+'%':'');
   options.push(['<strong>'+grade(m)+'</strong><b>№'+m.number+'</b> '+m.name+ (box?' · штраф':''),
    ()=>{cursor=i;card()},'playerPick'+(ice?' on':'')+(m.pos===3?' net':''),hint])
  });
  const fit=paused||context?'':'<button type="button" class="openStudio">Примерить форму <span>›</span></button>';
  const note=kit.preview([a,b],pair,side)+fit+score(c)+'<span class="unitLine">'+lines(c)+'</span><br><b>'+c.style+'</b>'+
   (paused?'<br>Бирюзовая полоса слева отмечает игроков на льду.':'<br>Нажми на фамилию, чтобы открыть карточку.');
  show(c.name,note,options,'Составы  /  '+tag(side),focus?start+cursor:side);
  const fitting=$('panel').querySelector?.('.openStudio');
  if(fitting)fitting.onclick=()=>studio(false);
  $('panel').querySelectorAll('.clubTab').forEach((el,i)=>el.style.setProperty('--team',K.hex(pair.sets[i].main)))
 }
 function meters(title,labels,values){
  return '<section><h3>'+title+'</h3>'+labels.map((v,i)=>
   '<div class="metric"><span class="attr">'+v+'</span><b>'+values[i]+'</b><span class="meter"><i style="width:'+values[i]+'%"></i></span></div>').join('')+'</section>'
 }
 function card(){
  page='card';
  const club=teams()[side],m=club.cards[cursor],g=m.pos===3;
  const bio='<div class="cardBio t'+side+'" style="--team:'+K.hex(K.get(club).trim)+'">'+kit.badge(club)+'<strong>'+m.grade.toFixed(2).replace('.',',')+'</strong><div><b>'+pos[m.pos]+' · '+m.role+'</b>'+
   '<br>'+(g?(cursor===15?'Основной вратарь':'Запасной вратарь'):'Звено '+(m.line+1)+' · '+(m.hand===1?'Правый':'Левый')+' хват')+'</div></div>';
  const condition=g?'':'<div class="fitness">Выносливость <b>'+m.endurance+'</b>'+
   (paused&&s.stamina?' · Запас сил <b>'+Rink.stamina.percent(side,m.number)+'%</b>':' · Влияет на расход сил и восстановление')+'</div>';
  const content=condition+'<div class="skills">'+meters('Навыки',g?r.goal:r.field,m.v)+(g?'':meters('Характер',r.mind,m.traits))+'</div>';
  const step=i=>{cursor=(cursor+i+club.cards.length)%club.cards.length;card()};
  show('№'+m.number+' · '+m.name,bio+content,[
   ['К составу',back,'full pickClub'],['‹ Пред.',()=>step(-1),'muted'],['След. ›',()=>step(1),'muted']
  ],club.name+'  /  '+(cursor+1)+' из 17')
 }
 function brief(m){
  if(!m)return '';
  return m.name+' · '+grade(m)+' · '+m.role+(m.hand?' · физ. '+m.v[4]:'')
 }
 $('clubs').onclick=()=>open();home();
 // Навигация в двух колонках с учётом широких кнопок и неполного ряда.
 function step(buttons,from,dx,dy){
  const i=buttons.indexOf(from);
  if(i<0||!buttons.length)return dx||dy;
  const rows=[...new Set(buttons.map(b=>b.offsetTop))];
  const row=rows.indexOf(from.offsetTop);
  const target=rows[(row+dy+rows.length)%rows.length];
  const group=buttons.filter(b=>b.offsetTop===target);
  const j=group.indexOf(from);
  if(dx)return group.length===1?0:buttons.indexOf(group[(j+dx+group.length)%group.length])-i;
  const next=group.find(b=>b.offsetLeft===from.offsetLeft)||group[0];
  return buttons.indexOf(next)-i
 }
 return {open,studio,browse,back,selected,ids,brief,step,round}
})();
