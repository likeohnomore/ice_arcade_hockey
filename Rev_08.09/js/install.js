'use strict';
// Установка, автономная копия и применение обновления доступны только из главного меню.
(()=>{
 const {view,ui}=Rink,{$}=view,button=$('install');
 const channel=document.querySelector('meta[name="led-channel"]')?.content;
 if(Rink.main.comparing||(!channel&&!document.querySelector('link[rel=manifest]')))return;
 if(window!==window.top||!isSecureContext||!/^https?:$/.test(location.protocol))return;
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const display=matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)');
 const sw=navigator.serviceWorker,version=document.querySelector('meta[name="version"]').content;
 let done=false,reg=null,snapshot=null,checking=false,applying=false,notice='',problem=false,seq=0;
 const installed=()=>done||display.matches||!!navigator.standalone;
 const waiting=()=>reg?.waiting?.state==='installed';
 const dialog=()=>view.screen==='install';
 const status=()=>{
  if(applying)return ['Завершаем обновление','Игра откроется заново.'];
  if(waiting())return ['Обновление готово','Можно перезапустить игру сейчас или закрыть все её окна и открыть снова.'];
  if(reg?.installing&&reg.active)return ['Загружаем обновление','Пока можно играть в текущую версию.'];
  if(reg?.installing||checking&&!snapshot?.ready)return ['Загружаем игру','Дождись завершения загрузки перед отключением интернета.'];
  if(snapshot?.ready)return ['Можно играть без сети',navigator.onLine===false?'Сейчас игра работает без интернета.':'Матчи, Кубок и тренировки доступны без интернета.'];
  if(!sw)return ['Нужен интернет','Браузер не поддерживает автономный режим.'];
  if(problem||snapshot)return ['Копия не готова','Проверь подключение и свободное место. Затем повтори загрузку.'];
  return ['Готовим игру для запуска без сети','Дождись завершения загрузки перед отключением интернета.']
 };
 function refresh(){
  button.hidden=false;
  button.textContent=waiting()?'Обновить игру':installed()?'Игра без сети':'Установка';
  if(!dialog())return;
  const [title,detail]=status(),panel=$('panel');
  const box=$('offlineStatus');if(!box)return;
  box.dataset.state=waiting()?'update':snapshot?.ready?'ready':problem||snapshot||!sw?'error':'loading';
  $('offlineTitle').textContent=title;$('offlineDetail').textContent=detail;
  $('appNote').textContent=notice;
  const show=(key,on)=>{const b=panel.querySelector('.'+key);if(b){b.hidden=!on;b.disabled=applying||checking}};
  show('appPrompt',!channel&&!installed()&&!!window.ledInstallPrompt);
  show('appCheck',!!sw&&!waiting()&&!reg?.installing);
  show('appApply',waiting());
  show('appChannel',!!channel);
  $('appHow').hidden=!!channel||installed()||!!window.ledInstallPrompt;
  if($('appCheckLabel'))$('appCheckLabel').textContent=checking?'Проверяем…':!snapshot?.ready?'Повторить загрузку':'Проверить обновления'
 }
 function ask(worker,type){
  return new Promise((resolve,reject)=>{
   const {port1,port2}=new MessageChannel();
   const timer=setTimeout(()=>{port1.close();reject(Error(type))},type==='REPAIR'?60000:10000);
   port1.onmessage=({data})=>{
    clearTimeout(timer);port1.close();
    if(data.error)reject(Error(type));else resolve(data)
   };
   worker.postMessage({type},[port2])
  })
 }
 async function sync(){
  const worker=reg?.active;if(!worker||worker.state!=='activated'){refresh();return}
  const index=++seq;
  try{
   const result=await ask(worker,'STATUS');
   if(index!==seq)return;
   snapshot=result;problem=false
  }catch{if(index===seq){snapshot=null;problem=true}}
  refresh()
 }
 const watched=new WeakSet();
 function watch(worker){
  if(!worker||watched.has(worker))return;
  watched.add(worker);
  worker.addEventListener('statechange',()=>{
   if(worker.state==='redundant'&&worker!==reg?.active){
    if(!reg?.active)problem=true;
    notice='Загрузка прервалась. Попробуй ещё раз при устойчивом подключении.'
   }
   if(worker.state==='activated'){notice='';sync()}
   refresh()
  })
 }
 async function register(){
  if(!sw)return;
  reg=await sw.register('./sw.js',{scope:'./',updateViaCache:'none'});
  reg.addEventListener('updatefound',()=>{notice='';watch(reg.installing);refresh()});
  watch(reg.installing);watch(reg.waiting);watch(reg.active);
  await sync()
 }
 async function check(){
  if(checking||applying||!dialog())return;
  notice='';checking=true;refresh();
  try{
   if(!reg||(!reg.active&&!reg.installing)){problem=false;await register()}
   else await reg.update();
   if(reg.active&&!reg.installing&&!waiting()){
    await sync();
    if(snapshot&&!snapshot.ready)snapshot=await ask(reg.active,'REPAIR');
    if(snapshot?.ready)notice='Установлена последняя версия.'
   }
  }catch{
   problem=true;
   notice=snapshot?.ready?'Нет связи с сервером. Сохранённая копия доступна.':'Загрузку завершить не удалось.'
  }finally{checking=false;refresh()}
 }
 let timer;
 function stop(message){
  clearTimeout(timer);applying=false;notice=message;refresh()
 }
 async function apply(){
  if(!dialog()||!waiting()||applying||checking)return;
  const worker=reg.waiting;
  applying=true;notice='';refresh();
  timer=setTimeout(()=>stop('Закрой окна игры и открой её снова.'),15000);
  try{
   const r=await ask(worker,'APPLY');
   if(r.busy)stop('Закрой остальные вкладки и окна этой игры. Затем повтори обновление.')
  }catch{stop('Не удалось применить обновление. Закрой окна игры и открой её снова.')}
 }
 async function prompt(){
  const invite=window.ledInstallPrompt;if(!invite||!dialog())return;
  window.ledInstallPrompt=null;
  try{
   const response=await invite.prompt();
   done=(response||await invite.userChoice)?.outcome==='accepted';
   notice=done?'Заверши установку в браузере.':'Установку можно повторить через меню браузера.'
  }catch{notice='Открой меню браузера для установки.'}
  refresh()
 }
 function close(){
  stop('');ui.lobby();button.focus?.({preventScroll:true})
 }
 async function fullscreen(){
  try{await document.documentElement.requestFullscreen();if(dialog())close()}
  catch{notice='Браузер не разрешил полноэкранный режим.';refresh()}
 }
 function open(){
  if(view.screen!=='home')return;
  notice='';view.screen='install';$('home').hidden=true;
  const help=ios?'В Safari открой «Поделиться» → «На экран Домой». Включи «Открыть как веб-приложение», если этот пункт доступен.':
   'Для установки открой меню браузера и выбери «Установить приложение» или «Добавить на главный экран», если такой пункт есть.';
  const info='<div id="offlineStatus" role="status"><div><b id="offlineTitle"></b><span id="offlineDetail"></span></div></div>'+
   (channel?'<p class="appHint">Это отдельная ревизия. Для установки с обновлениями открой постоянную версию игры.</p>':'')+
   '<p id="appHow" class="appHint"></p><p id="appNote" role="status"></p>';
  ui.panels(installed()?'Игра без сети':'Установка игры',info,[
   ['Перейти к установке',()=>location.assign(new URL(channel+'#install',location.href).href),'appChannel hot'],
   ['Установить игру',prompt,'appPrompt hot'],
   ['Обновить и перезапустить',apply,'appApply hot'],
   ['<span id="appCheckLabel">Проверить обновления</span>',check,'appCheck'],
   ...(document.fullscreenEnabled&&!document.fullscreenElement&&!installed()?[['На весь экран',fullscreen,'appFull']]:[]),
   ['Назад',close,'muted']
  ],'Лёд  /  '+version);
  $('appHow').textContent=help;refresh();sync();
  $('panel').querySelector('.list button:not([hidden]):not([disabled]),.dockC .backC')?.focus({preventScroll:true})
 }
 button.onclick=open;
 addEventListener('beforeinstallprompt',event=>{
  if(channel)return;
  event.preventDefault();window.ledInstallPrompt=event;refresh()
 });
 addEventListener('appinstalled',()=>{done=true;window.ledInstallPrompt=null;notice='Игра установлена.';refresh()});
 display.addEventListener?.('change',refresh);
 addEventListener('online',()=>{refresh();if(dialog())sync()});
 addEventListener('offline',refresh);
 sw?.addEventListener('controllerchange',()=>{
  clearTimeout(timer);
  if(applying&&dialog()){location.reload();return}
  applying=false;sync()
 });
 refresh();
 register().catch(()=>{problem=true;refresh()});
 if(!channel&&location.hash==='#install')addEventListener('load',()=>{
  history.replaceState(null,'',location.pathname+location.search);open()
 },{once:true})
})();
