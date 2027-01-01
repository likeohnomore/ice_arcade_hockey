'use strict';
(()=>{
const {state,keys,motion,geo:{FT,modelUnit,keeperUnit,aimLimit},view,scene,actions,clamp}=Rink;
const {c}=view;
const pos=(s,z=0)=>Rink.camera.project(motion.at(s),z);
// Круг живёт только до синхронного вызова fillPoly3D. Точки строим без временных массивов.
const angles=scene.iceCirclePts(0,0,1,30),markers=angles.map(()=>[0,0,0]);
function ring(s,r,ink,w=3,fill=null){
 s=motion.at(s);
 const x=s.x/FT,y=s.y/FT;
 if(Rink.stadium?.active)return Rink.stadium.active.ring(x,y,r,ink,w,fill,c.globalAlpha);
 for(let i=0;i<angles.length;i++){
  markers[i][0]=x+angles[i][0]*r;markers[i][1]=y+angles[i][1]*r
 }
 scene.fillPoly3D(markers,fill,ink,w)
}
// Передняя дуга вокруг коньков. Зазор сверху оставляет открытыми свитер и клюшку.
// Минимальная толщина задана в экранных пикселях при любом масштабе камеры.
function endurance(s,pt,f){
 const v=Rink.stamina.value(0,s.number);
 const px=f.H/view.h,k=f.k*pt.sp,stroke=clamp(.19*k,2.25*px,3.8*px);
 const gap=Math.max(2.75,clamp(.14*k,2.4,5.5)*.62)+stroke*.5+1.5*px;
 const rx=Math.max(12*px,2.55*k+gap),ry=Math.max(7.5*px,2.55*k*f.Y+gap);
 const start=Math.PI*1.18,arc=Math.PI*1.36;
 const paint=(part,color,w)=>{
  c.beginPath();c.ellipse(pt.sx,pt.sy,rx,ry,0,start,start-arc*part,true);
  c.lineWidth=w;c.strokeStyle=color;c.stroke()
 };
 c.save();c.lineCap='round';
 paint(1,'#0b223b',stroke+2*px);
 if(v>0)paint(v/100,Math.round(v)<30?'#ff5337':Math.round(v)<60?'#ffbd25':'#33eb9c',stroke);
 c.restore()
}
function draw(s,collect=false){
 const model=motion.at(s);
 const pt=pos(s);
 const f=view.optics;
 if(pt.depth>f.D_clip+9||pt.sx<-f.k*9||pt.sx>f.W+f.k*9||pt.sy< -f.k*9||pt.sy>f.H+f.k*15)return;
 const unit=(s.keeper?keeperUnit:modelUnit)/FT;
 if(!collect&&s.referee&&f.Y>.005&&!pt.clipped){
  c.save();c.globalAlpha=s.opacity;ring(s,1.26,null,1,'#0d284526');c.restore()
 }
 if(!collect&&!s.referee&&!f.iceShow&&f.Y>.005&&!pt.clipped){
  ring(s,1.58,null,1,'#0d284533');
  if(state.rules?.reactions&&state.phase==='live'&&state.rules.helpLevel&&state.reactions.active[s.t]?.m===s){
   const q=state.reactions.active[s.t];
   ring(s,2.38,q.kind==='body'?'#d94412':q.kind==='hold'?'#007b84':'#7841bb',2.4)
  }
  if(s.changing||s.transit)ring(s,2.14,'#dc9c29',2,'#ffc55425');
  else if(s.extra)ring(s,1.87,'#008779',2,'#1ccdaa23');
  if(!Rink.post.active&&(state.penaltyShot?.t?s===state.penaltyShot.g:s===state.user)&&!state.aiOnly&&state.phase!=='goal'){
   const own=state.p.holder===s;
   const padCheck=state.mode==='match'&&state.phase==='live'&&!own;
   const color=keys.contest?.pressure?'#047e69':keys.contest?'#075bb7':padCheck&&s.rush?'#ce5100':padCheck&&keys.defense?.pad?'#075bb7':own?'#e83325':s.block>0?'#0063bb':keys.crease?'#ea7700':keys.defense?.held?'#075bb7':state.p.rebound>0?'#ea7700':'#007764';
   const lw=clamp(.14*f.k*pt.sp,2.4,5.5);
   ring(s,2.06,'#fff',lw*2.35,'#ffffff8a');ring(s,2.06,color,lw);
   if(view.device==='pad'&&keys.run&&s.sprint>.1&&s.skating&&!s.brake&&!s.back&&!s.down&&!s.stun&&!s.rush)
    ring(s,2.53,'#eda309',lw*1.12);
   if(padCheck&&s.rush>0){
    // Направление толчка остаётся видимым и при поперечной ТВ-камере.
    const x=model.x/FT,y=model.y/FT,dx=Math.cos(model.face),dy=Math.sin(model.face);
    for(const side of [-1,1])for(const [ink,w] of [['#fff',8],['#ce5100',4]]){
     scene.strokeLine3D(x+dx*3.55,y+dy*3.55,0,
      x+dx*2.35-side*.83*dy,y+dy*2.35+side*.83*dx,0,ink,w)
    }
   }
   if(s.block>0){
    // Дуга показывает сторону блока, штрихи гаснут к концу стойки.
    for(let i=0;i<Math.ceil(14*s.block/.36);i++){
     const a=s.blockAngle-.96+i*.137,b=a+.137;
     scene.strokeLine3D(model.x/FT+2.55*Math.cos(a),model.y/FT+2.55*Math.sin(a),0,
      model.x/FT+2.55*Math.cos(b),model.y/FT+2.55*Math.sin(b),0,'#0063bb',5)
    }
   }
   if(keys.held&&own){
    const load=Rink.actions.shotPower();
    const x=model.x/FT,y=model.y/FT;
    for(let i=0;i<load*40;i++){
     const a=i*Math.PI/20-Math.PI/2,b=a+Math.PI/20;
     scene.strokeLine3D(x+2.42*Math.cos(a),y+2.42*Math.sin(a),0,x+2.42*Math.cos(b),y+2.42*Math.sin(b),0,'#ffb008',5)
    }
   }
  }
 }
 if(!collect&&!s.referee&&!pt.clipped&&!f.replay&&Rink.stamina?.active(s))endurance(s,pt,f);
 const sp=f.invD*pt.sp;
 f.clipLocal=(f.D_clip-pt.depth)/unit;
 f.qx=(pt.sx-f.cx)/f.k*f.invD;f.qy=(pt.sy-f.cy)/f.k*f.invD;f.qz=unit*sp;
 // С камеры у маски близкие фигуры выходили за края собственной
 // текстуры. Сохраняем масштаб у коньков и ограничиваем искажение позы.
 if(f.mask){
  f.qz=Math.min(f.qz,.0028);
  f.qx=clamp(f.qx,-.42,.42);f.qy=clamp(f.qy,-.13,.13)
 }
 const zoom=f.k*unit*pt.sp;
 // Плоскость буфера имеет границы [-76,76] по X и [-91,75] по Y.
 // Маркеры и шкалы уже выведены независимо от силуэта.
 if(pt.sx+76*zoom<0||pt.sx-76*zoom>f.W||pt.sy+75*zoom<0||pt.sy-91*zoom>f.H)return;
 const renderer=Rink.renderer,painter=f.iceShow&&s.performer!==undefined?Rink.iceShow:Rink.players;
 if(collect){
  renderer.start(s);painter.draw(s,model,pt,zoom);renderer.end();return
 }
 renderer.stats.models++;
 if(Rink.stadium?.active){
  const sample=Rink.main.perf||Rink.main.compare?.probe;
  const start=sample?.measuring?performance.now():0;
  renderer.paintStage(s,pt,zoom,s.referee?s.opacity:1);
  if(sample?.measuring){
   const duration=performance.now()-start;
   sample.composite+=duration;sample.models+=duration;sample.visible++
  }
  return
 }
 c.save();if(f.iceShow)c.globalAlpha=s.arrival;else if(s.referee)c.globalAlpha=s.opacity;
 c.translate(pt.sx,pt.sy);c.scale(zoom,zoom);
 const probe=Rink.main.perf||Rink.main.compare?.probe;
 if(probe?.measuring){
  const start=performance.now();
  const gl=renderer.paint(s,c);
  if(!gl)painter.draw(s,model,pt,zoom);
  const duration=performance.now()-start;
  if(gl)probe.composite+=duration;
  probe.models+=duration;probe.visible++
 }else if(!renderer.paint(s,c))painter.draw(s,model,pt,zoom);
 c.restore()
}
function badge(s,text,color){
 const pt=pos(s),f=view.optics;
 if(pt.clipped||pt.sx<45||pt.sx>f.W-45||pt.sy<65||pt.sy>f.H-98)return;
 const y=pt.sy+Math.max(31,f.k*f.Y*pt.sp*2.75);
 c.save();c.font='800 16px Segoe UI, sans-serif';c.textAlign='center';c.textBaseline='middle';
 const width=c.measureText(text).width+18;c.fillStyle=color;c.beginPath();c.roundRect(pt.sx-width/2,y-13,width,26,6);c.fill();
 c.fillStyle='#fff';c.fillText(text,pt.sx,y);c.restore()
}
function surface(){
 const p=state.p,disc=motion.at(p),f=view.optics;
 if(!Rink.stadium?.active)scene.tracks(state.marks);
 c.globalAlpha=1;
 const r=state.rules;
 if(r&&r.helpLevel===2){
  const q=r.delay||r.ice?.visible&&r.ice;
  if(state.phase==='whistle'&&r.last){
   ring(Rink.faceoff.spots[r.last.index],2.2,'#ac5404',3,'#ffb31e70')
  }else if(q&&state.phase==='live'){
   const y=r.delay?Rink.official.line(q.team)/FT:100;
   scene.strokeLine3D(-42,y,0,42,y,0,'#ff9912',4);
   if(r.delay)for(const m of state.men)if(m.t===q.team&&q.numbers.includes(m.number))ring(m,2.7,'#ad5300',3)
  }
 }
 if(Rink.post.active)return;
 const target=Rink.crease.window()===-1&&(keys.contest?.pressure?keys.contest.owner:Rink.defense.pick(state.user,view.device==='pad'&&Rink.bind.casual));
 if(target){
  const ink=keys.contest?.pressure?'#047e69':target===p.holder?'#bf4800':'#7041ac';
  const r=keys.defense?.tap?3.12:2.86;
  ring(target,r,'#fff',6);ring(target,r,ink,3.4)
 }
 const dump=state.user?.intent?.kind==='dump'&&actions.clearVector();
 const bank=!dump&&Rink.bank.plan(),chip=p.chip;
 if(dump){
  const {dx,dy}=dump,x=disc.x/FT,y=disc.y/FT;
  const arm=(l,w=0)=>[x+dx*l-dy*w,y+dy*l+dx*w,0];
  for(const [color,width] of [['#fff',6],['#075baf',3]]){
   for(const tip of [arm(1.5),arm(9,1.65),arm(9,-1.65)])
    scene.strokeLine3D(...tip,...arm(12),color,width)
  }
 }
 if(bank){
  const {rail,target,aimed}=bank;
  c.setLineDash([8,5]);
  const line=(a,b,color)=>scene.strokeLine3D(a.x/FT,a.y/FT,0,b.x/FT,b.y/FT,0,color,3);
  line(disc,rail,aimed?'#005baf':'#497398');
  line(rail,target,aimed?'#00755d':'#497398');
  c.setLineDash([]);
  ring(rail,1.55,'#693e02',2,'#ffb31e');
 }
 const pickup=bank?.target||(chip?.owner===state.user?chip.target:null);
 if(pickup&&state.phase==='live'){
  ring(pickup,3.8,'#fff',5);
  ring(pickup,3.8,'#08775e',2.8,'#12b38824');
  ring(pickup,.65,null,1,'#08775e')
 }
 if(state.phase==='ready'&&state.draw&&!state.aiOnly){
  const cmd=state.draw.accepted||Rink.faceoff.choice();
  const {man,x,y}=Rink.faceoff.pick(0,cmd);
  const target=cmd.kind==='tie'?{x:p.x+cmd.side*48,y:p.y}: {x,y};
  const ink=state.draw.accepted?'#007256':'#106086';
  c.save();
  ring(target,2.4,'#fff',6);ring(target,2.4,ink,3,'#40cea42f');
  c.setLineDash([11,8]);
  scene.strokeLine3D(p.x/FT,p.y/FT,0,target.x/FT,target.y/FT,0,ink,2.6);
  if(cmd.kind==='back'&&state.lines[0].all.length===3)ring(man,1.95,ink,2);
  c.restore()
 }
 const drill=state.dekeDrill;
 if(drill){
  if(drill.gate){
   const {x,y}=drill.gate;
   scene.strokeLine3D((x-27)/FT,y/FT,0,(x+27)/FT,y/FT,0,'#087a76',5);
   for(const side of [-1,1])ring({x:x+side*27,y},.85,'#fff',3,'#087a76')
  }
  if(!drill.challenge&&!drill.duel){
   const path=drill.paths;
   for(let j=Math.max(1,path.length-21);j<path.length;j++){
    const a=path[j-1],b=path[j];
    for(const i of [0,2,4,7])if(a[i]!=null&&b[i]!=null&&(i!==4||b[6])){
     scene.strokeLine3D(a[i]/FT,a[i+1]/FT,0,b[i]/FT,b[i+1]/FT,0,
      i===7?'#1963b076':i===4?'#186bb0':i===2?'#087367':'#c942306e',i===2?3:2)
    }
   }
  }
 }
 const task=state.ruleDrill;
 if(task&&!task.done&&task.marker){
  const {x,y,line}=task.marker;
  if(line!=null)scene.strokeLine3D(-42,line/FT,0,42,line/FT,0,'#078276',4);
  ring({x,y},3.2,'#087a76',3,'#27c99f28')
 }
 if(state.lesson?.guided&&!state.lesson.over){
  const t=Rink.school.target(state.lesson);
  if(t){
   ring(t,t.r/FT,'#fff',5);ring(t,t.r/FT,'#087a76',3,'#27c99f28');
   ring(t,.7,null,1,'#0c8b7b')
  }
 }
 if(state.trial){
  const t=state.trial;
  ring(t.goal,t.radius/FT,'#1461af',4,'#3288e82c');ring(t.goal,.7,null,1,'#104d9d');
 }else if(['solo','free'].includes(state.mode)){
  for(let i=0;i<7;i++){
   const x=i%2?14:-14,y=25+i*18;
   scene.drawIceCircle(x,y,.88,'#9b4533','#e0722c',.16);
   scene.fillPoly3D([[x-f.cosY*.7,y+f.sinY*.7,0],[x+f.cosY*.7,y-f.sinY*.7,0],[x,y,1.95]],'#ff761e','#8b4324',1.2)
  }
 }
 if(!dump&&!state.penaltyShot&&!state.airDrill&&!state.aiOnly&&p.holder===state.user&&state.mode!=='free'&&state.phase!=='whistle'){
  const target=!bank&&actions.bestMate(state.user,...actions.passVector());
  if(target){
   const safe=actions.laneClear(state.user,target);
   const route=Rink.passing.route(state.user,target,p);
   const loft=Rink.flight.passPlan(state.user,target,route);
   ring(target,1.95,'#fff',6);c.setLineDash([9,6]);
   const color=loft?'#1762ba':safe?'#007557':'#c74c0d';ring(target,1.95,color,3);
   const from=pos(p),to=pos(target);
   if(loft){
    const time=loft.vz*2/Rink.flight.gravity;
    const at=u=>[(disc.x+.9*u*(route.tipX-disc.x))/FT,(disc.y+.9*u*(route.tipY-disc.y))/FT,
     Rink.flight.height({vz:loft.vz},u*time)/FT];
    c.setLineDash([]);
    for(let i=0;i<24;i+=2)scene.strokeLine3D(...at(i/24),...at((i+1)/24),color,2.4)
   }else if(!from.clipped&&!to.clipped){
    c.globalAlpha=.6;c.lineWidth=2;c.strokeStyle=color;c.beginPath();c.moveTo(from.sx,from.sy);c.lineTo(to.sx,to.sy);c.stroke();c.globalAlpha=1
   }
   c.setLineDash([]);
  }
  if(keys.held||keys.goalX!==null)ring({x:actions.aimBias(state.user)*aimLimit,y:Rink.G},.45,'#bc2d19',3,'#ff613599')
 }
 if(state.penaltyShot?.t===0&&p.holder===state.user&&(keys.held||keys.goalX!==null))
  ring({x:actions.aimBias(state.user)*aimLimit,y:Rink.G},.45,'#bc2d19',3,'#ff613599');
 if(p.trail.length&&(p.z||p.shot||p.target||p.bounce||chip||p.thread)){
  if(Rink.stadium?.active?.effects){Rink.stadium.active.trail(p,disc);return}
  let prev=p.trail[0];
  for(let i=1;i<=p.trail.length;i++){
   const a=p.trail[i]||disc;
   const opacity=p.bounce ? .72*clamp(1-(state.age-p.bounce.at)/.155,0,1) : .44;
   c.globalAlpha=i/p.trail.length*opacity;
   scene.strokeLine3D(prev.x/FT,prev.y/FT,(prev.z||0)/FT,a.x/FT,a.y/FT,(a.z||0)/FT,p.bounce?'#bc510d':p.z?'#cf7004':'#14283c',p.bounce?3.5:2.4);prev=a
  }c.globalAlpha=1
 }
}
function overlay(){
 const {W,H}=view.optics;
 if(Rink.stadium?.active?.effects)Rink.stadium.active.snow();
 else if(!Rink.quality.economy){
   for(const a of state.dust){
    const q=pos(a,.1);if(!q.clipped)scene.oval(c,q.sx,q.sy,2,2,'#ffffffbf')
   }
 }else if(state.dust.length){
  c.beginPath();
  for(const a of state.dust){
   const q=pos(a,.1);
   if(q.clipped||q.sx< -2||q.sy< -2||q.sx>W+2||q.sy>H+2)continue;
   c.moveTo(q.sx+2,q.sy);c.arc(q.sx,q.sy,2,0,Math.PI*2)
  }
  c.fillStyle='#ffffffbf';c.fill()
 }
 if(state.aiOnly||state.phase==='goal'||state.airDrill||Rink.post.active)return;
 for(const s of state.men){
  if(s.t)continue;
  const {sx:x,sy:y,clipped}=pos(s);
  if(!view.viewWide&&(clipped||x<12||x>W-12||y<24||y>H-25)){
   const u=clamp(x,22,W-22),v=clamp(y,Math.max(78,64*H/view.h),H-Math.max(69,54*H/view.h));
   c.save();c.translate(u,v);c.rotate(Math.atan2(y-v,x-u));c.beginPath();c.moveTo(12,0);c.lineTo(-8,-9);c.lineTo(-8,9);c.closePath();c.fillStyle=s===state.user?'#00694a':'#d5291b';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();c.restore();continue
  }
  if(state.p.holder===state.user&&s!==state.user&&(state.mode==='trio'||s.role==='cut')&&Rink.dist(s,state.p)>42)
   badge(s,s.role==='cut'?'ВЫХОД':s.role==='wing'?'ФЛАНГ':'СТРАХОВКА','#092543ed')
 }
}
Object.assign(Rink.actors,{draw,surface,overlay});
})();
