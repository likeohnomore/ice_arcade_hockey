'use strict';
(()=>{
 const {view,ui}=Rink;
 const button=view.$('install');
 if(!document.querySelector('link[rel=manifest]')||!isSecureContext||!/^https?:$/.test(location.protocol))return;
 const installed=matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)');
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 let invite=null,done=false;
 const update=()=>{button.hidden=done||installed.matches||!!navigator.standalone||(!invite&&!navigator.maxTouchPoints)};
 installed.addEventListener?.('change',update);
 addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();invite=event;update()
 });
 addEventListener('appinstalled',()=>{done=true;invite=null;update()});
 update();
 function info(){
  view.screen='install';view.$('home').hidden=true;
  const how=ios?'В Safari нажми «Поделиться» → «На экран Домой». Если есть переключатель «Открыть как веб-приложение», включи его.':
   'Открой меню браузера и выбери «Установить приложение». Если видишь только создание ярлыка, открой игру в Chrome и выбери установку.';
  const full=document.fullscreenEnabled&&!document.fullscreenElement;
  ui.panels('Лёд на телефоне','<p>'+how+'</p><p>Запускай игру с нового значка, чтобы играть без адресной строки.</p>',[
   ...(full?[['На весь экран',async()=>{
    try{await document.documentElement.requestFullscreen();ui.lobby()}
    catch{ui.write(view.$('panel').querySelector('.note'),'Браузер не открыл полный экран. Попробуй установку через меню браузера.')}
   },'hot']]:[]),
   ['Назад',ui.lobby]
  ],'Установка');
  view.$('panel').querySelector?.('.backC')?.focus({preventScroll:true})
 }
 button.onclick=async()=>{
  if(!invite)return info();
  const prompt=invite;invite=null;
  try{
   await prompt.prompt();
   done=(await prompt.userChoice).outcome==='accepted'
  }catch{info()}
  update()
 };
 if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
   .catch(err=>console.warn('Автономный режим недоступен',err))
 }
})();
