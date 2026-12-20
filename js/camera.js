// Ракурс, движение камеры, динамические эффекты и порядок отрисовки.
'use strict';
(() => {
const { B, G, H, M, N, actions, actors, arena, clamp, cos, dir, dist, keys, mix, opp, sin, state, view } = Rink;
const { can, c } = Rink.view;

function resize(){
 view.w=innerWidth;view.h=innerHeight;view.dpr=Math.min(2,devicePixelRatio||1);
 can.width=Math.round(view.w*view.dpr);can.height=Math.round(view.h*view.dpr);updateCam(1)
}

function updateCam(elapsed){
 view.redraw=true;
 if(!view.w||!view.h)return;
 const start=view.screen==='home',vertical=view.w<=view.h;
 let top=view.touch?66:58,bot=view.touch?128:39;
 if(view.h<560){top=48;bot=15}
 view.camera.cx=start&&!vertical?view.w*.73:view.w*.5;
 view.camera.cy=start?(vertical?view.h*.237:view.h*.5):top+(view.h-top-bot)*.5;
 const teamView=state.mode==='match'||state.mode==='trio';
 // В начале упражнения показываем сразу ворота, обоих защитников и игрока под обратный пас.
 const trio=state.mode==='trio'&&!view.viewWide&&view.h>=540;
 const overview=trio?clamp((state.p.y-258)/178,0,1):0;
 const follow=state.mode==='duel'||state.mode==='solo'||state.mode==='free'?466:teamView?554+108*overview:514;
 const baseZoom=start?(vertical?Math.min(view.w/437,view.h/740):Math.min(view.w*.526/450,view.h/465)):view.viewWide?Math.min((view.w-10)/(2*B+24),(view.h-top-bot)/(H+21)):Math.min((view.w-12)/(teamView?453:396),(view.h-top-bot)/(view.h<540?432:follow));
 const close=!start&&!view.viewWide&&!view.reduce&&state.phase==='goal';
 const zTarget=baseZoom*(close?1.12:1);
 const z=elapsed>.25?zTarget:mix(view.camera.z,zTarget,1-Math.exp(-elapsed*7.5));
 view.camera.z=z;
 if(state.trial&&!view.viewWide){
  const {start,goal}=state.trial;
  view.camera.x=clamp((start.x+goal.x)/2,-Math.max(0,B+14-view.w/(2*z)),Math.max(0,B+14-view.w/(2*z)));
  view.camera.y=(start.y+goal.y)/2;
  return
 }
 if(view.demonstrating&&!start){
  view.camera.cx=view.w*.5; view.camera.cy=(view.h+54)*.5;view.camera.x=10;view.camera.y=238;
  view.camera.z=Math.min((view.w-10)/382,(view.h-68)/480);return
 }
 let track=state.mode==='free'?state.user:state.p;
 let yt=track.y+clamp(track.vy*.156,-77,77),xt=track.x;
 if(close&&state.scorer){yt=mix(track.y,state.scorer.y,.56);xt=mix(track.x,state.scorer.x,.56)}
 if(!start&&!view.viewWide&&state.mode!=='free'){
  const r=dist(state.p,state.user);
  yt=mix(yt,state.user.y,clamp(.19*(r-60)/165,0,.19));
  if(state.p.holder?.t===0){yt-=teamView?21:44;xt*=teamView?.69:1}
  if(state.p.holder?.t===1)yt+=23;
  if(state.p.target){xt=mix(xt,state.p.target.x,.22);yt=mix(yt,state.p.target.y,.22)}
  if(trio)yt=mix(yt,334+Math.max(0,yt-465),overview)
 }

 let half=(start?(vertical?view.h*.48:view.h):view.h-top-bot)/z/2;
 const y=view.viewWide&&!start||half>=M+21?M:clamp(yt,half-22,H-half+22);
 const mx=Math.max(0,B+14-view.w/z*(start&&!vertical?.26:.5));
 const x=clamp(xt,-mx,mx);
 let a=1-Math.exp(-elapsed*(start?4.8:8.7));
 view.camera.x=mix(view.camera.x,x,a);view.camera.y=mix(view.camera.y,y,a)
}

function drawStop(t){
 const {goal:g,start,radius:r}=t;
 const color=t.result===false?'#db3930':t.result?'#00865f':'#00796c';
 const angle=Rink.angle(start,g);
 c.save();c.translate(g.x,g.y);
 arena.oval(0,0,r,r,color+'22','#ffffffee',6);
 arena.oval(0,0,r,r,'',color,3.2);
 c.setLineDash([3,5]);arena.oval(0,0,r-7,r-7,'',color,1.3);c.setLineDash([]);
 arena.oval(0,0,6,6,color,arena.white,2);
 if(!t.wait){
  c.rotate(angle);
  for(let i=0;i<3;i++){
   const x=-r-16-i*17;
   c.globalAlpha=.88-i*.2;
   arena.shape([[x-8,-10],[x,-10],[x+7,0],[x,10],[x-8,10],[x-1,0]],color,arena.white,1.4);
  }
 }
 c.restore()
}

function render(){
 const {cx,cy,x,y,z}=view.camera;
 c.setTransform(view.dpr,0,0,view.dpr,0,0);arena.rect(0,0,view.w,view.h,'#061629');
 const vibration=!view.reduce&&!state.aiOnly?state.kick:0;
 c.save();c.translate(cx+2*vibration*sin(state.age*119),cy+1.6*vibration*cos(state.age*137));c.scale(z,z);c.translate(-x,-y);
 c.drawImage(arena.ice,-arena.AW/2,-185,arena.AW,arena.AH);
 for(const m of state.marks){
  c.globalAlpha=m.life*(m.cut?.067:.034);
  arena.line(m.x,m.y,m.x-m.vx,m.y-m.vy,'#215b87',m.cut?2:1)
 }
 c.globalAlpha=1;
 arena.drawNet(0);arena.drawNet(1);
 if(state.phase==='goal'){
  const yy=opp(state.goalTeam),offset=dir(state.goalTeam);
  const glow=c.createRadialGradient(0,yy,2,0,yy,105);
  glow.addColorStop(0,'#ffb358aa');glow.addColorStop(1,'#ff312000');
  arena.oval(0,yy,105,105,glow);
  const lamp=yy+offset*38;
  arena.oval(0,lamp,10,5,'#611d2b',arena.navy,1.8);
  arena.oval(0,lamp-2,7,5,'#ff382d','#ffffdf',1.45);
 }
 if(state.p.rebound>0&&state.p.attackSide===0&&!state.aiOnly&&!state.p.holder){
  c.setLineDash([6,3]);arena.oval(state.p.x,state.p.y,11.8,10.2,'','#d9710a',1.5);c.setLineDash([])
 }
 if(state.trial)drawStop(state.trial);
 else if(state.mode==='free'||state.mode==='solo'){
  for(let i=0;i<6;i++){
   let x=i%2?96:-96,y=196+i*106;
   arena.oval(x,y+3,10,5,'#27537b33');arena.rect(x-8,y-2,16,5,'#b74521');arena.shape([[x-6,y],[x,y-15],[x+6,y]],'#f67727');arena.line(x-3,y-6,x+3,y-6,arena.white,2.4)
  }
 }
 if(!state.aiOnly&&state.p.holder===state.user&&state.mode!=='free'){
  let target=actions.bestMate(state.user,...actions.passVector());
  if(target){
   const safe=actions.laneClear(state.user,target);
   const color=safe?'#00795e':'#c6540e';
   arena.oval(target.x,target.y+2,23,12,safe?'#05be8f14':'#ffb32a17',arena.white,3);
   c.setLineDash(safe?[8,4]:[3,4]);arena.oval(target.x,target.y+2,23,12,'',color,2.4);c.setLineDash([]);
   if(!safe)arena.label('!',target.x+(target.x>0?-32:32),target.y,16,color,arena.white);
  }
  if(keys.held||keys.goalX!==null){
   const tx=actions.aimBias(state.user)*(N-9);
   arena.oval(tx,G-1,7,5,'#ef4e3944','#d62a28',2);
   arena.oval(tx,G-1,2.1,2.1,'#e13424')
  }
 }
 if(state.phase==='goal')actors.puckDraw();
 for(const s of [...state.men,...state.keepers].sort((a,b)=>a.y-b.y)){if(s.stick)actors.drawSkater(s);else actors.drawGoalie(s)}
 if((state.mode==='trio'||state.run?.manual)&&state.p.holder===state.user&&state.phase==='live'){
  for(const s of state.lines[0].all){
   if(s===state.user||s.down>0||dist(s,state.p)<65)continue;
   if(state.mode!=='trio'&&s.role!=='cut')continue;
   const caption=s.role==='cut'?'ВЫХОД':s.role==='wing'?'ФЛАНГ':'СТРАХОВКА';
   const width=s.role==='point'?85:54;
   const scale=clamp(1.08/z,.83,1.35);
   c.save();c.translate(s.x,s.y+25);c.scale(scale,scale);
   arena.rounded(-width/2,-9,width,18,5,'#0b2444ee');
   arena.label(caption,0,.4,10.5,arena.white);c.restore();
  }
 }
 if(state.phase!=='goal')actors.puckDraw();
 for(const a of state.dust){
  const k=clamp(a.life*6.5,0,1);
  c.globalAlpha=k;arena.line(a.x+.6,a.y+1.3,a.x-a.vx*.028,a.y+2-a.vy*.028,'#87bad6',1.8);
  arena.line(a.x,a.y,a.x-a.vx*.028,a.y-a.vy*.028,'#ffffff',2.45)
 }
 c.globalAlpha=1;
 c.restore();
 if(state.phase==='goal'&&!view.reduce&&state.flash>0){
  c.globalAlpha=state.flash*.5;
  const g=c.createLinearGradient(0,0,0,view.h);
  g.addColorStop(0,'#ff5a34');g.addColorStop(.21,'#ff5a3400');g.addColorStop(.8,'#ff5a3400');g.addColorStop(1,'#ff5a34');
  arena.rect(0,0,view.w,view.h,g);c.globalAlpha=1
 }
 if(!state.aiOnly&&view.screen==='play'&&!view.viewWide&&!view.demonstrating&&state.phase!=='goal'){
  for(const s of state.men.filter(s=>!s.t)){
   const yy=cy+z*(s.y-y),xx=cx+(s.x-x)*z;
   const max=view.h-(view.touch&&view.h>545?125:32);
   if(yy>35&&yy<max){
    if(xx<6||xx>view.w-6){const d=xx<6?1:-1,b=d>0?9:view.w-9;arena.shape([[b+7*d,yy-7],[b+7*d,yy+7],[b-5*d,yy]],s===state.user?'#008962':'#e83b32',arena.white,1.5)}
    continue
   }
   const a=yy<=35?1:-1,k=a>0?69:max-6,b=clamp(xx,11,view.w-11);
   arena.shape([[b-8,k+a*7],[b+8,k+a*7],[b,k-a*5]],s===state.user?'#008962':'#e83b32',arena.white,1.6)
  }
 }
}

Object.assign(Rink.camera, { resize, updateCam, render });
})();
