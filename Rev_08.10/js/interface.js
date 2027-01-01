'use strict';
// Общие элементы главного меню, паузы, табло и отчёта. Номера сторон
// всегда относятся к управлению, положение в сетке хранится отдельно.
Rink.interface=(()=>{
 const {state:s,view,kitPanel:kit,kits:K,ui}=Rink,{$}=view;
 const clubLine=c=>'<span class="clubLine">'+kit.badge(c,true)+'Твой клуб · '+c.name+'</span>';
 const lines=c=>c.units.map((n,j)=>'<span>'+['АТК','ЗЩ','ВР'][j]+' <b>'+Math.round(n)+'</b></span>').join('');
 function matchup(clubs,pair){
  return clubs.map((c,t)=>{
   const k=pair.sets[t],rating=c.average.toFixed(1).replace('.',',');
   return '<span class="matchTeam" style="--cloth:'+K.hex(k.main)+';--trim:'+K.hex(k.trim)+'">'+
    '<span class="identity">'+kit.role(t)+' · '+K.venue(pair,t)+'</span>'+
    '<span class="apparel">'+kit.shirt(k)+kit.badge(c)+'<span class="rating">'+rating+'</span></span>'+
    '<span class="fullName">'+c.name+'</span><span class="attributes">'+lines(c)+'</span></span>'
  }).join('')
 }
 function home(clubs,pair){Rink.design.home(clubs,pair)}
 function preferredStart(){
  return !$('resumeQuick').hidden?$('resumeQuick'):$('playFive')
 }
 function newMatch(n){
  if(view.screen!=='home')return;
  const cp=Rink.checkpoint,slot=cp.recoverySlot();
  if(!slot.value){ui.startGame('match',false,n);return}
  const leave=()=>{ui.lobby();preferredStart().focus?.({preventScroll:true})};
  const guard=performance.now()+400;
  const start=()=>{
   if(view.screen!=='confirmNew'||performance.now()<guard)return;
   // Re-check the slot before committing, including after switching tabs.
   if(cp.recoverySlot().raw!==slot.raw){leave();return}
   ui.startGame('match',false,n);cp.allowReplacement(slot.raw)
  };
  const recover=()=>{
   if(view.screen!=='confirmNew')return;
   if(cp.recoverySlot().raw!==slot.raw||!cp.resumeBackup())leave()
  };
  view.screen='confirmNew';$('home').hidden=true;
  ui.panels('Начать новый матч?', 'Следующее автосохранение заменит автокопию этого матча.',[
   ['Продолжить матч',recover,'hot keepGame',cp.describe(slot.value)],
   [n===5?'Играть 5×5':'Играть 3×3',start,'dangerB confirmNewGame'],
   ['Отмена',leave,'backA']
  ],'Лёд  /  Быстрый матч');
  $('panel').querySelector?.('.keepGame')?.focus?.({preventScroll:true})
 }
 function resume(){
  const cp=Rink.checkpoint,button=$('resumeQuick'),saved=cp.read(),auto=cp.interrupted(),v=auto||saved;
  button.hidden=!v;
  button.onclick=v?()=>{
   if(view.screen!=='home')return;
   const current=cp.read(),copy=cp.interrupted();
   if(current&&copy){
    view.screen='resumeChoice';$('home').hidden=true;
    const start=useCopy=>{
     if(view.screen!=='resumeChoice')return;
     if(useCopy){if(!cp.resumeBackup())ui.lobby();return}
     const fresh=cp.read();if(fresh)cp.restore(fresh);else ui.lobby()
    };
    ui.panels('Продолжить матч','Начнём с вбрасывания. Счёт, время и удаления сохранятся.',[
     ['Автокопия',()=>start(true),'hot autoResume',cp.describe(copy)],
     ['Ручное сохранение',()=>start(false),'manualResume',cp.describe(current)],
     ['Назад',ui.lobby,'backA']
    ],'Лёд  /  Быстрый матч');
    $('panel').querySelector?.('.autoResume')?.focus?.({preventScroll:true})
   }else if(copy){if(!cp.resumeBackup())resume()}
   else if(current)cp.restore(current);else resume()
  }:null;
  if(v){
   const clubs=v?.clubs&&Rink.rosters.pair(v.clubs);
   const desc=clubs?clubs[0].abbr+' '+v.score.join(' : ')+' '+clubs[1].abbr:v.score.join(' : ');
   button.innerHTML='<span>Продолжить матч</span><b>'+(auto&&saved?'Авто + вручную':v.n+'×'+v.n+' · '+desc+' · '+(v.ot?'ОТ':v.period+' пер.'))+' ›</b>';
   button.title=auto&&saved?'Автокопия и ручное сохранение':cp.describe(v)
  }
 }
 const heatName=t=>s.clubs?kit.role(t)+' · '+s.clubs[t].name:t?'Синие':'Красные';
 function count(){return s.lines.map(l=>l.all.length).join('×')}
 function hud(){
  const lab=s.contactLab,show=!!(s.clubs&&s.rules&&!s.benchPractice||lab);
  const el=$('hud');
  el.classList.toggle('gameScore',show);
  if(!show){
   el.classList.remove('puckTop');el.classList.remove('puckNear');return
  }
  const period=s.ot?'ОТ'+(s.rules.otNumber>1?' '+s.rules.otNumber:''):s.rules.period+' пер.';
  const detail=s.penaltyShot?'БУЛЛИТ':count();
  ui.write($('numbers'),period+' · '+detail);
  for(let t=0;t<2;t++){
   const k=$('heat'+t),v=Rink.reactions.tension(t),label=heatName(t);
   if(k.dataset.club!==label){
    k.dataset.club=label;k.setAttribute('aria-label','Напряжение · '+label)
   }
   if(k.dataset.value!==String(v)){
    k.dataset.value=String(v);k.dataset.zone=v>=75?'hot':v>=40?'warm':'calm';
    k.setAttribute('aria-valuenow',String(v));k.style.setProperty('--level',v+'%');
    ui.write($('temp'+t),String(v))
   }
  }
 }
 function avoidPuck(){
  const live=s.phase==='live'&&s.mode==='match'&&s.clubs;
  let cover=false,near=false;
  if(live){
   const pt=Rink.camera.displayedPoint(s.p,(Rink.motion.at(s.p).z||0)/Rink.geo.FT),f=view.optics;
   const distance=Math.abs(pt.sx-f.W/2)*view.w/f.W,y=pt.sy*view.h/f.H;
   cover=y<70&&distance<Math.min(190,view.w*.4);
   near=y<113&&distance<Math.min(215,view.w*.47)
  }
  $('hud').classList.toggle('puckTop',cover);
  $('hud').classList.toggle('puckNear',near)
 }
 const player=(t,n)=>{
  const c=s.clubs[t],m=c.byNo.get(n)??Rink.squad.pool(c).get(n);
  return '№'+n+(m?' '+m.name:'')
 };
 function heatReport(){
  const r=s.reactions;
  const details=s.clubs.map((c,t)=>{
   const v=Rink.reactions.tension(t),q=r.changes[t],p=Rink.reactions.peak(t);
   const kind=q?.kind==='clean'?'Чистый силовой':Rink.reactions.causes[q?.kind];
   const event=q?'<b>'+kind+' '+(q.delta>0?'+':'')+q.delta+'</b><br>'+player(1-t,q.target)+' → '+player(t,q.victim):
    p?Rink.reactions.causes[p.kind]+' · '+player(1-t,p.target)+' → '+player(t,p.victim):'Без грубых контактов';
   const leader=p&&q&&(q.target!==p.target||q.victim!==p.victim)?'<br>Максимум у №'+p.victim+' против №'+p.target:'';
   const color=v>=75?'#ff7755':v>=40?'#ffce61':'#65dfcd';
   return '<div class="teamHeat" style="--spark:'+color+'"><div>'+kit.badge(c,true)+'<b>'+c.name+'</b><strong>'+v+'<small> / 100</small></strong></div>'+
    '<span class="heatTrack" style="--level:'+v+'%"><span></span></span>'+
    '<p>'+event+leader+'</p></div>'
  });
  return '<div class="temperature"><div class="tensionTitle">Напряжение <span>Ответы ИИ · '+(s.rules.reactions?s.stats.responses.join(' — '):'выкл.')+'</span></div>'+
   '<div class="heatTeams">'+details.join('')+'</div><small>Шкала показывает максимум у одного игрока. Напряжение растёт от грубости соперника и спадает по ходу игры.</small></div>'
 }
 function stats(rows){
  return '<div class="splitStats">'+rows.map(([name,values])=>{
   const sum=values[0]+values[1],pct=sum?Math.round(values[0]*100/sum):50;
   return '<div class="statRow"><b>'+values[0]+'</b><span>'+name+'</span><b>'+values[1]+'</b>'+
    '<i style="--share:'+pct+'%;opacity:'+(sum?1:.18)+'"></i></div>'
  }).join('')+'</div>'
 }
 const totals=()=>[['Броски',s.shots],['Отборы клюшкой',s.stats.steals],['Силовые',s.stats.hits],['Прижимы у борта',s.stats.pins]];
 function summary(){
  if(!s.clubs||!s.uniform)return '';
  const score=s.score,clubs=s.clubs;
  return '<div class="kitSummary scoreboard">'+clubs.map((c,t)=>{
   const k=s.uniform.sets[t];
   return '<div style="--cloth:'+K.hex(k.main)+'">'+kit.badge(c)+'<span>'+c.name+'<small>'+kit.role(t)+' · '+K.venue(s.uniform,t)+'</small></span></div>'
  }).join('<b>'+score.join(' : ')+'</b>')+'</div>'
 }
 function pause(){
  const seconds=Rink.rulePanel.clock(),clock=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  return summary()+'<div class="gameFacts">'+(s.penaltyShot?'Штрафной бросок':'Матч '+count())+' · '+(s.ot?'ОТ':s.rules.period+'-й период')+' · '+(s.ot&&s.rules.stage!=='cup'?'До гола':clock)+'</div>'+stats(totals())
 }
 // При переходе между рядами сохраняем ближайшую колонку. Работает и
 // после поворота экрана, когда число кнопок в ряду меняется.
 function navigate(buttons,from,dx,dy){
  if(!buttons.length)return;
  if(!buttons.includes(from))return buttons.includes(preferredStart())?preferredStart():buttons[0];
  const rects=buttons.map(Rink.chromeUI.point);
  const a=rects[buttons.indexOf(from)];
  const same=p=>Math.abs(p.y-a.y)<10;
  if(dx){
   const row=rects.filter(same).sort((a,b)=>a.x-b.x);
   return row[(row.indexOf(a)+dx+row.length)%row.length].b
  }
  const pick=rects.filter(p=>!same(p)&&(p.y-a.y)*dy>0);
  const candidates=pick.length?pick:rects;
  const y=candidates.slice().sort((p,q)=>(p.y-q.y)*dy)[0].y;
  return candidates.filter(p=>Math.abs(p.y-y)<10).sort((p,q)=>Math.abs(p.x-a.x)-Math.abs(q.x-a.x))[0].b
 }
 return {home,resume,newMatch,preferredStart,hud,avoidPuck,heatReport,clubLine,lines,stats,summary,pause,navigate}
})();
