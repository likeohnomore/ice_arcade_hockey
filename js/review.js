// Снимок командных счётчиков и журнала матча только при остановке.
'use strict';
Rink.review=(()=>{
 const {state:s,view:v,ui}=Rink;
 const labels={goal:'Гол',whistle:'Свисток',injury:'Травма',penalty:'Удаление',penaltyShot:'Штрафной бросок',secondSave:'Сейв на добивании',pull:'Пустые ворота'};
 const copy=pair=>pair.slice();
 let back;
 function capture(){
  if(!s.rules||!s.clubs||s.mode!=='match'||s.aiOnly||s.draw?.practice||v.demonstrating||
    s.contactLab||s.benchPractice||s.penaltyPractice||s.lesson||s.ruleDrill)return;
  const r=s.rules,b=r.box;
  const count=reason=>[0,1].map(t=>r.history.filter(q=>q.reason===reason&&q.team===t).length);
  const clock=(time,ot)=>!Number.isFinite(time)||ot&&r.stage!=='cup'?null:Math.max(0,Math.ceil(time*r.clockScale-1e-8));
  const stats=Object.fromEntries(Object.entries(s.stats).filter(([,p])=>Array.isArray(p)).map(([key,p])=>[key,copy(p)]));
  const recent=[];
  for(let i=s.events.length-1;i>=0&&recent.length<24;i--){
   const e=s.events[i];
   if(!Object.hasOwn(labels,e.type)||e.reason==='period')continue;
   recent.push({type:e.type,team:e.team,round:e.round,reason:e.reason,kind:e.kind,attempt:e.attempt,empty:e.empty,
    period:e.period,at:e.time,decision:e.decision,number:e.number,last:e.last,minutes:e.minutes})
  }
  return {version:'07.03a.1',mode:r.stage,finished:s.phase==='end',period:r.period,ot:s.ot,otNumber:r.otNumber,
   clockSeconds:clock(s.time,s.ot),phase:s.phase,strength:Rink.penalties.sizes(),goalies:[0,1].map(t=>!!Rink.bench.goalie(t)),
   clubs:s.clubs.map((c,t)=>({id:c.id,abbr:c.abbr,rating:+c.average.toFixed(1),home:s.uniform?.host===t})),
   settings:{players:s.skaterCount,rules:r.rulesetId,length:r.length,periods:r.periods,
    difficulty:s.difficulty,discipline:r.discipline,reactions:r.reactions,pace:v.playRate,
    autoLines:s.bench?.map(q=>q.auto),autoInjuries:Rink.squad.auto,
    device:v.touch?'touch':v.device,scheme:v.touch?'touch':Rink.bind.scheme,camera:Rink.profiles.side?'side':'end',
    tactics:s.profilesAI?.slice(),quality:Rink.quality.active},
   totals:{...stats,score:copy(s.score),shots:copy(s.shots),saves:copy(s.saves),penalties:copy(b.count),
    minutes:copy(b.minutes),ppGoals:copy(b.pp),offside:count('offside'),icing:count('icing'),
    injuries:[0,1].map(t=>s.medical?.log.filter(q=>q.t===t).length||0),
    tension:[0,1].map(t=>Rink.reactions.tension(t))},
   whistles:r.history.map((q,i)=>({id:i+1,reason:q.reason,team:q.team,number:q.number,kind:q.kind,
    period:q.period,ot:q.ot,clockSeconds:clock(q.time,q.ot),spot:q.index,detail:q.detail})),
   recent,...Rink.matchLog.report(),coverage:'Team totals. Settings at capture. Up to 24 recent incidents since load, newest first. Shots, goals, possession, controlled, fouls and faceoffs cover the match unless tracking.partial.'}
 }
 const share=(a,b)=>b?Math.round(a/b*100)+'%':'—';
 const clockLabel=sec=>Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0');
 const pair=(a,b)=>a+' / '+b;
 function possession(data){
  const p=data.possession;
  const percent=p.percent[0]==null?null:Math.round(p.percent[0]);
  const a=percent==null?'—':percent+'%',b=percent==null?'—':100-percent+'%';
  return '<div class="puckTime"><div><b>'+a+'</b><span>Владение</span><b>'+b+'</b></div>'+
   '<div class="posRail"><i style="width:'+(percent??0)+'%"></i><i style="width:'+(percent==null?0:100-percent)+'%"></i></div>'+
   '<div><b>'+clockLabel(p.teamSeconds[0])+'</b><span>Без контроля · '+clockLabel(p.looseSeconds)+'</span><b>'+clockLabel(p.teamSeconds[1])+'</b></div></div>'
 }
 function personal(data){
  const c=data.controlled,t=data.totals;
  function line(label,k,den){
   const f=n=>n===0?c[k]:(k==='goals'?t.score:t[k])[0]-c[k];
   const value=n=>den?pair(f(n),n===0?c[den]:t[den][0]-c[den]):f(n);
   return '<div class="reviewRow"><b>'+value(0)+'</b><span>'+label+'</span><b>'+(data.tracking.partial?'—':value(1))+'</b></div>'
  }
  return '<div class="who"><b>Под твоим управлением</b><b>Партнёры</b></div>'+
   '<div class="held">С шайбой под твоим управлением <b>'+clockLabel(data.possession.controlledSeconds)+'</b></div>'+
   line('Голы / броски','goals','shots')+line('С ходу','one')+line('Верхом','highShots')+line('Добивания','followShots')+
   line('Точные / все пасы','complete','pass')+line('Отборы / попытки','steals','pokes')+line('Силовые / попытки','hits','checks')+
   line('Выбили корпусом','dislodged')+line('Удаления','penalties')+line('Штрафные минуты','minutes')+
   '<p>Слева собраны действия всех хоккеистов, которыми ты управлял, включая помощь игры. Учитываем, кто начал отбор или силовой, кто отдал пас и кто бросил. Считаем выполненные действия.</p>'
 }
 const names={slap:'Щелчок',wrist:'Кистевой',oneTimer:'С ходу',rebound:'Добивание',carry:'Проход',ownGoal:'Автогол',unlinked:'Без броска'};
 const label=key=>Object.hasOwn(names,key)?names[key]:'Гол';
 function shotMap(data,team){
  const shown=e=>team===-1||team===e.team;
  const shots=data.shots.filter(shown),goals=data.goals.filter(shown);
  // Разворачиваем площадку один раз для всех игровых камер. Свои ворота слева.
  const markers=shots.slice().sort((a,b)=>Number(!!a.goalId)-Number(!!b.goalId)).map(e=>{
   const x=200-e.y,y=42.5+e.x,color=e.team===0?'#006a7a':'#bc401d';
   const tip=data.clubs[e.team].abbr+' · №'+e.number+' · '+label(e.type)+(e.goalId?' · Гол':'');
   return '<g transform="translate('+x+' '+y+')"><title>'+tip+'</title>'+
    (e.goalId?'<circle r="3.6" fill="'+color+'" stroke="#fff" stroke-width=".8"/><path d="M-1.6 0H1.6M0 -1.6V1.6" stroke="white" stroke-width="1.1"/>':
    '<circle r="1.95" stroke="'+color+'" stroke-width=".85" fill="#fff" fill-opacity=".72"/>')+'</g>'
  }).join('');
  const circle=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
  const end='<path stroke="#df8b88" d="M11 5.5V79.5"/><path stroke="#80abdc" fill="#b9ddf4" d="M11 36.5a6 6 0 0 1 0 12Z"/>'+
   '<rect x="7.5" y="39.5" width="3.5" height="6" rx=".8" fill="#fff" stroke="#ae4c4a" stroke-width=".85"/>'+
   '<path stroke="#81afe2" stroke-width="1.15" d="M75 0V85"/><g stroke="#dfa3a1">'+circle(31,20.5,15)+circle(31,64.5,15)+'</g>'+
   '<g fill="#d98787">'+[20.5,64.5].map(y=>circle(31,y,1)+circle(80,y,1)).join('')+'</g>';
  const map='<svg viewBox="-1 -1 202 87" role="img" aria-label="Точки бросков. Твой клуб атакует вправо. Голы отмечены плюсом.">'+
   '<rect width="200" height="85" rx="28" fill="#e6f4fb"/><g fill="none" stroke-width=".52">'+end+
   '<g transform="translate(200 0) scale(-1 1)">'+end+'</g><path stroke="#db8e91" stroke-width="1" d="M100 0V85"/>'+
   '<g stroke="#8eb6da">'+circle(100,42.5,15)+'</g></g><circle cx="100" cy="42.5" r="1.35" fill="#77a6d7"/>'+markers+'</svg>';
  const feed=goals.map(e=>{
   const a=e.shotId&&data.shots[e.shotId-1];
   const when=(e.ot?'ОТ'+(e.ot>1?e.ot:''):e.period+' пер.')+(e.clockSeconds==null?'':' · '+clockLabel(e.clockSeconds));
   const how=[e.penaltyShot?'Штрафной бросок':label(e.type),a?.flight==='high'?'верхом':'',e.deflected?'рикошет':'',
    e.powerPlay?'большинство':'',e.empty?'пустые ворота':''].filter(Boolean).join(' · ');
   return '<li><div class="goalTime">'+when+'</div><div><b>'+data.clubs[e.team].abbr+(e.number?' · №'+e.number:'')+'</b><small>'+how+'</small></div><b>'+e.score.join(' : ')+'</b></li>'
  }).join('');
  const count=key=>shots.filter(q=>q.type===key).length;
  return '<div class="shotDirs"><b>'+data.clubs[0].abbr+' →</b><b>← '+data.clubs[1].abbr+'</b></div>'+map+
   '<div class="mapKey"><span>○ Броски · '+shots.length+'</span><span>⊕ Голы с броска · '+shots.filter(a=>a.goalId).length+'</span></div>'+
   '<div class="shotTypes">'+['wrist','slap','oneTimer','rebound'].map(k=>'<span>'+label(k)+' <b>'+count(k)+'</b></span>').join('')+'</div>'+
   '<h3>Голы · '+goals.length+'</h3>'+(feed?'<ul class="goalList">'+feed+'</ul>':'<div class="mapEmpty">Пока без голов</div>')+
   '<p>Знак «+» стоит в точке броска, который стал голом. Голы без связанного броска есть только в списке. Время на табло отсчитывается до конца периода.</p>'
 }
 function bindReview(data){
  const root=v.$('panel'),tabs=root.querySelectorAll('.reviewSwitch button'),pages=root.querySelectorAll('.reviewPage');
  if(!tabs?.length)return;
  tabs.forEach((b,i)=>b.onclick=()=>{
   tabs.forEach((q,j)=>{q.setAttribute('aria-pressed',String(j===i));pages[j].hidden=j!==i});
   if(i===1&&!root.querySelector('.shotMap svg'))root.querySelector('.shotMap').innerHTML=shotMap(data,-1)
  });
  const filters=root.querySelectorAll('.shotFilters button');
  filters.forEach((b,i)=>b.onclick=()=>{
   filters.forEach((q,j)=>q.setAttribute('aria-pressed',String(i===j)));
   root.querySelector('.shotMap').innerHTML=shotMap(data,i-1)
  })
 }
 function markup(data,full){
  const q=data.settings,t=data.totals;
  function row(name,value){
   return '<div class="reviewRow"><b>'+value(0)+'</b><span>'+name+'</span><b>'+value(1)+'</b></div>'
  }
  const clock=data.clockSeconds,period=data.ot?'ОТ':data.period+' пер.';
  const caption=(data.finished?'Итог':period+(clock==null?'':' · '+Math.floor(clock/60)+':'+String(clock%60).padStart(2,'0')))+
   ' · '+q.players+'×'+q.players+' · '+Rink.official.profiles[q.rules]+' · '+ui.levels[q.difficulty]+' · '+(Object.values(ui.paces).find(p=>p.rate===q.pace)?.name||'Особый темп');
  const recent=data.recent.slice(0,5).map(e=>{
   const stop=e.type==='whistle'?data.whistles[e.decision-1]:null;
   const stamp=stop?.clockSeconds;
   const when=stamp==null?'':(stop.ot?'ОТ':stop.period+' пер.')+' · '+Math.floor(stamp/60)+':'+String(stamp%60).padStart(2,'0')+' · ';
   const label=e.type==='whistle'?Rink.official.reasons[e.reason]||labels.whistle:e.type==='penalty'?Rink.penalties.names[e.kind]||labels.penalty:labels[e.type];
   return '<li><span>'+when+label+'</span><b>'+(data.clubs[e.team]?.abbr||'—')+'</b></li>'
  }).join('');
  return '<section class="reviewBody"><div class="reviewCaption">'+caption+'</div>'+
   '<div class="reviewScore"><b>'+data.clubs[0].abbr+'<small>Твой клуб</small></b><strong>'+t.score.join(' : ')+'</strong><b>'+data.clubs[1].abbr+'<small>Соперник</small></b></div>'+
   (data.tracking.partial?'<p class="partial">Неполный отчёт. Карта, владение и личные действия доступны с момента, когда игра начала вести подробный журнал. Счёт и командные итоги за весь матч.</p>':'')+
   '<div class="reviewSwitch" role="group" aria-label="Раздел разбора"><button aria-pressed="true">Команды</button><button aria-pressed="false">Броски</button><button aria-pressed="false">Моя игра</button>'+(full?'<button aria-pressed="false">Протокол</button>':'')+'</div>'+
   '<div class="reviewPage">'+possession(data)+'<h3>Атака</h3>'+
   row('Броски',i=>t.shots[i])+row('Голы с добиваний / попытки',i=>t.followGoals[i]+' / '+t.followShots[i])+
   row('Сейвы вратаря',i=>t.saves[i])+row('Точность пасов',i=>share(t.complete[i],t.pass[i]))+
   row('Точные / все пасы',i=>t.complete[i]+' / '+t.pass[i])+
   '<h3>Борьба и дисциплина</h3>'+
   row('Вбрасывания выиграны',i=>t.draws[i])+row('Силовые / попытки',i=>t.hits[i]+' / '+t.checks[i])+
   row('Отборы клюшкой',i=>t.steals[i])+row('Удаления',i=>t.penalties[i])+row('Вне игры',i=>t.offside[i])+
   row('Пробросы',i=>t.icing[i])+row('Травмы',i=>t.injuries[i])+row('Смены игроков',i=>t.changes[i])+
   (recent?'<h3>Последние события</h3><ul>'+recent+'</ul>':'')+
   '<p>Проценты владения учитывают время с шайбой у полевых и вратарей. Последние события показаны с момента загрузки.</p></div>'+
   '<div class="reviewPage" hidden><div class="shotFilters" role="group" aria-label="Выбор команды"><button aria-pressed="true">Обе</button><button aria-pressed="false">'+data.clubs[0].abbr+'</button><button aria-pressed="false">'+data.clubs[1].abbr+'</button></div><div class="shotMap"></div></div>'+
   '<div class="reviewPage" hidden>'+personal(data)+'</div>'+(full?'<div class="reviewPage" hidden>'+full+'</div>':'')+
   '<p class="reviewLocal">JSON содержит все разделы. Файл сохраняется на устройстве без отправки данных.</p></section>'
 }
 function save(data){
  const el=document.createElement('a');
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  el.href=url;el.download='Led_07.03a.1_match_'+Date.now()+'.json';
  try{el.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
 }
 function close(){
  if(v.screen!=='review')return;
  const fn=back;back=null;fn();
  v.$('panel').querySelector?.('.matchReview')?.focus()
 }
 function options(returnTo,data=capture(),full=''){
  if(!data)return [];
  return [['Разбор матча',()=>{
   back=returnTo;v.screen='review';
   ui.panels('Разбор матча',markup(data,full),[
    ['Назад',close,'reviewBack'],['Скачать отчёт (.json)',()=>save(data),'reviewExport']
   ],'Лёд  /  Аналитика  /  07.03a.1');
   bindReview(data);
   v.$('panel').querySelector?.('.reviewBack')?.focus({preventScroll:true})
  },'matchReview']]
 }
 return {capture,options,close}
})();
