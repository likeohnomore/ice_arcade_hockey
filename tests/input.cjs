// Проверка реальных обработчиков ввода без браузера. Подменяем события, устройство и DOM.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const storage=new Map();
function boot(){
 const events={},nodes={};
 const el=id=>nodes[id]??=( {
  hidden:false,style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){}},
  getContext:()=>({}),getAttribute:()=>'',setAttribute(){},addEventListener(){},setPointerCapture(){},
  querySelectorAll:()=>[],lastChild:{append(){},remove(){}}
 });
 const pad={index:0,connected:true,mapping:'standard',id:'DualSense (Vendor: 054c)',axes:[0,0,0,0],
   buttons:Array.from({length:17},()=>({pressed:false}))};
 const pads=[pad];
 const ctx=vm.createContext({
  localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
  document:{getElementById:el,body:el('body'),addEventListener(){},hasFocus:()=>true,createElement:()=>el('temp')},
  matchMedia:()=>({matches:false}),addEventListener:(e,fn)=>(events[e]??=[]).push(fn),
  navigator:{getGamepads:()=>pads},innerHeight:720,innerWidth:1280,devicePixelRatio:1,
  clearTimeout,setTimeout,console
 });
 for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
  if(['js/mesh.js','js/players.js','js/actors.js','js/install.js','js/main.js'].includes(file))continue;
  vm.runInContext(read(file),ctx,{filename:file})
 }
 const game=vm.runInContext('Rink',ctx);
 game.view.muted=true;game.camera.resize();
 const key=(code,down=true)=>events[down?'keydown':'keyup'].forEach(f=>f({code,preventDefault(){}}));
 function poll(x,y,...b){
  pad.axes[0]=x;pad.axes[1]=y;pad.buttons.forEach((v,i)=>v.pressed=b.includes(i));game.pad.poll(0)
 }
 return {game,key,poll,el,pad,pads}
}
const {game,key,poll,el,pad}=boot();
const {ui,keys:k,view:v,state:s,bind,controls,actions,match}=game;
const step=n=>{while(n-->0)match.tick()};
const tap=code=>{key(code);key(code,false)};
assert.equal(bind.scheme,'standard');assert.equal(bind.mobileDeke,'off');
assert.equal(bind.hint('pass'),'J');
assert.equal(s.difficulty,'normal');
el('rookie').onclick();assert.equal(boot().game.state.difficulty,'rookie');
ui.startGame('match');assert.equal(s.difficulty,'rookie');
assert.equal(bind.scheme,'standard');el('normal').onclick();
assert.equal(boot().game.state.difficulty,'normal');
ui.startGame('match');
for(const [time,label]of [[.45,'РАНО'],[.44,'ПРИНЯТО'],[.43,'ПРИНЯТО']]){
 ui.startGame('match');s.stageTime=time;tap('KeyJ');ui.showHUD();
 assert.ok(el('banner').innerHTML.startsWith(label));assert.equal(!!s.draw.accepted,time<=.44);assert.equal(k.queue,0)
}
ui.startGame('pair');tap('KeyL');assert.equal(s.user.intent.power,1);
ui.startGame('pair');key('KeyW');step(104);tap('KeyJ');key('KeyW',false);key('KeyD');step(18);
assert.ok(s.p.target===s.user&&s.p.route.input.active);assert.equal(s.p.route.kind,'standard');
tap('KeyK');step(36);assert.equal(s.stats.one[0],1);
ui.startGame('match');s.phase='live';actions.take(s.men[3]);tap('KeyJ');assert.notEqual(s.user.i,0);
bind.select('casual');assert.equal(bind.hint('pass'),'Пробел');
ui.startGame('pair');key('KeyW');step(104);tap('Space');assert.equal(s.p.route.kind,'lead');key('KeyW',false);
ui.startGame('match');s.phase='live';actions.take(s.men[3]);tap('Space');assert.ok(s.user.rush>0);
tap('KeyX');assert.ok(s.user.i!==0&&!k.held);
ui.startGame('pair');poll(0,-.87);assert.ok(k.run&&v.device==='pad');
assert.equal(bind.hint('pass'),'✕');assert.equal(bind.hint('shoot'),'□');
poll(0,-.8);assert.ok(k.run);poll(0,-.74);assert.ok(!k.run);
poll(0,-.84);step(104);poll(0,-.84,0);poll(1,0);step(12);assert.ok(s.p.route.input.active);
assert.equal(s.p.route.kind,'lead');
poll(1,0,2);poll(0,0);step(44);assert.equal(s.stats.one[0],1);
bind.select('standard');ui.startGame('free');poll(0,-1);assert.ok(!k.run);poll(0,-1,7);assert.ok(k.run);
bind.detect({id:'Xbox'});assert.equal(bind.hint('pass','pad'),'A');
assert.equal(bind.lookupCode('pad',0),'pass');
controls.device('touch');
const ptr=(x=0,y=0,id=1,time=100)=>({pointerType:'touch',pointerId:id,clientX:x,clientY:y,timeStamp:time,preventDefault(){}});
const stick=v.can,main=el('main'),pass=el('pass');
// Новый проброс в обе стороны. Держим стик до старта, пробрасываем вторым пальцем.
for(const side of [false,true])for(const flip of [false,true])for(const axis of [39,52]){
 game.profiles.switchTo(side);ui.startGame('bank');if(flip)ui.redo();
 game.camera.updateCam(1);ui.showHUD();assert.ok(main.hidden&&!pass.hidden);
 assert.equal(pass.dataset.label,'ПАС');
 stick.onpointerdown(ptr(110,220));stick.onpointermove(ptr(side?110:110+s.bank.side*axis,side?220+s.bank.side*axis:220));
 step(14);assert.equal(s.age,0);ui.showHUD();assert.equal(pass.dataset.label,'ПРОБРОС');
 pass.onpointerdown(ptr(0,0,2));pass.onpointerup(ptr(0,0,2));ui.showHUD();
 assert.ok(main.hidden&&pass.hidden);assert.ok(!s.p.target);
 for(let i=0;i<118&&!s.p.holder;i++){
  if(i%2===0){game.camera.updateCam(1/60);controls.stickMove()}
  step(1)
 }
 ui.showHUD();assert.equal(s.bank.stage,'finish');assert.ok(!main.hidden&&pass.hidden);
 main.onpointerdown(ptr(0,0,2));main.onpointerup(ptr(0,0,2));step(35);
 assert.equal(s.shots[0],1);stick.onpointerup(ptr())
}
game.profiles.switchTo(false);
ui.startGame('match');assert.ok(!main.hidden&&!pass.hidden);
ui.startGame('pair');stick.onpointerdown(ptr(100,300));stick.onpointermove(ptr(100,254));assert.ok(k.run);
stick.onpointermove(ptr(100,257));assert.ok(k.run);stick.onpointermove(ptr(100,260));assert.ok(!k.run);
step(104);pass.onpointerdown(ptr(0,0,2));pass.onpointerup(ptr(0,0,2));stick.onpointermove(ptr(145,300));
assert.equal(s.p.route.kind,'lead');assert.equal(s.stats.lead[0],1);
step(8);assert.ok(s.p.route.input.active);stick.onpointercancel(ptr());assert.ok(!k.run&&!k.x&&!k.y);
main.onpointerdown(ptr());main.onpointerup(ptr());assert.ok(k.queue);step(58);assert.equal(s.stats.one[0],1);
for(const mode of ['off','button','swipe']){
 bind.setMobileDeke(mode);ui.startGame('duel');ui.showHUD();
 assert.equal(el('deke').hidden,mode!=='button');
 if(mode==='button'){
  el('deke').onpointerdown(ptr());assert.ok(s.user.deke>0);continue
 }
 main.onpointerdown(ptr());main.onpointermove(ptr(62,0,1,190));main.onpointerup(ptr());
 assert.equal(s.user.deke>0,mode==='swipe');assert.equal(!!s.user.intent,mode==='off');
 ui.startGame('duel');main.onpointerdown(ptr());main.onpointercancel(ptr());assert.ok(!k.held&&!s.user.intent)
}
// Проверяем те же кнопки и оси в обеих камерах при обычной игре.
for(const scheme of ['standard','casual'])for(const device of ['touch','keyboard','pad'])for(const side of [false,true]){
 for(const mode of ['clear','hit','away','block']){
  game.profiles.switchTo(side);bind.select(scheme);controls.device(device);
  ui.startGame('match',false,5);s.phase='live';s.draw.done=true;
  const u=s.user,[h,b]=s.lines[1].all;
  Object.assign(u,{x:0,y:1040,face:-Math.PI/2});Object.assign(h,{x:0,y:mode==='block'?880:975});
  Object.assign(b,{x:62,y:1040});s.men=[u,b,h];
  const owner=mode==='clear'?u:h;actions.take(owner);game.skating.stickPos(owner);Object.assign(s.p,owner.stick);
  game.camera.updateCam(1);
  const x=mode==='away'||mode==='clear'?Number(!side):0,y=mode==='away'||mode==='clear'?Number(side):0;
  const keyName=side?'KeyS':'KeyD';
  if(device==='touch'&&(x||y)){stick.onpointerdown(ptr(110,220));stick.onpointermove(ptr(110+50*x,220+50*y))}
  if(device==='keyboard'&&(x||y))key(keyName);
  if(device==='pad'){poll(0,0);poll(x,y)}
  ui.showHUD();
  if(device==='touch'){
   const button=mode==='clear'?main:pass;
   assert.equal(button.dataset.label,{clear:'ВЫНОС',hit:'СИЛОВОЙ',away:'ПЛЕЧО',block:'БЛОК'}[mode]);
   button.onpointerdown(ptr(0,0,2));button.onpointerup({...ptr(0,0,2),type:'pointerup'});
   if(x||y)stick.onpointerup(ptr())
  }else if(device==='keyboard'){
   tap(mode==='clear'?(scheme==='casual'?'KeyX':'KeyK'):scheme==='casual'?'Space':'KeyC');
   if(x||y)key(keyName,false)
  }else{poll(x,y,mode==='clear'?2:scheme==='casual'?0:4);poll(0,0)}
  if(mode==='clear')assert.ok(s.stats.clears[0]===1&&s.p.vx>0&&s.p.vy<0);
  else if(mode==='block')assert.ok(u.block&&!u.rush);
  else assert.ok(u.rush&&u.closeTarget===(mode==='hit'?h:b),[device,mode,side,scheme].join('/'))
 }
}
bind.select('standard');controls.device('touch');
console.log('OK · одно нажатие, две камеры, вынос и выбор соперника с шайбой и без неё');
// Сенсорные команды в матче, без замены штатных обработчиков или смены координат стика.
function defend(d=150){
 ui.startGame('match');s.phase='live';
 const h=s.men[3];h.x=s.user.x;h.y=s.user.y-d;actions.take(h);
 game.skating.stickPos(h);Object.assign(s.p,h.stick);ui.showHUD();return h
}
assert.ok(bind.mobileAssist);
for(const side of [true,false]){
 game.profiles.switchTo(side);defend(50);game.camera.updateCam(1);
 assert.equal(pass.dataset.label,'СИЛОВОЙ');assert.equal(main.dataset.label,'СМЕНА');
 pass.onpointerdown(ptr());assert.ok(k.contest&&!s.user.rush);
 pass.onpointerup(ptr());assert.ok(s.user.rush>0&&s.user.vy<0&&!k.contest);
 defend(102);assert.equal(pass.dataset.label,'СИЛОВОЙ');
 pass.onpointerdown(ptr());step(3);
 assert.ok(k.contest&&!k.contest.pressure&&s.user.vy<0&&!k.x&&!k.y);
 pass.onpointercancel({...ptr(),type:'pointercancel'});assert.ok(!k.contest&&!k.defense&&!s.user.rush);
 defend();pass.onpointerdown(ptr());
 const prev=s.user;main.onpointerdown(ptr(0,0,2));main.onpointerup(ptr(0,0,2));
 assert.notEqual(s.user,prev);assert.ok(!k.defense&&!s.user.rush);
 pass.onpointerup(ptr());
 defend();pass.onpointerdown(ptr());ui.pauseGame();assert.ok(!k.contest&&!k.defense&&v.passID===null);
 defend();pass.onpointerdown(ptr());controls.device('keyboard');assert.ok(!k.contest&&!k.defense&&!game.defense.enabled());
 controls.device('touch');
 defend(36);assert.equal(pass.dataset.defense,'hit');pass.onpointerdown(ptr());
 assert.ok(!s.user.rush&&!s.user.poke);pass.onpointerup(ptr());assert.ok(s.user.rush>0);
 defend();stick.onpointerdown(ptr(100,300));stick.onpointermove(side?ptr(151,300):ptr(100,249));
 pass.onpointerdown(ptr(0,0,2));assert.ok(k.contest);
 step(23);ui.showHUD();assert.ok(k.contest?.pressure);assert.equal(pass.dataset.label,'ПРЕССИНГ');
 pass.onpointerup(ptr(0,0,2));assert.ok(!k.contest&&!s.user.rush&&!s.user.poke);
 stick.onpointerup(ptr());step(1);assert.equal(k.defense,null)
}
bind.setMobileAssist(false);assert.equal(boot().game.bind.mobileAssist,false);
defend();assert.equal(pass.dataset.label,'СИЛОВОЙ');pass.onpointerdown(ptr());
assert.ok(!s.user.rush&&k.contest);pass.onpointerup(ptr());assert.ok(s.user.rush>0&&!k.defense);
bind.setMobileAssist(true);assert.ok(boot().game.bind.mobileAssist);
// Упражнение не меняет назначения и не расходует попытку до команды игрока.
for(const side of [false,true])for(const assist of [true,false]){
 game.profiles.switchTo(side);bind.setMobileAssist(assist);
 controls.device('touch');ui.startGame('shoulder');
 for(const [index,kind] of ['fall','knock','hold'].entries()){
  if(index)ui.redo();
  step(15);ui.showHUD();assert.equal(s.age,0);
  assert.equal(pass.dataset.label,'СИЛОВОЙ');assert.ok(main.hidden&&!pass.hidden);
  pass.onpointerdown(ptr());pass.onpointerup(ptr());step(6);
  assert.ok(s.user.rush>0);ui.pauseGame();ui.resumeGame();step(170);ui.showHUD();
  assert.ok(s.checkDrill.finished&&pass.hidden&&main.hidden);
  assert.equal(s.checkDrill.kind,kind);
  assert.equal(s.stats.dislodged[0],Math.min(index+1,2))
 }
 ui.startGame('match');assert.ok(!pass.hidden&&!main.hidden&&!s.checkDrill)
}
game.profiles.switchTo(false);bind.setMobileAssist(true);
for(const scheme of ['standard','casual']){
 bind.select(scheme);controls.device('keyboard');ui.startGame('shoulder');
 tap(scheme==='casual'?'Space':'KeyC');step(50);assert.equal(s.checkDrill.kind,'fall');
 tap('KeyR');assert.equal(s.checkDrill.index,1);
 poll(0,0);poll(0,0,scheme==='casual'?0:4);poll(0,0);step(65);
 assert.equal(s.checkDrill.kind,'knock');
 poll(0,0,8);poll(0,0);assert.equal(s.checkDrill.index,2);
 poll(0,0,4);poll(0,0);step(65);assert.equal(s.checkDrill.kind,'hold')
}
bind.select('casual');bind.setMobileDeke('button');
const saved=boot().game.bind;assert.equal(saved.scheme,'casual');assert.equal(saved.mobileDeke,'button');
const old=JSON.parse(storage.get('led.input.v2')).profiles.standard;
Object.assign(old.pad,{pass:[0,4],shoot:[2,5],trick:[1],cut:[10]});delete old.pad.slap;
storage.clear();storage.set('led.input.v1',JSON.stringify(old));
const migrated=boot().game.bind;assert.equal(migrated.scheme,'legacy');assert.equal(migrated.hint('slap','pad'),'Y');
migrated.select('standard');migrated.select('legacy');assert.equal(migrated.hint('trick','pad'),'B');
assert.equal(storage.get('led.input.v1'),JSON.stringify(old));
console.log('OK. Клавиатура, виртуальный геймпад, касания, два профиля, финт, 450/440/430 мс и миграция.')
// Сенсорный прижим, пауза, выход, передача и подбор. Две камеры.
for(const side of [false,true])for(const assist of [true,false]){
 game.profiles.switchTo(side);bind.setMobileAssist(assist);
 controls.device('touch');ui.startGame('boards');
 const drag=(x,y)=>{stick.onpointerdown(ptr(110,220));stick.onpointermove(ptr(110+x,220+y))};
 step(18);assert.equal(s.age,0);assert.equal(pass.dataset.label,'ПАС');
 drag(side?52:0,side?0:-52);step(15);ui.showHUD();assert.ok(s.pin);
 const held=s.pin;ui.pauseGame();assert.ok(held===s.pin&&v.stickID===null&&!k.x&&!k.y);
 ui.resumeGame();drag(side?52:0,side?0:-52);step(90);stick.onpointerup(ptr());
 ui.showHUD();assert.ok(s.boardDrill.finished&&s.boardDrill.exit==='escape');
 assert.ok(pass.hidden&&main.hidden&&el('status').textContent.includes('Вышел'));
 ui.redo();game.camera.updateCam(1);drag(side?52:0,side?0:-52);step(17);
 assert.ok(s.pin);pass.onpointerdown(ptr(0,0,2));pass.onpointerup(ptr(0,0,2));
 assert.ok(!s.pin&&s.p.target===s.boardDrill.mate);stick.onpointerup(ptr());step(90);
 assert.equal(s.boardDrill.result,'Пас дошёл');
 ui.redo();ui.showHUD();assert.equal(pass.dataset.label,'СИЛОВОЙ');
 pass.onpointerdown(ptr());pass.onpointerup(ptr());step(22);assert.ok(s.pin);
 ui.pauseGame();ui.resumeGame();step(155);ui.showHUD();
 assert.ok(s.boardDrill.finished&&!s.pin&&s.user===s.boardDrill.mate);
 assert.equal(s.boardDrill.result,'Партнёр подобрал');
 ui.startGame('match');assert.ok(!s.pin&&!s.boardDrill&&!pass.hidden&&!main.hidden)
}
game.profiles.switchTo(false);
for(const scheme of ['standard','casual']){
 bind.select(scheme);controls.device('keyboard');ui.startGame('boards');
 key('KeyW');step(50);key('KeyW',false);assert.equal(s.boardDrill.exit,'escape');
 tap('KeyR');key('KeyW');step(18);tap(scheme==='casual'?'Space':'KeyJ');key('KeyW',false);
 step(92);assert.equal(s.boardDrill.result,'Пас дошёл');
 poll(0,0);poll(0,0,8);poll(0,0);poll(0,0,4);poll(0,0);step(25);
 assert.ok(s.pin);poll(-1,0);step(28);assert.equal(s.boardDrill.exit,'withdraw')
}
console.log('OK · борта, сенсорные команды, повтор, пауза, смена камеры, клавиатура и геймпад')
// Матчевые команды в учебных сценах. Выбор схемы ПК не влияет на сенсор.
for(const scheme of ['standard','casual'])for(const device of ['touch','keyboard','pad'])for(const side of [false,true]){
 game.profiles.switchTo(side);bind.select(scheme);controls.device(device);
 ui.startGame('crease');
 const targets=['Бросок накрыт','Шайба вынесена','Гол с добивания!'];
 for(let i=0;i<3;i++){
  if(i)ui.redo();
  step(33);ui.showHUD();assert.ok(!s.creaseDrill.started&&s.age===0);
  assert.equal(s.creaseDrill.index,i);assert.equal(s.creaseDrill.done,false);
  const elmt=i===2?main:pass;
  assert.equal(elmt.dataset.label,['БЛОК','ВЫНОС','ДОБИТЬ'][i]);
  assert.ok(!elmt.hidden);
  if(device==='touch'){elmt.onpointerdown(ptr());elmt.onpointerup(ptr())}
  else if(device==='keyboard')tap(i===2?'KeyK':scheme==='casual'?'Space':'KeyC');
  else{poll(0,0);poll(0,0,i===2?2:scheme==='casual'?0:4);poll(0,0)}
  if(i===0)assert.ok(s.user.block>0);else assert.equal(k.crease?.team,2-i);
  step(200);ui.showHUD();
  assert.equal(s.creaseDrill.result,targets[i],scheme+'/'+device+'/'+side+'/'+i);
  assert.ok(el('status').textContent.includes(targets[i])&&main.hidden&&pass.hidden);
  assert.ok(!k.held&&!k.crease);
 }
 ui.startGame('match');assert.ok(!s.creaseDrill&&!s.slot&&!pass.hidden&&!main.hidden);
}
controls.device('touch');ui.startGame('crease');ui.redo();ui.showHUD();
pass.onpointerdown(ptr());assert.ok(k.crease);ui.pauseGame();assert.ok(!k.crease);
ui.resumeGame();step(18);assert.ok(!s.creaseDrill.started);
ui.redo();ui.showHUD();main.onpointerdown(ptr());main.onpointercancel({...ptr(),type:'pointercancel'});assert.ok(!k.crease);
console.log('OK · на пятаке, блок, вынос и добивание в двух камерах и обеих схемах')
// Матч. Проверяем одну и ту же команду с клавиатуры, стика и сенсорного экрана.
for(const scheme of ['standard','casual'])for(const device of ['keyboard','pad','touch'])
for(const side of [true,false])for(const lane of [-1,1]){
 bind.select(scheme);controls.device(device);
 game.profiles.switchTo(side);ui.startGame('match');s.phase='live';
 const h=s.user;Object.assign(h,{x:lane*155,y:649,side:lane});
 for(const m of s.men)if(m!==h){m.x=m.i===1?-130:20;m.y=m.t===0?815:300}
 actions.take(h);game.skating.stickPos(h);Object.assign(s.p,h.stick);
 game.camera.updateCam(1);ui.showHUD();assert.equal(pass.dataset.label,'ПАС');
 const x=side?0:lane,y=side?lane:0;
 const code=side?lane>0?'KeyS':'KeyW':lane>0?'KeyD':'KeyA';
 if(device==='keyboard')key(code);
 if(device==='pad'){poll(0,0);poll(x,y)}
 if(device==='touch'){stick.onpointerdown(ptr(110,220));stick.onpointermove(ptr(110+50*x,220+50*y))}
 step(12);game.camera.updateCam(.1);ui.showHUD();
 assert.equal(pass.dataset.label,'ПРОБРОС',scheme+'/'+device+'/'+side+'/'+lane);
 assert.ok(!main.hidden&&!pass.hidden);
 if(device==='keyboard')tap(scheme==='casual'?'Space':'KeyJ');
 if(device==='pad')poll(x,y,0);
 if(device==='touch'){pass.onpointerdown(ptr(0,0,2));pass.onpointerup(ptr(0,0,2))}
 assert.ok(!s.p.holder&&s.p.chip&&!s.p.target);assert.equal(s.user,h);
 for(let i=0;i<130&&!s.p.holder;i++){
  if(i%2===0){game.camera.updateCam(1/60);
   if(device==='touch')controls.stickMove();
   else if(device==='pad')poll(x,y);
   else controls.dirKeys()
  }
  step(1)
 }
 assert.equal(s.p.holder,h);assert.ok(!s.p.chip);
 assert.equal(s.events.filter(e=>e.type==='contact'&&e.part==='board').length,1);
 if(device==='keyboard')key(code,false);
 if(device==='pad')poll(0,0);
 if(device==='touch')stick.onpointerup(ptr());
}
console.log('OK · проброс в матче, 24 сочетания камер, схем, устройств и флангов');

