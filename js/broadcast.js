// Эфир останавливает игровой цикл на границе кадра. Аналитика и судья не получают событий от сцен.
'use strict';
Rink.broadcast=(()=>{
 const {view:v,state:s,kits,crests,post,ui,tape}=Rink,{$}=v;
 const root=$('onAir'),canvas=$('airStage'),skipB=$('airSkip'),resumeB=$('airResume');
 const names={arcade:'Аркадная',standard:'Стандартная',tv:'Телевизионная'},key='led.broadcast.v1';
 let mode='tv',show=null,opening,previousSave=-1,match,previewNumber=0;
 try{const id=Rink.storage.getItem(key);if(Object.hasOwn(names,id))mode=id}catch{}
 function set(id){
  if(!Object.hasOwn(names,id))return false;
  const was=tape.enabled;mode=id;
  if(was!==tape.enabled)tape.reset();
  try{Rink.storage.setItem(key,id);return true}catch{return false}
 }
 function enabled(){
  return mode!=='arcade'&&!v.reduce&&!Rink.main.perf&&!Rink.main.deviceTest&&post.enabled()&&!s.medical?.choice
 }
 function intro(){
  if(opening===s.events||s.draw?.reason!=='start'||s.serial!==1)return false;
  opening=s.events;
  if(mode!=='tv'||!enabled())return false;
  return begin('intro',4.6,s.uniform?.host??0)
 }
 function stop(){
  const q=post.shot;
  if(!q||q.aired||q.age<.12||s.medical?.choice||Rink.main.perf||!post.enabled())return;
  const reason=q.kind==='whistle'&&s.rules.last?.reason;
  if(mode==='arcade'){
   if(q.age>.34&&(q.done||q.kind==='goal'||reason==='period'||reason==='cover'))post.skip();
   return
  }
  if(!enabled())return;
  const full=mode==='tv';
  if(q.kind==='goal'){
   if(q.age<.43||s.stageTime<=.085||tape.clip?.played)return;
   begin('goal',full?2.45:1.28,q.winner,q)
  }else if(q.done){
   if(q.age<.46)return;
   begin(q.cupFinal?'cup':'win',q.cupFinal?5.4:full?2.55:1.55,q.winner,q)
  }else if(full&&reason==='period'&&q.age>.60){
   begin('show',5.6,s.uniform?.host??0,q)
  }else if(full&&reason==='cover'&&q.age>.36){
   if(match!==s.events){match=s.events;previousSave=-1}
   const team=s.rules.last.team;
   // Один крупный план за период. Прижатие после розыгрыша без броска не объявляем сейвом.
   const period=s.rules.period+(s.ot?s.rules.otNumber:0);
   if(previousSave===period||s.p.frozen?.t!==team||!s.p.frozen.coveredShot)return;
   previousSave=period;begin('save',1.45,team,q)
  }
 }
 function preview(){
  const pair=s.aiOnly||!s.clubs?Rink.rosterPanel.selected():s.clubs;
  return begin('show',5.6,s.uniform?.host??0,null,true,pair)
 }
 const player=m=>({number:m.number,name:m.card?.name||'',keeper:!!m.keeper,defense:m.card?m.card.pos===2:m.i>=3});
 function begin(kind,length,team,q=null,preview=false,clubs=s.clubs){
  if(show)return false;
  if(q)q.aired=true;
  const kit=clubs===s.clubs?s.uniform:kits.resolve(clubs);
  const crowd=Rink.crowd.choice==='scenes'?(v.reduce?'static':'dynamic'):Rink.crowd.mode();
  const teams=[0,1].map(t=>{
   const k=kit?.sets[t]||kits.get(Rink.rosters.clubs[t]);
   const list=[...s.keepers,...s.men].filter(m=>m.t===t).map(player);
   const name=clubs?.[t]?.name||(t?'Синие':'Красные'),abbr=clubs?.[t]?.abbr||(t?'СИН':'КРА');
   return {name,abbr,k,list,badge:clubs?crests.badge(k):'',cards:clubs?.[t]?.cards||[]}
  });
  const a=teams[team],top=kind==='goal'&&s.scorer?.t===team?player(s.scorer):null;
  const save=a.list.find(m=>m.keeper);
  const performer=top||(kind==='save'&&save);
  const title=performer?'№'+performer.number+'  '+(performer.name||a.name):a.name;
  const stage=s.ot?'ОТ '+(s.rules?.otNumber||1):(s.rules?.period||1)+' ПЕРИОД';
  const intro=kind==='intro';
  const breakLabel=s.ot||s.rules?.period===s.rules?.periods?'ПЕРЕД ОТ':s.rules.period+'-Й ПЕРЕРЫВ';
  const labels={goal:s.ot?'Победный гол':s.p.putBack?'Гол с добивания':'Гол!',save:'Вратарь прижал шайбу',win:'Победа',cup:'Кубок завоёван',intro:'Стартовый состав',show:'Группа поддержки'};
  const previous=document.activeElement,hidden=[$('hud'),$('pad'),$('shade'),$('home')].map(e=>[e,e.hidden]);
  const scene=show={kind,team,teams,top,length,crowd,elapsed:0,drawAt:0,period:preview?1+previewNumber++%2:(s.rules?.period||1)+(s.ot?s.rules.otNumber:0),
   preview,q,hidden,previous,events:s.events,paused:false};
  for(const [el]of hidden)el.hidden=true;
  ui.clearInput();Rink.motion.reset();
  root.hidden=false;root.dataset.kind=kind;
  $('airLines').hidden=!intro;
  $('airPeriod').textContent=preview?'АРЕНА':intro?s.skaterCount+' × '+s.skaterCount:kind==='show'?breakLabel:kind==='cup'?'ФИНАЛ':kind==='win'?'ИТОГ':stage;
  $('airLabel').textContent=labels[kind].toUpperCase();
  $('airCrest').innerHTML=a.badge;$('airTitle').textContent=title;
  $('airScore').textContent=preview?'':intro?teams[1-team].abbr:teams[0].abbr+'  '+s.score.join('∶')+'  '+teams[1].abbr;
  if(intro){
   $('airLines').innerHTML=teams.map(t=>'<div><header>'+t.badge+'<b>'+t.name+'</b></header>'+
    t.list.map(m=>'<div><i>'+(m.keeper?'В':m.defense?'З':'Н')+'</i><strong>'+m.number+'</strong><span>'+m.name+'</span></div>').join('')+'</div>').join('');
   $('airCrest').innerHTML='';$('airTitle').textContent=teams.map(t=>t.abbr).join('   /   ');
   $('airScore').textContent=s.rules.stage==='cup'?'КУБОК':'МАТЧ'
  }
  scene.action=preview?'Назад':q?.done?'К итогам':kind==='goal'&&tape.pending?'К повтору':'Пропустить';
  resumeB.hidden=true;
  frame(0);return true
 }
 function frame(elapsed){
  const a=show;if(!a)return;
  if(!a.preview&&(s.events!==a.events||a.q&&post.shot!==a.q)){close(false);return}
  if(!a.paused)a.elapsed+=elapsed;
  if(a.kind==='intro')$('airLines').style.opacity=Rink.clamp((a.elapsed-1.1)*3,0,1);
  if(a.elapsed>=a.length){close();return}
  if(a.device!==v.device){
   a.device=v.device;
   skipB.textContent=(v.touch?'':v.device==='pad'?Rink.bind.label(0,'pad')+'  ·  ':'Пробел  ·  ')+a.action
  }
  if(a.width===v.w&&a.height===v.h&&(a.paused||a.elapsed<a.drawAt))return;
  a.width=v.w;a.height=v.h;a.drawAt=a.elapsed+1/(Rink.quality.economy?30:60)-.001;
  $('airProgress').style.transform='scaleX('+a.elapsed/a.length+')';
  Rink.showArt.paint(canvas,a)
 }
 function close(advance=true){
  const a=show;if(!a)return;
  show=null;root.hidden=true;
  $('airLines').innerHTML='';canvas.width=canvas.height=1;
  for(const [el,h]of a.hidden)el.hidden=h;
  ui.clearInput();Rink.pad.resetMenu?.();v.redraw=true;
  if(a.preview){a.previous?.focus?.({preventScroll:true});return}
  if(!advance)return;
  if(a.q&&post.shot===a.q){
   post.skip();
   if(a.kind==='goal'&&tape.pending&&Rink.replay.open())return
  }
  if(v.screen==='play'){
   $('pad').hidden=!v.touch||v.demonstrating||post.active;
   ui.showHUD();Rink.camera.render()
  }
 }
 function suspend(){
  if(!show)return;
  show.paused=true;resumeB.hidden=false
 }
 function resume(){if(show){show.paused=false;resumeB.hidden=true}}
 function skip(){if(show?.paused)resume();else close()}
 skipB.onclick=()=>close();resumeB.onclick=resume;
 return {intro,enabled,stop,preview,set,frame,suspend,skip,names,get active(){return !!show},get kind(){return show?.kind},get mode(){return mode}}
})();
