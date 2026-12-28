// Проверяем обычное катание с шайбой и вторую команду. События в мс,
// координаты в CSS-пикселях от центра стика. Не зависят от скорости матча.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const previous=process.argv[2],root=path.resolve(previous||path.join(__dirname,'..'));
const {boot}=require(previous?path.join(root,'tests/fixture.cjs'):'./stick-0609.cjs');
const {game:g,el,ctx,frame:gameFrame}=boot(375,684,true);
const {state:s,controls:c,keys:k,view:v,profiles:p,skating}=g;
g.camera.render=()=>{};
let frame=gameFrame,tm=1000;
if(previous){
ctx.requestAnimationFrame=f=>frame=f;
vm.runInContext(fs.readFileSync(path.join(root,'js/main.js'),'utf8'),ctx);
}
frame(tm);
const st=el('rink'),pt=(x,y,t)=>({clientX:108+x,clientY:490+y,pointerType:'touch',pointerId:6,timeStamp:t});
function begin(tv){
 c.device('touch');p.switchTo(tv);v.screen='play';g.match.begin('solo');
 const u=s.user;
 Object.assign(u,{x:0,y:610,vx:0,vy:-180,course:-Math.PI/2,face:-Math.PI/2});
 skating.stickPos(u);Object.assign(s.p,u.stick);g.camera.updateCam(1);
 st.onpointerdown(pt(0,0,tm));return u
}
function end(){st.onpointerup({...pt(0,0,tm),type:'pointerup'})}
const report={firstStep:0,windows:0,replays:0,correct:0,premature:0};
if(!previous){
 // Пока ещё нет связки, шаг обязан в точности совпадать с обычным
 // катанием. Проверяем торможение, поворот, движение на рывке.
 for(const rate of [.5,.75,1])for(const x of [-84,0,84]){
  const u=begin(false);st.onpointermove(pt(0,-62,tm));
  const tick=()=>{tm+=1000*g.dt/rate;g.match.tick(g.dt/rate)};
  for(let i=0;i<24;i++)tick();
  st.onpointermove(pt(x,x===0?68:0,tm));
  assert.ok(k.run);
  const a=Object.assign({},u);
  // Отдельная копия должна иметь те же параметры поворота ручного игрока.
  s.user=s.p.holder=a;
  skating.move(a,k.x,k.y,k.run,null,false);
  s.user=s.p.holder=u;
  tick();
  for(const name of ['x','y','vx','vy','brake','sprint','course'])assert.equal(u[name],a[name],name);
  assert.ok(!u.deke);report.firstStep++;end()
 }
 for(const rate of [.5,.75,1])for(const ms of [120,185,225,270,350])for(const batch of [false,true]){
  const u=begin(false);
  st.onpointermove(pt(0,-70,tm));
  const tick=()=>{tm+=1000*g.dt/rate;g.match.tick(g.dt/rate)};
  for(let i=0;i<20;i++)tick();
  const t=tm,first=pt(0,58,t),last=pt(0,-58,t+ms);
  if(batch)st.onpointermove({...last,getCoalescedEvents:()=>[first]});
  else{
   st.onpointermove(first);
   do{tick();assert.ok(!u.deke)}while(tm+1000*g.dt/rate<=t+ms);
   st.onpointermove(last)
  }
  tick();
  assert.equal(u.movePuck?.id,ms<=240?'shoulder':undefined,JSON.stringify({rate,ms,batch}));
  report.windows++;end()
 }
}
// Две округлённые траектории с разной кривизной. Во второй палец
// по пути назад заходит в поперечный сектор чуть выше центра стика.
const traces=[
 [[0,0,0],[13,2,-1],[31,18,-4],[48,27,-5],[63,40,-4],[82,51,-3],[98,60,-1],[113,67,0],[132,71,0],[148,73,0],
  [197,72,1],[215,69,3],[232,66,4],[248,64,5],[266,62,5],[282,61,5],[297,60,6],[349,60,6],[383,58,6],[399,52,3],
  [413,34,-3],[432,14,-8],[449,-1,-9],[467,-14,-8],[482,-23,-8],[498,-30,-6],[515,-33,-5],[531,-34,-5],
  [550,-34,-5],[565,-25,-6],[582,-1,-10],[600,27,-13],[615,47,-14],[632,57,-14],[648,64,-13],[664,71,-11],[682,75,-10],[700,79,-8],[717,81,-7]],
 [[0,0,0],[15,5,0],[34,18,-1],[52,30,0],[66,39,3],[83,45,4],[100,50,5],[116,53,5],[133,56,5],[150,56,5],
  [164,57,4],[300,56,4],[317,51,1],[334,40,-5],[349,23,-14],[368,6,-18],[383,-5,-19],[401,-12,-17],[415,-19,-14],
  [433,-25,-11],[450,-28,-8],[468,-30,-7],[485,-30,-6],[500,-25,-5],[515,-6,-5],[534,16,-5],[551,32,-5],
  [566,42,-5],[583,49,-5],[600,54,-5],[616,58,-6],[633,60,-10]]
];
for(const [j,a] of traces.entries())for(const rate of [.5,.75,1])for(const hz of [30,60,90,120,144])
 for(const tv of [true,false])for(const mirror of [-1,1]){
  const u=begin(tv);v.playRate=rate;
  let i=0,early=false;
  const start=tm;
  for(let step=1;step<(a.at(-1)[0]+120)*hz/1000;step++){
   const t=1000*step/hz;
   while(i<a.length&&a[i][0]<=t){
    const [time,x,y]=a[i++];
    st.onpointermove(pt(tv?x:y*mirror,tv?y*mirror:-x,start+time))
   }
   tm=start+t;frame(tm);
   if(t<(j?534:600)&&u.movePuck)early=true
  }
  const ev=s.events.filter(e=>e.type==='deke');
  report.replays++;report.premature+=+early;
  if(!early&&ev.length===1&&ev[0].id==='shoulder'&&s.p.holder===u)report.correct++;
  else if(!previous)console.error({j,rate,hz,tv,mirror,early,events:ev.map(e=>e.id)});
  end()
 }
console.log(JSON.stringify(report));
if(!previous)assert.equal(report.correct,report.replays)
