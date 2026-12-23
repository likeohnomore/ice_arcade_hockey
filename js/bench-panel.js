// Одна скамейка для мыши, касания, клавиатуры и геймпада.
'use strict';
Rink.benchPanel=(()=>{
 const {bench:b,state:s,view,ui,match}=Rink,{$}=view;
 let from=null,origin=false;
 const current=()=>b.entry(0);
 const info=n=>Rink.rosterPanel?.brief(s.clubs?.[0].byNo.get(n))||'';
 const energy=n=>s.stamina?' · '+Rink.stamina.percent(0,n)+'%':'';
 const teams=()=>s.lines.map(l=>l.all.length).join('×');
 const title=()=>{
  const c=current();
  if(c.queue.length)return 'Идёт смена';
  return c.order.every((n,i)=>n===b.line(0,c.index)[i])?'Звено '+(c.index+1):'Свой состав'
 };
 function step(buttons,selected,dx,dy){
  const i=buttons.indexOf(selected);
  if(i<0||buttons.length<2||buttons[0].offsetTop!==buttons[1].offsetTop)return dx||dy;
  if(dx)return i%2?-1:i+1<buttons.length?1:0;
  if(i+dy*2<0)return 2*Math.floor((buttons.length-1-i)/2);
  if(i+dy*2>=buttons.length)return i%2-i;
  return dy*2
 }
 function panel(name,copy,buttons,tag=(s.clubs?.[0].name??'Красные')+'  /  '+teams()){
  view.screen='bench';
  ui.panels(name,(s.clubs?Rink.interface.clubLine(s.clubs[0]):'')+copy,buttons,tag);
  $('panel').querySelector?.('button')?.focus?.({preventScroll:true})
 }
 function back(){
  if(view.screen==='benchDrills'){ui.lobby();ui.practices();return}
  if(from!==null){if(from===0)show();else players();return}
  if(origin)ui.pauseGame();else ui.resumeGame()
 }
 function command(ok){
  if(!ok){show('Смена сейчас недоступна. Дождись продолжения игры.');return}
  ui.resumeGame()
 }
 function open(){
  if(!b.open())return;
  origin=view.screen==='pause';
  if(!origin)ui.pauseGame();
  show()
 }
 function quick(){
  if(!b.open())return;
  if(!b.toggle(0,!current().pull)){
   Rink.accent(b.blocked(0)?'ПРОБРОС · СМЕНА ЗАКРЫТА':'ДОЖДИСЬ ПРОДОЛЖЕНИЯ',1)
  }
 }
 function show(warning=''){
  from=null;
  const c=current(),on=b.base(0),plus=b.extra(0),g=b.goalie(0),locked=b.blocked(0);
  const live=s.phase==='live',before=s.phase==='ready';
  const warningText=warning||(locked?'После проброса состав зафиксирован до вбрасывания.':
   live?'Смена у борта по очереди. Владелец шайбы сначала отдаёт пас.':
   'Состав обновится до ввода шайбы.');
  const shirt=(n,isExtra=false)=>{
   const v=Rink.stamina.percent(0,n);
   return '<span class="jersey'+(n===s.user.number?' own':'')+(isExtra?' plus':'')+'">'+
    (isExtra?'+':'')+n+(s.stamina?'<small class="'+(v<30?'low':v<60?'mid':'fit')+'">'+v+'%</small>':'')+'</span>'
  };
  const ice='<div class="onIce">'+on.map(m=>shirt(m.number)).join('')+(plus?shirt(plus.number,true):'')+
   '<b class="netState">'+(!g?'Пустые ворота':g.transit?'ВР в пути':'ВР №'+c.goal)+'</b></div>';
  const note=c.queue.length?'Осталось замен · '+c.queue.length+'<br>':'';
  const choices=[];
  if(c.pull||!locked&&(live||before)&&s.p.frozen?.t!==0){
   const label=c.pull?'Вернуть вратаря':'Снять вратаря';
   const hint=c.pull?g?'Отменить выезд к скамейке.':'Один полевой уступит место голкиперу.':
    (on.length===5?'Шестой полевой.':'Добавить одного полевого.')+' Ворота останутся пустыми.';
   choices.push([label,()=>command(b.toggle(0,!c.pull)),c.pull?'hot':'pullAction',hint])
  }
  if(!locked){
   if(c.queue.length)choices.push(['Отменить оставшиеся замены',()=>command(b.keep(0)),'muted']);
   for(const k of [0,1,2]){
    const target=b.line(0,k).slice(0,s.skaterCount);
    const chosen=k===c.index&&target.every((n,i)=>n===c.order[i]);
    const nums=target.map(n=>s.rules.box.calls.some(q=>q.t===0&&q.number===n)?'<s>№'+n+'</s>':'№'+n);
    const ids=b.available(0,b.line(0,k),Rink.penalties.sizes()[0]);
    const avg=s.stamina?' · '+Math.round(Rink.stamina.mean(0,ids))+'%':'';
    choices.push(['Звено '+(k+1)+avg+(chosen?'  ✓':''),()=>command(b.choose(0,k)),
     'linePick'+(chosen?' selected':''),s.stamina?ids.map(n=>'№'+n).join('  '):nums.join('  ')])
   }
   if(live||before)choices.push(['Заменить игрока',players,'','Выбери, кто уходит и кто выходит.']);
   if(!live&&!c.pull)choices.push(['Сменить голкипера · №'+(c.goal===1?30:1),()=>command(b.replaceGoalie(0)),'',info(c.goal===1?30:1)]);
   choices.push(['Автосмена звеньев · '+(c.auto?'Вкл':'Выкл'),()=>{
    b.setAuto(0,!c.auto);show()
   },'',s.stamina?'По усталости, при безопасном владении или свистке. Вратарь вручную.':'При владении или на остановке. Вратарь вручную.'])
  }
  if(s.medical)choices.push(['Автозамена при травме · '+(Rink.squad.auto?'Вкл':'Выкл'),()=>{
   Rink.squad.setAuto(!Rink.squad.auto);show();
   $('panel').querySelector?.('.injuryToggle')?.focus?.()
  },'injuryToggle',Rink.squad.auto?'Сменщика выбирает тренер.':'Пауза и выбор запасного вручную.']);
  choices.push(['Продолжить',ui.resumeGame,'hot'],['Назад',back,'muted']);
  panel('Замены',ice+(Rink.squad?.report()||'')+note+(s.stamina?'Запас сил в % · у звена показано среднее.<br>':'')+warningText,choices)
 }
 function players(){
  from=0;
  panel('Кого заменить?','Выбери полевого по номеру на свитере.',[
   ...b.base(0).map(m=>['№'+m.number+energy(m.number)+(m===s.user?' · Под управлением':'')+(m===s.p.holder?' · С шайбой':''),()=>reserve(m.number),'linePick',info(m.number)]),
   ['Назад',back,'muted']])
 }
 function reserve(n){
  from=n;
  panel('Вместо №'+n,'На скамейке доступны свободные игроки. Удалённые вернутся по таймеру.',[
   ...b.reserve(0).map(a=>['№'+a+energy(a)+(s.stamina&&Rink.stamina.percent(0,a)>=85?' · Готов':'')+' · Звено '+(1+Math.floor(Rink.penalties.roster(0).indexOf(a)/5)),
    ()=>command(b.swap(0,n,a)),'linePick',info(a)]),['Назад',back,'muted']])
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
