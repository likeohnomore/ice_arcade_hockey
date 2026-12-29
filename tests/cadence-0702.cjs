'use strict';
// Подменяем временные метки экрана и дорогую растеризацию.
// Сборка, обработчики клавиатуры, ИИ, физика, интерфейс и часы работают штатно.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const {createHash}=require('node:crypto');
const build=scripts('Led_Rev_07.02.html');
const rates=[30,60,90,120,144,240];
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
function fixture(choice,rate=.75,device='keyboard'){
 const listeners={};
 const window={requestAnimationFrame:()=>1,addEventListener:(name,f)=>(listeners[name]??=[]).push(f)};
 const pad={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
 const navigator={getGamepads:()=>device==='pad'?[pad]:[]};
 const {g,canvas}=setup(device==='touch'?'mobile':'pc','base','game',build,{window,navigator});
 const {state:s,view:v}=g;
 v.muted=true;
 g.quality.set(choice==='record'?'120':choice);
 g.quality.setCap(choice==='record');
 if(choice==='record'){assert.equal(g.quality.active,'120');assert.equal(g.quality.economy,false)}
 g.bind.select('casual');g.controls.device(device);
 g.ui.testMatch(5);v.playRate=rate;g.broadcast.stop=()=>{};g.replay.open=()=>{};
 const key=(code,down,timeStamp)=>listeners[down?'keydown':'keyup'].forEach(f=>f({code,timeStamp,preventDefault(){}}));
 let draws=0,polls=0;
 const poll=g.pad.poll;
 g.pad.poll=t=>{polls++;poll(t)};
 g.camera.render=()=>draws++;
 const frame=window.gameFrame;
 frame(0);draws=polls=0;
 return {g,s,v,frame,key,pad,canvas,get draws(){return draws},get polls(){return polls}}
}
function cadence(hz,choice,rate){
 const a=fixture(choice,rate),{s,g,frame}=a;
 // Непрерывное игровое время. Изолируем часы от случайных свистков.
 s.phase='live';s.draw.done=true;
 const start=s.time;
 let n=0;
 g.match.tick=(clock,input,stamp)=>{
  n++;s.tick++;s.time-=clock;s.inputTime+=input;near(stamp,n*1000/(rate*120))
 };
 for(let i=1;i<=hz*10;i++)frame(i*1000/hz);
 const expected=choice!=='120'?Math.min(60,hz):hz;
 assert.equal(a.draws,expected*10);assert.equal(a.polls,hz*10);
 assert.equal(n,1200*rate);near(start-s.time,10);near(s.inputTime,10);
 const info=g.main.frameStats();near(info.fps,expected);
 assert.equal(info.zero,Math.max(0,expected-120*rate)*5);
 g.ui.pauseGame();
 for(let i=1;i<=hz;i++)frame(10000+i*1000/hz);
 near(start-s.time,10);near(s.inputTime,10);
 g.ui.resumeGame();g.match.tick=(clock,input)=>{s.tick++;s.time-=clock;s.inputTime+=input};
 for(let i=1;i<=hz;i++)frame(11000+i*1000/hz);
 near(start-s.time,11);near(s.inputTime,11);
}
function gameplay(hz,choice,device,duration,rate=.75){
 const a=fixture(choice,rate,device||'keyboard'),{frame,s,g,key,pad,canvas}=a;
 const keys=device==='keyboard';
 const sequence=[[2,'KeyW',true],[3,'KeyD',true],[4,'KeyW',false],[5,'KeyD',false],
  [6,'KeyJ',true],[7,'KeyJ',false],[8,'KeyW',true],[9,'KeyW',false],[10,'KeyK',true],[11,'KeyK',false]];
 let index=0;
 const pos=m=>[m.t,m.number,m.x,m.y,m.vx,m.vy,m.face,m.stick?.x,m.stick?.y];
 const hash=createHash('sha256'),tick=g.match.tick;
 let ticks=0;
 g.match.tick=(...args)=>{
  tick(...args);ticks++;
  const p=s.p;
  hash.update(JSON.stringify([s.tick,s.phase,s.age,s.time,s.inputTime,s.score,s.serial,
   p.x,p.y,p.z,p.vx,p.vy,p.vz,p.holder?.t,p.holder?.number,s.user.number,s.men.map(pos),s.keepers.map(pos)]))
 };
 for(let i=1;i<=hz*duration;i++){
  const ms=i*1000/hz;frame(ms);
  if((device==='touch'||device==='pad')&&i%hz===0){
   const second=i/hz;
   const [x,y]=({2:[.4,-.8],3:[.8,-.4],4:[-.6,.5],5:[0,0],7:[.3,.8],8:[-.8,-.6],9:[0,0]})[second]||[];
   if(x!=null){
    if(device==='touch'){
     const ev=(dx,dy)=>({pointerType:'touch',pointerId:5,clientX:91+dx*54,clientY:600+dy*54,timeStamp:ms});
     if(second===2||second===7)canvas.onpointerdown(ev(0,0));
     if(x||y)canvas.onpointermove(ev(x,y));
     else canvas.onpointerup({...ev(0,0),type:'pointerup'})
    }else pad.axes=[x,y,-y,x]
   }
  }
  if(keys&&sequence[index]?.[0]*hz===i){
   const [,code,down]=sequence[index++];key(code,down,ms)
  }
 }
 if(keys)assert.equal(index,sequence.length);
 assert.equal(ticks,120*rate*duration);near(s.inputTime,duration);
 assert.equal(a.draws,duration*(choice!=='120'?Math.min(hz,60):hz));
 hash.update(JSON.stringify([s.events,s.stats]));
 return {ticks,seconds:s.inputTime,clock:s.time,score:[...s.score],events:s.events.length,hash:hash.digest('hex')}
}
function switches(){
 const a=fixture('120'),{g,s,frame}=a;
 const start=s.inputTime;
 for(const [j,id] of ['120','60','120','60','full'].entries()){
  const before=a.draws;g.quality.set(id);
  for(let i=1;i<=144;i++)frame(j*1000+i*1000/144);
  assert.equal(a.draws-before,id==='60'?60:144);
  near(s.inputTime-start,j+1)
 }
}
function uneven(){
 // Метки rAF округлены до десятых миллисекунды, есть длинный кадр.
 for(const profile of ['60','120']){
  const a=fixture(profile);
  let time=0;
  for(let i=1;i<=1200;i++){
   if(i===342||i===343||i===344)continue;
   time=Math.round(i*10000/120)/10;a.frame(time)
  }
  near(a.s.inputTime,10);assert.equal(a.s.tick,900);
  if(profile==='60')assert.ok(a.draws<=600&&a.draws>=597);
  else assert.equal(a.draws,1197);
 }
}
const mode=process.argv[2]||'all';
if(['cadence','all'].includes(mode)){
 for(const hz of rates)for(const id of ['60','120','record'])for(const rate of [.5,.75,1])cadence(hz,id,rate);
 switches();uneven();console.log('OK · 54 сочетания частоты, профиля и темпа, пауза, смена качества, неравномерный ритм')
}
for(const [id,device,duration] of [['commands','keyboard',12],['touch','touch',12],['pad','pad',12],['match',null,60]]){
 if(mode!==id&&mode!=='all')continue;
 let baseline;
 for(const hz of [60,120,144,90])for(const q of ['120','60','record']){
  const result=gameplay(hz,q,device,duration);
  console.log(JSON.stringify({id,hz,q,...result}));
  baseline??=result;
  assert.deepEqual(result,baseline,id+' · '+hz+' · '+q)
 }
}
