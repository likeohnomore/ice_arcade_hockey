// Шесть уроков, зеркальные повторы и короткие серии без подсказок.
'use strict';
Rink.dekeSchool=(()=>{
 const {view:v,ui,bind,state:s,dekeDrills:d,profiles,keys:k}=Rink,{$}=v;
 const storage='led.dekes.v1',{lessons,titles}=d,arrows=['↑','↗','→','↘','↓','↙','←','↖'];
 let selected=0,prev,progress={},allowLoose=false,saved=true;
 try{
  const data=JSON.parse(Rink.storage.getItem(storage));
  if(data){allowLoose=data.loose===true;progress=data.progress||{}}
 }catch{}
 function save(){
  try{Rink.storage.setItem(storage,JSON.stringify({loose:allowLoose,progress}))}catch{saved=false}
 }
 function panel(screen,title,text,opts,tag,back,focus=0){
  prev=back;v.screen=screen;ui.panels(title,text,opts,tag);
  const el=($('panel')._actions||$('panel').querySelectorAll('button'))[focus];
  el?.focus?.({preventScroll:true});if(focus)el?.scrollIntoView?.({block:'nearest'})
 }
 function back(){prev?.()}
 function exit(){ui.lobby();ui.practices()}
 const scheme=()=>Rink.dekes.casual()?'Казуал':'Стандарт';
 const tag=()=>scheme()+'  /  '+(profiles.side?'Атака вправо →':'Атака вверх ↑');
 function menu(i=0){
  selected=i;
  const done=lessons.filter(l=>l.ids.every(id=>progress[id])).length;
  const opts=lessons.map((l,j)=>[
   '<span class="stepNumber">0'+(j+1)+'</span><span class="stepTitle">'+l.name+'<small>'+
   l.ids.map(id=>progress[id]?'✓ '+titles[id]:titles[id]).join(' · ')+'</small></span>',
   ()=>lesson(j),l.ids.every(id=>progress[id])?'won':'']);
  if(Rink.dekes.casual())opts.push(['Прокидка стиком · '+(allowLoose?'Вкл':'Выкл'),()=>{
   allowLoose=!allowLoose;save();menu(6)
  },'muted','В матче и свободной тренировке. В уроке 6 всегда включена.']);
  if(v.touch&&bind.mobileDeke!=='swipe')opts.push(['Кнопка «Финт» · '+(bind.mobileDeke==='button'?'Вкл':'Выкл'),()=>{
   bind.setMobileDeke(bind.mobileDeke==='button'?'off':'button');menu(7)
  },'muted','В школе и в матче. На прямом ходу одно нажатие даёт обман плечом.']);
  opts.push(['Дуэль с защитником',()=>start('duel'),'hot','Без подсказок · в темпе матча'],['К тренировкам',exit,'muted']);
  panel('dekeList','Школа финтов','<div class="courseHead"><strong>Пройдено '+done+' из 6</strong><span>10 приёмов</span></div>'+
   '<div class="track">'+lessons.map(l=>'<i class="'+(l.ids.every(id=>progress[id])?'passed':'')+'"></i>').join('')+'</div>'+
   (saved?'Синий начнёт движение вместе с тобой.':'Прогресс доступен до закрытия страницы.'),opts,tag(),exit,i)
 }
 const detail={
  duel:'Пройди мимо синего с любой стороны и удержи шайбу. Стик запускает эпизод.',
  shoulder:'На ходу покажи плечом в одну сторону и выйди в другую.',
  wide:'Переложи шайбу за крюк защитника, сохрани ход вперёд.',
  turn:'Отклонись один раз и удерживай курс. Здесь финт не нужен.',
  drag:'На выпаде подтяни шайбу к конькам и уведи в сторону.',
  return:'Покажи уход вбок и верни шайбу в освободившийся центр.',
  straight:'Синий отступает. Проходи прямо, без финта.',
  cut:'Затормози, дай преследователю проскочить и выйди на бросок.',
  spin:'Начни торможение и продолжи движение в противоположную сторону. Перед броском развернись к воротам.',
  give:'Пас на фланг. Ты остаёшься за первым игроком. Откройся впереди и дождись обратной передачи.',
  carry:'Синий держит партнёра. Используй свой коридор. Можешь обыграть его любым способом.',
  pull:'На чистом выходе по центру покажи шайбу с одной стороны, подтяни её и смести вратаря. Бросай сам.',
  reach:'Пересеки пятак у штанги. Покажи движение поперёк курса и вернись на него. Крюк останется позади корпуса.',
  shot:'Сравни с обычным броском. Выбери угол и бросай без финта.',
  thread:'Направь шайбу между коньками встречного защитника. Объедь его, подбери шайбу и бросай.',
  rail:'На ходу вдоль борта пусти шайбу за защитника. Продолжай разгон к отскоку и бросай.'
 };
 function command(id,r=1,q=null){
  const casual=Rink.dekes.casual(),button=bind.hint('trick'),touch=v.touch;
  const shot=touch?'Бросок':bind.hint('shoot'),pass=touch?'Пас':bind.hint('pass');
  const course=q?(q.started?(k.combo?.a??q.locked??Rink.dekes.course(q.u)):q.heading):id==='reach'?(r===1?0:Math.PI):-Math.PI/2;
  const base=q?.base!=null?Math.round(q.base*4/Math.PI)+2:
   q&&v.optics?Math.round((course+Math.atan2(v.optics.sinY,v.optics.cosY))*4/Math.PI)+2:
   Math.round(course*4/Math.PI)+2+(profiles.side?2:0);
  const seq={shoulder:casual?[-2,2]:[2],wide:casual?[-2,1]:[1],drag:[4,2],return:[2,0],
   cut:[2,4],spin:[2,4,-2],thread:[4,0],rail:[4,0],pull:[4,2],reach:[-2,0]}[id];
  const arrow=n=>arrows[((base+n*r)%8+8)%8];
  if(!seq)return {turn:arrow(1)+'  ·  плавно',straight:arrow(0)+'  ·  прямо',shot:shot,give:pass+'  ·  откройся',carry:'Проходи сам  ·  '+shot}[id];
  return (casual?'':button+' + ')+seq.map(arrow).join('  ')
 }
 const rule=()=>Rink.dekes.casual()?'Первое движение сразу задаёт поворот. Для финта быстро добавь второе. Подойдут стик или стрелки.':'Удерживай «Финт» вместе с первым направлением до конца связки.';
 function phoneTip(side){
  const n=profiles.side?2:0,arrow=i=>arrows[(8+n+i*side)%8];
  return 'Держи '+arrow(0)+' для разгона. Затем быстро '+arrow(4)+' '+arrow(0)+' одним пальцем. Для выбора стороны качни '+arrow(-1)+' '+arrow(1)+' даже за кругом. '+
   (bind.mobileDeke==='button'?'Или на прямом ходу нажми «Финт».':'Галочка над стиком отмечает первое движение.')
 }
 function lesson(i,side=1){
  selected=i;
  const l=lessons[i],opts=l.ids.map(id=>[titles[id]+(progress[id]?'  ✓':''),()=>card(id,side),'',command(id,side)]);
  if(i<2)opts.push(['Дуэль с защитником',()=>start('duel',side),'','Свободный выход 1 на 1 в темпе матча']);
  opts.push(['Серия без подсказок',()=>series(i),'hot','10 попыток · оба фланга'],['Все уроки',()=>menu(i),'muted']);
  panel('dekeLesson',l.name,'<div class="mission">'+l.goal+'</div><span class="timing">'+rule()+'</span>',opts,'Урок 0'+(i+1)+'  /  '+scheme(),()=>menu(i))
 }
 function card(id,side=1){
  const i=lessons.findIndex(l=>l.ids.includes(id));selected=i;
  panel('dekeCard',titles[id],'<div class="mission">'+detail[id]+'</div><div class="comboLine">'+command(id,side)+'</div>'+
   '<div class="timing">'+(v.touch&&id==='shoulder'?phoneTip(side):Rink.dekes.names[id]?rule():'Смотри на положение соперника.')+
   (i===5?' Прокидка в этом уроке включена.':'')+'</div>',[
    ['На лёд',()=>start(id,side),'hot'],['Показать медленно',()=>start(id,side,true)],
    ['Сменить фланг',()=>card(id,-side)],['К уроку',()=>lesson(i,side),'muted']
   ],tag(),()=>lesson(i,side))
 }
 function series(i){
  const pool=lessons[i].ids;
  const list=Array.from({length:10},(_,j)=>({id:pool[Math.floor(j/2)%pool.length],side:j%2?1:-1,variant:j%3}));
  for(let n=list.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[list[n],list[j]]=[list[j],list[n]]}
  const run={list,i,attempts:[]};
  next(run)
 }
 function next(run){
  const {id,side}=run.list[run.attempts.length];
  start(id,side,false,run)
 }
 function start(id,side=1,demo=false,run=null,variant=0){
  ui.clearInput();Rink.audio.unlock();v.screen='play';v.currentType='duel';v.demonstrating=false;v.showUntil=0;v.lastUi='';
  const q=d.begin(id,side,demo,!!run,run?run.list[run.attempts.length].variant:variant);
  q.run=run;selected=q.index;
  $('again').setAttribute('aria-label','Повторить эпизод');
  $('home').hidden=$('shade').hidden=true;$('hud').hidden=false;$('pad').hidden=!v.touch||demo;
  Rink.camera.updateCam(1);ui.showHUD()
 }
 function retry(q){start(q.id,q.side,q.demo,q.run,q.variant)}
 function pause(q){
  if(q.duel)return ui.panels('Пауза',detail.duel,[
   ['Продолжить',ui.resumeGame,'hot'],['Повторить',()=>retry(q)],['К тренировкам',exit,'muted']
  ],titles.duel);
  ui.panels('Пауза',q.challenge?lessons[q.index].name:detail[q.id],[
   ['Продолжить',ui.resumeGame,'hot'],['Повторить',()=>retry(q)],['К уроку',()=>lesson(q.index,q.side)],['Все уроки',()=>menu(q.index),'muted']
  ],lessons[q.index].name)
 }
 function firstArrow(b){
  const turn=b.cut?4:b.first??b.diag?.side;
  return arrows[(Math.round(b.base*4/Math.PI)+10+turn)%8]
 }
 function marker(){
  if(!v.touch||v.stickID===null||s.dekeDrill?.demo||s.dekeDrill?.challenge||s.p.holder!==s.user)return '';
  if(s.user?.deke&&s.user.movePuck)return '✓ ФИНТ';
  if(k.combo?.touch&&s.dekeDrill&&Rink.dekes.names[s.dekeDrill.id])return '✓ '+firstArrow(k.combo);
  if(k.gesture?.diag&&s.dekeDrill?.id==='shoulder')return '✓ '+firstArrow(k.gesture);
  return ''
 }
 function hud(q){
  const {id,side,run}=q;
  $('clock').dataset.period='';ui.write($('clock'),run?(run.attempts.length+1)+' / 10':q.demo?'ПОКАЗ':'0'+(q.index+1)+' / 6');
  for(const id of ['scoreR','red','scoreB','blue','banner','keys'])$(id).hidden=true;
  const status=$('status');status.hidden=false;
  const shooting=v.touch?'Бросок':bind.hint('shoot');
  if(q.demo)$('pad').hidden=true;
  if(q.index!==3)$('pass').hidden=true;
  if(!q.started||q.index<2)$('main').hidden=q.index<2;
  if(q.started&&k.combo&&!q.demo){q.locked=k.combo.a;q.base=k.combo.base}
  else if(!q.actual){q.locked=null;q.base=null}
  if(q.duel){
   ui.write($('clock'),'1 × 1');
   ui.write(status,!q.started?'Тронься и обойди синего с шайбой':q.aheadAt?'Удержи шайбу':
    q.actual?'✓ '+titles[q.actual]:q.foe.poke?'Выпад клюшкой':'Пройди за спину защитника');
   status.classList.toggle('below',Rink.camera.project(s.p).sy*v.h/v.optics.H<114);return
  }
  const label=command(id,side,q);
  let line=titles[id]+'  ·  '+label;
  if(q.actual&&(!k.combo||id!=='spin'&&id!=='return'&&id!=='cut'&&id!=='reach'))
   line=titles[q.actual]+(q.loose&&!q.picked?'  ·  на подбор':q.index>=2?'  ·  '+shooting:'  ·  держи ход');
  if(v.touch&&!q.demo&&!run&&Rink.dekes.names[id]){
   const b=k.combo,steps=Array.from(label).filter(a=>arrows.includes(a));
   const diag=k.gesture?.diag;
   if(b?.touch&&(!q.actual||b.cut&&id==='spin')){
    const i=b.cut?1:0,seen=firstArrow(b);
    if(id==='shoulder'&&b.cruise&&b.first===4)
     line='✓ '+seen+'  ·  теперь '+arrows[(Math.round(b.base*4/Math.PI)+10)%8];
    else if(steps[i+1])line=seen===steps[i]?'✓ '+seen+'  ·  теперь '+steps[i+1]:'Вижу '+seen+'  ·  нужно '+label
   }else if(!q.actual&&id==='shoulder'&&diag&&diag.side===-side){
    line='✓ '+firstArrow(k.gesture)+'  ·  теперь '+arrows[(Math.round(k.gesture.base*4/Math.PI)+10+side)%8]
   }else if(q.actual===id){
    line='✓ '+titles[id]+(q.index<2?'  ·  держи '+arrows[(Math.round(q.heading*4/Math.PI)+10+(profiles.side?2:0))%8]:
     q.loose&&!q.picked?'  ·  на подбор':'  ·  '+shooting)
   }
  }
  if(!q.started&&q.index<2&&!q.demo)line='Тронься  ·  '+label;
  if(q.demo&&q.actual&&q.index===0&&id==='shoulder'){
   const t=s.age-q.at;
   line=t<.115?'Плечо и шайба в сторону':t<.29?'Толчок и перекладка':'Выход в свободный коридор'
  }
  if(q.wrongSide&&!k.combo)line='Повтори в другую сторону';
  if(q.index===3&&s.p.holder===q.mate)line='Откройся под возврат';
  if(q.returned)line='Возврат  ·  '+shooting;
  if(run)line=(q.index===3?'Выбери пас или проход':titles[id])+(q.started||q.index===3?'':'  ·  '+(side===1?'правый вариант':'левый вариант'));
  ui.write(status,(q.demo?'Показ  ·  ':'')+line);
  status.classList.toggle('below',Rink.camera.project(s.p).sy*v.h/v.optics.H<114)
 }
 // Миниатюра строится из записанных координат, в системе выбранной камеры.
 function trail(q){
  if(q.paths.length<2)return '';
  const tv=profiles.side;
  const coords=(p,i)=>tv?[-p[i+1],p[i]]:[p[i],p[i+1]];
  const pts=q.paths.flatMap(p=>[0,2,4,7].filter(i=>p[i]!=null).map(i=>coords(p,i)));
  const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]),left=Math.min(...x),top=Math.min(...y);
  const w=Math.max(...x)-left,h=Math.max(...y)-top,z=Math.min(298/(w||1),79/(h||1),3);
  const xy=(p,i)=>{const [a,b]=coords(p,i);return [(160+(a-left-w/2)*z).toFixed(1),(50+(b-top-h/2)*z).toFixed(1)].join(',')};
  const line=(i,color,width)=>'<polyline points="'+q.paths.filter(p=>p[i]!=null).map(p=>xy(p,i)).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>';
  return '<svg class="dekeTrack" viewBox="0 0 320 100" role="img" aria-label="Траектории на льду">'+
   '<path d="M160 0V100M0 50H320" stroke="#bfd8e8" stroke-dasharray="4 5"/>'+line(0,'#c94230',3)+line(2,'#087367',2.4)+
   (q.foe?line(7,'#186bb0',2)+(q.jab?line(4,'#68a8dc',1.25):''):'')+'<circle cx="'+xy(q.paths.at(-1),2).replace(',','" cy="')+'" r="3" fill="#06253a"/></svg>'+
   '<div class="dekeLegend"><span>Игрок</span><span>Шайба</span>'+(q.foe?'<span>Защитник</span>':'')+'</div>'
 }
 // Отмечаем обман по смещению соперника и фактическому проходу.
 function response(q){
  const b=q.read?.bite,f=q.foe;
  if(!f)return '';
  const past=q.u.y<f.y-6;
  if(b&&b.shift>3&&past&&(q.u.x-f.x)*b.side< -10)
   return 'Защитник шагнул за ложным движением. Ты прошёл с другой стороны.';
  if(q.jab&&past&&s.p.holder===q.u)return 'Крюк прошёл мимо. Шайба осталась у тебя.';
  if(past&&s.p.holder===q.u)return 'Проход на скорости. Ты сохранил шайбу.';
  return ''
 }
 function result(q){
  const {id,side,run,index:i}=q;
  if(q.duel){
   ui.clearInput();$('pad').hidden=true;
   const move=q.actual?'✓ '+titles[q.actual]:'Без финта';
   const note=q.ok&&response(q)?response(q):q.note;
   const report='<div class="mission">'+note+'</div><p class="reportLine">'+move+'</p>'+trail(q);
   return panel('dekeResult',q.ok?'Защитник пройден':'Синий выиграл дуэль',report,[
    ['Новая дуэль',()=>start('duel',-side,false,null,(q.variant+1)%3),'hot'],['Повторить эпизод',()=>retry(q)],
    ['Школа финтов',()=>menu()],['К тренировкам',exit,'muted']
   ],titles.duel,exit)
  }
  if(!q.demo&&q.ok){progress[id]=true;save()}
  const title=q.demo?'Теперь твой ход':q.ok?'Получилось!':'Ещё попытка';
  let summary='<div class="mission">'+q.note+'</div>'+trail(q),opts=[];
  if(!q.demo&&q.ok&&q.index<2&&response(q))summary='<div class="mission">'+response(q)+'</div>'+trail(q);
  if(!q.demo&&q.index<2&&q.actual===id&&q.ok)summary+='<p class="reportLine">✓ '+titles[id]+'  ·  Зачёт</p>';
  if(!q.demo&&!run&&!q.ok&&Rink.dekes.names[id]){
   if(q.actual===id&&!q.wrongSide)summary+='<p class="reportLine">✓ Игра распознала «'+titles[id]+'».</p>';
   else if(v.touch&&!q.actual)summary+='<p class="reportLine">'+(q.timeout?'Второе движение запоздало. Попробуй быстрее.':
    id==='shoulder'?phoneTip(side):'Сделай оба движения подряд, не отрывая палец.')+'</p>'
  }
  if(q.index===4&&q.gap){
   const a=q.gap;
   const dot=(x,y,r,color)=>'<circle cx="'+(100+x*2)+'" cy="'+(22+2*(y-Rink.G))+'" r="'+r+'" fill="'+color+'"/>';
   summary+='<div class="reportLine">На пятаке · максимальное смещение шайбы в сторону от вратаря</div>'+
    '<svg class="dekeTrack" viewBox="0 0 200 94" role="img" aria-label="Вид сверху. Игрок, шайба и вратарь">'+
    '<path d="M0 22H200M63 22V6H137V22" fill="none" stroke="#c94230" stroke-width="2"/>'+
    dot(a.x,a.y,14,'#186bb0')+dot(a.ux,a.uy,10,'#c94230')+dot(a.px,a.py,4,'#087367')+'</svg>'
  }
  if(q.index===3&&q.returned&&s.stats.complete[0]>1)summary+='<p class="reportLine">Получил обратный пас'+(q.beforePass?' после приёма «'+titles[q.beforePass]+'»':'')+'.</p>';
  if(q.actual&&!q.demo&&q.actual!==id&&q.index!==3)summary+='<p class="reportLine">Получился приём «'+titles[q.actual]+'».</p>';
  if(run){
   run.attempts.push({side,ok:q.ok,goal:!!s.score[0],open:!!q.open,target:!!s.score[0]||!!q.saved?.onTarget,returned:q.returned&&s.stats.complete[0]>1,extra:!!q.actual&&['straight','turn','shot'].includes(id),missed:!!Rink.dekes.names[id]&&(q.actual!==id||q.wrongSide)});
   const n=run.attempts.length,ok=run.attempts.filter(a=>a.ok).length;
   if(n<10)opts.push(['Следующая попытка',()=>next(run),'hot']);
   else{
    const met=i===0?[1,-1].every(r=>run.attempts.filter(a=>a.side===r&&a.ok).length>=4):ok>=[8,7,6,6,0,6][i];
    summary='<div class="mission">'+(i===4?'В створ · '+run.attempts.filter(a=>a.target).length:(met?'Зачёт':'Попробуй ещё раз')+' · '+ok)+' из 10</div>'+
     (i===4?'<p class="reportLine">В открытый сектор · '+run.attempts.filter(a=>a.open&&a.target).length+' / По заданию · '+ok+'</p>':'')+
     '<p class="reportLine">Голы · '+run.attempts.filter(a=>a.goal).length+'  /  Возвраты · '+run.attempts.filter(a=>a.returned).length+
     '<br>Лишние финты · '+run.attempts.filter(a=>a.extra).length+'  /  Не тот приём · '+run.attempts.filter(a=>a.missed).length+'</p>';
    opts.push(['Новая серия',()=>series(i),'hot'])
   }
  }else{
   opts.push([q.demo?'Попробовать самому':'Повторить',()=>start(id,side,false,null,q.variant),'hot']);
   if(!q.demo)opts.push(['Сменить фланг',()=>start(id,-side,false,null,q.variant)]);
   opts.push([q.demo?'Показать ещё раз':'Показать медленно',()=>start(id,side,true)])
  }
  opts.push(['К уроку',()=>lesson(i,side)],['Все уроки',()=>menu(i),'muted']);
  ui.clearInput();$('pad').hidden=true;
  panel('dekeResult',title,summary,opts,titles[id]+(run?'  /  '+run.attempts.length+' из 10':''),()=>lesson(i,side))
 }
 return {marker,menu,back,start,card,lesson,series,retry,pause,hud,result,command,get allowLoose(){return allowLoose}}
})();