// Формат выбираем до старта. При реванше и паузе он не меняется.
{
 const {game,el,poll}=boot(),{ui,view,state:s,controls}=game;
 const list=[];
 el('panel').lastChild.append=b=>list.push({label:b.innerHTML,click:b.onclick});
 const menu=['playFive','play','practice'].map(id=>Object.assign(el(id),{
  offsetHeight:50,focus(){},scrollIntoView(){},click(){this.onclick()}
 }));
 el('home').querySelectorAll=()=>menu;
 const press=i=>{poll(0,0,i);poll(0,0)};
 ui.lobby();press(15);press(0);assert.equal(view.screen,'play');assert.equal(s.men.length,6);
 ui.lobby();press(14);press(0);assert.equal(view.screen,'play');assert.equal(s.men.length,10);
 for(const [id,n] of [['playFive',5],['play',3]]){
  ui.lobby();controls.device('touch');el(id).onclick();assert.equal(s.men.length,n*2);
  assert.equal(el('pad').hidden,false);ui.pauseGame();
  const format='Матч '+n+'×'+n;assert.ok(el('panel').innerHTML.includes(format));
  ui.resumeGame();list.length=0;s.phase='live';s.time=.001;s.score=[1,0];game.match.tick();
  assert.equal(view.screen,'end');assert.ok(el('panel').innerHTML.includes(format));
  list.find(b=>b.label.includes('Реванш')).click();assert.equal(s.men.length,n*2);
  assert.equal(s.phase,'ready');assert.equal(s.score[0],0);
 }
 console.log('OK · выбор 5×5 и 3×3 с геймпада и с экрана, пауза и реванш');
}

