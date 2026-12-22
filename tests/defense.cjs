// Матч на настоящих шагах движка. Заданы лишь начальные условия и маршрут игрока с шайбой.
// Передайте каталог предыдущей ревизии для сравнения с её собственной физикой.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
function load(root){
 const read=f=>fs.readFileSync(path.resolve(root,f),'utf8'),ctx=vm.createContext({console});
 for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
  if(file==='js/view.js')break;
  vm.runInContext(read(file),ctx,{filename:file})
 }
 return vm.runInContext('Rink',ctx)
}
const g=load(path.resolve(__dirname,'..')),baseline=process.argv[2]?load(process.argv[2]):g;
function setup(game,{d=60,cross=0,along=0,error=0,run=0,assist=true,x=0,y=600,face}={}){
 const {state:s,keys:k,actions,match,skating,hooks,dt}=game;
 hooks.defenseAssist=()=>assist;match.begin();s.phase='live';
 const u=s.user,h=s.men[3];
 Object.assign(u,{x,y,vy:-run});
 Object.assign(h,{x,y:y-d,vx:cross,vy:-along,face:face??(cross||along?Math.atan2(-along,cross):Math.PI/2)});
 s.men=[u,h];
 game.teams.ai=m=>{m.x+=m.vx*dt;m.y+=m.vy*dt;skating.stickPos(m)};
 actions.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
 k.x=Math.sin(error);k.y=-Math.cos(error);
 const press=()=>assist?game.defense.press():actions.check(u);
 const step=n=>{while(n-->0)match.tick()};
 return {s,k,u,h,step,press}
}
function bench(game,assist,list){
 let hits=0,pokes=0,committed=0,loss=0;
 for(const entry of list){
  const {s,u,h,press,step}=setup(game,{...entry,assist});
  press();
  if(u.rush>0)committed++;
  for(let i=0;i<30&&s.p.holder===h;i++)step(1);
  hits+=s.stats.hits[0];pokes+=s.stats.steals[0];loss+=Number(s.p.holder!==h)
 }
 return {cases:list.length,hits,pokes,committed,loss}
}
const cross=[];
for(const d of [38,50,62,74,86])for(const v of [-218,-160,-100,100,160,218])
 for(const error of [-.35,0,.35])cross.push({d,cross:v,error,run:140});
const old=bench(baseline,false,cross),manual=bench(g,false,cross),assisted=bench(g,true,cross);
console.log({old,manual,assisted});
// Короткое нажатие даёт одинаковую помощь на ПК и телефоне.
// Отдельно проверяем режим без помощи и вариант с мобильным ассистом.
g.hooks.checkHelp=()=>false;
const raw=bench(g,false,cross);
delete g.hooks.checkHelp;
assert.equal(old.cases,manual.cases);assert.equal(raw.committed,cross.length);
assert.ok(assisted.hits>raw.hits+24);assert.ok(assisted.loss>raw.loss+24);
assert.deepEqual(assisted,manual);assert.ok(assisted.hits>=60);
assert.ok(assisted.loss<assisted.hits);
assert.ok(assisted.hits<cross.length);
const close=[];
for(const d of [14,18,24,30])for(const error of [-1.4,-.7,0,.7,1.4])
 for(const move of [{},{cross:180},{cross:-220},{along:165,run:155},{along:230,run:195},{along:-120,run:65}])close.push({d,error,...move});
