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
 // У старых сохранений набор сцен следует исходному профилю.
 const extraKey='led.scenes.v2';
 let intro=mode==='tv',award=intro,series=intro;
 if(mode!=='tv'){dance=false;lights=false}
 try{
  const x=JSON.parse(Rink.storage.getItem(extraKey));
  if(x&&x.mode===mode){intro=!!x.intro;award=!!x.award;series=!!x.series}
 }catch{}
 function configure(id,changes={}){
  const standard=id==='standard',tv=id==='tv';
  if(id){
   intro=award=series=dance=lights=tv;
  }
  if('dance' in changes)dance=changes.dance;
  if('lights' in changes)lights=changes.lights;
  if('intro' in changes)intro=changes.intro;
  if('award' in changes)award=changes.award;
  const replays=id?(tv?2:standard?1:0):(changes.replays??number());
  series=replays===2;
  const next=id||(intro||award||dance||lights||series?'tv':replays?'standard':'arcade');
  const results=[set(next),setLights(lights),setDance(dance),
   persist(extraKey,JSON.stringify({mode:next,intro,award,series}))];
  if(tape.preference!==!!replays)results.push(tape.set(!!replays));
  return results.every(Boolean)
 }
 function number(){return tape.enabled?(series?2:1):0}
 function profile(){
  if(!intro&&!award&&!dance&&!lights&&!number()&&mode==='arcade')return 'arcade';
  if(!intro&&!award&&!dance&&!lights&&number()===1)return 'standard';
  if(intro&&award&&dance&&lights&&number()===2)return 'tv';
  return ''
 }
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
  if(!enabled()||mode!=='tv'||r.stage==='cup'||!dance||r.showUsed||s.ot||r.period>=r.periods||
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
  if(q.done&&q.cupSize&&mode==='tv'&&enabled()&&q.age>=1.55){
   if(q.cupSize===2?award:dance)begin(false,0,q,0,'victory',q.cupSize);
   return
  }
  if(reason==='period'&&!q.done&&q.age>.60&&enabled()){
   const length=danceLength();
   begin(false,0,q,length||2.45,length?'show':'stats')
  }
 }
 function preview(size=0){return begin(true,size,null,24,size?'entrance':'show')}
 function celebrate(size=2,onlyAward=false){
  if(!Rink.cup.title(size))return false;
  return begin(true,0,null,0,'victory',size,onlyAward)
 }
 function entrance(size){
  if(!intro||mode!=='tv'||!enabled()||s.rules.stage!=='cup'||s.phase!=='ready'||s.draw?.reason==='load')return false;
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
  if(a.fest){
   const win=clubs[team],final=a.fest.final;
   root.dataset.scene=final?'champions':'win';
   cap.textContent=final?'ОБЛАДАТЕЛЬ КУБКА':'ПОБЕДА';
   label.textContent=final?'ФИНАЛ':Rink.cup.title(a.fest.size).toUpperCase();
   $('airCrest').innerHTML=crests.badge(uniform.sets[team]);
   $('airTitle').textContent=win.name;
   $('airBadge').innerHTML='';$('airRival').textContent='';
   centre.textContent=preview?'':s.score[team]+' : '+s.score[1-team];
   a.next='ИТОГИ';
  }else if(size){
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
 function begin(preview,size,q,duration,kind,round=0,onlyAward=false){
  if(show||Rink.replay.active||Rink.replay.transitioning||size&&!Rink.cup.title(size))return false;
  const menu=preview&&(s.aiOnly||!s.clubs);
  const clubs=menu?Rink.rosterPanel.selected():s.clubs||Rink.rosterPanel.selected();
  const uniform=(!menu&&s.uniform)||kits.resolve(clubs),team=round?(q?.winner??0):uniform.host;
  const fest=round?Rink.cupVictory.create(round,team,clubs[team],uniform.sets[team],!onlyAward&&(preview||dance)):null;
  const entry=size?Rink.cupEntrance.create(size,clubs,uniform,!preview):null;
  if(kind==='show'||fest){
   const k=ice.uniform=kits.get(clubs[team]);
   ice.palette=[k.trim,0xffcf53,0xfffae7,k.trim,k.paper,0xf5a534,0xffdf77,k.main];
   const accent=kits.mix(k.main,k.trim,.2);
   ice.accent=[accent>>16,accent>>8&255,accent&255].join(',');
   if(q&&!fest)s.rules.showUsed=true
  }
  const previous=document.activeElement,hidden=[$('hud'),$('pad'),$('shade'),$('home')].map(e=>[e,e.hidden]);
  if(q)q.aired=true;
  show={team,clubs,uniform,size,kind,entry,fest,duration:fest?.duration??entry?.duration??duration,
   elapsed:0,drawAt:0,preview,q,hidden,previous,events:s.events,paused:false};
  for(const [el]of hidden)el.hidden=true;
  ui.clearInput();Rink.motion.reset();
  root.hidden=false;resumeB.hidden=true;skipB.focus({preventScroll:true});
  card(show);$('airAward').hidden=!canJump();frame(0);return true
 }
 function canJump(){return !!(show?.fest?.final&&show.elapsed<show.fest.dance&&!show.paused)}
 function jump(){
  if(!canJump())return;
  show.elapsed=show.fest.dance;show.drawAt=0;skipB.focus({preventScroll:true});frame(0)
 }
 $('airAward').onclick=jump;
 function transition(a){
  if(a.fest){
   const between=a.fest.final&&a.fest.dance&&Math.abs(a.elapsed-a.fest.dance)<.27;
   const into=!a.preview&&a.elapsed<.52;
   const out=!a.preview&&a.duration-a.elapsed<.52;
   wipe.hidden=v.reduce||!(between||into||out);
   if(wipe.hidden)return;
   $('rpStampText').textContent=between?'КУБОК':out?'ИТОГИ':'ПОБЕДА';
   Rink.replay.wipeAt(between?.5+(a.elapsed-a.fest.dance)/.54:into?a.elapsed/.52:1-(a.duration-a.elapsed)/.52,out);
   return
  }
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
   if(a.fest){
    a.lens.fest=a.fest;a.lens.baseY=a.lens.Y;
    a.lens.room=Math.max(.56,foot.offsetTop/v.h)*a.lens.H;
    a.lens.cy=Math.min(a.lens.cy,a.lens.room*.6);
    a.lens.k=Math.min(a.lens.k,a.lens.W/38)
   }
   if(a.entry){
    // Сохраняем профиль. Сдвигаем только оптический центр, если титр закрывает коньки.
    const f=a.lens,bottom=foot.offsetTop*f.H/v.h;
    const depth=f.sideCam?8:23;
    const edge=depth*f.Y*f.k/(1-depth*f.Z*f.invD);
    f.cy=Math.min(f.cy,bottom-edge-12);
    f.cy=Math.max(f.H*.31,f.cy)
   }
   skipB.textContent=(v.touch?'':v.device==='pad'?Rink.bind.label(0,'pad')+'  ·  ':'Пробел  ·  ')+(a.preview?'Назад':a.fest?'К итогам':'Пропустить');
   if(a.fest)$('airAward').textContent=(v.touch?'':v.device==='pad'?Rink.bind.label(3,'pad')+'  ·  ':'N  ·  ')+'К награждению'
  }else if(a.paused||a.elapsed<a.drawAt)return;
  a.drawAt=a.elapsed+1/(Rink.quality.economy?30:60)-.001;
  const time=a.elapsed,end=a.duration-time;
  transition(a);
  $('airProgress').style.transform='scaleX('+time/a.duration+')';
  const start=a.q&&(a.kind==='show'||a.fest)?.26:0;
  const visible=ice.ramp(start,start+.32,time)*ice.ramp(.26,.55,end);
  foot.style.opacity=visible;foot.style.transform='translateY('+((1-visible)*15)+'px)';
  if(!a.preview&&!a.fest&&end<=.26){
   if(!a.returned){a.returned=true;if(a.q&&post.shot===a.q)post.skip()}
   camera.render();return
  }
  if(a.fest&&(!a.preview&&time<start||!a.preview&&end<=.26)){
   if(end<=.26&&!a.returned){
    a.returned=true;post.finish();a.hidden.length=0;root.hidden=true;
    // Оставляем перебивку поверх итогов до конца раскрытия.
    wipe.style.pointerEvents='auto'
   }
   return
  }
  if(a.kind==='stats'||time<start){
   // Продолжают катиться только копии после свистка.
   const h=Math.min(.09,time-(a.last??0));a.last=time;
   for(let left=h;left>0;left-=Rink.dt)post.advance(Math.min(left,Rink.dt));
   camera.render();return
  }
  const f=a.lens,span=a.fest?.dance??a.duration;
  if(a.fest?.final&&time>=span){
   $('airAward').hidden=true;
   const t=time-span,captain=a.fest.captain;
   f.award=true;f.fade=lights?ice.ramp(.0,.5,t):0;
   const stage=t<3.12?'ВРУЧЕНИЕ':t<5.55?'ТРИУМФ':t<22?'КРУГ ПОЧЁТА':'ЧЕМПИОНЫ';
   if(a.label!==stage){
    a.label=stage;$('airLabel').textContent=stage;
    $('airShots').textContent='№'+captain.number+'  '+captain.name;
    $('airScore').textContent='Капитан'
   }
   camera.replayFrame(f,Rink.cupVictory.set(f,t));return
  }
  const b=time*2+(({6:8,9:7,14:10})[span]||0);
  f.age=time;f.beat=b;f.pulse=.5+.5*Math.cos(2*Math.PI*b);
  f.fade=lights?(a.entry?ice.windowed(time,0,a.duration,.88):span===24?ice.windowed(b,0,48,5.7):1):0;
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
  show=null;root.hidden=true;wipe.hidden=true;wipe.style.pointerEvents='';$('airAward').hidden=true;
  for(const [el,h]of a.hidden)el.hidden=h;
  ui.clearInput();Rink.pad.resetMenu?.();v.redraw=true;
  if(a.preview){camera.render();a.previous?.focus?.({preventScroll:true});return}
  if(!advance)return;
  if(a.fest){if(post.shot===a.q)post.finish();return}
  if(a.q&&post.shot===a.q)post.skip();
  if(v.screen==='play'){
   $('pad').hidden=!v.touch||v.demonstrating||post.active;
   ui.showHUD();camera.render()
  }
 }
 function suspend(){if(show){show.paused=true;resumeB.hidden=false;$('airAward').hidden=true;wipe.hidden=true}}
 function resume(){if(show){show.paused=false;resumeB.hidden=true;$('airAward').hidden=!canJump()}}
 function skip(){if(show?.paused)resume();else close()}
 skipB.onclick=()=>close();resumeB.onclick=resume;
 return {configure,number,profile,get series(){return series},get intro(){return intro},get award(){return award},enabled,stop,dismiss,preview,entrance,celebrate,jump,get canJump(){return canJump()},set,setLights,setDance,frame,suspend,skip,names,
  get lights(){return lights},get dance(){return dance},get duration(){return show?.duration},
  get current(){return show},get active(){return !!show},get kind(){return show?.kind},get mode(){return mode}}
})();