// Состав, передача и часы матча сохраняются при смене обеих настроек.
{
 const levelKey='led.difficulty.v1',styleKey='led.team.red.v1';
 storage.set(levelKey,'constructor');storage.set(styleKey,'broken');
 const {game,el,poll,key}=boot(),{ui,state:s,view,match,tactics,actions}=game;
 assert.equal(s.difficulty,'normal');assert.equal(s.profilesAI[0],'balance');
 let menu=[];
 const panel=el('panel');
 panel.lastChild.append=b=>menu.push({label:b.innerHTML,click:b.onclick,offsetHeight:55,focus(){},scrollIntoView(){}});
 panel.querySelectorAll=q=>q==='button'?menu:[];
 const hit=label=>{
  const item=menu.find(b=>b.label.includes(label));assert.ok(item,label);menu=[];item.click()
 };
 const home=['playFive','play','practice','teamPlan','rookie','normal','pro'].map(id=>Object.assign(el(id),{
  offsetHeight:50,focus(){},scrollIntoView(){},click(){this.onclick()}
 }));
 el('home').querySelectorAll=()=>home;
 const press=i=>{poll(0,0,i);poll(0,0)};
 ui.lobby();press(13);press(15);press(0);assert.equal(view.screen,'strategy');
 press(13);press(0);assert.equal(s.profilesAI[0],'press');assert.equal(view.screen,'home');
 menu=[];el('teamPlan').click();press(1);assert.equal(view.screen,'home');assert.equal(el('home').inert,false);
 menu=[];el('teamPlan').click();key('Escape');key('Escape',false);assert.equal(view.screen,'home');
 el('pro').click();
 const saved=boot().game.state;assert.equal(saved.difficulty,'pro');assert.equal(saved.profilesAI[0],'press');
 for(const n of [3,5]){
  menu=[];ui.startGame('match',false,n);s.phase='live';s.time=40;s.score=[2,1];
  const h=s.user,f=s.lines[0].all.find(m=>m!==h);
  actions.take(h);game.skating.stickPos(h);Object.assign(s.p,h.stick);tactics.plan();
  actions.sendPass(h,f);tactics.plan();assert.equal(s.p.target,f);
  const snapshot=()=>JSON.stringify([s.time,s.age,s.score,s.serial,s.phase,s.men.map(m=>[m.x,m.y,m.vx,m.vy]),s.p.x,s.p.y,s.p.vx,s.p.vy,s.p.flight]);
  const before=snapshot();ui.pauseGame();hit('Тактика ·');hit('Контроль');
  assert.equal(view.screen,'pause');hit('Сложность ·');hit('Новичок');hit('Продолжить');
  assert.equal(view.screen,'play');assert.equal(snapshot(),before);assert.equal(s.p.target,f);
  tactics.plan();assert.equal(s.lines[0].style,'control');assert.equal(s.lines[1].style,'balance');
  assert.equal(s.difficulty,'rookie');assert.equal(s.lines[1].skill.read,.225);
  match.resetRound();tactics.plan();assert.equal(s.profilesAI[0],'control');assert.equal(s.men.length,2*n);
  ui.pauseGame();hit('Тактика ·');hit('Контратака');hit('Сложность ·');hit('Профи');hit('Продолжить');
  assert.equal(s.profilesAI[0],'counter');assert.equal(s.difficulty,'pro');
  ui.lobby();el('teamPlan').click();hit('Баланс');assert.equal(storage.get(styleKey),'balance')
 }
 console.log('OK · схема, уровень, пауза во время паса, кнопка назад, повторный вход и возврат к Балансу')
}

