// Диагностика по запросу. Пока идёт игра, сборщик не выполняется.
// Командные счётчики берём у движка, журнал ограничен его текущим буфером.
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
  return {version:'05.07',mode:r.stage,finished:s.phase==='end',period:r.period,ot:s.ot,otNumber:r.otNumber,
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
   recent,coverage:'Team totals. Settings at capture. Up to 24 recent incidents from this session, newest first. Prior saves retain whistle reasons and teams only.'}
 }
 const share=(a,b)=>b?Math.round(a/b*100)+'%':'—';
 function markup(data){
  const q=data.settings,t=data.totals;
  function row(name,value){
   return '<div class="reviewRow"><b>'+value(0)+'</b><span>'+name+'</span><b>'+value(1)+'</b></div>'
  }
  const clock=data.clockSeconds,period=data.ot?'ОТ':data.period+' пер.';
  const caption=(data.finished?'Итог':period+(clock==null?'':' · '+Math.floor(clock/60)+':'+String(clock%60).padStart(2,'0')))+
   ' · '+q.players+'×'+q.players+' · '+Rink.official.profiles[q.rules]+' · '+ui.levels[q.difficulty]+' · '+String(q.pace).replace('.',',')+'×';
  const recent=data.recent.slice(0,5).map(e=>{
   const stop=e.type==='whistle'?data.whistles[e.decision-1]:null;
   const stamp=stop?.clockSeconds;
   const when=stamp==null?'':(stop.ot?'ОТ':stop.period+' пер.')+' · '+Math.floor(stamp/60)+':'+String(stamp%60).padStart(2,'0')+' · ';
   const label=e.type==='whistle'?Rink.official.reasons[e.reason]||labels.whistle:e.type==='penalty'?Rink.penalties.names[e.kind]||labels.penalty:labels[e.type];
   return '<li><span>'+when+label+'</span><b>'+(data.clubs[e.team]?.abbr||'—')+'</b></li>'
  }).join('');
  return '<section class="reviewBody"><div class="reviewCaption">'+caption+'</div>'+
   '<div class="reviewScore"><b>'+data.clubs[0].abbr+'<small>Твой клуб</small></b><strong>'+t.score.join(' : ')+'</strong><b>'+data.clubs[1].abbr+'<small>Соперник</small></b></div>'+
   '<h3>Атака</h3>'+
   row('Броски',i=>t.shots[i])+row('Голы с добиваний / попытки',i=>t.followGoals[i]+' / '+t.followShots[i])+
   row('Сейвы вратаря',i=>t.saves[i])+row('Точность пасов',i=>share(t.complete[i],t.pass[i]))+
   row('Точные / все пасы',i=>t.complete[i]+' / '+t.pass[i])+
   '<h3>Борьба и дисциплина</h3>'+
   row('Вбрасывания выиграны',i=>t.draws[i])+row('Силовые / попытки',i=>t.hits[i]+' / '+t.checks[i])+
   row('Отборы клюшкой',i=>t.steals[i])+row('Удаления',i=>t.penalties[i])+row('Вне игры',i=>t.offside[i])+
   row('Пробросы',i=>t.icing[i])+row('Травмы',i=>t.injuries[i])+row('Смены игроков',i=>t.changes[i])+
   (recent?'<h3>Последние события</h3><ul>'+recent+'</ul>':'')+
   '<p>По матчу показаны общие итоги. События — с последней загрузки, настройки — на момент разбора. Отчёт сохраняется на устройстве без отправки данных.</p></section>'
 }
 function save(data){
  const el=document.createElement('a');
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  el.href=url;el.download='Led_05.07_match_'+Date.now()+'.json';
  try{el.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
 }
 function close(){
  if(v.screen!=='review')return;
  const fn=back;back=null;fn();
  v.$('panel').querySelector?.('.matchReview')?.focus()
 }
 function options(returnTo,data=capture()){
  if(!data)return [];
  return [['Разбор матча',()=>{
   back=returnTo;v.screen='review';
   ui.panels('Разбор матча',markup(data),[
    ['Назад',close,'reviewBack'],['Скачать JSON',()=>save(data),'hot reviewExport']
   ],'Лёд  /  Команды  /  05.07');
   v.$('panel').querySelector?.('.reviewBack')?.focus({preventScroll:true})
  },'matchReview']]
 }
 return {capture,options,close}
})();
