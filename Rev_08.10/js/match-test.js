// Меню автотеста. Файлы остаются на устройстве. Игра и тест используют разные ключи.
'use strict';
(()=>{
 const g=Rink,session=g.main.session;
 if(!session||!globalThis.document?.documentElement)return;
 const {view:v,ui}=g,{$}=v;
 const automatic=!!g.main.autoPlay,slot='led.0810.fps.'+(automatic?'auto':'last');
 let paused=false,temporary=false,last=null;
 function previous(){
  if(!last)try{
   const data=JSON.parse(localStorage.getItem(slot));
   if(data?.test==='real-match'&&data.revision==='08.10'&&data.schema===2&&Number.isFinite(data.phases?.live?.canvasFps)&&
      Number.isFinite(data.phases.live.durationMs)&&data.phases.live.drawIntervals)last=data
  }catch{}
  return last
 }
 function store(reason){
  if(!session.live?.draws)return;
  last={...session.snapshot(),reason};
  try{localStorage.setItem(slot,JSON.stringify(last));temporary=false}catch{temporary=true}
 }
 function save(){
  const data=session.active&&session.live?.draws?{...session.snapshot(),reason:session.match?.complete?'final':'export'}:previous();
  if(!data)return;
  const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.download='Led_08.10_'+(automatic?'auto_':'match_')+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
  link.href=url;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
 }
 function refresh(){
  $('matchTest').hidden=false;
  $('testState').textContent=session.active?'Вкл':'Выкл';
  $('matchTest').classList.toggle('testing',session.active);
  document.querySelector('.revision').textContent=session.active?'ЗАМЕР   /   REV 08.10':'БЕТА   /   REV 08.10'
 }
 const clock=t=>Math.floor(t/60000)+':'+String(Math.floor(t/1000)%60).padStart(2,'0');
 const brief=t=>clock(t.durationMs)+' · '+t.canvasFps.toFixed(1)+' FPS';
 // Из локального хранилища в разметку попадают только числа.
 const ms=x=>x==='>200'?'&gt;200':Number.isFinite(x)?x.toFixed(1):'—';
 function card(label,t){
  const d=t.drawIntervals;
  return '<div class="frameNote matchSample"><b><span>'+label+'</span><span>'+brief(t)+'</span></b>'+
   '<div>p95 · '+ms(d.p95Ms)+' <span>мс</span>　 p99 · '+ms(d.p99Ms)+' <span>мс</span></div>'+
   '<small><span>дольше 25 мс</span> · '+(Number.isFinite(d.over25Pct)?d.over25Pct+'%':'—')+'</small></div>'
 }
 function result(){
  if(!session.active)return '';
  const m=session.match,t=session.live;
  if(!t?.draws)return '';
  return (m?.live.draws?card('Матч',m.live):'')+(!m?.live.draws||m.match>1?card('Весь замер',t):'')+
   (temporary?'<p>Нет доступа к памяти браузера. Прогресс доступен только на этой странице.</p>':'')
 }
 function actions(){
  return session.active&&session.match?.live.draws?[['Скачать JSON',save,'testExport']]:[]
 }
 function pause(){
  if(!session.eligible())return [];
  const t=session.active&&session.match?.live;
  return [['Автотест FPS',()=>open(true),'pauseTest',t?.draws?brief(t):session.active?'Вкл':'Выкл']]
 }
 function close(){
  if(automatic&&!paused)return route(false);
  if(paused){ui.pauseGame();$('panel').querySelector('.pauseTest')?.focus();return}
  v.screen='home';$('shade').hidden=true;$('home').hidden=false;$('matchTest').focus()
 }
 // На телефоне вкладка может уснуть посреди длинного прогона без касаний.
 let awake=false,lock=null;
 function keepAwake(want){
  if(!automatic||want===awake)return;
  awake=want;
  if(!want){lock?.release().catch(()=>{});lock=null;return}
  navigator.wakeLock?.request('screen').then(token=>{
   if(awake&&!lock)lock=token;else token.release().catch(()=>{})
  }).catch(()=>{})
 }
 if(automatic){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)keepAwake(false)});
  window.addEventListener('pagehide',()=>keepAwake(false))
 }
 function route(auto){
  const u=new URL(location.href);
  u.searchParams.delete('autotest');u.hash='';
  if(auto)u.searchParams.set('autotest','run');
  location.assign(u.href)
 }
 function runs(){
  v.screen='autotest';paused=false;$('home').hidden=true;
  const prev=previous();
  const launch=(n,length)=>()=>{
   ui.startGame('match',false,n,null,{clubs:['aurora','wolves'],periods:3,length});
  };
  const button=(n,t)=>[n+'×'+n+'　·　3 × '+t+' мин',launch(n,t),'run'+n+'x'+t+(n===5&&t===1?' hot':'')];
  ui.panels('Автопрогон','<p>Игра сама управляет хоккеистом. Оставь вкладку открытой до финальной сирены.</p>'+
   (prev?card('Последний замер',prev.phases.live):''),[
    button(5,1),button(3,1),button(5,5),button(3,5),
    ...(prev?[['Скачать JSON',save,'testExport']]:[]),
    ['Назад',close,'backA']],'Автотест FPS');
  $('panel').querySelector('.run5x1').focus({preventScroll:true})
 }
 // Обычные игровые команды. Ход времени, координаты и счёт меняет только матч.
 let events,next=0;
 function drive(stamp){
  const {state:s,controls:c,keys:k}=g;
  if(events!==s.events){events=s.events;next=0}
  const action=name=>{
   g.main.session.command(name);
   c.holdAction('pilot',name,-1,stamp);c.endAction('pilot',false,stamp)
  };
  if(s.phase==='ready'){
   c.setMotion(0,0);
   if(s.stageTime<=.16&&!s.draw?.accepted)action('drawPass');
   return
  }
  if(s.phase!=='live'||g.post.active||!s.user)return;
  const u=s.user,p=s.p,own=p.holder===u;
  const dx=(own?0:p.x)-u.x,dy=(own?g.opp(0):p.y)-u.y;
  const theta=g.camera.screenHeading(Math.atan2(dy,dx),u);
  c.setMotion(Math.cos(theta),Math.sin(theta));
  k.run=Math.hypot(dx,dy)>130;
  if(s.age<next||u.intent||u.down||u.stun)return;
  next=s.age+.42;
  if(own){
   if(Math.abs(dy)<265||s.penaltyShot)action('slap');
   else if(s.tick%3===0)action('pass')
  }else if(!s.penaltyShot&&p.holder?.t===1){
   if(Math.hypot(dx,dy)<50)action('poke');
   else if(s.tick%3===0)action('switch')
  }
 }
 function play(){
  session.start();close();g.interface.newMatch(5)
 }
 function open(fromPause){
  paused=fromPause;v.screen='autotest';$('home').hidden=true;
  const prev=previous(),sample=result(),on=session.active;
  const text='<p>Играй как обычно. Средний FPS считается только во время активной игры.</p>'+
   '<p>Паузы и повторы исключены. Для проверки после прогрева набери 15 минут игры в одной вкладке.</p>';
  const lastResult=!sample&&prev?card('Последний замер',prev.phases.live):'';
  ui.panels(automatic?'Автопрогон':'Автотест FPS',(automatic?'':text)+sample+lastResult,[
   ...(sample||lastResult?[['Скачать JSON',save,'testExport']]:[]),
   ...(!automatic?[[on?'Остановить замер':'Начать замер',()=>{if(on)session.stop();else session.start();open(paused)},'testToggle'+(on?'':' hot')]]:[]),
   ...(!paused?[['Играть 5×5',play,'testPlay','Автотест FPS'],['Автопрогон',()=>route(true),'testRun','Игра сама управляет хоккеистом. Оставь вкладку открытой до финальной сирены.']]:[]),
   ['Назад',close,'backA']
  ]);
  $('panel').querySelector(automatic?'.backA':'.testToggle').focus({preventScroll:true})
 }
 g.main.matchTest={drive,runs,keepAwake,pause,close,result,actions,store,save,refresh};
 $('matchTest').onclick=()=>open(false);refresh()
})();