// Проверяем одно и то же действие через настоящие обработчики ввода.
{
 const {game,key,poll,el}=boot(),{ui,state:s,controls,bind,view}=game;
 const stick=view.can,step=n=>{while(n-->0)game.match.tick()};
 for(const scheme of ['standard','casual'])for(const device of ['keyboard','pad','touch'])
 for(const tv of [false,true])for(const [kind,side] of [['back',0],['wing',1],['wing',-1],['tie',1],['tie',-1]]){
  bind.select(scheme);controls.device(device);game.profiles.switchTo(tv);
  ui.startGame('match',false,5,0);s.stageTime=.16;
  const x=tv?0:side,y=tv?side:0,tie=kind==='tie',standard=scheme==='standard';
  if(device==='keyboard'){
   const dir=tv?(y>0?'KeyS':'KeyW'):(x>0?'KeyD':'KeyA');
   const code=tie?(standard?'KeyK':'KeyX'):(standard?'KeyJ':'Space');
   if(side)key(dir);key(code);key(code,false);if(side)key(dir,false)
  }else if(device==='pad'){
   poll(x,y,tie?2:0);poll(0,0)
  }else{
   const action=el(tie?'main':'pass');
   stick.onpointerdown(ptr(110,220));stick.onpointermove(ptr(110+50*x,220+50*y));
   action.onpointerdown(ptr(0,0,2));action.onpointerup(ptr(0,0,2));stick.onpointerup(ptr())
  }
  const msg=[scheme,device,tv,kind,side].join(' ');
  assert.equal(s.draw.accepted?.kind,kind,msg);
  if(side)assert.equal(s.draw.accepted.side,side,msg);
  step(80);assert.ok(!game.keys.held&&!game.keys.queue&&!s.shots[0],msg)
 }
 bind.select('standard');controls.device('keyboard');
 ui.startGame('match');key('KeyJ');while(s.stageTime>.2)step(1);
 assert.ok(!s.draw.accepted);key('KeyJ',false);key('KeyJ');key('KeyJ',false);
 ui.pauseGame();ui.resumeGame();assert.equal(s.draw.accepted.kind,'back');
 key('KeyK');key('KeyK',false);assert.equal(s.draw.accepted.kind,'back');
 console.log('OK · 60 вариантов ввода на точке, удержание, пауза и повтор')
}

