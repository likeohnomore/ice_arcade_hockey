'use strict';
// Выполняется только в изолированной вкладке стенда. Цикл и такты остаются игровыми.
exports.install=function(seed){
 const next=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=f=>{window.gameFrame=f;return 1};
 window.nextFrame=()=>new Promise(next);
 let x=seed>>>0;
 window.draws=0;
 Math.random=()=>{window.draws++;x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};
};

exports.play=async function(opts){
 const {tape,scene,hz,mode,mobile,side,n}=opts;
 const {ticks,commands,pauseAt,pictures=[]}=tape.scenes[scene];
 const g=Rink,s=g.state,v=g.view,k=g.keys,loop=window.gameFrame;
 const draw=['ab','trace','detail'].includes(mode),native=draw&&!hz,shots=mode==='shots';
 const check=!draw,raw=mode==='screen',now=()=>performance.now();
 const pace=tape.pace,stepMs=1000*g.dt/pace;
 if(!loop||g.dt!==1/120||v.screen!=='home')throw Error('Старт игры');
 v.muted=true;
 g.bind.select(tape.scheme);
 g.controls.device(mobile?'touch':'keyboard');
 g.profiles.switchTo(side);g.profiles.preset(1);
 g.ui.setLevel('normal',false);g.squad.setAuto(true);
 g.ui.startGame('match',false,n,null,{...tape.settings,rulesetId:n===3?'simple':tape.settings.rulesetId});
 if(tape.scenes[scene].fastDrop)s.stageTime=g.dt;
 v.playRate=pace;g.camera.updateCam(1);
 const id=m=>m?[m.t,m.number]:null;
 const pos=m=>[...id(m),m.x,m.y,m.vx,m.vy,m.face??m.glance,m.stick?.x,m.stick?.y];
 const state=()=>({
  tick:s.tick,phase:s.phase,round:s.serial,period:s.rules.period,clock:s.time,score:s.score.slice(),
  shots:s.shots.slice(),saves:s.saves.slice(),user:id(s.user),holder:id(s.p.holder),target:id(s.p.target),
  puck:[s.p.x,s.p.y,s.p.z,s.p.vx,s.p.vy,s.p.vz],men:s.men.map(pos),keepers:s.keepers.map(pos),
  events:s.events.length,random:window.draws
 });
 const initial={...structuredClone(g.checkpoint.snapshot()),rival:{...s.draw.rival},state:state()};
 const rows=[],states=[],events=[],images={},accepted=[];
 let count=0,cursor=0,stopped=false,stick=[0,0,false],eventIndex=0,endState;
 function motion(){
  const [x,y,fast]=stick;
  // На ленте уже направление на льду. В контрольном опыте проецируем заново.
  if(raw)g.controls.setMotion(x,y);
  else Object.assign(k,{x,y,screenX:x,screenY:y,across:x});
  k.run=!!fast
 }
 function command(item){
  const [tick,offset,action,a,b,fast]=item;
  if(offset<0||offset>=stepMs)throw Error('Время команды');
  const at=1000+(tick-1)*stepMs+offset+pausedMs;
  s.inputStamp=at;
  let ok=true;
  switch(action){
   case 'stick':stick=[a,b,fast];motion();break;
   case 'down':g.controls.playAction(a,-1,at);break;
   case 'up':
    if(a==='trick')k.dekeButton=false;
    if(k.contest?.action===a)g.defense.finish(a,false,at);
    if(a==='shoot')g.controls.releaseShot(false,false,at);
    break;
   case 'line':ok=g.bench.choose(0,a);break;
   case 'pull':ok=g.bench.toggle(0,a);break;
   case 'penalty':ok=g.penalties.signal(s.men.find(m=>m.t===a),b,null,{stop:true});break;
   default:throw Error(action)
  }
  accepted.push({tick,action,at,ok})
 }
 const tick=g.match.tick,render=g.camera.render;
 let costs;
 function hook(obj,key,label){
  const fn=obj[key];
  if(typeof fn!=='function')throw Error(key);
  obj[key]=function(...args){
   const t=now(),result=fn.apply(this,args);costs[label]+=now()-t;return result
  }
 }
 if(draw){
  hook(g.pad,'poll','poll');hook(g.controls,'dirKeys','poll');hook(g.controls,'stickMove','poll');
  hook(g.camera,'updateCam','camera');hook(g.ui,'showHUD','hud');hook(g.camera,'render','render');
  hook(g.actors,'draw','actors');hook(g.scene,'drawIceAndMarkings','ice');
  const player=g.players.draw;
  g.players.draw=(m,model,origin,zoom)=>{
   const t=now();player(m,model,origin,zoom);
   const name=m.keeper?'keeper':'skater';
   costs[name]+=now()-t;costs[name+'N']++
  }
 }else g.camera.render=()=>{};
 g.match.tick=(clock,input)=>{
  const t=now(),target=s.tick+1;
  // Тот же момент конца такта независимо от разбиения интервала на кадры.
  // Исключаем ошибку вычитания остатка из rAF при расчёте удержания.
  const stamp=1000+target*stepMs+pausedMs;
  motion();
  while(cursor<commands.length&&commands[cursor][0]===target)command(commands[cursor++]);
  const a=now();costs.commands+=a-t;
  tick(clock,input,stamp);costs.sim+=now()-a;
  if(s.tick!==target)throw Error('Такт '+target+' / '+v.screen);
  if(s.tick>ticks)return;
  if(check)states.push(state());
  if(s.tick===ticks)endState=state();
  if(s.events.length<eventIndex)throw Error('Переполнение протокола');
  while(eventIndex<s.events.length)events.push([s.tick,structuredClone(s.events[eventIndex++])])
 };
 function sample(){
  const cam=g.camera,at=g.motion?.at||(m=>m),m=at(s.user),p=at(s.p),o=cam.display?.(),ft=g.geo.FT;
  const c=o?{x:o.worldX*ft,y:o.worldY*ft,z:o.k/ft*v.h/o.H,cx:o.cx*v.h/o.H,cy:o.cy*v.h/o.H}:v.camera;
  const project=cam.displayedPoint||cam.project,uv=project(s.user),pv=project(s.p,p.z/ft);
  return [s.tick,m.t,m.number,m.x,m.y,p.x,p.y,p.z,c.x,c.y,c.z,c.cx,c.cy,uv.sx,uv.sy,pv.sx,pv.sy]
 }
 let previous,prevPoint=sample(),prevLive=false,first,pausedMs=0;
 // Тот же игровой requestAnimationFrame. Только clock получает время без ожидания экрана.
 while(s.tick<ticks){
  if(v.screen!=='play'||document.hidden||window.gameFrame!==loop)throw Error('Окно прервано '+v.screen);
  const stamp=draw?await window.nextFrame():0;
  if(first===undefined)first=stamp;
  const time=1000+(native?stamp-first:count*1000/hz)+pausedMs;
  const before=s.phase,old=s.tick;
  costs=window.frameCosts={poll:0,commands:0,sim:0,camera:0,hud:0,render:0,actors:0,ice:0,
   skater:0,keeper:0,skaterN:0,keeperN:0,begin:0,build:0,outline:0,put:0,copy:0,pixels:0};
  const t=now();loop(time);const js=now()-t;
  const point=sample(),live=before==='live'&&s.phase==='live';
  if(previous!==undefined&&time>previous){
   const same=(a,b)=>point.slice(a,b).every((x,i)=>x===prevPoint[i+a]);
   rows.push({time,ms:time-previous,js,steps:s.tick-old,phase:s.phase,live:live&&prevLive,
    sameWorld:same(1,8),sameCam:same(8,13),sameScreen:same(13,17),point,...costs})
  }
  if(shots&&pictures.includes(s.tick)&&!images[s.tick]){
   render();images[s.tick]=v.can.toDataURL()
  }
  prevLive=live;prevPoint=point;previous=time;count++;
  // Пауза проверяется на общей границе тактов, вне окна измерения работы кода.
  if(pauseAt&&!stopped&&s.tick>=pauseAt){
   if(s.tick!==pauseAt||native)throw Error('Граница паузы');
   const saved=JSON.stringify(state());
   g.ui.pauseGame();loop(time+250);loop(time+500);
   if(v.screen!=='pause'||JSON.stringify(state())!==saved)throw Error('Такт на паузе');
   g.ui.resumeGame();stopped=true;pausedMs+=500;previous+=500;prevLive=false;stick=[0,0,false]
  }
  if(count>ticks*6)throw Error('Нет прогресса')
 }
 if(cursor!==commands.length||!native&&s.tick!==ticks||pauseAt&&!stopped)throw Error('Неполная лента '+scene);
 return JSON.stringify({initial,states,rows,images,events,accepted,stopped,final:endState,stats:s.stats,
  canvas:[v.can.width,v.can.height],version:document.querySelector('.revision').textContent})
};
