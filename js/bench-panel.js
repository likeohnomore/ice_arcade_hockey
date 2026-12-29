// Одна скамейка для мыши, касания, клавиатуры и геймпада.
'use strict';
Rink.benchPanel=(()=>{
 const {bench:b,state:s,view,ui,match}=Rink,{$}=view;
 function step(buttons,selected,dx,dy){
  const i=buttons.indexOf(selected);
  if(i<0||buttons.length<2||buttons[0].offsetTop!==buttons[1].offsetTop)return dx||dy;
  if(dx)return i%2?-1:i+1<buttons.length?1:0;
  if(i+dy*2<0)return 2*Math.floor((buttons.length-1-i)/2);
  if(i+dy*2>=buttons.length)return i%2-i;
  return dy*2
 }
 // Called inside bench-panel. Single navigation path for HUD, pause, keyboard and pad.
 let section='lines',from=null,origin=false;
 const current=()=>b.entry(0);
 const info=n=>Rink.rosterPanel?.brief(s.clubs?.[0].byNo.get(n))||'';
 const energy=n=>s.stamina?' · '+Rink.stamina.percent(0,n)+'%':'';
 const title=()=>{
  const c=current();
  if(c.queue.length)return 'Идёт смена';
  return c.order.every((n,i)=>n===b.line(0,c.index)[i])?'Звено '+(c.index+1):'Свой состав'
 };
 function back(){
  if(view.screen==='benchDrills'){ui.lobby();ui.practices();return}
  if(from!==null){from=null;show();return}
  if(origin)ui.pauseGame();else ui.resumeGame()
 }
 function command(ok){
  if(!ok){Rink.audio?.event('deny');show('Смена сейчас недоступна. Дождись продолжения игры.');return}
  ui.resumeGame()
 }
 function open(){
  if(!b.open())return;
  origin=view.screen==='pause';
  if(!origin){
   Rink.motion.reset();Rink.audio.quiet();ui.clearInput();$('pad').hidden=true;
   if(s.rules?.stage==='cup')Rink.cupPanel.checkpoint()
  }
  from=null;section='lines';show()
 }
 function quick(){
  if(!b.open())return;
  if(!b.toggle(0,!current().pull)){
   Rink.accent(b.blocked(0)?'ПРОБРОС · СМЕНА ЗАКРЫТА':'ДОЖДИСЬ ПРОДОЛЖЕНИЯ',1)
  }
 }
 function show(warning='',target=''){
  const c=current(),on=b.base(0),plus=b.extra(0),g=b.goalie(0),locked=b.blocked(0);
  const live=s.phase==='live',before=s.phase==='ready',canPick=!locked&&(live||before);
  const choices=[],tabs=[['lines','Звенья'],['players','Игроки'],['net','Вратарь']];
  const bar='<div class="tabsA" role="group" aria-label="Замены">'+tabs.map(([id,text])=>
   '<button data-tab="'+id+'" aria-pressed="'+(section===id)+'">'+text+'</button>').join('')+'</div>';
  const shirt=m=>{
   const n=m.number,v=Rink.stamina.percent(0,n);
   return '<span class="jersey'+(n===s.user.number?' own':'')+(m.extra?' plus':'')+'">'+
    (m.extra?'+':'')+n+(s.stamina?'<small class="'+(v<30?'low':v<60?'mid':'fit')+'">'+v+'%</small>':'')+'</span>'
  };
  const kit=s.uniform?.sets[0];
  const colors=kit?' style="--jerseyB:'+Rink.kits.hex(kit.main)+';--inkB:'+Rink.kits.hex(kit.number)+'"':'';
  const ice='<div class="iceLabelB">На льду <span>'+(!g?'Пустые ворота':g.transit?'Вратарь в пути':'Вратарь №'+c.goal)+'</span></div>'+
   '<div class="onIce"'+colors+'>'+on.map(shirt).join('')+(plus?shirt(plus):'')+'</div>';
  let note=locked?'После проброса состав зафиксирован до вбрасывания.':
   live?'Смена на ходу у борта. Игрок с шайбой сначала отдаст пас.':'Смена до вбрасывания.';
  const queue=c.queue.length?'<div class="queueB">Осталось замен · '+c.queue.length+'</div>':'';
  if(!locked&&c.queue.length&&section==='lines')choices.push(['Отменить оставшиеся замены',()=>command(b.keep(0)),'stopB']);
  if(section==='lines'&&!locked){
   for(const k of [0,1,2]){
    const target=b.line(0,k).slice(0,s.skaterCount);
    const chosen=k===c.index&&target.every((n,i)=>n===c.order[i]);
    const ids=b.available(0,b.line(0,k),Rink.penalties.sizes()[0]);
    const avg=s.stamina?Math.round(Rink.stamina.mean(0,ids))+'%':'';
    const label='Звено '+(k+1)+(chosen?(c.queue.length?' · в пути':' · выбрано'):'');
    choices.push([label+'<b class="avgB">'+avg+'</b>',()=>command(b.choose(0,k)),
     'linePick'+(chosen?' selected':''),ids.map(n=>'№'+n).join('  ')])
   }
   if(s.stamina)note='У звена указан средний запас сил. '+note;
   choices.push(['Автосмена звеньев · '+(c.auto?'Вкл':'Выкл'),()=>{
    b.setAuto(0,!c.auto);show('','.autoB')
   },'autoB'])
  }
  if(section==='players'){
   if(!locked&&!canPick)note='Дождись расстановки перед вбрасыванием, чтобы заменить одного игрока.';
   if(canPick&&from===null){
    note='Кого заменить? Выбери игрока на льду.';
    for(const m of on)choices.push(['№'+m.number+energy(m.number)+(m===s.user?' · Ты':'')+(m===s.p.holder?' · С шайбой':''),
     ()=>{from=m.number;show()},'linePick',info(m.number)]);
   }else if(canPick){
    const spare=b.reserve(0).sort((a,d)=>s.stamina?Rink.stamina.percent(0,d)-Rink.stamina.percent(0,a):0);
    note='Кто выйдет вместо №'+from+'? '+(!spare.length?'Свободных игроков нет.':s.stamina?'Сначала самые свежие.':'');
    choices.push(['Выбрать другого на льду',back,'reselectB']);
    for(const n of spare)choices.push(['№'+n+energy(n)+' · Звено '+(1+Math.floor(Rink.penalties.roster(0).indexOf(n)/5)),
     ()=>command(b.swap(0,from,n)),'linePick',info(n)])
   }
   if(s.medical&&from===null)choices.push(['Автозамена при травме · '+(Rink.squad.auto?'Вкл':'Выкл'),()=>{
    Rink.squad.setAuto(!Rink.squad.auto);show('','.injuryToggle')
   },'injuryToggle',Rink.squad.auto?'Сменщика выбирает тренер.':'Пауза и выбор запасного вручную.'])
  }
  if(section==='net'){
   const next=c.goal===1?30:1;
   if(c.pull){
    note=g?'Вратарь едет на смену.':'Ворота пустые.';
    choices.push(['Вернуть вратаря',()=>command(b.toggle(0,false)),'hot',g?'Отменить выезд к скамейке.':'Один полевой уступит место вратарю.'])
   }else if(!locked){
    note=live?'Сменить одного вратаря на другого можно на остановке.':'В воротах №'+c.goal+' · '+info(c.goal);
    if(!live)choices.push(['Выпустить вратаря №'+next,()=>command(b.replaceGoalie(0)),'linePick',info(next)]);
    if(canPick&&s.p.frozen?.t!==0&&!b.reserve(0).length)note+=' На скамейке нет свободного полевого.';
    else if(canPick&&s.p.frozen?.t!==0)choices.push(['Снять вратаря',()=>command(b.toggle(0,true)),'pullAction',
     (on.length===5?'Выйдет шестой полевой.':on.length===3?'Выйдет четвёртый полевой.':'Выйдет ещё один полевой.')+' Ворота останутся пустыми.']);
    else note+=' Снять вратаря можно перед вбрасыванием или в игре, пока он не держит шайбу.'
   }
  }
  if(from===null){
   if(origin)choices.push(['Назад к паузе',back,'muted']);
   choices.push(['Продолжить',()=>ui.resumeGame(),'resumeC']);
  }
  view.screen='bench';
  const team=(s.clubs?.[0].name??'Красные')+' · '+s.lines.map(l=>l.all.length).join('×');
  const alert=warning||note;
  ui.panels('Замены',ice+bar+queue+'<div class="tipB" role="status">'+alert+'</div>'+
   (section==='players'?(Rink.squad?.report()||''):''),choices,team);
  const root=$('panel');
  root.querySelectorAll?.('[data-tab]').forEach(btn=>btn.onclick=()=>{
   section=btn.dataset.tab;from=null;show('','[data-tab="'+section+'"]')
  });
  const selected=root.querySelector?.(target||'.list .selected')||root.querySelector?.('.list .hot,.list .linePick,.list .muted');
  selected?.focus?.({preventScroll:true});
  if(target||view.device==='pad'||!view.touch)selected?.scrollIntoView?.({block:'nearest'})
 }
 // Отдельное решение на свистке. Выход из обычного меню паузы не подтверждает замену.
 Rink.hooks.chooseReserve=()=>{
  const Q=Rink.squad,choice=s.medical.choice,{n,left}=choice,club=s.clubs[0];
  const hurt=club.byNo.get(n),options=Q.candidates(),q=s.rules.last;
  Rink.audio.quiet();ui.clearInput();view.screen='injury';
  $('pad').hidden=$('hud').hidden=true;
  const when=left?'До конца игры и ещё '+(left===1?'на один матч':'на два матча'):'До конца игры';
  const notice=q.reason==='penalty'?'<div class="injuryPenalty">'+Rink.rulePanel.caption(q)+' · '+Rink.penalties.sizes().join('×')+'</div>':'';
  const note='<div class="injuryOut"><b>№'+n+' '+hurt.name+'</b> · '+Q.pos[hurt.pos]+' · рейтинг '+Math.round(hurt.grade)+
   '<br>'+when+'</div>'+notice+'<p>Выбери сменщика'+(options[0].youth?' из молодёжки':'')+'</p>';
  const buttons=options.map((m,i)=>{
   const label='<strong aria-label="Рейтинг '+Math.round(m.grade)+'">'+Math.round(m.grade)+'</strong><span>№'+m.number+' '+m.name+
    (i===0?'<em>Совет тренера</em>':'')+'</span>';
   const hint=Q.pos[m.pos]+' · '+m.role+' · '+(m.hand===1?'правый':'левый')+' хват';
   return [label,()=>{
    if(!Q.choose(choice,m.number))return;
    $('hud').hidden=false;view.lastUi='';Rink.camera.updateCam(1);ui.resumeGame()
   },i===0?'replacement preferred':'replacement',hint]
  });
  ui.panels('Травма',Rink.interface.clubLine(club)+note,buttons,(s.benchPractice?'Тренировка':club.name)+'  /  Пауза');
  $('panel').querySelector?.('button')?.focus?.({preventScroll:true})
 };
 function drills(){
  view.screen='benchDrills';$('home').hidden=$('hud').hidden=true;$('pad').hidden=true;
  ui.panels('Замены и концовка','Твоя команда слева на табло. На паузе открой «Замены». Повтор вернёт исходный состав.',[
   ['Смена на ходу',()=>practice('shift'),'','Полный состав. Вызови второе звено и проследи за номерами.'],
   ['Шестой полевой · 6×5',()=>practice('attack'),'hot','Уступаешь одну шайбу. Используй ширину и закрой обзор.'],
   ['Пустые ворота · 5×6',()=>practice('defend'),'','Ты ведёшь. Перехвати шайбу и брось в пустые ворота.'],
   ['Травма и замена',()=>practice('injury'),'','Выбери запасного или проверь автозамену. В «Пауза → Замены» виден новый состав. Кубок не изменится.'],
   ['Снять и вернуть',()=>practice('pull'),'','Последняя минута. Выбери момент для смены вратаря на полевого.'],
   ['Назад',back,'muted']
  ],'Тренировка  /  Скамейка')
 }
 function practice(id){
  const injury=id==='injury';
  ui.startGame('match',false,5,null,{clubs:injury?Rink.rosterPanel.ids():null,rulesetId:'khl',length:5});
  s.benchPractice=id;s.rules.period=3;s.rules.goals=[[0,0],[0,0]];
  s.score=injury||id==='shift'?[0,0]:id==='defend'?[1,0]:[0,1];
  s.time=injury||id==='shift'?60:15;
  if(injury){b.entry(0).auto=false;Rink.squad.example()}
  if(id==='attack'||id==='defend'){
   const t=id==='attack'?0:1;
   match.resetRound(t===0?2:7,'practiceBench');b.toggle(t,true,'practice')
  }
  $('again').setAttribute('aria-label','Повторить упражнение');Rink.camera.updateCam(1);ui.showHUD()
 }
 return {open,back,quick,drills,practice,title,step}
})();
