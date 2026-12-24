'use strict';
// Проверяем неизменность всех пикселей и разделение ресурсов по фактическому
// профилю, в том числе когда «Авто» меняет его в ходе одного матча.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
function open(build,quality){
 const app=setup('mobile','base','game',scripts('Led_Rev_05.06'+build+'.html'),{innerWidth:360,innerHeight:674,devicePixelRatio:3});
 const {g}=app;
 g.view.muted=true;
 g.quality.set(quality);
 g.controls.device('touch');
 g.profiles.switchTo(true);
 Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16,marker:'always'});
 g.ui.startGame('match',false,5,null,{rulesetId:'simple',clubs:['aurora','wolves'],periods:3,length:2});
 return app
}
function advance({g},from,to){
 for(let tick=from;tick<=to;tick++){
  g.match.tick(g.dt/.75,g.dt/.75,tick*1000/90);
  if(tick%2===0)g.camera.updateCam(2/90)
 }
}
function image({g,canvas,ctx}){
 g.camera.render();
 return Buffer.from(ctx.getImageData(0,0,canvas.width,canvas.height).data)
}
for(const choice of ['120','full','60']){
 const base=open(choice==='60'?'e.2':'d.6',choice),current=open('e.3',choice);
 for(let start=1;start<2000;){
  const stop=[1,650,1020,1500,2000].find(x=>x>=start);
  for(const app of [base,current])advance(app,start,stop);
  // Эталон на низких оставляет старые модели, как в F0.
  if(choice==='60')current.g.main.deviceTest={current:{reference:true,models:true,arena:true}};
  const original=image(base);
  assert.ok(original.equals(image(current)),choice+' · tick '+stop);
  assert.equal(current.g.renderer.stats.compactModels,0);
  if(choice==='60'){
   current.g.main.deviceTest=null;
   const pixels=image(current);
   assert.ok(current.g.renderer.stats.compactModels>0);
   assert.ok(!pixels.equals(original))
  }
  if(stop===650)assert.equal(current.g.state.marks.length===0,choice==='60');
  start=stop+1
 }
 console.log('Кадры совпадают',choice,5)
}
const app=open('e.3','120'),{g}=app,{quality:q,state:s}=g;
advance(app,1,650);assert.ok(s.marks.length>0);
const before=JSON.stringify([s.tick,s.p.x,s.p.y,s.user.x,s.user.y]);
const compare=()=>JSON.stringify([s.tick,s.p.x,s.p.y,s.user.x,s.user.y]);
for(const id of ['60','120','60','full']){
 q.set(id);image(app);
 assert.equal(g.renderer.stats.compactModels>0,id==='60');
 assert.equal(s.marks.length,0);assert.equal(app.canvas.width,id==='60'?540:720);assert.equal(compare(),before);
}
q.set('auto');
const feed=(n,ms)=>{for(let i=0;i<n;++i)q.observe(ms,true,s.events)};
advance(app,651,810);assert.ok(s.marks.length>0);
feed(160,25);assert.equal(q.active,'60');image(app);assert.ok(g.renderer.stats.compactModels>0);
advance(app,811,980);assert.equal(s.marks.length,0);
feed(1650,10);assert.equal(q.active,'120');image(app);assert.equal(g.renderer.stats.compactModels,0);
advance(app,981,1170);assert.ok(s.marks.length>0);
console.log('Ручное и автоматическое переключение проверено')

// Граница выбора зависит от состояния конкретной модели, а не от порядка игроков.
q.set('60');
const p=s.men[0],origin=g.camera.project(p);
function detail(height){
 g.renderer.stats.compactModels=0;
 g.players.draw(p,p,origin,height*g.view.optics.H/(68*app.canvas.height));
 return g.renderer.stats.compactModels
}
assert.deepEqual([121,110,101,110,118,108,100].map(detail),[0,0,1,1,0,0,1]);
q.set('120');assert.equal(detail(45),0);q.set('full');assert.equal(detail(45),0);
console.log('Пороги и фиксация старших профилей проверены')
