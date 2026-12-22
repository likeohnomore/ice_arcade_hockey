// Цикл экрана с фиксированным шагом моделирования.
'use strict';
(() => {
const { camera: lens, controls, dt, match, state, ui, view } = Rink;

let acc=0,last=0;
let lastScreen='';
function loop(now){
 const elapsed=Math.min(.08,(now-(last||now))/1000);last=now;
 Rink.pad.poll(now);
 if(view.screen==='play'||view.screen==='home'){
  if(view.screen==='play'&&view.stickID===null&&!view.demonstrating&&view.device!=='pad'&&state.phase!=='goal')controls.dirKeys();
  if(view.stickID!==null)controls.stickMove();
  const slowContact=(state.checkDrill?.kind||state.boardDrill&&state.pin)&&!view.reduce;
  const drill=state.dekeDrill;
  const rate=drill?.demo ? .29 : drill&&!drill.challenge&&!drill.duel ? (drill.id==='reach' ? .32 : .55) : 1;
  acc+=elapsed*(view.screen==='home' ? .7 : view.demonstrating ? .275 : drill ? rate :
   state.creaseDrill&&!view.reduce ? .29 : slowContact ? .48 : 1);
  while(acc>=dt){
   if(view.demonstrating){ui.teachPass();if(view.screen==='example'){acc=0;break}}
   match.tick();acc-=dt;if(view.screen==='end')break
  }
  lens.updateCam(elapsed);ui.showHUD()
 }
 if(view.screen==='play'||view.screen==='home'||lastScreen!==view.screen||view.redraw)lens.render();
 lastScreen=view.screen;view.redraw=false;requestAnimationFrame(loop)
}
ui.lobby();lens.resize();requestAnimationFrame(loop)

})();
