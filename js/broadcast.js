// Матч остаётся на сирене до конца номера. У группы поддержки своя очередь моделей.
'use strict';
Rink.broadcast=(()=>{
 const {view:v,state:s,kits,crests,post,ui,tape,iceShow:ice,camera}=Rink,{$}=v;
 const root=$('onAir'),skipB=$('airSkip'),resumeB=$('airResume');
 const names={arcade:'Аркадная',standard:'Стандартная',tv:'Телевизионная'};
 const key='led.broadcast.v1',lightKey='led.showLights.v1',duration=24;
 let mode='tv',show=null,lights=!v.reduce;
 try{
  const id=Rink.storage.getItem(key);if(Object.hasOwn(names,id))mode=id;
  const light=Rink.storage.getItem(lightKey);if(light!==null)lights=light==='on'
 }catch{}
 function setLights(on){
  lights=!!on;
  try{Rink.storage.setItem(lightKey,lights?'on':'off');return true}catch{return false}
 }
 function set(id){
  if(!Object.hasOwn(names,id))return false;
  const was=tape.enabled;mode=id;
  if(was!==tape.enabled)tape.reset();
  try{Rink.storage.setItem(key,id);return true}catch{return false}
 }
 function enabled(){
  return mode!=='arcade'&&!v.reduce&&!Rink.main.perf&&!Rink.main.deviceTest&&post.enabled()&&!s.medical?.choice
 }
 function stop(){
  const q=post.shot;
  if(!q||q.aired||q.age<.12||s.medical?.choice||Rink.main.perf||!post.enabled())return;
  const reason=q.kind==='whistle'&&s.rules.last?.reason;
  if(mode==='arcade'){
   if(q.age>.34&&(q.done||q.kind==='goal'||reason==='period'||reason==='cover'))post.skip();
   return
  }
  if(mode==='tv'&&reason==='period'&&!q.done&&q.age>.60&&enabled())begin(q)
 }
 function preview(){return begin(null)}
 function begin(q){
  if(show||Rink.replay.active||Rink.replay.transitioning)return false;
  const preview=!q,menu=preview&&(s.aiOnly||!s.clubs);
  const clubs=menu?Rink.rosterPanel.selected():s.clubs||Rink.rosterPanel.selected();
  const team=menu?0:s.uniform?.host??0,home=clubs[team];
  const k=ice.uniform=kits.get(home);
  ice.palette=[k.trim,0xffcf53,0xfffae7,k.trim,k.paper,0xf5a534,0xffdf77,k.main];
  const accent=kits.mix(k.main,k.trim,.2);
  ice.accent=[accent>>16,accent>>8&255,accent&255].join(',');
  const previous=document.activeElement,hidden=[$('hud'),$('pad'),$('shade'),$('home')].map(e=>[e,e.hidden]);
  if(q)q.aired=true;
  show={team,elapsed:0,drawAt:0,preview,q,hidden,previous,events:s.events,paused:false};
  for(const [el]of hidden)el.hidden=true;
  ui.clearInput();Rink.motion.reset();
  root.hidden=false;
  $('airPeriod').textContent=preview?'АРЕНА':s.ot||s.rules.period===s.rules.periods?'ПЕРЕД ОТ':s.rules.period+'-Й ПЕРЕРЫВ';
  $('airLabel').textContent='ГРУППА ПОДДЕРЖКИ';
  $('airCrest').innerHTML=crests.badge(k);$('airTitle').textContent=home.name;
  $('airScore').textContent=preview?'':clubs[0].abbr+'  '+s.score.join('∶')+'  '+clubs[1].abbr;
  resumeB.hidden=true;
  frame(0);return true
 }
 function frame(elapsed){
  const a=show;if(!a)return;
  if(!a.preview&&(s.events!==a.events||post.shot!==a.q)){close(false);return}
  if(!a.paused)a.elapsed+=elapsed;
  if(a.elapsed>=duration){close();return}
  if(a.device!==v.device||a.touch!==v.touch||a.width!==v.w||a.height!==v.h){
   a.device=v.device;a.touch=v.touch;a.width=v.w;a.height=v.h;
   const crowd=Rink.crowd.choice==='scenes'?(v.reduce?'static':'dynamic'):Rink.crowd.mode();
   a.lens={...camera.centerLens(),replay:true,iceShow:true,crowd,mask:false,cheering:a.team,markerMode:'off'};
   skipB.textContent=(v.touch?'':v.device==='pad'?Rink.bind.label(0,'pad')+'  ·  ':'Пробел  ·  ')+(a.preview?'Назад':'Пропустить')
  }else if(a.paused||a.elapsed<a.drawAt)return;
  a.drawAt=a.elapsed+1/(Rink.quality.economy?30:60)-.001;
  $('airProgress').style.transform='scaleX('+a.elapsed/duration+')';
  const f=a.lens,b=a.elapsed*2;
  f.age=a.elapsed;f.beat=b;f.pulse=.5+.5*Math.cos(2*Math.PI*b);
  f.fade=lights?ice.windowed(b,0,48,5.7):0;
  camera.replayFrame(f,ice.set(b,f.sideCam))
 }
 function close(advance=true){
  const a=show;if(!a)return;
  show=null;root.hidden=true;
  for(const [el,h]of a.hidden)el.hidden=h;
  ui.clearInput();Rink.pad.resetMenu?.();v.redraw=true;
  if(a.preview){camera.render();a.previous?.focus?.({preventScroll:true});return}
  if(!advance)return;
  if(post.shot===a.q)post.skip();
  if(v.screen==='play'){
   $('pad').hidden=!v.touch||v.demonstrating||post.active;
   ui.showHUD();camera.render()
  }
 }
 function suspend(){if(show){show.paused=true;resumeB.hidden=false}}
 function resume(){if(show){show.paused=false;resumeB.hidden=true}}
 function skip(){if(show?.paused)resume();else close()}
 skipB.onclick=()=>close();resumeB.onclick=resume;
 return {enabled,stop,preview,set,setLights,frame,suspend,skip,names,get lights(){return lights},
  get active(){return !!show},get kind(){return show?'show':undefined},get mode(){return mode}}
})();
