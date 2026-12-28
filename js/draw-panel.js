// Команды, таймер и повтор розыгрыша. Результат сообщает только движок.
'use strict';
Rink.drawPanel=(()=>{
 const {faceoff:f,state:s,view,ui,keys,bind,tune,profiles}=Rink,{$}=view;
 let selected=0,count=5;
 const arrow=side=>profiles.side?(side===1?'↓':'↑'):(side===1?'→':'←');
 function controls(){
  const pass=view.touch?'Пас':bind.hint('drawPass'),tie=view.touch?'Борьба':bind.hint('drawTie');
  const axes=profiles.side?['up','down']:['left','right'];
  const steer=view.touch||view.device==='pad'?'Стик '+arrow(-1)+arrow(1):axes.map(a=>bind.hint(a)).join(' / ');
  return {pass,tie,steer}
 }
 function label(i){
  const spot=f.spots[i];
  return spot.label+(spot.side?' '+arrow(spot.side):'')
 }
 function focus(n=0){
  const buttons=$('panel')._actions||$('panel').querySelectorAll('button');
  buttons[n]?.focus({preventScroll:true})
 }
 function exit(){ui.lobby();ui.practices()}
 function menu(i=selected,n=count,button=9){
  selected=i;count=n;
  if(s.draw?.practice)ui.lobby();
  $('home').hidden=$('hud').hidden=$('pad').hidden=true;view.screen='drawMenu';
  const {pass,tie,steer}=controls();
  // Схема всегда показывает атаку вправо. Подписи направления соответствуют камере.
  const markers=f.spots.map((p,j)=>{
   const y=50+p.x/(2*Rink.B)*100,x=100-p.y/Rink.H*100;
   return '<button class="dropSpot" aria-label="'+label(j)+'" aria-pressed="'+(j===i)+'" style="left:'+x+'%;top:'+y+'%"></button>'
  }).join('');
  const map='<div class="dropMap"><div class="miniIce">'+markers+'</div><div class="dropCaption"><span>Защита</span><strong>'+label(i)+'</strong><span>Атака →</span></div></div>';
  const how='<div class="dropTips"><span><b>'+pass+'</b>Назад</span><span><b>'+steer+' + '+pass+'</b>На фланг</span><span><b>'+tie+'</b>Связать клюшки</span></div>';
  ui.panels('Вбрасывания',map+how+'<div class="dropHelp">Выбери точку на схеме. На льду дождись сигнала «Сейчас!» и нажми один раз.</div>',[
    ['На лёд',()=>start(i,n),'hot'],
    ['Состав · '+n+'×'+n,()=>menu(i,n===5?3:5,10)],
    ['Следующая точка',()=>menu((i+1)%f.spots.length,n,11)],
    ['К упражнениям',exit,'muted']
  ],'Тренировка  /  9 точек');
  const buttons=$('panel').querySelectorAll('.dropSpot');
  buttons.forEach((b,j)=>b.onclick=()=>menu(j,n));
  focus(button)
 }
 function start(i,n){
  selected=i;count=n;
  ui.startGame('match',false,n,i)
 }
 function repeat(q){start(q.index,s.skaterCount)}
 function pause(q){
  ui.panels('Пауза',label(q.index),[
   ['Продолжить',ui.resumeGame,'hot'],['Повторить',()=>repeat(q)],
   ['Выбрать точку',()=>menu(q.index,s.skaterCount)],['Камера',()=>Rink.lensPanel.open()],
   ['Управление',()=>ui.help(true)],['К упражнениям',exit,'muted']
  ],'Вбрасывания')
 }
 function outcome(q){
  return !q.done&&!q.scramble?'Вбрасывание':!q.done||q.team===null?'Борьба':q.team===0?'Наши':'Соперник'
 }
 function timing(q){
  const cmd=q.accepted;
  if(!cmd)return q.early&&!q.late?'Рано':'Поздно';
  const ms=Math.round(cmd.remaining*1000);
  return f.moves[cmd.kind]+(cmd.kind==='back'?'':' '+arrow(cmd.side))+' · за '+ms+' мс'
 }
 function report(q){
  const i=q.index,n=s.skaterCount;
  ui.clearInput();Rink.audio.quiet();$('hud').hidden=$('pad').hidden=true;
  view.screen='drawReport';
  const reason=!q.accepted?f.feedback(q):q.team===0?(q.scramble?'Подбор выиграл №'+q.number+'.':'№'+q.number+' первым принял шайбу.'):
   q.team===null?'Шайба осталась свободной. Повтори попытку.':
   q.countered?f.feedback(q):
   q.scramble&&q.move!=='tie'?'Соперник связал клюшку. Нажми в середине окна «Сейчас!».':
   q.scramble?'Соперник выиграл подбор. Попробуй направить шайбу на другой край.':'Соперник перехватил шайбу. Попробуй другой фланг.';
  const detail='<div class="mission">'+reason+'</div><p class="reportLine">'+(q.accepted?'Принято · '+timing(q):'Команда не принята')+'</p>';
  const title=q.team===0?'Шайба у наших':q.team===1?'Шайба у соперника':'Спорная шайба';
  ui.panels(title,detail,[
   ['Повторить',()=>repeat(q),'hot'],
   ['Следующая точка',()=>start((i+1)%f.spots.length,n)],
   ['Выбрать точку',()=>menu(i,n)],['К упражнениям',exit,'muted']
  ],n+'×'+n+'  /  '+label(i));
  focus()
 }
 function back(){if(view.screen==='drawReport')menu();else exit()}
 function hud(q,status=$('status')){
  const ready=s.phase==='ready',banner=$('banner');
  if(q.practice){
   ui.write($('clock'),label(q.index).replace('Средняя · к ','К '));
   if(q.done){
    $('pad').hidden=true;
    if(q.wait<=0){report(q);return}
   }
  }
  if(ready){
   const {pass,tie,steer}=controls(),cmd=q.accepted||f.choice();
   const chosen=f.moves[cmd.kind]+(cmd.kind==='back'?'':' '+arrow(cmd.side));
   const signal=f.open();
   const early=q.early&&keys.earlyUntil>s.age&&!signal;
   const title=q.accepted?'ПРИНЯТО':signal?'СЕЙЧАС!':early?'РАНО':s.ot?'ОВЕРТАЙМ':'ВБРАСЫВАНИЕ';
   const show=chosen+(cmd.kind==='tie'?'':' · №'+f.pick(0,cmd).man.number);
   const disabled='Не назначено',canPass=pass!==disabled,canTie=tie!==disabled;
   const lane=view.touch?arrow(-1)+arrow(1):steer;
   const hints=[];
   if(canPass){
    if(signal||cmd.kind!=='back')hints.push(pass+' · '+chosen);
    else{
     hints.push(pass+' · назад');
     if(!lane.includes(disabled))hints.push(lane+' + '+pass+' · фланг')
    }
   }
   if(canTie)hints.push(view.touch?'Борьба':tie+' · борьба');
   const r=f.readRival(q);
   const scout=!r?'':r.kind==='back'?'Соперник мешает оттяжке':(r.kind==='wing'?'Соперник закрывает фланг ':'Соперник идёт на подбор ')+arrow(r.side);
   const label=Rink.rulePanel.heading();
   const learn=q.practice||q.reason==='start';
   const note=learn&&!signal?'Жди сигнала «Сейчас!»':scout;
   const detail=q.accepted?show:!hints.length?'Пауза → Управление → Вбрасывание':early?'Отпусти и нажми снова по сигналу':
    hints.join('　')+(note?'<span class="drawRead">'+note+'</span>':'');
   const id=title+detail+label;
   if(view.lastUi!==id){
    banner.innerHTML=title+'<small>'+(label&&!signal&&!early&&!q.accepted?'<span class="ruleCause">'+label+'</span>':'')+detail+'</small><span class="drawRail"><i></i></span>';
    view.lastUi=id
   }
   const windowStart=100*(1-tune.faceoffWindow/q.duration);
   banner.style.setProperty('--gate',windowStart+'%');
   banner.style.setProperty('--cursor',Math.min(100,100*(1-(q.accepted?.remaining??s.stageTime)/q.duration))+'%');
   const signalB=q.accepted?'ok':signal?'go':early?'early':'wait';if(banner.dataset.signal!==signalB)banner.dataset.signal=signalB;
   if(banner.hidden)banner.hidden=false;
   if(!status.hidden)status.hidden=true;
   if(!$('keys').hidden){
    const move=view.device==='pad'?'Левый стик':['up','left','down','right'].map(a=>bind.hint(a)).join(' ');
    const pause=view.device==='pad'?bind.hint('pause'):'Esc';
    ui.write($('keys'),[move.includes(disabled)?'':move+' · движение',profiles.side?'Атака вправо →':'Атака вверх ↑',learn&&!signal?scout:'',pause===disabled?'':pause+' · пауза'].filter(Boolean).join('     '))
   }
   return
  }
  if(!q.released||s.phase!=='live'||s.noticeT>0||s.p.frozen||q.done&&s.age>q.until)return;
  if(status.hidden)status.hidden=false;
  const note=q.accepted&&q.team===0?timing(q):f.feedback(q);
  ui.write(status,outcome(q)+' · '+note)
 }
 return {menu,back,hud,repeat,pause}
})();
