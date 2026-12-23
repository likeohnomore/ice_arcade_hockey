'use strict';
(()=>{
 const $=id=>document.getElementById(id),L=Lab;
 const key='led.ratings.0501.lab-d',fields=['field','goal','mind'],titles=[L.field,L.goal,L.mind];
 const nums=[91,97],opts=['Крайний','Центр','Защитник'];
 const round=(n,k=0)=>n.toFixed(k).replace('.',',');
 const word=(v,k)=>round(v,k.scale)+(k.unit==='%'?'':' ')+k.unit;
 const start=()=>{
  const pair=[L.blank(),L.blank()];
  pair[0].field[0]=70;pair[1].field[0]=90;
  return {pair,group:0,id:0,seed:17,hard:true,fixed:false,attempt:0,rate:.5,autoPair:true}
 };
 function read(){
  try{
   const q=JSON.parse(localStorage.getItem(key));
   if(q&&Array.isArray(q.pair)&&q.pair.length===2&&Number.isInteger(q.group)&&Number.isInteger(q.id)&&L.modes[q.group]?.[q.id]&&
    typeof q.fixed==='boolean'&&typeof q.hard==='boolean'&&Number.isSafeInteger(q.seed)&&q.seed>=0&&q.seed<10000&&Number.isInteger(q.attempt)&&q.attempt>=0&&q.attempt<40&&[.125,.25,.5,1].includes(q.rate)&&
    q.pair.every(p=>[0,1,2].includes(p.pos)&&[1,-1].includes(p.hand)&&fields.every((name,i)=>Array.isArray(p[name])&&p[name].length===titles[i].length&&p[name].every(n=>Number.isInteger(n)&&n>=1&&n<=99))))return q
  }catch{}
  return start()
 }
 let cfg=read(),now=0,duration=0,playing=false,stamp=0,films,report,raf,queued;
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(cfg))}catch{}};
 const mode=()=>L.modes[cfg.group][cfg.id];
 function testPair(){
  cfg.pair=[L.blank(),L.blank()];
  if(isHand())cfg.pair[1].hand=1;
  else cfg.pair.forEach((v,j)=>v[skill()][cfg.id]=j?90:70);
  cfg.autoPair=true;cfg.attempt=0
 }
 const isRace=()=>!cfg.group&&!cfg.id;
 const isHand=()=>cfg.group===0&&cfg.id===6;
 const body=()=>cfg.group===0&&cfg.id===4;
 const isShot=()=>cfg.group===0&&cfg.id===2;
 const aggression=()=>cfg.group===2&&cfg.id===0;
 const isDecision=()=>cfg.group===2;
 const rush=()=>isDecision()&&(cfg.id===2||cfg.id===3);
 const timing=()=>cfg.group===1&&(cfg.id===0||cfg.id===4);
 const fixed=()=>isShot()&&cfg.fixed;
 const skill=()=>fields[cfg.group];
 const control=(name,attr,selected)=>'<button type="button" '+attr+' aria-pressed="'+selected+'">'+name+'</button>';
 function nav(){
  $('groups').innerHTML=['Полевые','Вратари','Характер'].map((l,i)=>control(l,'data-g="'+i+'"',cfg.group===i)).join('');
  $('modes').className=cfg.group?'':'seven';
  $('modes').innerHTML=L.modes[cfg.group].map((k,i)=>control(k.label,'data-i="'+i+'"',cfg.id===i)).join('');
  $('title').textContent=mode().title;$('option').textContent=isHand()?(cfg.hard?'Левый фланг':'Правый фланг'):mode().extra;
  $('quick').textContent=isHand()?'Левый и правый':'70 и 90';
  $('probe').hidden=!isDecision()&&!isShot();
  $('lockSpeed').hidden=!isShot();$('fixed').checked=cfg.fixed;
  $('decisions').hidden=!isDecision()&&!timing()&&!body();
  if(body())$('option').textContent='Физика соперника · '+(cfg.hard?90:80);
  $('dispersion').hidden=!isShot()&&!isHand();
  const prompts=[
   'У борта можно закрыть проход в центр или рискнуть и пойти в корпус.',
   'Пас отдан. Давить на нового владельца или ударить прежнего?',
   'Бросить самому или отдать на дальнюю штангу?',
   'Рискнуть передачей через центр или сыграть вдоль борта?',
   'После толчка вернуться в центр или броситься за обидчиком?'
  ];
  $('prompt').textContent=isDecision()?prompts[cfg.id]:'Сравнение точности';
  $('hard').checked=cfg.hard;$('speed').value=String(cfg.rate).replace(/^0\./,'.');
  $('help').textContent=mode().help+(cfg.group===2?' Пробная модель выбора. Частота действия не равна его успешности.':'');
  $('explain').textContent=cfg.group===2?'Как ИИ выбирает действие':'Что измеряем';
  $('series').hidden=isRace();$('metric').textContent=mode().what;
  $('single').textContent=isHand()?'Равные навыки':'Только этот навык'
 }
 function row(i,focus){
  const pair=cfg.pair;
  const title=titles[cfg.group][i];
  return '<div class="name">'+title+(focus?'<small>1–99 · база 80</small>':'')+'</div><div class="fields">'+pair.map((p,j)=>{
   const v=p[skill()][i],a=title+' №'+nums[j],b=' data-p="'+j+'" data-k="'+i+'"';
   const input=' min="1" max="99" step="1" value="'+v+'"'+b;
   return '<div class="field '+(j?'b':'a')+'">'+
    (focus?'<button aria-label="Уменьшить '+a+'" data-d="-1"'+b+'>−</button>':'')+
    '<input aria-label="'+a+'" inputmode="numeric" type="number"'+input+'>'+
    (focus?'<button aria-label="Увеличить '+a+'" data-d="1"'+b+'>+</button>':'')+
    '<input type="range" aria-label="'+a+' · шкала"'+input+'></div>'
  }).join('')+'</div>'
 }
 function cards(){
  const keeper=cfg.group===1,behavior=cfg.group===2;
  $('cards').innerHTML=cfg.pair.map((p,j)=>{
   const n=nums[j],a=' data-j="'+j+'"';
   return '<div class="card '+(j?'b':'a')+'"><div class="cardHead"><span class="num">№'+n+'</span><strong id="rate'+j+'"></strong></div>'+
    '<div class="role" id="role'+j+'"></div>'+
    '<select aria-label="Профиль №'+n+'" data-preset'+a+'><option value="-1" disabled>Свой профиль</option>'+
    L.profiles[cfg.group].map(([l],i)=>'<option value="'+i+'">'+l+'</option>').join('')+'</select>'+
    (keeper||behavior?'':'<select aria-label="Позиция №'+n+'" data-pos'+a+'>'+opts.map((t,i)=>'<option value="'+i+'" '+(i===p.pos?'selected':'')+'>'+t+'</option>').join('')+'</select>'+
    '<div class="hand" role="group" aria-label="Хват №'+n+'">'+[-1,1].map((h,i)=>control(i?'Правый':'Левый','data-h="'+h+'"'+a,p.hand===h)).join('')+'</div>')+'</div>'
  }).join('');
  $('focus').innerHTML=isHand()?'<div class="name">Хват клюшки</div><div class="legend">Поменяй хват в карточке и проверь оба фланга.</div>':row(cfg.id,true);
  $('all').innerHTML=titles[cfg.group].map((_,i)=>i===cfg.id?'':row(i,false)).join('');
  $('other').querySelector('summary').textContent=behavior?'Все черты характера':keeper?'Все навыки вратаря':'Все характеристики';
  cardLabels()
 }
 function cardLabels(){
  cfg.pair.forEach((p,j)=>{
   const pos=cfg.group===1?3:p.pos,v=cfg.group===1?p.goal:p.field;
   const index=L.profiles[cfg.group].findIndex(x=>x.slice(1).every((n,i)=>n===p[skill()][i]));
   const score=$('rate'+j);
   score.textContent=cfg.group===2?p.mind[cfg.id]:round(L.grade(v,pos));
   score.className=cfg.group===2?'trait':'';
   score.title=cfg.group===2?titles[2][cfg.id]:'Общий рейтинг по позиции';
   $('role'+j).textContent=cfg.group===2?titles[2][cfg.id]:L.role(v,pos);
   document.querySelector('[data-preset][data-j="'+j+'"]').value=index;
  })
 }
 function numberAux(v,j){
  const {group:g,id:i}=cfg;
  if(g===0){
   if(i===0)return 'Первые 5 м · '+round(v,2)+' с';
   if(i===2||i===6){
    const err=report.rows.reduce((s,r)=>s+Math.abs(r[j].guide.cm),0)/report.rows.length;
    return '<strong>Ошибка · '+round(err,1)+' см</strong><br>Скорость · '+round(v,1)+' км/ч'
   }
   if(i===4){
    const hits=report.rows.map(r=>r[j]),count=f=>hits.filter(f).length;
    const contacts=hits.filter(r=>r.guide.mark);
    const cm=contacts.length?round(contacts.reduce((n,r)=>n+r.guide.mark.cm,0)/contacts.length)+' см':'—';
    return '<div class="breakdown"><span>Выбил шайбу <b>'+count(r=>r.value)+' из '+hits.length+'</b></span>'+
     '<span>Подобрал сам <b>'+count(r=>r.guide.owner==='checker')+'</b></span>'+
     '<span>Сбил с ног <b>'+count(r=>r.guide.kind==='fall')+'</b></span>'+
     '<span>Промахи <b>'+count(r=>!r.guide.impact)+'</b></span></div>'
   }
   if(i===5)return 'До выпада · '+round(v)+' мс';
   if(i===3)return 'Отклонение · '+round(v)+' см'
  }
  if(g===1){
   if(timing()){
    const late=report.rows.filter(row=>!row[j].guide.moved).length;
    return 'Сейвы · '+round(v*100,1)+'%<br>Без смещения · '+late+' из '+report.rows.length
   }
   if(i===5)return 'Отклонение · '+round(v)+' см';
   if(i===1||i===2)return 'Среднее за серию'
  }
  const n=report.rows.reduce((n,r)=>n+r[j].value,0);
  if(aggression()){
   const total=report.rows.length,press=total-n,fouls=Math.round(v*total);
   const poke=report.rows.filter(row=>row[j].guide.stolen).length;
   return '<div class="breakdown"><span>Попытки силового <b>'+n+'</b></span><span>Прессинг <b>'+press+'</b></span>'+
    '<span>Отборы клюшкой <b>'+poke+'</b></span><span class="penalty">Фолы <b>'+fouls+' из '+total+' · '+round(100*fouls/total,1)+'%</b></span></div>'
  }
  if(rush()){
   const received=report.rows.filter(row=>row[j].guide.note==='Пас принят').length;
   const intercepted=report.rows.filter(row=>row[j].guide.note==='Перехват').length;
   const choice=i===2?'Броски':'По борту';
   const all=i===2?n:report.rows.length;
   return '<div class="breakdown"><span>'+choice+' <b>'+(report.rows.length-n)+'</b></span>'+
    '<span>Принято пасов <b>'+received+' из '+all+'</b></span><span>Перехваты <b>'+intercepted+'</b></span></div>'
  }
  if(isDecision())return (i===1?'Поздний силовой':'Погоня')+' · '+(report.rows.length-n)+' из '+report.rows.length;
  return n+' из '+report.rows.length
 }
 function dispersion(){
  const rows=report.rows,rad=rows[0][0].guide.r*100/L.metre;
  // Общая симметричная шкала двух панелей. Разброс по вертикали нужен только для видимости точек.
  const extent=Math.max(100,Math.ceil(Math.max(...rows.flatMap(r=>r.map(z=>Math.abs(z.guide.cm))))/50)*50);
  const x=v=>100+v*94/extent;
  const lane=nums.map((number,j)=>{
   const current=rows[cfg.attempt][j].guide.cm,cx=x(current);
   const dot=([a,b],k)=>'<circle cx="'+x((j?b:a).guide.cm)+'" cy="'+(8+(k*7%11)*2.5)+'" r="2.5" fill="currentColor" opacity=".8"/>';
   const description='№'+number+' · '+round(Math.abs(current),1)+' см '+(Math.abs(current)<.05?'от цели':current<0?'левее':'правее');
   return '<div class="'+(j?'b':'a')+'"><svg viewBox="0 0 200 42" role="img" aria-label="'+description+'">'+
    '<rect x="'+x(-rad)+'" y="0" width="'+(x(rad)-x(-rad))+'" height="42" fill="#ffca5826"/>'+
    '<path d="M100 0V42" stroke="#ffca58" stroke-width="1.5"/>'+
    rows.map(dot).join('')+'<circle cx="'+cx+'" cy="'+(8+(cfg.attempt*7%11)*2.5)+'" r="5" stroke="white" fill="currentColor" stroke-width="1.7"/></svg>'+
    '<div>'+description+'</div></div>'
  });
  $('dispersion').innerHTML='<div class="summary"><b>40 бросков</b><span>±'+extent+' см · попытка '+(cfg.attempt+1)+'</span></div><div class="plots">'+lane.join('')+'</div>'
 }
 function checkResult(g){
  return g.owner==='checker'?'Подобрал сам':g.owner==='loose'?'Шайба свободна':
   g.pickup?'Соперник вернул шайбу':'Соперник сохранил шайбу'
 }
 function decisions(){
  if(body()){
   $('decisions').innerHTML=films.map((r,j)=>{
    const g=r.guide;
    const label=g.kind==='fall'?'Сбил с ног':r.value?'Выбил шайбу':g.kind==='hold'?'Не выбил':r.caption;
    const offset=g.mark?'Смещение · '+round(g.mark.cm)+' см':'Без контакта';
    return '<div class="'+(j?'b':'a')+'"><b>№'+nums[j]+' · '+label+'</b><span>'+checkResult(g)+'</span><span>'+offset+'</span></div>'
   }).join('');
   return
  }
  if(rush()||timing()){
   $('decisions').innerHTML=films.map((r,j)=>{
    const g=r.guide;
    const label=timing()?(g.moved?round(r.value)+' мс':'Без смещения'):r.caption;
    const note=timing()?r.caption:g.note;
    return '<div class="'+(j?'b':'a')+'"><b>№'+nums[j]+' · '+label+'</b><span>'+note+'</span></div>'
   }).join('');
   return
  }
  if(aggression()){
   $('decisions').innerHTML=films.map((r,j)=>{
    const g=r.guide;
    const note=g.foul?g.reason+' · '+g.minutes+' мин':g.stolen?'Выбил шайбу клюшкой':
     !g.choice?'Закрыл путь в центр':!g.hit?'Соперник увернулся':g.hasPuck?'Соперник устоял':'Чисто выбил шайбу';
    return '<div class="'+(j?'b':'a')+'"><b>№'+nums[j]+' · '+(g.choice?'Силовой':'Прессинг')+'</b>'+
     '<span class="'+(g.foul?'penalty':'')+'">'+note+'</span></div>'
   }).join('');
   return
  }
  const messages=cfg.id===1?['Поздний силовой','Сменил цель']:['Ушёл в погоню','Прикрыл центр'];
  const notes=cfg.id===1?['Владелец свободен','Давит на владельца']:['Центр открыт','Сдерживает атаку'];
  $('decisions').innerHTML=films.map((r,j)=>'<div class="'+(j?'b':'a')+'"><b>№'+nums[j]+' · '+messages[r.value]+'</b><span>'+notes[r.value]+'</span></div>').join('')
 }
 function result(){
  const k=mode(),v=report.values,scale=k.unit==='%'?100:Math.max(...v,.0001);
  $('count').textContent=isRace()?'Один старт · 20 м':'40 попыток · серия '+cfg.seed;
  $('numbers').innerHTML=v.map((n,j)=>'<div class="'+(j?'b':'a')+'"><div class="reading"><span class="num">№'+nums[j]+'</span><strong>'+word(n,k)+'</strong></div><div class="track"><i style="width:'+100*n/scale+'%"></i></div><div class="aux">'+numberAux(report.aux[j],j)+'</div></div>').join('');
  // Вычитаем значения с точностью табло, оставляя исходные замеры для CSV.
  const delta=Math.abs(+v[1].toFixed(k.scale)- +v[0].toFixed(k.scale)),unit=k.unit==='%'?' п. п.':' '+k.unit;
  const winner=(v[0]>v[1])!==!!k.lower?0:1;
  let diff=delta.toFixed(k.scale)*1===0?'Одинаковый результат':isRace()?'№'+nums[winner]+' быстрее на '+round(delta,2)+' с':'Разница · '+round(delta,k.scale)+unit;
  if(k.lower&&!isRace())diff+=' · меньше лучше';
  if(isHand()){
   const who=cfg.pair.map((p,j)=>p.hand===(cfg.hard?1:-1)?'№'+nums[j]:'').filter(Boolean);
   diff+=' · '+(who.length?'крюк к центру у '+who.join(' и '):'оба крюка к борту')
  }
  $('foul').hidden=!aggression()||!report.rows.some(row=>row.some(r=>r.guide.foul));
  if(rush())diff=(cfg.id===2?'Разница в выборе паса':'Разница в выборе центра')+' · '+round(delta,1)+' п. п.';
  if(body()){
   const count=Math.abs(report.rows.reduce((n,[a,b])=>n+a.value-b.value,0));
   diff=count?'По выбитым шайбам у №'+nums[winner]+' +'+count+' ('+round(delta,1)+' п. п.)':'Поровну выбитых шайб';
  }
  if(aggression())diff='Разница в выборе силового · '+round(delta,1)+' п. п.';
  if(aggression()&&!delta)diff='Одинаковая доля силовых';
  $('distinct').hidden=!report.rows.some(different);
  $('difference').innerHTML='<b>'+diff+'</b>';
  $('attempt').innerHTML=report.rows.map((v,i)=>'<option value="'+i+'">№'+(i+1)+' · '+v[0].caption+' / '+v[1].caption+'</option>').join('')
 }
 function video(){
  const t=now/duration||0;
  $('time').value=Math.round(t*1000);
  $('clock').textContent=round(now,2)+' / '+round(duration,2)+' с';
  Replay.paint(films,now,cfg.group,cfg.id)
 }
 function pause(){
  playing=false;cancelAnimationFrame(raf);
  $('play').setAttribute('aria-label','Воспроизвести');$('play').querySelector('use').setAttribute('href','#go')
 }
 function frame(st){
  if(!playing)return;
  now=Math.min(duration,now+Math.max(0,st-stamp)*cfg.rate/1000);stamp=st;
  video();if(now>=duration)pause();else raf=requestAnimationFrame(frame)
 }
 function play(){
  pause();if(now>=duration)now=0;stamp=performance.now();playing=true;
  $('play').setAttribute('aria-label','Пауза');$('play').querySelector('use').setAttribute('href','#hold');
  raf=requestAnimationFrame(frame)
 }
 function replay(autoplay=true){
  pause();now=0;
  const e=L.shotList(cfg.seed,cfg.attempt);
  films=cfg.pair.map(p=>L.run(p,cfg.group,cfg.id,cfg.hard,e,true,fixed()));
  duration=Math.max(...films.map(r=>r.time));
  $('attempt').value=cfg.attempt;
  if(isHand()||isShot())dispersion();
  if(isDecision()||timing()||body())decisions();
  video();
  if(autoplay&&!matchMedia('(prefers-reduced-motion: reduce)').matches)play();
  save()
 }
 function update(){
  clearTimeout(queued);pause();
  report=L.compare(cfg.pair,cfg.group,cfg.id,cfg.hard,cfg.seed,40,fixed());
  if(isRace())cfg.attempt=0;
  result();replay()
 }
 function redraw(){nav();cards();update()}
 function choose(g,i){
  if(cfg.group===g&&cfg.id===i)return;
  cfg.group=g;cfg.id=i;cfg.attempt=0;cfg.hard=true;
  if(cfg.autoPair)testPair();
  cfg.rate=isRace()?.5:isDecision()?.25:.125;
  redraw()
 }
 $('groups').onclick=e=>{const b=e.target.closest('[data-g]');if(b)choose(+b.dataset.g,0)};
 $('modes').onclick=e=>{const b=e.target.closest('[data-i]');if(b)choose(cfg.group,+b.dataset.i)};
 $('fixed').onchange=e=>{cfg.fixed=e.target.checked;update()};
 $('hard').onchange=e=>{cfg.hard=e.target.checked;if(isHand()||body())nav();update()};
 $('cards').onchange=e=>{
  const el=e.target,j=+el.dataset.j,p=cfg.pair[j],n=+el.value;
  cfg.autoPair=false;
  if(el.hasAttribute('data-pos'))p.pos=n;
  else if(n>=0){
   p[skill()]=L.profiles[cfg.group][n].slice(1);
   if(!cfg.group&&n)p.pos=n===4?2:n===2?1:0
  }
  cards();update()
 };
 $('cards').onclick=e=>{
  const {h,j}=e.target.dataset;
  if(h){cfg.autoPair=false;cfg.pair[j].hand=+h;cards();update()}
 };
 function adjust(node,v,commit){
  const {p,k}=node.dataset;
  v=Math.max(1,Math.min(99,Math.round(v||1)));
  cfg.autoPair=false;cfg.pair[+p][skill()][+k]=v;
  for(const a of document.querySelectorAll('input[data-p="'+p+'"][data-k="'+k+'"]'))if(a!==node||commit)a.value=v;
  cardLabels();clearTimeout(queued);pause();save();
  if(commit)update();else queued=setTimeout(update,95)
 }
 const areas=[$('all'),$('focus')],narrow=matchMedia('(max-width: 940px)');
 function layout(){
  const anchor=narrow.matches?document.querySelector('.controls'):$('cards');
  anchor.after($('focus'))
 }
 narrow.addEventListener('change',layout);layout();
 areas[0].oninput=areas[1].oninput=e=>{
  const el=e.target;if(el.dataset.k===undefined||!el.value)return;
  adjust(el,+el.value,false)
 };
 areas[0].onchange=areas[1].onchange=e=>{const el=e.target;if(el.dataset.k!==undefined)adjust(el,+el.value,true)};
 areas[0].onclick=areas[1].onclick=e=>{
  const b=e.target;if(!b.dataset.d)return;
  const {p,k,d}=b.dataset;adjust(b,cfg.pair[p][skill()][k]+ +d,true)
 };
 $('reset').onclick=()=>{cfg=start();$('other').open=false;redraw()};
 $('swap').onclick=()=>{cfg.autoPair=false;cfg.pair.reverse();cards();update()};
 $('same').onclick=()=>{cfg.autoPair=false;cfg.pair[1]=JSON.parse(JSON.stringify(cfg.pair[0]));cards();update()};
 $('single').onclick=()=>{
  cfg.autoPair=false;cfg.pair.forEach(p=>{
   const original=p[skill()][cfg.id],hand=p.hand;
   Object.assign(p,L.blank());
   if(isHand())p.hand=hand;else p[skill()][cfg.id]=original
  });cards();update()
 };
 $('time').oninput=e=>{pause();now=duration*(+e.target.value/1000);video()};
 $('play').onclick=()=>playing?pause():play();
 $('restart').onclick=()=>{now=0;video();play()};
 $('speed').onchange=e=>{cfg.rate=+e.target.value;save()};
 $('attempt').onchange=e=>{cfg.attempt=+e.target.value;replay()};
 $('prev').onclick=()=>{cfg.attempt=(cfg.attempt+39)%40;replay()};
 $('next').onclick=()=>{cfg.attempt=(cfg.attempt+1)%40;replay()};
 function nextExample(matches){
  for(let i=1;i<=report.rows.length;i++){
   const j=(cfg.attempt+i)%report.rows.length,r=report.rows[j];
   if(matches(r)){cfg.attempt=j;replay();break}
  }
 };
 function different([a,b]){
  if(body())return a.value!==b.value||a.guide.owner!==b.guide.owner||(a.guide.kind==='fall')!==(b.guide.kind==='fall');
  return a.caption!==b.caption
 }
 $('distinct').onclick=()=>nextExample(different);
 $('foul').onclick=()=>nextExample(r=>r.some(v=>v.guide.foul));
 $('quick').onclick=()=>{testPair();cards();update()};
 $('batch').onclick=()=>{cfg.seed=cfg.seed%9999+1;cfg.attempt=0;update()};
 $('infoBtn').setAttribute('aria-label','Как сравнивать');
 $('infoBtn').onclick=()=>{pause();$('about').showModal()};
 $('done').onclick=()=>$('about').close();
 document.addEventListener('keydown',e=>{
  if($('about').open||e.target.matches('input,select,summary')||e.target.matches('button')&&e.code==='Space')return;
  if(e.code==='Space'){e.preventDefault();$('play').click()}
  else if(['ArrowLeft','ArrowRight'].includes(e.code)){
   e.preventDefault();pause();now=Math.max(0,Math.min(duration,now+(e.code==='ArrowLeft'?-1:1)/60));video()
  }
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 $('download').onclick=$('csv').onclick=()=>{
  const k=mode(),rows=[['Серия','Попытка','Номер','Тест','Условие','Включено','Амплуа','Хват','Рейтинг',...L.field,...L.goal,...L.mind,k.what+' ('+k.unit+')','Эпизод','Равная скорость','Скорость (км/ч)','Смещение от цели (см)','Ошибка по модулю (см)']];
  if(body())rows[0].push('Физика соперника','Контакт (мс)','Сила (усл. ед.)','Смещение за 0,2 с (см)','Сбил с ног','Подбор (мс от старта)','Владение в конце');
  if(rush())rows[0].push('Решение','Результат','Пас принят');
  if(timing())rows[0].push('Успел сместиться','Сейв','До исхода (мс)');
  if(aggression())rows[0].push('Решение','Выбил клюшкой','Фол','Минуты');
  report.rows.forEach((r,i)=>r.forEach((x,j)=>{
   const p=cfg.pair[j],pos=cfg.group===1?3:p.pos,v=pos===3?p.goal:p.field;
   rows.push([cfg.seed,i+1,nums[j],k.title,isHand()?(cfg.hard?'Левый фланг':'Правый фланг'):k.extra,isHand()?'да':cfg.hard?'да':'нет',L.role(v,pos),pos===3?'—':p.hand===1?'правый':'левый',round(L.grade(v,pos),2),...p.field,...p.goal,...p.mind,round(x.value*(k.unit==='%'?100:1),3),x.caption,
    isShot()?(fixed()?'да':'нет'):'',...(isShot()||isHand()?[round(x.secondary,2),round(x.guide.cm,2),round(Math.abs(x.guide.cm),2)]:['','',''])])
   if(body()){
    const g=x.guide;
    rows.at(-1).push(cfg.hard?90:80,g.impact?round(g.impact*1000,1):'',g.impact?x.secondary:'',
     g.mark?round(g.mark.cm,1):'',g.kind==='fall'?'да':'нет',g.pickup?round(g.pickup*1000,1):'',checkResult(g))
   }
   if(rush())rows.at(-1).push(x.caption,x.guide.note,x.guide.receiver?(x.secondary?'да':'нет'):'—');
   if(timing())rows.at(-1).push(x.guide.moved?'да':'нет',x.secondary?'да':'нет',round(x.guide.stop*1000,3));
   if(aggression())rows.at(-1).push(x.guide.choice?'Силовой':'Прессинг',x.guide.stolen?'да':'нет',x.guide.reason||'нет',x.guide.minutes)
  }));
  const file=new Blob(['\uFEFF'+rows.map(row=>row.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='Led_05.01_'+cfg.group+'_'+cfg.id+'_'+cfg.seed+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 };
 new ResizeObserver(()=>{Replay.resize();if(films)video()}).observe($('ice'));
 // Прямая ссылка открывает силовой без сброса сохранённых профилей.
 if(window.location?.hash==='#physics'&&!body()){
  cfg.group=0;cfg.id=4;cfg.attempt=0;cfg.hard=true;cfg.rate=.125;
  if(cfg.autoPair)testPair()
 }
 Replay.resize();redraw()
})();