// Личные назначения PlayStation. Не меняем стандартные кнопки других игроков.
{
storage.clear();
boot().game.bind.select('casual');
const cfg=JSON.parse(storage.get('led.input.v2'));
Object.assign(cfg.profiles.casual.pad,{pass:[0,5],shoot:[1,4],trick:[2]});
cfg.glyph='ps';storage.set('led.input.v2',JSON.stringify(cfg));
const {game:g,poll,el,pad,pads,key:pressKey}=boot();
const {state:s,keys:k,actions:a,ui,match:m,bind}=g;
assert.equal(bind.hint('pass','pad'),'✕');assert.equal(bind.lookupCode('pad',5),'pass');
function scene(d,n=5){
 ui.startGame('match',false,n);s.phase='live';s.draw.done=true;s.age=3;
 let u=s.user,h=s.lines[1].all[0];
 for(let [i,q] of s.men.entries())Object.assign(q,{x:180,y:300+i*58,drawLock:2,vx:0,vy:0});
 Object.assign(u,{drawLock:0,x:0,y:660,face:-Math.PI/2,course:-Math.PI/2});
 Object.assign(h,{x:0,y:660-d});a.take(h);g.skating.stickPos(h);Object.assign(s.p,h.stick);
 return {u,h}
}

const checks=()=>s.events.filter(e=>e.type==='checkStart').length;
for(const n of [3,5])for(const side of [false,true]){
 g.profiles.switchTo(side);
 for(const [d,c,b,hold] of [[48,0,0,false],[48,0,5,false],[48,0,50,false],[48,.32,0,false],
  [165,0,0,false],[225,0,0,true],[48,0,50,true]]){
  poll(0,0);if(b===50)poll(0,0,5);
  const {u}=scene(d,n);u.cool=c;
  const press=()=>poll(0,0,...(b===50?[5,0]:[b]));
  press();ui.showHUD();assert.ok(el('keys').textContent.startsWith(b===5?'R1':'✕'));
  assert.ok(k.contest&&!u.rush);
  if(!hold)poll(0,0);
  if(c)assert.ok(k.defense?.tap);
  for(let i=0;i<120;i++){if(hold)press();m.tick()}
  const msg=[n,side,d,c,b,hold].join('/');
  poll(0,0);
  if(hold){
   assert.ok(s.stats.pokes[0]>0,msg);
   assert.equal(s.events.filter(e=>e.type==='pressureStart').length,1,msg);
   assert.ok(!k.contest&&!u.rush&&!k.defense,msg)
  }
  assert.equal(s.stats.hits[0],hold?0:1,msg);assert.equal(checks(),hold?0:1,msg);
 }
}
g.profiles.switchTo(false);
// Радиус кольца, краткий выход за границу и нажатие в пределах допуска.
for(const puck of [true,false]){
 poll(0,0);
 const {u,h}=scene(246),wing=s.lines[1].all[1],target=puck?h:wing;
 const move=()=>poll(puck?0:1,0);
 const range=puck?245:156;
 const place=d=>Object.assign(target,puck?{x:u.x,y:u.y-d}:{x:d,y:u.y});
 place(range+1);move();assert.ok(!k.mark);
 place(range);move();assert.equal(k.mark.target,target);
 place(range+16);s.age+=.18;move();assert.equal(k.mark.target,target);
 s.age+=.08;move();assert.ok(!k.mark);
 place(range);move();place(range+12);s.age+=.14;poll(puck?0:1,0,0);
 assert.equal(k.contest.target,target);poll(puck?0:1,0);assert.equal(k.defense.h,target);assert.equal(checks(),0)
}
// Сближение с движущимся соперником после потери шайбы, в том числе при ходе назад.
for(const d of [40,110,152,198,235]){
 poll(0,0);
 const {u,h}=scene(d);
 a.take(u);a.release(u,120,0);a.take(h);g.skating.stickPos(h);Object.assign(s.p,h.stick);
 const back=d<132?1:0;
 Object.assign(h,{drawLock:0,vy:130,face:Math.PI/2,course:Math.PI/2,aiDelay:2});
 poll(0,back);assert.equal(k.mark.target,h);
 poll(0,back,0);poll(0,back);
 for(let i=0;i<100&&!s.stats.hits[0];i++)m.tick();
 assert.ok(s.stats.hits[0],['counter',d,checks()].join('/'))
}
for(const cancel of ['deke','turn','pass','switch','pause','reverse']){
 poll(0,0);
 const {h}=scene(185);
 poll(0,0,0);assert.ok(k.contest);poll(0,0);assert.ok(k.defense?.tap);
 if(cancel==='deke')h.deke=.24;
 if(cancel==='turn'){k.defense.pace=145;k.defense.course=0;h.vx=-125}
 if(cancel==='pass')a.release(h,320,0);
 if(cancel==='switch')poll(0,0,0,1);
 if(cancel==='pause'){ui.pauseGame();ui.resumeGame()}
 if(cancel==='reverse')poll(0,1,0);
 m.tick();assert.ok(!k.defense,cancel);assert.equal(checks(),0,cancel)
}
poll(0,0);
{
 const {u}=scene(38);u.cool=.6;poll(0,0,0);poll(0,0);ui.showHUD();
 assert.match(el('keys').textContent,/Восстановление/);assert.ok(!k.defense&&!u.rush)
}
poll(0,0);
{
 const {u,h}=scene(120),other=s.lines[1].all[1];
 Object.assign(other,{x:34,y:u.y});
 poll(1,0,0);assert.equal(k.contest.target,other);poll(0,0);assert.equal(u.closeTarget,other);
 for(let i=0;i<17;i++)m.tick();
 assert.equal(s.stats.rough[0],1);assert.equal(s.p.holder,h)
}
{
 const {u}=scene(235);a.take(u);poll(0,0,0);assert.equal(s.stats.pass[0],1);
 poll(0,0,0,5);assert.equal(s.stats.pass[0],1);assert.equal(checks(),0)
}
poll(0,0);
{
 const {u}=scene(48);
 const second=JSON.parse(JSON.stringify(pad));second.index=1;
 pads.push(second);poll(0,0);second.buttons[0].pressed=true;poll(0,0);
 assert.ok(k.contest&&!u.rush);
 second.buttons[0].pressed=false;poll(0,0);assert.ok(u.rush);assert.equal(checks(),1);
 pads.pop();poll(0,0);
 assert.equal(g.view.screen,'pause')
}
g.profiles.switchTo(false);
for(const [device,scheme,code] of [['touch','casual'],['pc','casual','Space'],['pc','standard','KeyC'],['pad','standard',4],['pad','casual',0],['pad','casual',5]]){
 bind.select(scheme);g.controls.device(device);
 for(const ticks of [21,22,44,140]){
  const msg=[device,scheme,code,ticks].join('/');
  const {u}=scene(ticks===44?160:72);
  const event={pointerId:201,preventDefault(){}};
  const action=on=>device==='pad'?poll(0,0,...on?[code]:[]):device==='pc'?pressKey(code,on):
   on?el('pass').onpointerdown(event):el('pass').onpointerup({...event,type:'pointerup'});
  action(true);assert.ok(k.contest,msg);
  for(let i=0;i<ticks;i++){if(device!=='touch')action(true);m.tick()}
  action(false);assert.ok(!k.contest,msg);
  for(let i=0;i<60;i++)m.tick();
  assert.equal(checks(),ticks===21?1:0,msg);
  assert.equal(s.events.filter(e=>e.type==='pressureStart').length,ticks===21?0:1,msg);
  if(ticks===140)assert.equal(s.stats.steals[0],1,msg)
 }
}
poll(0,0);poll(0,0,5);
{
 const {u}=scene(48);
 poll(0,0,5,0);poll(0,0,5);assert.ok(!k.contest&&u.rush);
 poll(0,0);assert.equal(checks(),1)
}
for(const cancel of ['pause','switch','pass','up']){
 const {u,h}=scene(160);
 poll(0,0,0);for(let i=0;i<25;i++)m.tick();
 assert.ok(k.contest.pressure);k.contest.poking=true;u.poke=.09;
 if(cancel==='pause'){ui.pauseGame();ui.resumeGame()}
 if(cancel==='switch')a.selectDefender();
 if(cancel==='pass')a.release(h,250,0);
 poll(0,0);assert.equal(u.poke,0,cancel);assert.ok(!k.contest&&!u.rush&&!k.defense,cancel);
 assert.equal(checks(),0,cancel)
}
console.log('OK · граница 21/22 шага, 24 варианта на трёх устройствах, дубль, 4 прерывания прессинга');
console.log('OK · Казуал, PlayStation, 20 силовых и 8 удержаний, отмена, контакт без шайбы, пас, второй геймпад')
}
