// Вне матча. И тот же экран эксперимента на свистке в пробной игре.
'use strict';
Rink.scrumPanel=(()=>{
 const {state:s,view,ui,scrum:a,clamp}=Rink,{$}=view;
 let elapsed=0,painted=-1,device='';
 function open(screen,title,text,choices,tag){
  view.screen=screen;$('home').hidden=$('hud').hidden=$('pad').hidden=true;
  ui.panels(title,text,choices,tag);
  $('panel').querySelector?.('button')?.focus?.({preventScroll:true})
 }
 function menu(){
  ui.lobby();
  open('scrumMenu','Стычки и драки','Ты за красных. Только в этом эксперименте возможна драка после свистка.',[
   ['Стычка после свистка',()=>start('offer'),'hot','Прими вызов или погаси конфликт. После драки обоим по 5 минут.'],
   ['Соперник отказывается',()=>start('refusal'),'','Попробуй предложить поединок аккуратному сопернику.'],
   ['Чистая борьба',()=>start('clean'),'','Атакуй через центр. Синие играют как обычно.'],
   ['Два грубых приёма',()=>start('repeat'),'','Та же атака. Следи за решением синего №97.'],
   ['Пробный матч 5×5',()=>start('match'),'','Реакции включены. После грубости возможны две стычки за игру.'],
   ['Назад',back,'muted']
  ],'Тренировка  /  Эксперимент')
 }
 function start(mode){
  a.practice(mode);Rink.camera.updateCam(1);ui.showHUD();
  if(a.current())show()
 }
 function back(){
  if(view.screen==='scrumMenu'){ui.lobby();ui.practices();return}
  if(!a.current())return;
  if(a.current().phase==='result')return resume();
  if(a.back())show()
 }
 function resume(){
  if(!a.resume())return;
  Rink.camera.updateCam(1);$('hud').hidden=false;ui.resumeGame()
 }
 function decide(id){if(a.choose(id))show()}
 function move(i){
  if(!a.play(i))return;
  for(const btn of $('panel').querySelectorAll('.duelMove'))btn.disabled=true;
  frame(0)
 }
 const reasons={leave:'Разошлись без драки',mate:'Партнёр развёл игроков',ref:'Судья остановил стычку',declined:'Соперник отказался'};
 function show(){
  const q=a.current();if(!q)return;
  ui.clearInput();device=view.device;painted=-1;elapsed=0;
  let title='Стычка',note='',buttons=[];
  const id=q.ids,playing=q.phase==='play'||q.phase==='motion',done=q.phase==='result';
  const face='Вбрасывание · '+Rink.rulePanel.point(q.stop.index);
  if(q.phase==='offer'){
   note=(q.agreed?'Синий №'+id[1]+' предлагает драку.':'Синий №'+id[1]+' держит дистанцию.')+
    ' Можно уйти без нового штрафа.';
   buttons=[['Разойтись',()=>decide('leave'),'calm'],['Позвать партнёра',()=>decide('mate')],
    [q.agreed?'Принять вызов':'Предложить драку',()=>decide('accept'),'duelAccept','При согласии обоим по 5 минут.'],
    ['Вмешательство судьи',()=>decide('ref'),'muted']]
  }else if(playing){
   title='Драка · раунд '+(q.round+1);
   const rival=a.intention();
   const prev=q.log.at(-1);
   const prompts=['Удар сильнее захвата','Блок останавливает удар','Захват раскрывает блок'];
   note='<b>Синий №'+id[1]+' · '+a.clues[rival].toLowerCase()+'</b>'+
    (prev?'<span class="exchange">'+a.moves[prev.move]+' / '+a.moves[prev.rival]+' · '+(prev.winner<0?'ничья':prev.winner?'очко синим':'очко красным')+'</span>':
     '<span class="exchange">До двух очков или трёх раундов</span>');
   buttons=a.moves.map((name,i)=>[name,()=>move(i),'duelMove m'+i,prompts[i]]);
   buttons.push(['Остановить драку',back,'muted stopFight'])
  }else{
   const [red,blue]=q.score;
   title=q.reason==='finished'?(red===blue?'Ничья в драке':red>blue?'Красный победил':'Синий победил'):reasons[q.reason];
   note=q.accepted?'Оба на скамейке на 5 минут. Выйдут сменщики. Счёт матча не меняется.':'Дополнительных штрафов нет.';
   note+='<span class="exchange">'+face+(q.stop.reason==='penalty'?' · исходное удаление в силе':'')+'</span>';
   buttons=[['К вбрасыванию',resume,'calm'],['К упражнениям',menu,'muted']];
   if(s.contactLab.mode!=='match')buttons.splice(1,0,['Повторить',()=>start(s.contactLab.mode)])
  }
  const score=q.accepted?q.score.join(' — '):Rink.penalties.sizes().join('×');
  const arena='<div class="duelRink"><canvas aria-hidden="true" id="duelCanvas" width="912" height="396"></canvas>'+
   '<div class="duelNames"><b>'+(s.clubs?.[0]?.abbr||'КРА')+' · '+id[0]+'</b><strong>'+score+'</strong><b>'+(s.clubs?.[1]?.abbr||'СИН')+' · '+id[1]+'</b></div></div>';
  open('scrum',title,arena+'<div class="duelNote" aria-live="polite">'+note+'</div>',buttons,
    (done?'Итог':playing?'Поединок':Rink.official.reasons[q.stop.reason])+'  /  Эксперимент');
  $('panel').classList.toggle('duelActive',playing);
  if(playing)shortcuts();
  draw(q)
 }
 function shortcuts(){
  device=view.device;
  const keys=device==='pad'?[2,0,3].map(n=>Rink.bind.label(n,'pad')):device==='touch'?[]:['J','K','L'];
  $('panel').querySelectorAll('.duelMove').forEach((btn,i)=>{
   btn.dataset.shortcut=keys[i]||''
  })
 }
 function key(e){
  const i=['KeyJ','KeyK','KeyL'].indexOf(e.code);
  if(i<0||!['play','motion'].includes(a.current()?.phase))return false;
  e.preventDefault();if(!e.repeat){Rink.controls.device('keyboard');move(i)}
  return true
 }
 function pad(press){
  const q=a.current();
  if(!q||!['play','motion'].includes(q.phase))return false;
  if(press(1)||press(9)){back();return true}
  const index=[2,0,3].findIndex(i=>press(i));
  if(index>=0)move(index);
  return true
 }
 // Продолжительность анимации не влияет на время и штрафные часы.
 function frame(dt){
  const q=a.current();if(!q)return;
  if(a.advance(dt)){show();return}
  if(device!==view.device)shortcuts();
  elapsed+=dt;
  if(elapsed-painted<(q.phase==='motion'?1/45:1/18)||view.reduce&&painted>=0&&q.phase!=='motion')return;
  draw(q)
 }
 function draw(q){
  const ctx=$('duelCanvas')?.getContext?.('2d');if(!ctx?.save||!Rink.players?.confrontation)return;
  painted=elapsed;
  const moving=q.phase==='motion',turn=moving?q.log.at(-1):null;
  const u=moving?(view.reduce?.5:q.t):0;
  const end=q.phase==='result',intro=q.phase==='offer';
  const poses=[0,1].map(t=>{
   const move=turn?(t?turn.rival:turn.move):t&&!end&&!intro?a.intention():-1;
   const hit=turn&&turn.winner>=0&&turn.winner!==t;
   const reach=Math.sin(Math.PI*clamp((u-.04)/.85,0,1))**2;
   const breathe=view.reduce?0:Math.sin(elapsed*4+(t?2:0));
   return {strike:move===0?reach:0,grab:move===2?(moving?reach:.33):0,
    block:move===1?(moving?Math.sin(u*Math.PI):.86):0,
    step:reach,recoil:hit?Math.sin(Math.PI*clamp((u-.36)/.64,0,1)):0,breathe,rest:end?1:intro?.54:0}
  });
  const w=ctx.canvas.width,h=ctx.canvas.height,unit=h/94;
  ctx.save();ctx.clearRect(0,0,w,h);
  const grad=ctx.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'#122c48');grad.addColorStop(.28,'#365775');grad.addColorStop(.281,'#c7ddea');
  grad.addColorStop(.48,'#ecf5f9');grad.addColorStop(.481,'#f1bb45');grad.addColorStop(.505,'#d7e8f4');grad.addColorStop(1,'#f6fcff');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  for(let i=0;i<8;i++){
   ctx.fillStyle='#192e494d';ctx.fillRect((i+.5)*w/8,0,4,.28*h)
  }
  ctx.fillStyle='#c13b42';ctx.fillRect(0,.28*h,w,6);
  ctx.strokeStyle='#c751575c';ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(w/2,h*.85,w*.34,h*.19,0,0,Math.PI*2);ctx.stroke();
  ctx.translate(w/2,h*.88);ctx.scale(unit,unit);
  for(const sign of [-1,1]){
   ctx.fillStyle='#3760863d';ctx.beginPath();ctx.ellipse(sign*(end?31:23),0,20,3.8,0,0,Math.PI*2);ctx.fill()
  }
  const third=q.reason==='ref'?'ref':q.reason==='mate'?s.lines[0].all.find(m=>m.number!==q.ids[0])?.number:null;
  if(third){ctx.beginPath();ctx.ellipse(0,1.3,17,3.8,0,0,Math.PI*2);ctx.fill()}
  Rink.players.confrontation(ctx,q.ids,poses,third);ctx.restore()
 }
 return {menu,start,show,back,key,pad,frame}
})();
