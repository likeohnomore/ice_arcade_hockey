// Все координаты сцены в футах. Экранные координаты заданы на высоте 1080.
'use strict';
(()=>{
const {state,view,profiles,scene,motion,clamp,mix,geo:{FT}}=Rink;
const {can,c}=view,rad=Math.PI/180;
const f=view.optics={W:1920,H:1080,k:20,worldX:0,worldY:100,cx:960,cy:540,cosY:1,sinY:0,Y:.53,Z:.85};
// Камеры экрана ведут настоящую и интерполированную шайбу.
const track={sx:0,sy:0,lastRound:-1,transfer:null},paintTrack={...track},paint={...f};
// Для ввода воспроизводим ту же проекцию один раз на такт. Иначе при
// удержании одной клавиши направление зависело бы от числа кадров экрана.
const input={...f},inputTrack={...track};
let inputMatch=null;
function stepInput(seconds){
 if(view.screen!=='play'||!state.user||!view.w||!view.h||view.demonstrating)return;
 if(inputMatch!==state.events){
  Object.assign(input,f);Object.assign(inputTrack,track);inputMatch=state.events
 }
 try{follow(seconds,input,inputTrack,original)}finally{scene.frame(f)}
}
function controlsFrame(){
 return inputMatch&&inputMatch===state.events&&view.screen==='play'?input:f
}
let separate=false;
const original=m=>m;
function sizeBuffer(){
 view.dpr=Rink.quality.dpr(devicePixelRatio);
 const w=Math.max(1,Math.round(view.w*view.dpr)),h=Math.max(1,Math.round(view.h*view.dpr));
 if(can.width!==w)can.width=w;
 if(can.height!==h)can.height=h
}
function resize(){
 view.w=innerWidth||1;view.h=innerHeight||1;sizeBuffer();updateCam(1)
}
function project(s,h=0){return scene.project(s.x/FT,s.y/FT,h)}
function mouse(x,y){
 const ref=controlsFrame();
 if(ref.Y<.015)return null;
 if(ref!==f)scene.frame(ref);
 try{
  const p=scene.inverseIce(x*ref.W/view.w,y*ref.H/view.h);
  return p&&{x:p[0]*FT,y:p[1]*FT}
 }finally{if(ref!==f)scene.frame(f)}
}
// Обратное дифференциальное преобразование в точке игрока.
// Сохраняем отклонение стика и скорость при любом угле и приближении.
function vector(x,y,s=state.user,ref=f){
 if(!x&&!y)return [0,0];
 const {cosY:a,sinY:b,Y,Z,invD,worldX,worldY}=ref;
 let u=x,v=y;
 if(s&&Y>=.015){
  const dx=s.x/FT-worldX,dy=s.y/FT-worldY;
  const l=dx*a-dy*b,d=(dx*b+dy*a)*Z;
  u=x*Y-l*Z*invD*y;v=y*Math.max(.16,1-d*invD)
 }
 const norm=Math.hypot(x,y)/(Math.hypot(u,v)||1);
 const clean=n=>Math.abs(n)<1e-10?0:n;
 return [clean((u*a+v*b)*norm),clean((-u*b+v*a)*norm)]
}
function inputVector(x,y,s){return vector(x,y,s,controlsFrame())}
// Тот же локальный базис, что в inputVector(), но из координат льда на экран.
// Направление движения на диагонали отличается от простого поворота на yaw.
function screenHeading(a,s=state.user){
 const ref=controlsFrame(),yaw=Math.atan2(ref.sinY,ref.cosY),b=a+yaw;
 if(!s||ref.Y<.015)return b;
 const dx=s.x/FT-ref.worldX,dy=s.y/FT-ref.worldY;
 const l=dx*ref.cosY-dy*ref.sinY,d=(dx*ref.sinY+dy*ref.cosY)*ref.Z;
 const y=Math.sin(b)/Math.max(.16,1-d*ref.invD);
 return Math.atan2(y*ref.Y,Math.cos(b)+l*ref.Z*ref.invD*y)
}
function axes(f){
 const yaw=(f.sideCam?90-(f.wide?0:f.diag*clamp((100-f.worldY)/56,-1,1)):0)*rad;
 f.cosY=Math.cos(yaw);f.sinY=Math.sin(yaw);
 const dist=f.invD?f.Z/f.invD:0;
 f.camX=f.worldX+dist*f.sinY;f.camY=f.worldY+dist*f.cosY;
 scene.frame(f)
}
function updateCam(elapsed){
 view.redraw=true;if(!view.w||!view.h||!state.user)return;
 if(elapsed>=.25)motion.reset();
 const show=motion.active&&view.screen==='play';
 if(show&&!separate){Object.assign(paint,f);Object.assign(paintTrack,track)}
 follow(elapsed,f,track,Rink.post.active?Rink.post.at:original);
 if(elapsed>=.25||view.screen!=='play')inputMatch=null;
 if(show){
  try{follow(elapsed,paint,paintTrack,motion.at)}
  finally{scene.frame(f)}
 }
 separate=show;
 Object.assign(view.camera,{x:f.worldX*FT,y:f.worldY*FT,z:f.k/FT*view.h/f.H,cx:f.cx*view.h/f.H,cy:f.cy*view.h/f.H});
 if(state.phase==='goal'){
  const pos=scene.project(0,Rink.opp(state.goalTeam)/FT,1);
  view.$('banner').style.top=pos.sy>f.H*.5?'24%':'68%';
 }else view.$('banner').style.top=''
}
function fitRink(f,room,scale){
 const {W,sideCam:side,invD}=f;
 // В перспективе ближняя торцевая линия крупнее дальней. Учитываем реальный контур.
 let fit=Infinity;
 for(const a of scene.RINK_LOOP){
  const [u,v,d]=scene.camSpace(a.x,a.y);
  const ratio=Math.max(.16,1-d*invD);
  fit=Math.min(fit,(W*.475)*ratio/(Math.abs(u)||.001),room*.47*ratio/(Math.abs(v)||.001))
 }
 f.k=Math.min(fit,side?W/209:W/90);f.fitted=f.k/scale*100;
 scene.frame(f)
}
// Тот же профиль и отступы, что в матче. Центр льда вместо слежения за шайбой.
// Не меняем ни камеру ввода, ни накопленное сглаживание матча.
function centerLens(){
 const lens={worldX:0,worldY:100};
 try{follow(0,lens,{},original,true);return lens}
 finally{scene.frame(view.optics)}
}
function follow(elapsed,f,panState,at,centered=false){
 let {sx,sy,lastRound,transfer}=panState;
 const p=profiles.current(),home=!centered&&view.screen==='home',side=!home&&profiles.side;
 const w=view.w,h=view.h,W=1080*w/h,H=1080,phone=view.touch,wide=!home&&p.mode===3;
 const angle=(home?31:p.tilt)*rad,Y=Math.sin(angle),Z=Math.cos(angle);
 const invD=((home?60:p.persp)/100)/(side?138:128);
 const yRef=Math.max(Y,.22);
 const scale=side?Math.min(H*.8/(85*yRef),W/96):Math.min(H/(86*Math.sin(32*rad)),W/94);
 const top=home?0:Math.min(.147, (h<=500?47:60)/h)*H;
 const padHeight=Math.min(.46*H,(h<=570?151:160)*H/h);
 const bot=home?0:phone?(wide?padHeight:H*.07):Math.min(.1,45/h)*H;
 const room=H-top-bot;
 let k=scale*p.zoom/100;
 if(!wide&&w/h<1.12)k=Math.min(H/62,W/(side?65:55))*p.zoom/100;
 // Первые два урока крупнее. В дуэли и серии оставляем масштаб матча.
 const study=!centered&&state.dekeDrill;
 const close=study&&study.index<2&&!study.duel&&!study.challenge&&!wide&&!home&&view.screen!=='lens';
 if(close){
  const cross=side&&study.gate?Math.max(43,(study.startY-study.gate.y)/FT+13):43;
  const limit=Math.min(W/(side?cross:32),room/((side?27:42)*Math.max(.5,Y)+8));
  k=Math.max(k,Math.min(k*(phone?1.58:1.32),limit))
 }
 if(home)k=Math.min(W/(w>h?63:36),H/(w>h?42:76));
 Object.assign(f,{sideCam:side,wide,diag:p.diag,Y,Z,invD,D_clip:invD?.8/invD:1e9,W,H,
   markerMode:home||Rink.post.active?'off':p.marker||'always',k,cx:home&&w>h?W*.729:W/2,cy:home&&w<=h?H*.245:(H+top-bot)/2});
 if(centered){axes(f);if(wide)fitRink(f,room,scale);return}
 const snap=elapsed>=.25||state.serial!==lastRound;lastRound=state.serial;
 const puck=at(state.mode==='free'?state.user:state.p),owner=at(state.user);
 const vx=clamp(puck.vx*.12/FT,-9,9),vy=clamp(puck.vy*.12/FT,-10,10);
 // Во время свистка игроки ещё на старых местах. На телефоне переводим
 // камеру к следующей точке до расстановки, сохраняя объектив матча.
 const mobile=phone&&!wide&&!home&&view.screen!=='lens'&&state.rules&&!state.draw?.practice;
 const call=mobile&&state.phase==='whistle'&&state.rules.last;
 const spot=call?Rink.faceoff.spots[call.index]:mobile&&state.phase==='ready'&&state.draw?.spot;
 if(!call)transfer=null;
 let pan=1;
 if(call){
  if(transfer?.call!==call)transfer={call,x:f.worldX,y:f.worldY,sx,sy,duration:state.stageTime};
  const u=clamp(1-(state.stageTime-.20)/Math.max(.01,transfer.duration-(Rink.post.active ? .56 : .32)),0,1);
  pan=view.reduce||snap?1:u*u*(3-2*u);
  if(pan===1)transfer.done=true;
  if(transfer.done)pan=1
 }
 let x=puck.x/FT,y=puck.y/FT;
 if(!wide){
  x+=vx;y+=vy;
  if(state.p.target){const target=at(state.p.target);x=mix(x,target.x/FT,.18);y=mix(y,target.y/FT,.18)}
  if(!home&&state.mode!=='free'&&state.phase==='live'){
   if(state.p.holder?.t===0)y-=5;else if(state.p.holder?.t===1)y+=5;
   if(!state.aiOnly){x=mix(x,owner.x/FT,.1);y=mix(y,owner.y/FT,.1)}
  }
  if(state.trial){x=(state.trial.start.x+state.trial.goal.x)/(2*FT);y=(state.trial.start.y+state.trial.goal.y)/(2*FT)}
  const extent=side?W/k:room/(k*yRef),width=side?room/(k*yRef):W/k;
  const edge=home?12:clamp(extent*.45,9,92);
  const flex=Math.max(home?26:0,44-width*.4);
  x=clamp(x*(home?.85:side?.32:.44),-flex,flex);
  y=clamp(y,edge,200-edge);
  if(close){
   // Ведём пару от средней точки к игроку без рывка вслед за крюком.
   const u=at(study.u),m=at(study.foe);
   x=(u.x+clamp((m.x-u.x)*.34,-22,22))/FT;
   const ahead=side&&study.gate?Math.min(m.y,study.gate.y):m.y;
   y=(u.y+clamp((ahead-u.y)*.49,-109,0)-5)/FT;
   if(phone)f.cy=H*(h>550?.47:.45)
  }
  if(state.phase==='goal'){y=state.goalTeam?200-edge:edge;x*=.35}
  const focus=Rink.post.focus;
  if(focus){x=focus.x/FT*.45;y=clamp((focus.y+Rink.dir(focus.t)*72)/FT,edge,200-edge)}
  // На учебной точке удерживаем в кадре крайних и адресата оттяжки.
  // Во время приёма камера остаётся на точке, даже когда шайба меняет курс.
  if(spot){
   x=spot.x/FT*(side?.68:.76);
   y=spot.y/FT;
   if(call){x=mix(transfer.x,x,pan);y=mix(transfer.y,y,pan)}
  }else if((state.draw?.practice||!phone&&state.rules&&state.draw?.index&&(state.phase==='ready'||state.phase==='live'&&!state.draw.done))&&!home&&view.screen!=='lens'){
   const spot=state.draw.spot;
   x=spot.x/FT-Math.sign(spot.x)*3;y=spot.y/FT;
   f.k=Math.min(f.k,W/(side?66:58),room/(side?66:60)/Math.max(.5,Y));
   if(phone&&h>530)f.cy=(H+top-padHeight)/2+Math.min(49,H*.045);
   if(!side)f.cy+=clamp((spot.y/FT-100)/69,0,1)*clamp((h-500)/245,0,1)*H*.124;
   if(phone&&h<=530)f.cy=H*.54
  }
 }else{x=0;y=100}
 if(state.airDrill&&!wide&&!home&&view.screen!=='lens'){
  const q=state.airDrill;
  x=0;y=Rink.opp(q.t)/FT-Rink.dir(q.t)*(q.index===2?23:14);
  f.k=Math.min(W/(side?56:33),room/((side?27:52)*Math.max(.42,Y)+11));
 }
 const attempt=state.penaltyShot&&!wide&&!home&&state.phase==='live'&&view.screen!=='lens';
 if(attempt){
  const q=state.penaltyShot;
  x=(at(q.u).x+puck.x)/(4*FT);y=(at(q.u).y+Rink.opp(q.t))/(2*FT);
  f.k=Math.min(k*(phone?1.45:1.2),W/40);
 }
 const smooth=snap||wide||spot?1:1-Math.exp(-elapsed*(Rink.post.focus?3:state.phase==='goal'?8:10));
 f.worldX=mix(f.worldX,x,smooth);f.worldY=mix(f.worldY,y,smooth);
 axes(f);
 // Штрафной бросок. Видны оба участника, створ и шайба. Пока
 // нападающий сближается, кадр постепенно становится крупнее.
 if(attempt){
  const {u,g,t}=state.penaltyShot;
  const ceiling=Math.min(h*.29,phone?95:108)*H/h,base=H-Math.min(h*.17,phone?72:62)*H/h;
  const margin=Math.min(W*.135,120);
  let l=Infinity,r=-Infinity,a=Infinity,b=-Infinity;
  for(const body of [at(u),at(g),puck,{x:0,y:Rink.opp(t)}]){
   const w=body===puck?1:4.5;
   for(const dx of [-w,w])for(const z of [0,6.6]){
    const pt=scene.project(body.x/FT+dx,body.y/FT,z);
    l=Math.min(l,pt.sx-f.cx);r=Math.max(r,pt.sx-f.cx);
    a=Math.min(a,pt.sy-f.cy);b=Math.max(b,pt.sy-f.cy)
   }
  }
  const fit=Math.min(1,(W-2*margin)/Math.max(1,r-l),(base-ceiling)/Math.max(1,b-a));
  f.k*=fit;f.cy=(base+ceiling-(a+b)*fit)/2;f.cx=(W-(r+l)*fit)/2;scene.frame(f)
 }
 // При сравнении траекторий кадр не следует за шайбой. Оставляем весь
 // створ ниже подсказки, даже когда телефон повёрнут горизонтально.
 if(state.airDrill&&!wide&&!home&&view.screen!=='lens'){
  const q=state.airDrill,gy=Rink.opp(q.t)/FT;
  const near=gy-Rink.dir(q.t)*(q.index===2?44:33);
  const ceiling=Math.min(h*.305,h<=500?93:108)*H/h;
  const bottom=H-Math.min(h*.23,phone?80:55)*H/h;
  let lo=Infinity,hi=-Infinity;
  for(const x of [-4,4])for(const y of [gy,near])for(const z of [0,6]){
   const dy=scene.project(x,y,z).sy-f.cy;
   lo=Math.min(lo,dy);hi=Math.max(hi,dy)
  }
  const fit=Math.min(1,(bottom-ceiling)/Math.max(1,hi-lo));
  f.k*=fit;f.cy=(ceiling+bottom-(lo+hi)*fit)/2;scene.frame(f)
 }
 if(wide)fitRink(f,room,scale);
 // Мягкое сопровождение у края с жёсткой гарантией видимости шайбы на быстрых передачах.
 let tx=0,ty=0;
 const a=project(puck),board=phone&&!home;
 if(spot){
  // Стик выбирает фланг, его касание не должно сдвигать лед под игроком.
  sx=call?transfer.sx*(1-pan):0;sy=call?transfer.sy*(1-pan):0
 }else if(Rink.post.focus&&!wide){
  // Оставляем вратаря в кадре между плашкой сирены и кнопкой итогов.
  const goal=project(Rink.post.focus),ease=snap?1:1-Math.exp(-elapsed*5);
  const height=Math.min(1,Rink.post.elapsed);
  const weight=height*height*(3-2*height);
  const dx=clamp(goal.sx,W*.2,W*.8)-goal.sx,dy=clamp(goal.sy,H*.33,H*.76)-goal.sy;
  sx=mix(sx,dx*weight,ease);sy=mix(sy,dy*weight,ease)
 }else if(!home&&!wide&&!a.clipped&&!state.airDrill&&!attempt){
  const margin=Math.min(75,W*.12);
  tx=clamp(a.sx,margin,W-margin)-a.sx;
  const ease=snap?1:1-Math.exp(-elapsed*16);
  sx=clamp(mix(sx,tx,ease),30-a.sx,W-30-a.sx);
  // На узком экране показываем место отскока, пока шайба остаётся в кадре.
  const bank=!side&&Rink.bank.plan();
  if(bank){
   const b=project(bank.rail);
   const fit=clamp(b.sx,margin*.55,W-margin*.55)-b.sx;
   if(!b.clipped&&Math.abs(fit)>Math.abs(sx))
    sx=clamp(mix(sx,fit,snap?1:ease),margin-a.sx,W-margin-a.sx)
  }
  const px=(a.sx+sx)*h/H;
  const joy=view.stickID!==null?view.origin:[73,h-(h<=570?72:81)];
  // Резервируем место под реальные кнопки и под перемещаемый большим пальцем стик.
  const right=board?clamp((px-w+241)/52,0,1):0;
  const left=board?clamp((145-Math.abs(px-joy[0]))/56,0,1):0;
  const joyRoom=clamp((h-joy[1]+87)*H/h,bot,H*.62);
  const safe=Math.max(bot,mix(bot,padHeight,right),mix(bot,joyRoom,left));
  const bottom=H-safe-(phone?25:62);
  let min=top+85;
  if(state.trial||state.mode==='free')min+=38;
  ty=clamp(a.sy,Math.min(min,bottom),bottom)-a.sy;
  sy=clamp(mix(sy,ty,ease),top+20-a.sy,Math.min(H-bot-22,bottom+32)-a.sy)
 }else sx=sy=0;
 f.cx+=sx;f.cy+=sy;
 // Сохраняем пропорции при предпросмотре и оставляем место для панели.
 if(view.screen==='lens'){
  const box=view.$('lensPanel').getBoundingClientRect();
  const portrait=box.width>w*.7;
  const inset=portrait?0:(box.right+6)*H/h;
  const availH=portrait?(box.top-6)*H/h:H;
  const ratio=Math.min((W-inset)/W,availH/H);
  const fit=wide?ratio:Math.max(ratio,.84);
  f.cx=(W+inset)*.5+(f.cx-W*.5)*fit;
  f.cy=availH*.5+(f.cy-(H+top-bot)*.5)*fit;
  f.k*=fit;
  if(!wide){
   const x=f.cx+(a.sx-W/2)*fit,y=f.cy+(a.sy-(H+top-bot)*.5)*fit;
   f.cx+=clamp(x,inset+36,W-36)-x;
   f.cy+=clamp(y,54,availH-32)-y
  }
 }
 scene.frame(f);
 panState.sx=sx;panState.sy=sy;panState.lastRound=lastRound;panState.transfer=transfer
}
function display(){return separate&&motion.active&&view.screen==='play'?paint:f}
function displayedPoint(m,height=0){
 const lens=display();
 if(lens===f)return project(m,height);
 scene.frame(lens);
 try{return project(motion.at(m),height)}
 finally{scene.frame(f)}
}
function render(){
 if(!state.user)return;
 const lens=display();
 if(lens===f)return drawScene(f);
 // Всегда возвращаем точную проекцию для следующего события мыши или стика.
 view.optics=lens;scene.frame(lens);
 try{drawScene(lens)}finally{view.optics=f;scene.frame(f)}
}
// Повторно используем очередь глубины, включая записи бортов. При равной
// глубине сохраняется исходный порядок игроков, ворот, бортов и шайбы.
const entries=[],ordered=[],depth=scene.depthAt;
const puckFrame={x:0,y:0,z:0,state:'loose'};
const byDepth=(a,b)=>a.d-b.d;
function queue(d,kind,a,b=null,far=false){
 const e=entries[ordered.length]||={};
 e.d=d;e.kind=kind;e.a=a;e.b=b;e.far=far;ordered.push(e)
}
function queuePlayers(group){
 for(const s of group){
  const m=motion.at(s);
  queue(depth(m.x/FT,m.y/FT),'player',s)
 }
}
function replayFrame(lens,roster){
 const previous=view.optics;
 view.optics=lens;scene.frame(lens);
 try{drawScene(lens,roster)}finally{view.optics=previous;scene.frame(previous)}
}
function drawScene(f,roster=state){
 const session=Rink.main.session;
 const begin=session?.active?performance.now():null;
 drawWorld(f,roster);
 if(begin!==null)session.draw(performance.now()-begin)
}
function drawWorld(f,roster){
 const stage=Rink.stadium?.open(f);
 if(!stage)return drawLayers(f,roster,null);
 try{
  drawLayers(f,roster,stage);stage.end()
 }catch(err){
  Rink.stadium.fail(err);Rink.renderer.release();
  drawLayers(f,roster,null)
 }
}
function drawLayers(f,roster,stage){
 c.setTransform(can.width/f.W,0,0,can.height/f.H,0,0);
 if(stage)c.clearRect(0,0,f.W,f.H);
 // Сначала отправляем модели. Пока GPU занят, готовим лёд и борта без чтения атласа.
 const test=Rink.main.deviceTest?.current;
 const models=test?test.models:!Rink.main.compare?.hideModels;
 const arena=test?test.arena:!Rink.main.compare?.hideArena,full=!test||models&&arena;
 const official=models&&!test&&!f.iceShow?Rink.referee?.onIce(f,roster):null;
 if(models)Rink.renderer.prepare(f,roster,official);
 const probe=Rink.main.perf||Rink.main.compare?.probe,measure=probe?.measuring;
 const started=measure?performance.now():0;
 let at=started;
 if(arena){
  scene.drawArenaBackdrop();
  if(measure){at=performance.now();probe.stands=at-started}
  if(stage)stage.ice();
  else{scene.drawIceAndMarkings();scene.drawNetShadow(0);scene.drawNetShadow(1)}
  if(f.iceShow)Rink.iceShow.floor(f);
  if(measure){const end=performance.now();probe.ice=end-at;at=end}
  if(full&&!f.replay)Rink.actors.surface()
 }else{
  c.fillStyle='#d9e8ef';c.fillRect(0,0,f.W,f.H)
 }
 if(measure){
  const end=performance.now();probe.arena=end-started;
  if(full)probe.surface=end-at;
  at=end
 }
 const q=f.replay?roster.p:motion.at(state.p),z=view.screen==='lens'&&view.previewFlight?1.2:(q.z||0)/FT;
 const pk=puckFrame;
 // До вбрасывания высота только визуальная. Физика стартует в прежний такт.
 pk.x=q.x/FT;pk.y=q.y/FT;pk.z=official?.puckHeight??z;
 pk.inHand=official?.puckHeight!=null;
 pk.state=!pk.inHand&&(q.shot||q.rebound>0||z>0)?'shot':q.holder?'held':'loose';
 const puck=full&&state.mode!=='free'&&!q.frozen;
 ordered.length=0;
 if(models){queuePlayers(roster.men);queuePlayers(roster.keepers)}
 if(official)queue(depth(official.x/FT,official.y/FT),'player',official);
 if(arena)for(let t=0;t<2;t++){
  const gy=Rink.own(t)/FT,post=Rink.N/FT;
  const d0=f.sideCam?depth(-post,gy):depth(0,gy);
  const d1=f.sideCam?depth(post,gy):depth(0,gy-Rink.dir(t)*Rink.geo.netDepth/FT);
  queue(Math.min(d0,d1),'net',t,'far');
  queue(Math.max(d0,d1),'net',t,'near')
 }
 const loop=scene.RINK_LOOP;
 if(arena)for(let i=0;i<loop.length;i++){
  const a=loop[i],b=loop[(i+1)%loop.length],x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  if(!scene.visibleBoard(a,b))continue;
  const far=scene.isInnerFacing(x,y,a.nx,a.ny);
  const kind=f.iceShow&&Rink.iceShow.door(a,b,f)?'gate':'board';
  queue(depth(x,y)+(far?-1.5:1.5),kind,a,b,far)
 }
 if(puck)queue(pk.inHand?Infinity:depth(pk.x,pk.y,pk.z)+.5,'puck',pk);
 try{
  ordered.sort(byDepth);
  if(stage)stage.order(ordered);
  if(measure)probe.sort=performance.now()-at;
  for(let i=0;i<ordered.length;i++){
   const o=ordered[i];
   if(measure&&o.kind!=='player')at=performance.now();
   switch(o.kind){
    case 'player':Rink.actors.draw(o.a);break;
    case 'net':if(stage)stage.net(o.a,o.b);else scene.netPart(o.a,o.b);break;
    case 'gate':Rink.iceShow.panel(f,o);break;
    case 'board':
     if(f.iceShow){c.save();c.globalAlpha=1-.60*f.fade}
     i=stage?stage.board(ordered,i):scene.drawBoardSegment(ordered,i);
     if(f.iceShow)c.restore();
     break;
    case 'puck':if(stage)stage.puck(o.a);else scene.drawPuckAndMarker(o.a);break
   }
   if(measure&&o.kind!=='player')probe[o.kind]+=performance.now()-at
  }
 }finally{
  if(models)Rink.renderer.release();
  for(const o of ordered)o.a=o.b=null
 }
 if(!full)return;
 if(measure)at=performance.now();
 if(f.replay){
  if(f.iceShow)Rink.iceShow.foreground(f);else Rink.replay.highlight(f,pk);
  return
 }
 Rink.actors.overlay();
 if(puck){
  if(stage?.effects)stage.marker(pk);
  else scene.drawPuckAndMarker(pk,true)
 }
 if(measure)probe.overlay=performance.now()-at;
 if(state.flash>0&&!view.reduce){c.fillStyle='rgba(255,230,167,'+state.flash*.34+')';c.fillRect(0,0,f.W,f.H)}
}
Object.assign(Rink.camera,{centerLens,replayFrame,resize,sizeBuffer,updateCam,stepInput,render,display,displayedPoint,vector,inputVector,controlsFrame,screenHeading,mouse,project})
})();
