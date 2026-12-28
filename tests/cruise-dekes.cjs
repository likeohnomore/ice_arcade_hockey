// Одни и те же события можно проиграть и на предыдущей ревизии.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const previous=process.argv[2],{boot}=require(previous?path.resolve(previous,'tests/fixture.cjs'):'./stick-0609.cjs');
const stats={},errors=[];
for(const device of ['touch','pad','keyboard']){
 const touch=device==='touch',pad=device==='pad';
 const {game:g,el,poll,key}=touch?boot(393,724,true):boot();
 const {state:s,view,controls:c,profiles,match,keys:k,actions}=g,stick=el('rink');
 const pt=(x=0,y=0,type='pointermove')=>({clientX:166+x,clientY:450+y,pointerType:'touch',pointerId:8,type,preventDefault(){}});
 const keys=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'];
 function test(tv,angle,kind,d,pace=1){
  const turn=kind==='turn'||kind==='singleTurn',negative=['hold','veer','single','singleTurn','cancel','slow','standard','lost'].includes(kind);
  c.device(device);g.bind.select(kind==='standard'?'standard':'casual');profiles.switchTo(tv);
  view.screen='play';match.begin('match',false,5,null,{rulesetId:'khl'});
  s.phase='live';s.draw.done=true;
  const u=s.user,h=angle*Math.PI/180,X=Math.cos(h),Y=Math.sin(h);
  Object.assign(u,{x:0,y:570});
  let i=0;
  for(const z of s.men)if(z!==u)Object.assign(z,{x:(z.t?1:-1)*201,y:760+26*i++});
  actions.take(u);g.skating.stickPos(u);Object.assign(s.p,u.stick);g.camera.updateCam(1);
  const [vx,vy]=turn?g.camera.vector(Y,-X):g.camera.vector(X,Y),course=Math.atan2(vy,vx);
  Object.assign(u,{vx:vx*212,vy:vy*212,course,face:course});
  if(touch)stick.onpointerdown(pt(0,0,'pointerdown'));
  let active;
  function ticks(n){for(let j=0;j<n;j++){if(touch)c.stickMove();match.tick()}}
  const point=(x,y)=>pt(X*x-Y*y,Y*x+X*y);
  function move(x,y,n){
   if(touch)stick.onpointermove(point(x,y));
   else if(pad)poll((X*x-Y*y)/54,(Y*x+X*y)/54);
   else{
    if(active)key(active,false);
    active=x?keys[(angle/90+(x>0?0:2))%4]:null;
    if(active)key(active)
   }
   ticks(n)
  }
  const events=()=>s.events.filter(e=>e.type==='deke'&&e.team===u.t&&e.number===u.number);
  move(d,0,turn?26:Math.round(51*pace));
  const pending=!!(k.combo||k.gesture?.diag);
  const n=Math.round(12*pace),offset=kind==='slant'?.32*d:0;
  let early=events().length;
  if(kind==='path'||kind==='veer'){
   // Дуга при переводе пальца через середину круга.
   for(let j=1;j<=n;j++)move(d*(1-2*j/n),d*.27*Math.sin(j*Math.PI/n),1);
   ticks(3);early+=events().length;
   if(kind==='path'){
    for(let j=1;j<=n;j++)move(d*(2*j/n-1),-d*.27*Math.sin(j*Math.PI/n),1);
    ticks(9)
   }
  }else if(kind==='batch'){
   stick.onpointermove({...point(d,0),getCoalescedEvents:()=>[point(0,0),point(-d,0),point(0,0)]});
   stick.onpointerup(pt(0,0,'pointerup'));ticks(7)
  }else if(kind!=='hold'){
   if(kind==='center')move(0,0,3);
   move(-d,offset,kind==='slow'?39:n);
   early+=events().length;
   if(kind==='cancel')stick.onpointercancel(pt(0,0,'pointercancel'));
   if(kind==='lost'){actions.take(s.men.find(z=>z.t!==u.t));actions.take(u)}
   if(kind==='center')move(0,0,3);
   if(kind==='singleTurn'||kind==='single')ticks(14);
   else move(d,offset,10)
  }
  const ev=events(),ok=!early&&!pending&&(negative?!ev.length:ev.length===1&&ev[0].id==='shoulder'&&
   Math.abs(g.diff(g.camera.screenHeading(u.movePuck.a,u),h))<.32)&&s.p.holder===u;
  const r=(stats[device]??={})[kind]??={cases:0,correct:0,premature:0};
  r.cases++;r.correct+=+ok;r.premature+=+(early>0);
  if(!ok)errors.push([device,kind,tv,angle,d,pace,pending,early,ev.map(e=>e.id+e.side).join(',')]);
  if(touch)stick.onpointerup(pt(0,0,'pointerup'));else if(pad)poll(0,0);else if(active)key(active,false)
 }
 for(const tv of [false,true])for(const a of touch?[0,180,90,270,-23,151]:[0,180,90,270]){
  for(const d of touch?[35,92]:[54]){
   for(const kind of ['hold','straight','turn','single','singleTurn','slow','center','lost'])test(tv,a,kind,d);
   if(touch){
    for(const kind of ['slant','cancel','batch','path','veer'])test(tv,a,kind,d);
    for(const pace of [.5,.75])test(tv,a,'straight',d,pace)
   }else test(tv,a,'standard',d)
  }
 }
}
console.log(JSON.stringify(stats,null,2));
if(!previous&&errors.length){console.error(errors.slice(0,15));assert.equal(errors.length,0)}