for(const assist of [true,false]){
 const then=bench(baseline,assist,close),now=bench(g,assist,close);
 console.log({assist,then,now});
 assert.ok(now.hits>=110&&now.loss>0&&now.loss<now.hits);
 assert.equal(now.pokes,0);
}
const {defense,actions}=g;
// Без команды есть только подруливание. Направление ввода и амплитуда не изменяются.
{
 const {u,k,s,step}=setup(g,{cross:134,d:100});
 k.y=-.72;const move=defense.steer(u);
 assert.ok(move.x>0&&move.y<0&&Math.abs(Math.hypot(move.x,move.y)-.72)<1e-8);
 assert.deepEqual([k.x,k.y],[0,-.72]);
 k.y=0;assert.equal(defense.steer(u),null);step(6);
 assert.equal(g.speed(u),0);assert.equal(s.stats.hits[0]+s.stats.pokes[0],0);
 k.y=1;defense.press();assert.equal(defense.steer(u),null);assert.ok(!k.defense&&!u.rush);
 k.y=-1;step(15);assert.ok(!u.rush&&!u.poke&&!k.defense)
}
// Проверяем выбор на открытой шайбе вблизи и на закрытой в погоне.
for(const difficulty of ['rookie','normal']){
 const {s,k,u,h,press,step}=setup(g,{d:36});
 s.difficulty=difficulty;k.y=0;
 assert.equal(defense.hint(),'hit');press();assert.ok(u.rush>0&&!u.poke);step(16);
 assert.equal(s.stats.hits[0],1);
 const poke=setup(g,{d:36});actions.jab(poke.u);poke.step(16);
 assert.equal(poke.s.stats.steals[0],1);assert.notEqual(poke.s.p.holder,poke.h);
 assert.ok(!k.defense)
}
{
 const {u,k,step,press}=setup(g,{d:40,along:270,run:230});
 press();step(10);assert.ok(!u.rush&&!u.poke&&!u.cool&&k.defense);
 k.y=1;step(1);assert.equal(k.defense,null)
}
// Вплотную на высокой встречной скорости клюшка не успевает выйти вперёд.
{
 const {press,u,h,step,s}=setup(g,{d:32,run:161,along:-190});
 press();assert.ok(u.rush&&!u.poke);step(6);
 assert.ok(h.stun>0&&s.stats.hits[0]===1)
}
// Удержание без стика с дальней позиции. Ровно одна попытка. Касание с движением запоминается.
{
 const {s,u,k,press,step}=setup(g,{d:153});
 k.y=0;press();step(12);assert.ok(u.vy<0&&k.defense&&!u.cool);
 step(65);assert.equal(s.stats.hits[0],1);assert.equal(k.defense,null)
}
{
 const {s,k,u,press,step}=setup(g,{d:116,run:180});
 press();defense.release(false);assert.ok(k.defense&&!k.defense.held&&!u.rush);
 step(46);assert.equal(s.stats.hits[0],1);assert.equal(k.defense,null)
}
// Прямой разгон уже нельзя развернуть за уходящим игроком.
{
 const {s,h,u,step,press}=setup(g,{d:69,cross:173});
 press();const a=u.face;assert.ok(a>-Math.PI/2);
 h.vx=-215;step(9);assert.equal(u.face,a);step(25);
 assert.ok(!u.rush&&u.cool>0&&s.stats.hits[0]===0)
}
// Отмена, раннее отпускание, пас, истечение времени, блокирующий игрок, смена направления.
for(const why of ['cancel','release','pass','idle','loose','stun','freeze','timeout','reset']){
 const {u,h,k,s,press,step}=setup(g,{d:192});
 k.y=0;press();step(3);assert.ok(k.defense);
 if(why==='cancel')defense.release(true);
 if(why==='release'){step(22);defense.release(false)}
 if(why==='pass')actions.release(h,200,0);
 if(why==='idle')defense.release(false);
 if(why==='loose')s.p.holder=null;
 if(why==='stun')u.stun=.2;
 if(why==='freeze')s.p.frozen=s.keepers[1];
 if(why==='timeout')s.age+=2;
 if(why==='reset')g.clearKeys();
 defense.steer(u);assert.equal(k.defense,null,why);assert.ok(!u.rush&&!u.poke)
}
{
 const {u,h,s,press}=setup(g,{d:62});
 s.men.push(g.match.player(1,1,0,568));
 press();assert.ok(!u.rush&&!u.poke);assert.equal(defense.steer(u),null);
 actions.take(u);assert.equal(defense.hint(),'wait');
 actions.release(u,0,0);s.men=[u];press();assert.ok(!u.rush);
 s.men=[u,h];
 s.p.holder=s.keepers[1];press();assert.ok(!u.rush)
}
{
 const {u,press}=setup(g,{d:60,x:0,y:96});
 press();assert.ok(!u.rush&&!u.poke)
}
// Одиночное нажатие с разной ошибкой наведения. До конца эпизода все оппоненты
// движутся прямолинейно. Уклонения проверяются ниже отдельными парными сериями.
for(const phone of [true,false])for(const withPuck of [true,false]){
 const list=[];
 for(const dist of [40,55,68,82,96,110,124])for(const error of [-.65,-.3,0,.3,.65])for(const cross of [-130,0,130]){
  if(!withPuck&&dist>88)continue;
  list.push({d:dist,assist:phone,cross,error,run:90})
 }
 const bench=(engine)=>{
  let hits=0,rough=0;
  for(const entry of list){
   const {s,k,u,h,step,press}=setup(engine,entry);
   if(!withPuck){
    const owner=engine.match.player(1,1,-178,632);
    s.men.push(owner);engine.actions.take(owner);engine.skating.stickPos(owner);Object.assign(s.p,owner.stick)
   }
   press();if(phone)engine.defense.release(false);
   for(let i=0;i<60;i++){
    step(1);
    if(!u.rush&&u.cool>0||s.stats.hits[0]||s.stats.rough[0])break
   }
   hits+=s.stats.hits[0];rough+=s.stats.rough[0]
  }
  return withPuck?hits:rough
 };
 const after=bench(g);
 console.log({phone,withPuck,cases:list.length,before:process.argv[2]?bench(baseline):undefined,after});
 assert.ok(after>=list.length*.9)
}
function dodge(kind,d,phone=true,late=0){
 const {s,u,h,k,press}=setup(g,{d,assist:phone});
 const {match,skating,actions,defense}=g;
 k.x=k.y=0;
 press();if(phone)defense.release(false);
 const initial=u.face,fired=u.rush>0;
 let started=fired,turned=false;
 for(let i=0;i<70&&s.p.holder===h;i++){
  if(i===late&&kind==='feint')actions.feint(h,1);
  g.teams.ai=m=>skating.move(m,i>=late&&kind==='turn'?1:0,0,false,null);
  match.tick();
  if(u.rush>0){
   if(fired&&Math.abs(u.face-initial)>.001)turned=true;
   started=true
  }
 }
 assert.ok(!turned);
 return {hit:s.stats.hits[0],started,kept:s.p.holder===h}
}
for(const phone of [false,true]){
 for(const d of [72,78,82,88]){
  const still=dodge('none',d,phone);
  assert.equal(still.hit,1);
  for(const kind of ['turn','feint']){
   const evaded=dodge(kind,d,phone,2);
   assert.ok(evaded.started&&evaded.kept&&!evaded.hit,kind+' / '+d)
  }
 }
 assert.equal(dodge('feint',44,phone,2).hit,1);
 assert.equal(dodge('none',120,phone).hit,1);
 assert.equal(dodge('feint',120,phone,2).started,false)
}
console.log('OK · одно нажатие, уклонение корпусом, своевременный и запоздалый финт');
console.log('OK · движение, упреждение, клюшка, таймеры, отмена, препятствия и промах после смены курса');
