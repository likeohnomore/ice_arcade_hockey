// Настройки до старта, подсказки на льду и протокол последнего решения.
'use strict';
Rink.rulePanel=(()=>{
 const {official:o,state:s,view,ui}=Rink,{$}=view,key='led.match.rules.v1';
 let draft,fromPause=false,course=false,injuryAuto=0;
 const read=()=>{try{return o.config(JSON.parse(Rink.storage.getItem(key))||{})}catch{return o.config()}};
 let saved=read();
 const fmt=r=>r.periods+' × '+r.length+' мин';
 const clock=()=>Math.ceil(s.time*s.rules.clockScale-1e-8);
 function update(){
  ui.write($('ruleName'),o.profiles[saved.rulesetId]+'  ·  '+fmt(saved))
 }
 function persist(cfg){
  saved=o.config(cfg);
  try{Rink.storage.setItem(key,JSON.stringify(saved))}catch{$('ruleName').title='Сохранено только до перезагрузки'}
  update()
 }
 const guide={
  offside:['Вне игры','Пусть шайба пересечёт синюю раньше партнёров. При отложенном офсайде выйди за синюю и дождись остальных. Касание или помеха выходу соперника остановит игру.'],
  icing:['Проброс','Сначала пройди с шайбой центр. Если вынос со своей половины уйдёт мимо ворот за лицевую линию без касаний, вбрасывание вернётся в зону защиты. Отскок от борта не спасает.'],
  out:['Шайба вне площадки','При вылете за стекло игра остановится. Рикошет от стекла на лёд оставляет шайбу в игре.'],
  high:['Высокая клюшка','После касания выше плеч своя команда не может первой сыграть шайбой. При контроле соперника игра продолжается. Гол после прямой подставки выше перекладины отменяется.'],
  penalty:['Удаление','Нажимай силовой по игроку с шайбой. При отборе целься в шайбу. Подножка, зацеп, удар по рукам, опасный толчок у борта, высокая клюшка по сопернику и атака без шайбы могут привести к удалению.'],
  penaltyShot:['Штрафной бросок','За срыв чистого выхода сзади даётся одна попытка. Двигайся к воротам и бросай. Если бросают соперники, смещай своего вратаря поперёк створа.'],
  cover:['Фиксация','Когда вратарь ловит шайбу под давлением, вбрасывание остаётся в его зоне. Если рядом никого и есть открытый партнёр, он отдаст пас. После отскока можно добивать.']
 };
 function summary(r){
  const n=r.length*r.periods;
  return '<div class="ruleSummary"><b>20:00 на табло · '+r.length+' мин на льду</b><span>'+n+' мин за матч без остановок и ОТ · ×'+r.clockScale.toLocaleString('ru-RU',{maximumFractionDigits:2})+'</span></div>'
 }
 function point(i){
  if(!i)return 'Центр';
  return (i<=2?'Атака':i>=7?'Защита':'Средняя зона')+' '+(Rink.profiles.side?(i%2?'↑':'↓'):(i%2?'←':'→'))
 }
 function caption(q){
  if(q.reason==='period')return q.ot?'Овертайм '+q.ot+' завершён':q.period+'-й период завершён';
  if(q.reason==='miss')return 'Штрафной не реализован';
  if(q.reason==='penaltyShot')return 'Штрафной бросок';
  if(q.reason==='penalty')return (s.clubs?Rink.kits.label(q.team):q.team?'Синие':'Красные')+' №'+q.number+' · удаление';
  const team=s.clubs?Rink.kits.label(q.team):q.team?'Синие':'Красные';
  return o.reasons[q.reason]+(q.reason==='cover'?'':' · '+team+(q.number?' №'+q.number:''))
 }
 function last(r){
  const q=r.last;
  if(!q&&!r.lastNote)return '';
  return '<div class="lastCall">'+(q?'<b>'+caption(q)+'</b> · '+point(q.index)+'<br>'+q.detail:'')+
   (r.lastNote?(q?'<br>':'')+r.lastNote:'')+'</div>'
 }
 function focus(id){
  const el=id?$(id):($('panel')._actions||$('panel').querySelectorAll('button'))[0];el?.focus?.({preventScroll:true})
 }
 function back(){
  if(view.screen==='ruleGuide'){if(course){ui.practices();return}paint();focus('guideOpen');return}
  if(view.screen==='ruleConfirm'&&fromPause){ui.pauseGame();return}
  if(fromPause){ui.pauseGame();$('panel').querySelector?.('.pausedRules')?.focus?.()}else{ui.lobby();focus('rules')}
 }
 function help(training=false){
  course=training;
  if(training){fromPause=false;draft=saved}
  view.screen='ruleGuide';
  const hybrid=draft.hybrid;
  const cards=Object.entries(guide).map(([id,[title,body]])=>
   '<div class="ruleCard"><b>'+title+'</b>'+body+(id==='icing'?(hybrid?' В гонке к шайбе учитываем скорость и поворот. Если атакующий успевает раньше, игра продолжается.':' Здесь проброс определяется по линии, без гонки.'):'')+'</div>').join('');
  const power='<div class="ruleCard"><b>Большинство</b>При отложенном штрафе игра продолжается до контроля шайбы нарушителями или остановки. Гол большинства завершает один действующий малый штраф. Часы штрафа идут вместе с табло. При 5 мин на период малый длится 30 секунд чистой игры.</div>'+
   (hybrid?'<div class="ruleCard"><b>КХЛ и NHL</b>Общая игровая модель. В меньшинстве разрешён дальний вынос. За прямой выброс из своей зоны за стекло дают малый, за особо опасный удар у борта возможен большой штраф на пять минут.</div>':
    '<div class="ruleCard"><b>Упрощённые правила</b>В тройках соперник получает дополнительного полевого. При возврате играем до свистка в увеличенном составе. Прямой выброс за стекло даёт остановку без штрафа.</div>');
  ui.panels('Правила на льду',cards+power+'<div class="ruleCard"><b>Дисциплина ИИ</b>Одинакова для обеих команд. Меняет выбор силового и риск на синей. Сложность и судейство сохраняются. При ничьей играем до гола в том же составе.</div>',[['Назад',back,'hot']],o.profiles[draft.rulesetId]+'  /  Штрафы и вбрасывания');
  focus()
 }
 function paint(remember=''){
  const r=draft,scroll=remember?($('panel').querySelector('.bodyC')||$('panel')).scrollTop:0;
  view.screen='rules';$('home').hidden=true;
  const row=(field,items,name,extra='')=>'<div class="ruleRow '+extra+'" role="group" aria-label="'+name+'">'+
   items.map(([id,text])=>'<button type="button" id="opt-'+field+'-'+id+'" data-field="'+field+'" data-value="'+id+'" aria-pressed="'+((field==='injuryAuto'?injuryAuto:r[field])===id)+'">'+text+'</button>').join('')+'</div>';
  const settings=fromPause?'<div class="ruleLine">'+o.profiles[r.rulesetId]+' · '+fmt(r)+'</div>'+last(s.rules):
   row('rulesetId',Object.entries(o.profiles),'Профиль')+
   '<div class="ruleLine">'+(r.hybrid?'5×5 · три периода · гибридный проброс':'3×3 или 5×5 · проброс по линии')+'</div>'+
   (r.hybrid?'<div class="ruleSub">В этой версии у КХЛ и NHL общий набор свистков.</div>':
    row('periods',[[1,'Один отрезок'],[3,'Три периода']],'Формат'))+
   '<div class="ruleTitle lengthTitle">Минуты на период</div>'+
   row('length',o.minutes.map(n=>[n,n===1?'Пуля · 1':n===20?'20 мин':n]),'Длительность','minutes');
  const optionsAI=Rink.discipline.profiles;
  const discipline='<div class="fairPlay"><div class="ruleTitle">Дисциплина ИИ · обе команды</div>'+
   row('discipline',Object.entries(optionsAI).map(([id,c])=>[id,c.label]),'Дисциплина ИИ','playStyle')+
   '<div class="ruleSub">'+optionsAI[r.discipline].note+'</div>'+
   '<div class="ruleTitle">Ответы ИИ на грубость</div>'+
   row('reactions',[[0,'Выкл'],[1,'Вкл']],'Реакции ИИ')+
   '<div class="ruleSub">Шкалы напряжения работают всегда. Включи реакции, чтобы ИИ учитывал грубость соперника. Драки доступны только в тренировке.</div>'+
   '<div class="ruleTitle">Замена при травме</div>'+
   row('injuryAuto',[[0,'Выбрать самому'],[1,'Авто']],'Замена при травме')+'</div>';
  const body=settings+summary(r)+discipline+
   '<div class="ruleTitle helpTitle">Подсказки</div>'+row('helpLevel',o.hints.map((n,i)=>[i,n]),'Подсказки');
  ui.panels('Правила и время',body,[
    [fromPause?'Готово':'Сохранить',()=>{
     Rink.squad.setAuto(injuryAuto===1);
     if(fromPause){
      const {helpLevel,discipline,reactions}=draft;
      if(reactions!==s.rules.reactions||s.rules.discipline!==discipline)Rink.reactions.clear(!reactions&&!s.clubs);
      if(s.rules.discipline!==discipline){
       for(const m of s.men)m.challenge=null;
       Rink.record('disciplineChanged',{from:s.rules.discipline,to:discipline})
      }
      Object.assign(s.rules,{helpLevel,discipline,reactions,enabledFeatures:draft.enabledFeatures});
      if(s.rules.stage==='cup')Rink.cupPanel.updateRules();
      else if(!s.contactLab)persist({...saved,helpLevel,discipline,reactions})
     }else persist(draft);
     back()
    },'hot'],
    ...(!fromPause?Rink.checkpoint.loadOption():[]),
    ['Справка',()=>help()],['Отмена',back,'muted']
  ],'Матч  /  С удалениями');
  const options=$('panel').querySelectorAll('button[data-field]');
  for(const b of options)b.onclick=()=>{
   const {field,value}=b.dataset;
   if(field==='injuryAuto')injuryAuto=Number(value);
   else draft=o.config({...draft,[field]:field==='rulesetId'||field==='discipline'?value:Number(value)});
   paint(b.id)
  };
  const guide=Array.from($('panel')._items||$('panel').querySelectorAll('.list button')).find(b=>b.textContent?.includes('Справка'));if(guide)guide.id='guideOpen';
  ($('panel').querySelector('.bodyC')||$('panel')).scrollTop=scroll;
  focus(remember);
  if(remember)$(remember)?.scrollIntoView?.({block:'nearest'})
 }
 function open(paused=false){
  fromPause=paused;injuryAuto=Number(Rink.squad.auto);draft=o.config(paused?s.rules:saved);paint()
 }
 function confirm(){
  fromPause=view.screen==='pause';view.screen='ruleConfirm';$('home').hidden=true;
  ui.panels('Матч 3×3','Для '+o.profiles[saved.rulesetId]+' нужен состав 5×5. Можно сыграть один матч 3×3 по упрощённым правилам. Выбор в настройках сохранится.',[
   ['3×3 · упрощённые',()=>ui.startGame('match',false,3,null,{...saved,rulesetId:'simple'}),'hot'],
   ['Играть 5×5',()=>ui.startGame('match',false,5)],['Назад',back,'muted']
  ],fmt(saved));focus()
 }
 function menu(){
  view.screen='penaltyMenu';$('home').hidden=$('hud').hidden=true;$('pad').hidden=true;
  ui.panels('Удаления и штрафные','Выбери эпизод. Играешь за красных. Кнопка ↻ возвращает начальную расстановку.',[
   ['Большинство · 5×4',()=>practice('power'),'hot','У синих малый штраф. Забей, пока не вернулся пятый.'],
   ['Меньшинство · 4×5',()=>practice('kill'),'','Защити ворота. В меньшинстве можно вынести шайбу за лицевую.'],
   ['Большинство · 5×3',()=>practice('doublePower'),'','Два удаления. Переведи на дальний фланг до выхода четвёртого.'],
   ['Меньшинство · 3×5',()=>practice('doubleKill'),'','Оставь одного на шайбе, держи дальнюю штангу.'],
   ['Большинство · 4×3',()=>practice('four'),'','Ромб против треугольника. Откройся под бросок.'],
   ['Меньшинство · 3×4',()=>practice('three'),'','Закрой центр. После отбора ищи короткий выход.'],
   ['Отложенный штраф',()=>practice('delay'),'','Продолжай атаку. При контроле синих прозвучит свисток.'],
   ['Штрафной бросок',()=>practice('shoot'),'','Ты против вратаря. Сблизься и брось без добивания.'],
   ['Защита ворот',()=>practice('save'),'','Помоги вратарю сместиться поперёк створа.'],
   ['Назад',()=>{ui.lobby();ui.practices()},'muted']
  ],'Тренировка  /  Правила')
 }
 function practice(id){
  const small=id==='four'||id==='three';
  ui.startGame('match',false,small?3:5,null,{clubs:null,rulesetId:small?'simple':'khl',length:5,helpLevel:1});
  s.penaltyPractice=id;s.phase='live';s.draw.done=true;
  const shot=id==='shoot'||id==='save',t=['kill','save','doubleKill','three'].includes(id)?0:1;
  const a=s.lines[t].all[1],h=s.lines[1-t].all[0],d=Rink.dir(h.t);
  view.showUntil=-1;
  if(shot||id==='delay'){
   h.x=0;h.y=Rink.M+d*299;h.vy=d*155;
   a.x=0;a.y=h.y-22*d;
   Rink.actions.take(h);Rink.skating.stickPos(h);Object.assign(s.p,h.stick);
   Rink.penalties.signal(a,shot?'trip':'interference',h,{lost:shot});
   if(shot)o.restart()
   else{
    // Начинаем с владения за синей, вратарь и обе пятёрки продолжают игру.
    s.rules.zone=h.t;h.lock=0
   }
  }else{
   Rink.penalties.signal(a,'hook',h,{stop:true});o.restart();
   if(id==='doublePower'||id==='doubleKill'){
    // Два разных времени выхода. Первые 10 секунд чистой игры идут 5×3.
    s.rules.box.calls[0].left=40;
    s.phase='live';s.draw.done=true;s.tick++;o.before();
    Rink.penalties.signal(s.lines[t].all[1],'trip',null,{stop:true});o.restart()
   }
  }
  $('again').setAttribute('aria-label','Повторить упражнение');Rink.camera.updateCam(1);ui.showHUD()
 }
 function shotHUD(q){
  const help=q.t?(Rink.profiles.side?'Смещай вратаря вверх и вниз':'Смещай вратаря влево и вправо'):
   'Сблизься и брось · без добивания';
  const show=q.wait<=0&&!q.t&&!q.launched;
  $('pad').hidden=!view.touch;
  $('main').hidden=!show;$('pass').hidden=true;
  $('status').hidden=false;ui.write($('status'),q.wait>0?'Штрафной бросок · '+(q.t?'защищай ворота':'твой выход'):help);
  $('keys').hidden=view.touch||view.w<460;
  ui.write($('keys'),(view.device==='pad'?'Левый стик':'Направление')+(q.t?' · вратарь':' · движение      '+Rink.bind.hint('shoot')+' · бросок')+'      '+Rink.bind.hint('pause')+' · пауза')
 }
 function advice(q){
  if(q.reason==='injury')return 'Сменщик займёт место в заявке до вбрасывания. Численный состав сохраняется.';
  if(q.reason==='penalty')return q.team?'Ищи свободного игрока':'Закрой центр и защити ворота';
  if(q.reason==='penaltyShot')return q.team?'Твой бросок':'Защищай ворота';
  if(q.reason==='miss')return 'Попытка завершена';
  if(q.reason==='period')return 'Следующий период начнётся в центре';
  if(q.reason==='offside')return q.team?'Выиграй точку и выводи шайбу':'Сначала заведи шайбу за синюю';
  if(q.reason==='out')return q.detail;
  if(q.reason==='highGoal')return 'Крюк был выше перекладины';
  if(q.reason==='high')return 'Дай сопернику сыграть первым';
  if(q.reason==='icing')return q.team?'Останься в атаке после розыгрыша':'До длинного выноса пройди центр';
  return q.team?'При отскоке готовь добивание':'Выиграй точку и отдай пас на фланг'
 }
 function hud(status=$('status')){
  const r=s.rules;if(!r)return;
  const q=r.last;
  if(s.penaltyShot&&s.phase==='live')return shotHUD(s.penaltyShot);
  if(!s.penaltyShot&&(s.phase==='ready'||s.phase==='live')){
   const msg=Rink.penalties.message(),el=$('strength');
   if(el.hidden===!!msg)el.hidden=!msg;
   $('hud').classList.toggle('uneven',!!msg);
   if(msg){
    ui.write(el,msg);
    const kind=r.box.pending.length?'delay':s.lines[0].all.length>s.lines[1].all.length?'power':s.lines[0].all.length<s.lines[1].all.length?'kill':'even';
    if(el.dataset.kind!==kind)el.dataset.kind=kind
   }
  }
  if(s.phase==='whistle'){
   if(!$('pad').hidden)$('pad').hidden=true;status.hidden=true;
   const title=caption(q);
   const detail=q.reason==='period'?(q.detail?q.detail+'<br>':'')+(q.ot?'Далее · овертайм '+(q.ot+1):q.period===r.periods?'Далее · овертайм':'Далее · '+(q.period+1)+'-й период'):
    q.reason==='penaltyShot'?q.detail+'<br>'+advice(q):
    q.reason==='miss'&&s.penaltyPractice?q.detail+'<br>Ещё одна попытка':
    q.reason==='penalty'||q.reason==='miss'?q.detail+'<br>Вбрасывание · '+point(q.index):
    (r.helpLevel===2?q.detail+'<br>':'')+'Вбрасывание · '+point(q.index)+(r.helpLevel?'<br><span class="nextPlay">'+advice(q)+'</span>':'');
   const banner=$('banner');
   const body=q.injury?(q.reason==='injury'?'':detail+'<br>')+'<span class="hurtText">'+(q.reason==='injury'?'':'Травма · ')+q.injury+'</span>':detail;
   if(view.lastUi!==title+body){banner.innerHTML=title+'<small>'+body+'</small>';view.lastUi=title+body}
   if(banner.hidden)banner.hidden=false;return
  }
  if(s.phase==='ready'){if($('pad').hidden===view.touch)$('pad').hidden=!view.touch;return}
  if(s.phase!=='live'||r.helpLevel===0)return;
  let text='';
  if(r.delay){
   const q=r.delay;
   text=q.team?'У соперника вне игры · выводи шайбу':'Выйдите за синюю · осталось '+q.numbers.length;
   if(r.helpLevel===2)text+=' · №'+q.numbers.join(', ')
  }else if(r.ice?.visible){
   text='Возможен проброс'+(r.hybrid?' · гонка к шайбе':'')
  }else if(s.age<r.noticeUntil)text=r.note;
  if(!text&&status.hidden)text=Rink.reactions.label();
  if(text){if(status.hidden)status.hidden=false;ui.write(status,text)}
 }
 function heading(){
  const r=s.rules,q=r?.last;
  if(!r)return '';
  if(s.ot&&r.stage==='cup'&&['period','overtime'].includes(s.draw.reason))return 'ОТ '+r.otNumber+' · до гола';
  if(s.draw.reason==='period')return r.period+'-й период';
  if(q&&q.reason===s.draw.reason)return o.reasons[q.reason]+' · '+point(q.index);
  return ''
 }
 function stats(){
  const r=s.rules;
  if(!r)return '';
  const row=(label,text)=>'<div class="matchStat"><span>'+label+'</span><b>'+text+'</b></div>';
  let prev=[0,0],out=row('Дисциплина ИИ',Rink.discipline.profiles[r.discipline].label);
  if(r.reactions||s.stats.responses.some(Boolean))out+=row('Ответы ИИ',s.stats.responses.join(' — '));
  r.goals.forEach((g,i)=>{out+=row((i+1)+'-й период',g.map((n,t)=>n-prev[t]).join(' — '));prev=g});
  if(s.ot)out+=row('Овертайм'+(r.otNumber>1?' '+r.otNumber:''),s.score.map((n,t)=>n-prev[t]).join(' — '));
  for(const id of ['offside','icing','cover']){
   out+=row(id==='cover'?'Фиксации':o.reasons[id],[0,1].map(t=>r.history.filter(q=>q.reason===id&&q.team===t).length).join(' — '))
  }
  for(const [id,title] of [['count','Удаления'],['minutes','Штрафные минуты'],['pp','Голы в большинстве'],['shots','Штрафные броски']])
   out+=row(title,r.box[id].join(' — '));
  return '<div class="ruleStats">'+out+'</div>'
 }
 $('rules').onclick=()=>open();update();
 return {open,menu,practice,back,help,guide,caption,point,advice,confirm,hud,heading,stats,clock,get selected(){return saved}}
})();
