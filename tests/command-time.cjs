// Один и тот же жест при разных скоростях игры. Эмуляция событий ввода и кадров.
// Для воспроизведения исходной проблемы запусти с путём к каталогу Rev_03.12e.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const previous=process.argv[2],root=path.resolve(previous||path.join(__dirname,'..'));
const {boot,storage}=require(path.join(root,'tests/fixture.cjs'));
const source=fs.readFileSync(path.join(root,'js/main.js'),'utf8');
const rates=[.5,.75,1],fps=[30,60,90,120,144];
const counts={defense:0,clearOrShot:0,charge:0,directedClear:0,cancel:0,changePlayer:0,pass:0,buttonDeke:0};
const examples=[],frameStats=[];
function init(device,profile,rate){
 storage.clear();
 const touch=device==='touch',padMode=device==='pad';
 const f=boot(touch?390:1280,touch?844:720,touch);
 const {game:g,el,ctx,key,pad}=f,{state:s,keys:k,view:v,ui,controls:c,bind}=g;
 let now=1000,frame;
 ctx.requestAnimationFrame=fn=>frame=fn;
 g.camera.render=()=>{};
 vm.runInContext(source,ctx);frame(now);
 bind.select(profile);c.device(device);
 const advance=ms=>frame(now+=ms);
 function place(mode){
  ui.startGame('match',false,5);
  s.phase='live';s.draw.done=true;v.playRate=rate;
  const u=s.user,h=s.lines[1].all[0];
  for(const [i,m]of s.men.entries())Object.assign(m,{x:180,y:300+i*58,drawLock:8,vx:0,vy:0});
  Object.assign(u,{drawLock:0,x:0,y:mode==='clear'?930:660,face:-Math.PI/2,course:-Math.PI/2});
  Object.assign(h,{x:0,y:555});
  const owner=mode==='defense'?h:u;
  g.actions.take(owner);g.skating.stickPos(owner);Object.assign(s.p,owner.stick);
  g.camera.updateCam(1);ui.showHUD();return u
 }
 function action(name,on,at=now){
  if(touch){
   const b=el(name==='shoot'?'main':'pass'),type=on?'pointerdown':'pointerup';
   b['on'+type]({timeStamp:at,type,pointerId:name==='shoot'?2:3,pointerType:'touch',preventDefault(){}})
  }else if(padMode){
   const id={shoot:2,pass:0,defense:profile==='standard'?4:0,trick:4}[name];
   pad.buttons[id].pressed=on;g.pad.poll(at)
  }else key({shoot:'KeyK',pass:'KeyJ',defense:profile==='standard'?'KeyC':'Space',trick:'KeyE'}[name],on,at)
 }
 function hold(name,ms,hz,onRelease){
  const start=now;action(name,true);
  // Последнее событие может прийти до ближайшего кадра, включая 30 Гц.
  for(let n=1;n*1000/hz<ms-1e-6;n++)advance(start+n*1000/hz-now);
  if(onRelease)onRelease(start+ms);
  action(name,false,start+ms);
  advance(start+ms-now+.01)
 }
 return {...f,g,s,k,v,place,action,advance,hold,get time(){return now}}
}
const devices=[['touch','casual'],['keyboard','casual'],['keyboard','standard'],['pad','casual'],['pad','standard']];
for(const rate of rates){
 const {place,action,advance,s}=init('touch','casual',rate);
 const row={rate};
 for(const [mode,button,ms] of [['defense','defense',200],['clear','shoot',250]]){
  const u=place(mode);action(button,true);
  for(let i=0;i<ms*.12;i++)advance(1000/120);
  action(button,false);
  const event=s.events.find(e=>['checkTap','pressureStart','clear'].includes(e.type));
  row[mode]=event?.type||u.intent?.kind;
 }
 examples.push(row);
 if(!previous)assert.deepEqual(row,{rate,defense:'pressureStart',clear:'shot'})
}
if(previous){console.log(JSON.stringify(examples));process.exit(0)}
for(const [device,profile]of devices)for(const rate of rates){
 const {g,k,s,place,hold,action,el,advance,pad,key}=init(device,profile,rate);
 const count=type=>s.events.filter(e=>e.type===type).length;
 if(device==='touch'){
  place('defense');action('defense',true);advance(60);advance(60);advance(59);
  assert.equal(el('pass').dataset.label,'СИЛОВОЙ');
  advance(1);assert.equal(el('pass').dataset.label,'ПРЕССИНГ');
  action('defense',false);assert.equal(count('pressureStart'),1);assert.equal(count('checkTap'),0);
  place('clear');action('shoot',true);advance(80);advance(80);advance(69);
  assert.equal(el('main').dataset.label,'ВЫНОС');
  advance(1);assert.equal(el('main').dataset.label,'БРОСОК');
  action('shoot',false);assert.equal(s.user.intent.kind,'shot');
  for(const name of ['defense','shoot']){
   const u=place(name==='defense'?'defense':'clear');action(name,true);advance(40);
   const p=name==='defense';
   el(p?'pass':'main').onpointercancel({type:'pointercancel',pointerId:p?3:2});
   action(name,false);assert.ok(!k.held&&!k.contest&&!u.intent&&!u.rush);
   assert.equal(count('checkTap')+count('pressureStart')+count('clear'),0)
  }
 }
 for(const hz of fps){
  const msg=[device,profile,rate,hz].join('/');
  for(const ms of [95,179,180,181,200,300]){
   place('defense');hold('defense',ms,hz);
   assert.equal(count('checkTap'),Number(ms<180),msg+'/'+ms);
   assert.equal(count('pressureStart'),Number(ms>=180),msg+'/'+ms);
   assert.ok(!k.contest);counts.defense++
  }
  for(const ms of [95,229,230,231,250,390,450]){
   const u=place('clear');hold('shoot',ms,hz);
   assert.equal(count('clear'),Number(ms<230),msg+'/'+ms);
   assert.equal(u.intent?.kind,ms<230?undefined:'shot',msg+'/'+ms);
   if(ms>=230)assert.ok(Math.abs(u.intent.power-Math.min(ms/390,1))<1e-7,msg);
   counts.clearOrShot++
  }
  for(const ms of [35,195,390]){
   const u=place('attack');hold('shoot',ms,hz);
   assert.ok(Math.abs(u.intent.power-ms/390)<1e-7,msg);counts.charge++
  }
  {
   const u=place('attack');
   hold('shoot',195,hz,t=>action('pass',true,t));action('pass',false);
   assert.equal(u.intent?.kind,'dump',msg);
   assert.ok(Math.abs(u.intent.power-.5)<1e-7,msg);counts.directedClear++
  }
  {
   const u=place('attack');
   hold('pass',75,hz);
   for(let i=0;i<11;i++)advance(1000/60);
   assert.equal(s.stats.pass[0],1,msg);assert.equal(count('clear'),0,msg);
   assert.equal(count('shot'),0,msg);assert.notEqual(s.user,u,msg);counts.pass++
  }
  for(const mode of ['clear','defense']){
   const u=place(mode),btn=mode==='defense'?'defense':'shoot';
   action(btn,true);advance(43);g.ui.pauseGame();advance(420);g.ui.resumeGame();action(btn,false);
   assert.ok(!k.held&&!k.contest&&!u.intent&&!u.rush,msg);
   assert.equal(count('checkTap')+count('pressureStart')+count('clear'),0,msg);
   counts.cancel++
  }
  if(profile==='casual'){
   const u=place('defense');action('defense',true);advance(30);
   action('shoot',true);action('shoot',false);action('defense',false);
   assert.notEqual(s.user,u,msg);assert.ok(!k.contest&&!k.held&&!s.user.rush&&!u.rush,msg);
   assert.equal(count('checkTap')+count('pressureStart'),0,msg);counts.changePlayer++
  }
 }
 if(profile==='standard'){
  for(const ms of [150,380]){
   const u=place('attack');g.profiles.switchTo(false);g.camera.updateCam(1);
   Object.assign(u,{vy:-205,vx:0,face:-Math.PI/2,course:-Math.PI/2});
   const steer=(down,right=false)=>{
    if(device==='pad'){pad.axes[1]=down?1:0;pad.axes[0]=right?1:0}
    else{key('ArrowDown',down);key('ArrowRight',right)}
   };
   steer(true);action('trick',true);
   for(let t=0;t<ms;t+=10)advance(10);
   steer(false,true);for(let t=0;t<6;t++)advance(10);
   assert.equal(u.movePuck?.id,ms===150?'drag':undefined,[device,rate,ms].join('/'));
   steer(false);action('trick',false);counts.buttonDeke++
  }
 }
}
for(const rate of rates)for(const hz of fps){
 const {g,s,action,advance,place,el,items}=init('touch','casual',rate);
 const u=place('clear');u.drawLock=10;
 action('shoot',true);
 for(let i=0;i<hz*5+1;i++){
  advance(1000/hz);
  if(i===Math.round(hz*.3)){
   assert.equal(el('main').dataset.label,'БРОСОК');
   assert.ok(Math.abs(g.actions.shotPower()-(i+1)*1000/hz/390)<1e-6)
  }
 }
 const q=g.main.frameStats();assert.equal(s.phase,'live');
 assert.equal(q.frames,hz*5);assert.equal(q.zero,Math.max(0,hz-rate*120)*5);
 assert.ok(Math.abs(q.p95-1000/hz)<1e-6&&Math.abs(q.p99-1000/hz)<1e-6);
 frameStats.push({rate,hz,zeroPerSecond:q.zero/5});
 g.ui.pauseGame();advance(5000);
 items.find(n=>n.innerHTML.includes('Скорость')).onclick();
 assert.ok(el('panel').innerHTML.includes(q.zero+' из '+q.frames));
 assert.deepEqual(g.main.frameStats(),q);
 g.ui.resumeGame();advance(1000/hz);advance(125);
 assert.ok(g.main.frameStats().frames<=hz*5);
 assert.ok(g.main.frameStats().ms<5100);
 g.ui.pauseGame();items.find(n=>n.innerHTML.includes('Скорость')).onclick();
 items.find(n=>n.innerHTML.includes(rate===1?'Медленная':'Турбо')).onclick();
 assert.equal(g.main.frameStats(),null);
 place('attack');assert.equal(g.main.frameStats(),null)
}
console.log(JSON.stringify({version:'04.02',simulated:true,devices,counts,examples,frameStats},null,2))
