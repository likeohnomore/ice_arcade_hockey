// Вкладка мыши редактирует те же назначения, что и общий экран раскладки ПК.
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
 const commands=`<div id="mouseActions">
  <div class="mouseTools"><span>СКМ — нажатие колеса</span><button id="mouseSwap">ЛКМ ⇄ ПКМ</button></div>
  <p id="mouseNote" role="status"></p><div id="mouseRows"></div>
  <button id="mouseReset">Сбросить кнопки мыши</button>
  <p id="mouseConfirm" role="status" hidden>Вернуть кнопки мыши во всех ситуациях этой схемы? Клавиши и чувствительность сохранятся.</p>
 </div>`;
 function mount(){
  const lock=$('lockD'),speed=$('mouseSpeed'),def=$('mouseDefault'),reset=$('mouseReset');
  const ok=Rink.mouseLock.supported;
  const tip=$('lockTipD'),note=$('mouseNote'),swap=$('mouseSwap'),rows=$('mouseRows');
  let category=0,confirm=false;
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
   stopReset();note.textContent=msg||'Выбери кнопку напротив действия. Нажми ещё раз, чтобы снять назначение.'
  }
  lock.onclick=()=>{paint(bind.setMouseLock(!bind.mouseLock));Rink.mouseLock.sync();status()};
  speed.oninput=()=>{paint(bind.setMouseSpeed(speed.valueAsNumber));status()};
  def.onclick=()=>{paint(bind.setMouseSpeed(100));status()};
  function update(msg){
   for(const b of rows.querySelectorAll('button')){
    const {action,code}=b.dataset;
    const on=bind.held('pc',action,v=>v===code);
    b.setAttribute('aria-pressed',String(on))
   }
   status(msg)
  }
  swap.onclick=()=>update(bind.swapMouse(category));
  reset.onclick=()=>{
   if(!confirm){
    confirm=true;reset.textContent='Подтвердить сброс';
    $('mouseConfirm').hidden=false;$('mouseConfirm').scrollIntoView({block:'nearest'});return
   }
   update(bind.resetMouse())
  };
  paint();
  return i=>{
   category=i;
   const groups=bind.mouseRows(i);
   rows.innerHTML=groups.map(({title,actions})=>`<section>${groups.length>1?'<h3>'+title+'</h3>':''}${actions.map(({action,name})=>
    `<div class="mouseAction"><span>${name}</span>${bind.mouseCodes.map(code=>{
     const label=bind.label(code,'pc');
     return `<button data-action="${action}" data-code="${code}" aria-label="${title} · ${name} · ${label}">${label}</button>`
    }).join('')}</div>`).join('')}</section>`).join('');
   for(const b of rows.querySelectorAll('button'))b.onclick=()=>update(bind.assignMouse(b.dataset.action,b.dataset.code));
   swap.setAttribute('aria-label','Поменять ЛКМ и ПКМ местами · '+groups.map(g=>g.title).join(' и '));
   update(i===3?'Общие кнопки действуют во всех ситуациях. Сначала освободи их в других вкладках.':'')
  }
 }
 return {settings,commands,mount}
})();
