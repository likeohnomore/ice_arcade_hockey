// События настоящего обработчика стика. Пиксели отсчитываем от места касания.
// Передай путь к предыдущей ревизии для сравнения без проверок новых условий.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const previous=process.argv[2],{boot}=require(previous?path.resolve(previous,'tests/fixture.cjs'):'./stick-0609.cjs');
const {game:g,el,poll}=boot(393,724,true);
const {state:s,view,controls:c,profiles,match,keys:k,actions}=g,stick=el('rink');
const point=(x=0,y=0,type='pointermove')=>({clientX:185+x,clientY:405+y,pointerType:'touch',pointerId:8,type,preventDefault(){}});
const result={},errors=[];
function trial({tv,r,kind,d,a,pace=1}){
 const pad=kind==='pad';
 c.device(pad?'pad':'touch');g.bind.select('casual');profiles.switchTo(tv);
 view.screen='play';match.begin('match',false,5,null,{rulesetId:'khl'});
 s.phase='live';s.draw.done=true;
 const u=s.user,h=(a+(tv?90:0))*Math.PI/180;
 const X=Math.cos(h),Y=Math.sin(h);
 Object.assign(u,{x:0,y:582});
 let i=0;
 for(const z of s.men)if(z!==u)Object.assign(z,{x:(z.t?1:-1)*201,y:760+26*i++});
 actions.take(u);g.skating.stickPos(u);Object.assign(s.p,u.stick);g.camera.updateCam(1);
 const [vx,vy]=g.camera.vector(Y,-X),course=Math.atan2(vy,vx);
 Object.assign(u,{vx:vx*238,vy:vy*238,course,face:course});
 if(!pad)stick.onpointerdown(point(0,0,'pointerdown'));
 function move(x,forward,n=1){
  const px=X*x+Y*forward,py=Y*x-X*forward;
  if(pad)poll(px/54,py/54);
  else stick.onpointermove(point(px,py));
  for(let f=0;f<n;f++){if(!pad)c.stickMove();match.tick()}
 }
 const ticks=Math.round(16*pace);
 move(0,d,17);const run=k.run;
 if(kind==='arc'){
  for(let j=1;j<=14;j++)move(-r*d*Math.sin(j/14*Math.PI),d*Math.cos(j/14*Math.PI),3)
 }else if(kind==='curve'){
  move(r*d*.85,d,72);
  for(let j=1;j<=6;j++)move(r*d*(.85+j*.08),d,4)
 }else if(kind==='jitter'){
  for(const x of [6,-7,11,-11,8,-9,4,0])move(x*r,d,5)
 }else if(kind==='sweep'){
  for(let j=1;j<=22;j++)move(-r*d*Math.sin(j/16*Math.PI*.5),d*Math.cos(j/16*Math.PI*.5),3)
 }else if(kind==='wide'){
  move(-r*d,6,ticks);move(r*d*.68,d,ticks)
 }else if(kind==='cross'){
  move(-r*d,d*.29,ticks);move(r*d,-d*.20,ticks)
 }else{
  const side=kind==='pad'?23:kind==='angle'?.48*d:kind==='boost'?25:kind==='uneven'?31:kind==='climb'?29:0;
  if(kind==='climb')move(0,d,48);
  for(let j=1;j<=ticks;j++)move(-side*r*j/ticks,d,1);
  const exit=kind==='uneven'?16:side;
  for(let j=1;j<=ticks;j++)move(r*(-side+(side+exit)*j/ticks),d+(kind==='climb'?23*j/ticks:0),1);
  move(0,d,6)
 }
 const events=s.events.filter(e=>e.type==='deke'&&e.team===u.t&&e.number===u.number);
 const expect=['jitter','curve','sweep','arc'].includes(kind)?null:kind==='wide'?'wide':'shoulder';
 const ok=expect?events.length===1&&events[0].id===expect&&events[0].side===r:!events.length;
 const q=result[kind]??={cases:0,correct:0};q.cases++;q.correct+=+ok;
 if(!ok)errors.push([kind,tv,a,r,d,pace,events.map(e=>e.id+e.side).join(',')]);
 assert.ok(s.p.holder===u);
 if(d>=50)assert.equal(run,true);
 if(pad)poll(0,0);else stick.onpointerup(point(0,0,'pointerup'))
}
for(const tv of [false,true])for(const r of [-1,1])for(const a of [-27,0,19,90,180,-90]){
 for(const d of [60,87,122])for(const kind of ['boost','climb','uneven','jitter','curve','sweep','arc','wide','cross'])trial({tv,r,a,d,kind});
 for(const d of [33,52])trial({tv,r,a,d,kind:'angle'});
 trial({tv,r,a,d:54,kind:'pad'});
 for(const pace of [.5,.75])trial({tv,r,a,d:92,kind:'boost',pace})
}
console.log(JSON.stringify(result,null,2));
if(!previous&&errors.length){console.error(errors.slice(0,18));process.exitCode=1}
