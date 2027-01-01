// Кнопки мыши и захват курсора в общем редакторе клавиатуры и мыши.
'use strict';
Rink.mouseMenu=(()=>{
 const {view:{ $ },bind}=Rink;
 const settings=`<section class="mouseD" aria-label="Прицел и захват">
  <div class="mouseTune">
   <div><label for="mouseSpeed">Чувствительность</label><output id="mouseValue" for="mouseSpeed"></output></div>
   <div><input id="mouseSpeed" type="range" min="25" max="250" step="5"><button id="mouseDefault" title="Вернуть исходную чувствительность" aria-label="Вернуть чувствительность 100%">100%</button></div>
  </div>
  <div class="mouseCapture"><button id="lockD"></button><p id="lockTipD"></p></div>
 </section>`;
 const commands=`<div id="mouseActions"><details id="mouseTuning"><summary>Прицел и захват</summary>${settings}

  <button id="mouseReset">Сбросить кнопки мыши</button>
  <p id="mouseConfirm" role="status" hidden>Вернуть кнопки мыши во всех ситуациях этой схемы? Клавиши и чувствительность сохранятся.</p>
  </details>
  <dialog id="mouseListen" aria-labelledby="mouseName" aria-describedby="mousePrompt">
   <div class="mouseCaptureBox">
    <div id="mouseTopic"></div><h3 id="mouseName"></h3>
    <div id="mousePrompt" role="status"></div>
    <p>Если игра не видит боковую кнопку, назначь ей свободную цифру в программе мыши и нажми кнопку снова.</p>
    <div class="mouseChoices">
     <button id="mouseCancel" autofocus>Отмена · Esc</button>
     <button id="mouseClear">Очистить</button>
     <button id="mouseAccept" hidden>Заменить</button>
    </div>
   </div>
  </dialog>
 </div>`;
 function mount(repaint,notify){
  const lock=$('lockD'),speed=$('mouseSpeed'),def=$('mouseDefault'),reset=$('mouseReset');
  const ok=Rink.mouseLock.supported;
  const tuning=$('mouseTuning');
  tuning.ontoggle=()=>{if(tuning.open)tuning.querySelector('.mouseD').scrollIntoView({block:'nearest'})};
  const tip=$('lockTipD');
  let confirm=false,editing=null,proposal=null,held=null;
  const dialog=$('mouseListen'),prompt=$('mousePrompt'),clear=$('mouseClear'),accept=$('mouseAccept');
  const label=v=>bind.label(v,'pc');
  function paint(saved=true){
   const on=ok&&bind.mouseLock;
   lock.disabled=!ok;lock.setAttribute('aria-pressed',String(on));
   lock.textContent='Захват мыши · '+(ok?(on?'Вкл':'Выкл'):'Недоступен');
   speed.disabled=def.disabled=!on;speed.value=bind.mouseSpeed;
   $('mouseValue').textContent=bind.mouseSpeed+'%';
   speed.setAttribute('aria-valuetext',bind.mouseSpeed+'%');
   tip.textContent=(!ok?'В этом браузере доступен только свободный курсор.':
    on?'Щёлкни по льду для захвата. Esc — пауза.':'Включи захват, чтобы менять чувствительность прицела.')+
    (saved?'':' Выбор действует до закрытия страницы.')
  }
  function stopReset(){
   confirm=false;reset.textContent='Сбросить кнопки мыши';$('mouseConfirm').hidden=true
  }
  function status(msg){
   stopReset();if(msg)notify(msg)
  }
  lock.onclick=()=>{paint(bind.setMouseLock(!bind.mouseLock));Rink.mouseLock.sync();status()};
  speed.oninput=()=>{paint(bind.setMouseSpeed(speed.valueAsNumber));status()};
  def.onclick=()=>{paint(bind.setMouseSpeed(100));status()};
  function finish(msg){
   if(!editing)return;
   const action=editing.action;
   editing=held=proposal=null;
   window.removeEventListener('blur',cancel);
   dialog.close();
   if(msg){repaint();notify(msg);$('bindRows').querySelector('[data-mouse="'+action+'"]')?.focus({preventScroll:true})}
  }
  function cancel(){finish()}
  function begin(title,item){
   stopReset();editing=item;held=proposal=null;
   $('mouseTopic').textContent=title;
   $('mouseName').textContent=item.name;
   prompt.textContent='Нажми кнопку мыши'+(item.buttons.length?' · Сейчас '+item.buttons.map(label).join(' / '):'');
   clear.hidden=!item.buttons.length;accept.hidden=true;
   dialog.showModal();
   window.addEventListener('blur',cancel)
  }
  function choose(code,approved=false){
   if(!editing)return;
   const result=bind.assignMouse(editing.action,code,approved);
   if(result.message){finish(result.message);return}
   accept.hidden=!result.confirm;proposal=result.confirm?code:null;
   accept.textContent=result.swap?'Поменять местами':'Переназначить';
   prompt.textContent=result.error||result.confirm
  }
  $('mouseCancel').onclick=cancel;
  dialog.oncancel=e=>{e.preventDefault();cancel()};
  clear.onclick=()=>choose(null);
  accept.onclick=()=>{if(proposal)choose(proposal,true)};
  // Закрываем диалог только после отпускания. Первый щелчок открывает его,
  // второй выбирает кнопку, ни один из них не должен нажать строку под окном.
  dialog.onmousedown=e=>{
   if(!editing||e.sourceCapabilities?.firesTouchEvents)return;
   if(e.button===0&&e.target.closest('button'))return;
   e.preventDefault();e.stopPropagation();
   if(!held)held=bind.mouseButton(e.button)
  };
  dialog.onmouseup=e=>{
   if(!editing)return;
   if(e.button!==0)e.preventDefault();
   if(!held||held!==bind.mouseButton(e.button))return;
   const was=editing,code=held;held=null;
   setTimeout(()=>{if(editing===was&&dialog.open)choose(code)},0)
  };
  dialog.onpointercancel=()=>{held=null};
  dialog.onauxclick=dialog.oncontextmenu=e=>e.preventDefault();
  dialog.onkeydown=e=>{
   e.stopPropagation();
   if(e.code==='Tab'||e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.repeat){e.preventDefault();return}
   if(e.code==='Enter'||e.code==='Space')return;
   e.preventDefault();
   if(e.code==='Escape'){cancel();return}
   if(e.code==='Delete'){if(!clear.hidden)choose(null);return}
   choose('MouseKey:'+e.code)
  };
  reset.onclick=()=>{
   if(!confirm){
    confirm=true;reset.textContent='Подтвердить сброс';
    $('mouseConfirm').hidden=false;$('mouseConfirm').scrollIntoView({block:'nearest'});return
   }
   const result=bind.resetMouse();repaint();status(result.message||result.error)
  };
  paint();
  return {begin,stopReset}
 }
 return {commands,mount}
})();
