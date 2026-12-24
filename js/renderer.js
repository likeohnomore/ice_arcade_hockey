// Гибрид. Атлас поз с цветом и глубиной строится по мере игры в форме текущих команд.
'use strict';
Rink.renderer=(()=>{
 const {state:s,view:v,motion,geo:{FT}}=Rink;
 const stats={path:'cpu',models:0,sprites:0,bakes:0,webglModels:0,triangles:0,bytes:0,reason:null};
 const slots=[],capacity=32;
 let enabled=true,active=false,first,second,events,round,scale,lastTick=0,cursor=0;
 function clear(){slots.length=0;cursor=stats.bytes=0}
 function prepare(f){
  stats.models=stats.bakes=stats.sprites=0;stats.path='cpu';
  active=enabled&&v.screen==='play'&&s.phase==='live'&&!!s.p;
  if(!active)return;
  const rate=Rink.quality.scale(f);
  if(events!==s.events||round!==s.serial||s.tick<lastTick||scale!==rate){
   clear();events=s.events;round=s.serial;scale=rate
  }
  lastTick=s.tick;
  const p=motion.at(s.p);
  first=second=null;
  let best=Infinity,next=Infinity;
  for(const body of s.men){
   if(body===s.user)continue;
   const m=motion.at(body),d=(m.x-p.x)**2+(m.y-p.y)**2;
   if(d<best){second=first;next=best;first=body;best=d}
   else if(d<next){second=body;next=d}
  }
 }
 function eligible(body,m,f){
  if(!active||body.keeper||body===s.user||body===first||body===second||
     body===s.p.holder||body===s.p.target||body===s.pin?.h||body===s.pin?.d||
     f.clipLocal<100||m.rush>0||m.challenge||m.follow>0||m.poke>0||m.movePuck||
     m.stun||m.down||m.block>0||m.goalPose||m.changing||m.transit||m.box>0||
     m.drawLock>0||m.braking>.25||m.bump&&s.age-m.bump.at<.35||
     Rink.shoulder.fallPose(m)?.tilt||Rink.visibleWind(m)>0)return false;
  const p=motion.at(s.p);
  return (m.x-p.x)**2+(m.y-p.y)**2>(9*FT)**2
 }
 // Сопоставляем углы по кратчайшей дуге. Дальний игрок тоже меняет
 // положение на каждом кадре. Поза переиспользуется только в пределах допуска.
 const delta=(a,b)=>Math.abs(Rink.diff(a,b));
 function find(body,m,f){
  const kit=s.uniform?.sets[m.t];
  let hit,score=Infinity;
  for(const a of slots){
   if(a.body!==body||a.kit!==kit||a.number!==m.number||a.side!==m.side||a.back!==m.back||
     a.team!==m.t||Math.abs(a.drive-m.drive)>.14||Math.abs(a.lean-m.lean)>.14||
     Math.abs(a.stop-m.braking)>.1||Math.abs(a.speed-Rink.speed(m))>38||
     Math.abs(a.y-f.Y)>.009||Math.abs(a.sin-f.sinY)>.019||Math.abs(a.cos-f.cosY)>.019||
     Math.abs(a.qx-f.qx)>.017||Math.abs(a.qy-f.qy)>.017||Math.abs(a.qz-f.qz)>.00025||
     delta(a.head,m.glance)>.17||delta(a.course,m.course)>.11)continue;
   const turn=delta(a.face,m.face),phase=delta(a.step,m.step)*Math.max(m.drive,a.drive);
   if(turn>.085||phase>.36||Math.abs(a.swing-m.transfer)>.21)continue;
   const error=turn*3+phase;
   if(error<score){score=error;hit=a}
  }
  if(hit){stats.sprites++;stats.path='sprites'}
  return hit
 }
 function bake(body,m,f,grip){
  const a=slots[cursor]||{},before=a.color?.byteLength||0;
  if(!Rink.mesh.saveSprite(a))return;
  Object.assign(a,{body,kit:s.uniform?.sets[m.t],number:m.number,team:m.t,side:m.side,back:m.back,
   drive:m.drive,lean:m.lean,stop:m.braking,speed:Rink.speed(m),y:f.Y,sin:f.sinY,cos:f.cosY,
   qx:f.qx,qy:f.qy,qz:f.qz,head:m.glance,course:m.course,face:m.face,step:m.step,swing:m.transfer,grip});
  slots[cursor]=a;cursor=(cursor+1)%capacity;
  stats.bytes+=2*(a.color.byteLength-before);stats.bakes++
 }
 return {id:'sprites',stats,prepare,eligible,find,bake,
  toggle(){enabled=!enabled;active=false;clear()},
  get enabled(){return enabled},get label(){return enabled?'Спрайты + 3D':'CPU · 05.06d.1'}}
})();
