// Процедурная анимация в координатах площадки. Здесь нет изменений физики.
'use strict';
(() => {
const { PI, TAU, arena, clamp, keys, speed, state, tune } = Rink;
const { c } = Rink.view;

const snow='#f9ffff';
function puckDraw(){
 if(state.mode==='free'||state.p.frozen)return;
 if((state.p.shot||state.p.target)&&state.p.trail.length>0){
  let a=state.p.trail[0];
  for(let i=1;i<=state.p.trail.length;i++){
   const b=state.p.trail[i]||state.p, k=i/state.p.trail.length;
   c.globalAlpha=k*(state.p.shot?.52:.32);
   arena.line(a.x,a.y,b.x,b.y,'#183b62',.9+3.4*k);
   a=b
  }
  c.globalAlpha=1
 }
 c.save();c.translate(state.p.x,state.p.y);c.scale(.81,.8);c.translate(-state.p.x,-state.p.y);
 arena.oval(state.p.x+1,state.p.y+2,8.1,5.6,'#06162b55');
 arena.oval(state.p.x,state.p.y,6.6,5.8,'#060e1a',snow,1.35);
 arena.oval(state.p.x,state.p.y-1.6,5.8,4.1,'#203049');
 arena.line(state.p.x-3,state.p.y-3,state.p.x+.45,state.p.y-3,'#67829e',1.2);c.restore()
}

function marker(s){
 if(s!==state.user||state.aiOnly||state.phase==='goal')return;
 const owns=state.p.holder===s;
 const danger=state.p.rebound>0&&state.p.attackSide===0;
 const color=danger?'#e67511':owns?'#dd3a24':'#00896e';
 arena.oval(s.x,s.y+3,22.8,12.3,'#34608913',snow,4);
 arena.oval(s.x,s.y+3,22.8,12.3,'',color,2.25);
 arena.shape([[s.x-6,s.y+27],[s.x+6,s.y+27],[s.x,s.y+19]],color,snow,1.7);
 if(keys.held&&owns){
  c.beginPath();c.ellipse(s.x,s.y+3,24.8,14.4,0,-PI/2,-PI/2+TAU*clamp((state.age-keys.start)/tune.releaseTime,0,1));
  c.strokeStyle='#ffae13';c.lineWidth=3.1;c.stroke()
 }
}
// Таз следует движению, плечи разворачиваются за броском, голова следит за шайбой.
function drawSkater(s){
 c.save();
 const v=clamp(speed(s)/280,0,1.2);
 const shadow=c.createRadialGradient(s.x+5,s.y+3,3,s.x+5,s.y+3,26);
 shadow.addColorStop(0,'#1c45644d');shadow.addColorStop(1,'#18476300');
 arena.oval(s.x+5,s.y+3,24+v*4,10,shadow);
 for(const side of [-1,1]){
  const b=Rink.skating.blade(s,side);
  if(s.down<=0)arena.oval(b.x+1,b.y+1,7.9,2.1,b.lift>.4?'#0c496224':'#0a385d51','',1,b.angle)
 }
 marker(s);
 Rink.players.draw(s);
 c.restore()
}
function drawGoalie(s){
 arena.oval(s.x+1,s.y+4,24+s.drop*8,9.25,'#1739523a');
 Rink.players.draw(s)
}
Object.assign(Rink.actors,{drawSkater,drawGoalie,marker,puckDraw});
})();
