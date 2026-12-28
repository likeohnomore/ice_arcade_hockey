// Матч на время трансляции не тикает. Модели выхода и номера живут отдельно от состава.
'use strict';
Rink.broadcast=(()=>{
 const {view:v,state:s,kits,crests,post,ui,tape,iceShow:ice,camera}=Rink,{$}=v;
 const root=$('onAir'),foot=root.querySelector('.airFoot'),skipB=$('airSkip'),resumeB=$('airResume'),wipe=$('rpWipe');
 const names={arcade:'Аркадная',standard:'Стандартная',tv:'Телевизионная'};
 const key='led.broadcast.v1',lightKey='led.showLights.v1',danceKey='led.dance.v1';
 let mode='tv',show=null,lights=!v.reduce,dance=true;
 try{
  const id=Rink.storage.getItem(key);if(Object.hasOwn(names,id))mode=id;
  const light=Rink.storage.getItem(lightKey);if(light!==null)lights=light==='on';
  dance=Rink.storage.getItem(danceKey)!=='off'
 }catch{}
 function persist(k,value){try{Rink.storage.setItem(k,value);return true}catch{return false}}
 function setLights(on){lights=!!on;return persist(lightKey,lights?'on':'off')}
 function setDance(on){dance=!!on;return persist(danceKey,dance?'on':'off')}
 function set(id){
  if(!Object.hasOwn(names,id))return false;
  const was=tape.enabled;mode=id;
  if(was!==tape.enabled)tape.reset();
  return persist(key,id)
 }
 function enabled(){
  return mode!=='arcade'&&!v.reduce&&!Rink.main.perf&&!Rink.main.deviceTest&&post.enabled()&&!s.medical?.choice
 }
 function danceLength(){
  const r=s.rules,h=s.uniform?.host??0;
  if(!enabled()||mode!=='tv'||!dance||r.showUsed||s.ot||r.period>=r.periods||
    s.score[1-h]-s.score[h]>=3)return 0;
  return ({2:6,3:6,5:9,10:14,20:24})[r.length]||0
 }
 function dismiss(){
  if(post.shot?.kind==='whistle'&&s.rules.last?.reason==='period'&&danceLength())s.rules.showUsed=true
 }
 function stop(){
  const q=post.shot;
  if(!q||q.aired||q.age<.12||s.medical?.choice||Rink.main.perf||!post.enabled())return;
  const reason=q.kind==='whistle'&&s.rules.last?.reason;
  if(mode==='arcade'){
   if(q.age>.34&&(q.done||q.kind==='goal'||reason==='period'||reason==='cover'))post.skip();
   return
  }
  if(reason==='period'&&!q.done&&q.age>.60&&enabled()){
   const length=danceLength();
   begin(false,0,q,length||2.45,length?'show':'stats')
  }
 }
 function preview(size=0){return begin(true,size,null,24,size?'entrance':'show')}
 function entrance(size){
  if(mode!=='tv'||!enabled()||s.rules.stage!=='cup'||s.phase!=='ready'||s.draw?.reason==='load')return false;
  return begin(false,size,null,0,'entrance')
 }
 function card(a){
  const {clubs,team,uniform,size,preview}=a;
  const cap=$('airPeriod'),label=$('airLabel'),centre=$('airScore'),shots=$('airShots');
  root.classList.remove('day');root.dataset.scene=size===2?'final':a.kind;
  $('airCrest').innerHTML=crests.badge(uniform.sets[0]);
  $('airBadge').innerHTML=crests.badge(uniform.sets[1]);
  $('airTitle').textContent=clubs[0].name;$('airRival').textContent=clubs[1].name;
  shots.textContent='';
  if(size){
   cap.textContent=size===2?'ФИНАЛ КУБКА':Rink.cup.title(size).toUpperCase();
   $('airStage').textContent=cap.textContent;
   label.textContent=size===2?'МАТЧ ЗА ТРОФЕЙ':'КУБОК  /  ПЛЕЙ-ОФ';
   centre.textContent='VS';a.next='В МАТЧ'
  }else if(preview){
   cap.textContent='ГРУППА ПОДДЕРЖКИ';label.textContent='ЛЕДОВОЕ ШОУ';
   $('airCrest').innerHTML=crests.badge(ice.uniform);$('airTitle').textContent=clubs[team].name;
   $('airBadge').innerHTML='';$('airRival').textContent='';centre.textContent=''
  }else{
   const r=s.rules,ot=s.ot||r.period===r.periods;
   a.next=ot?'ОВЕРТАЙМ':(r.period+1)+'-Й ПЕРИОД';
   cap.textContent=ot?(s.ot?(r.otNumber+1)+'-Й ОВЕРТАЙМ':'ОВЕРТАЙМ'):r.period+'-Й ПЕРЕРЫВ';
   label.textContent=ot?'ДО ПЕРВОЙ ШАЙБЫ':'ДАЛЕЕ  /  '+a.next;
   centre.textContent=s.score.join(' : ');shots.textContent=s.shots[0]+'  БРОСКИ  '+s.shots[1]
  }
 }
 function begin(preview,size,q,duration,kind){
  if(show||Rink.replay.active||Rink.replay.transitioning||size&&!Rink.cup.title(size))return false;
  const menu=preview&&(s.aiOnly||!s.clubs);
  const clubs=menu?Rink.rosterPanel.selected():s.clubs||Rink.rosterPanel.selected();
  const uniform=(!menu&&s.uniform)||kits.resolve(clubs),team=uniform.host;
  const entry=size?Rink.cupEntrance.create(size,clubs,uniform,!preview):null;
  if(kind==='show'){
   const k=ice.uniform=kits.get(clubs[team]);
   ice.palette=[k.trim,0xffcf53,0xfffae7,k.trim,k.paper,0xf5a534,0xffdf77,k.main];
   const accent=kits.mix(k.main,k.trim,.2);
   ice.accent=[accent>>16,accent>>8&255,accent&255].join(',');
   if(q)s.rules.showUsed=true
  }
  const previous=document.activeElement,hidden=[$('hud'),$('pad'),$('shade'),$('home')].map(e=>[e,e.hidden]);
  if(q)q.aired=true;
  show={team,clubs,uniform,size,kind,entry,duration:entry?.duration??duration,
   elapsed:0,drawAt:0,preview,q,hidden,previous,events:s.events,paused:false};
  for(const [el]of hidden)el.hidden=true;
  ui.clearInput();Rink.motion.reset();
  root.hidden=false;resumeB.hidden=true;skipB.focus({preventScroll:true});
  card(show);frame(0);return true
 }
 function transition(a){
  const end=a.duration-a.elapsed,into=a.q&&a.kind==='show'&&a.elapsed<.52;
  if(a.preview||!into&&end>.52){wipe.hidden=true;return}
  wipe.hidden=false;$('rpStampText').textContent=into?'ПЕРЕРЫВ':a.next;
  Rink.replay.wipeAt(into?a.elapsed/.52:1-end/.52,!into)
 }
 function frame(elapsed){
  const a=show;if(!a)return;
  if(!a.preview&&(s.events!==a.events||!a.returned&&a.q&&post.shot!==a.q)){close(false);return}
  if(!a.paused)a.elapsed+=elapsed;
  if(a.elapsed>=a.duration){close();return}
  if(a.device!==v.device||a.touch!==v.touch||a.width!==v.w||a.height!==v.h){
   a.device=v.device;a.touch=v.touch;a.width=v.w;a.height=v.h;
   const crowd=Rink.crowd.choice==='scenes'?(v.reduce?'static':'dynamic'):Rink.crowd.mode();
   a.lens={...camera.centerLens(),replay:true,iceShow:true,entrance:a.entry,crowd,mask:false,cheering:a.team,markerMode:'off'};
   if(a.entry){
    // Сохраняем профиль. Сдвигаем только оптический центр, если титр закрывает коньки.
    const f=a.lens,bottom=foot.offsetTop*f.H/v.h;
    const depth=f.sideCam?8:23;
    const edge=depth*f.Y*f.k/(1-depth*f.Z*f.invD);
    f.cy=Math.min(f.cy,bottom-edge-12);
    f.cy=Math.max(f.H*.31,f.cy)
   }
   skipB.textContent=(v.touch?'':v.device==='pad'?Rink.bind.label(0,'pad')+'  ·  ':'Пробел  ·  ')+(a.preview?'Назад':'Пропустить')
  }else if(a.paused||a.elapsed<a.drawAt)return;
  a.drawAt=a.elapsed+1/(Rink.quality.economy?30:60)-.001;
  const time=a.elapsed,end=a.duration-time;
  transition(a);
  $('airProgress').style.transform='scaleX('+time/a.duration+')';
  const start=a.q&&a.kind==='show'?.26:0;
  const visible=ice.ramp(start,start+.32,time)*ice.ramp(.26,.55,end);
  foot.style.opacity=visible;foot.style.transform='translateY('+((1-visible)*15)+'px)';
  if(!a.preview&&end<=.26){
   if(!a.returned){a.returned=true;if(a.q&&post.shot===a.q)post.skip()}
   camera.render();return
  }
  if(a.kind==='stats'||time<start){
   // Продолжают катиться только копии после свистка.
   const h=Math.min(.09,time-(a.last??0));a.last=time;
   for(let left=h;left>0;left-=Rink.dt)post.advance(Math.min(left,Rink.dt));
   camera.render();return
  }
  const f=a.lens,b=time*2+(({6:8,9:7,14:10})[a.duration]||0);
  f.age=time;f.beat=b;f.pulse=.5+.5*Math.cos(2*Math.PI*b);
  f.fade=lights?(a.entry?ice.windowed(time,0,a.duration,.88):a.duration===24?ice.windowed(b,0,48,5.7):1):0;
  if(a.entry){
   const stage=$('airStage'),title=ice.windowed(time,0,a.entry.final?3:2.1,.42);
   stage.style.opacity=title;stage.style.transform='translate(-50%,'+((1-title)*-9)+'px)';
   stage.style.top=(f.sideCam&&v.h<480?.055:Math.max(.035,Math.min(.18,f.cy/f.H-.315)))*100+'%';
   root.classList.toggle('day',!lights)
  }
  if(a.entry?.final){
   const t=time<4.2?1-a.team:time<8.86?a.team:-1;
   if(t!==a.featured){
    a.featured=t;root.dataset.feature=String(t);
    $('airLabel').textContent=t<0?'МАТЧ ЗА ТРОФЕЙ':t===a.team?'ХОЗЯЕВА':'ГОСТИ'
   }
  }
  camera.replayFrame(f,a.entry?Rink.cupEntrance.set(f):ice.set(b,f.sideCam))
 }
 function close(advance=true){
  const a=show;if(!a)return;
  show=null;root.hidden=true;wipe.hidden=true;
  for(const [el,h]of a.hidden)el.hidden=h;
  ui.clearInput();Rink.pad.resetMenu?.();v.redraw=true;
  if(a.preview){camera.render();a.previous?.focus?.({preventScroll:true});return}
  if(!advance)return;
  if(a.q&&post.shot===a.q)post.skip();
  if(v.screen==='play'){
   $('pad').hidden=!v.touch||v.demonstrating||post.active;
   ui.showHUD();camera.render()
  }
 }
 function suspend(){if(show){show.paused=true;resumeB.hidden=false;wipe.hidden=true}}
 function resume(){if(show){show.paused=false;resumeB.hidden=true}}
 function skip(){if(show?.paused)resume();else close()}
 skipB.onclick=()=>close();resumeB.onclick=resume;
 return {enabled,stop,dismiss,preview,entrance,set,setLights,setDance,frame,suspend,skip,names,
  get lights(){return lights},get dance(){return dance},get duration(){return show?.duration},
  get active(){return !!show},get kind(){return show?.kind},get mode(){return mode}}
})();
