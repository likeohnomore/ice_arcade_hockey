// Матч 3×3 с обычным управлением красными, без aiOnly. Для сравнения передайте путь к другой ревизии.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,actions:a,match,tactics,skating,hooks,dist,dir,H,dt}=Rink;
hooks.smartPass=()=>true;
function start(t,side,level,y,across,lead,runnerX){
 s.difficulty=level;
 match.begin('match');s.phase='live';
 const line=s.lines[t],{all:[h,f,b],rivals:[o,q,r]}=line;
 // Один защитник впереди, двое догоняют. Свободный третий в глубине на другом фланге.
 for(const [m,x,pos,v]of [[h,across,y,164],[f,runnerX,y-lead,191],[b,-146,y+145,65],
  [o,22,y-279,0],[q,94,y+112,120],[r,-105,y+79,148]]){
  Object.assign(m,{x:x*side,y:t?H-pos:pos,vy:v*dir(t),vx:0});
  if(v)m.course=dir(t)*Math.PI/2;
  skating.stickPos(m)
 }
 a.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);tactics.plan();
 return {line,h,f,b,o}
}
function attack(level){
 const res={attempts:0,advanced:0,open:0,seconds:0,firstPressure:0};
 for(const side of [-1,1])for(const y of [626,757])for(const x of [98,151])
 for(const lead of [35,96])for(const wide of [-122,6,92]){
  const {h,f,line}=start(0,side,level,y,x,lead,wide);
  res.attempts++;
  if(line.wing===f)res.advanced++;
  k.y=-1;k.run=true;
  let window=0,streak=0,press=2,found=false;
  for(let i=0;i<240&&s.p.holder===h;i++){
   match.tick();
   if(s.p.holder!==h||line.rivals.some(m=>dist(m,h)<60))press=Math.min(press,(i+1)*dt);
   // По умолчанию безопасный мобильный пас партнёру на одной линии или впереди.
   const open=s.p.holder===h&&f.y<=h.y+25&&Math.abs(f.x-h.x)>68&&dist(h,f)<335&&
    f.down<=0&&f.stun<=0&&a.laneClear(h,f);
   if(open){window++;streak++;}else streak=0;
   if(streak===36)found=true
  }
  res.open+=Number(found);res.firstPressure+=press;res.seconds+=window*dt
 }
 for(const key of ['firstPressure','seconds'])res[key]=+(res[key]/res.attempts).toFixed(3);
 return res
}
function counter(level){
 const res={attempts:0,quickPass:0,shots:0,one:0,goals:0};
 for(const side of [-1,1])for(const y of [626,757])for(const x of [98,151])
 for(const lead of [35,96])for(const wide of [-122,6,92]){
  const {o}=start(1,side,level,y,x,lead,wide);
  res.attempts++;
  // Последний защитник отходит по центру и сближается, когда шайба подходит.
  for(let i=0;i<384&&s.phase==='live'&&s.p.holder?.t!==0&&!s.p.frozen;i++){
   const dx=s.p.x*.55-o.x,dy=Math.min(1030,s.p.y+135)-o.y;
   const length=Math.max(65,Math.hypot(dx,dy));
   k.x=dx/length;k.y=dy/length;
   match.tick();
   if(i===41)res.quickPass+=Number(s.stats.pass[1]>0)
  }
  res.shots+=s.shots[1];res.one+=s.stats.one[1];res.goals+=s.score[1]
 }
 return res
}
// Повторяем те же старты с нажатием «Пас» через 0,42–0,83 с при открытой линии.
function relay(level){
 const res={attempts:0,opened:0,selected:0,received:0};
 for(const side of [-1,1])for(const y of [626,757])for(const x of [98,151])
 for(const lead of [35,96])for(const wide of [-122,6,92]){
  const {h,f}=start(0,side,level,y,x,lead,wide);
  res.attempts++;k.y=-1;k.run=true;
  let n=0;while(n++<100&&s.p.holder===h){
   match.tick();
   if(s.p.holder!==h)break;
   if(n<50||!a.laneClear(h,f)||Math.abs(h.x-f.x)<68||f.y>h.y+25)continue;
   res.opened++;
   k.x=k.y=0;k.run=false;
   a.passKey();
   if(s.p.target===f)res.selected++;
   for(let j=0;j<90&&s.p.target;j++)match.tick();
   if(s.p.holder===f)res.received++;
   break
  }
 }
 return res
}
const result={version:read('index.html').match(/name="version" content="([^"]+)"/)[1]};
for(const level of ['normal','rookie','pro'])result[level]={red:attack(level),relay:relay(level),blue:counter(level)};
console.log(JSON.stringify(result,null,2));
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
if(root===path.resolve(__dirname,'..')){
 const {normal,rookie,pro}=result;
 for(const {red,relay}of [normal,rookie,pro]){
  assert.equal(red.advanced,red.attempts);
  assert.ok(red.open>=.8*red.attempts&&relay.received>=.8*relay.attempts)
 }
 assert.ok(pro.red.firstPressure<normal.red.firstPressure);
 assert.ok(pro.blue.one>normal.blue.one);
 assert.ok(rookie.red.seconds>normal.red.seconds+.25);
 assert.ok(rookie.red.firstPressure>normal.red.firstPressure+.2);
 assert.ok(rookie.blue.quickPass<normal.blue.quickPass&&rookie.blue.shots<normal.blue.shots);
 for(const side of [-1,1])for(const t of [0,1]){
  const {h,f,b,line}=start(t,side,'normal',710,136,82,96);
  assert.equal(f.role,'wing');assert.equal(b.role,'point');
  assert.ok((tactics.support(f,line).y-f.y)*dir(t)>0);
  // При перестроении флангов передовой игрок сохраняет роль.
  f.x*=-1;b.x*=-1;s.age+=.18;tactics.plan();assert.equal(f.role,'wing');
  f.stun=.85;s.age+=.18;tactics.plan();assert.equal(b.role,'wing');
  f.stun=0;s.age+=.65;tactics.plan();assert.equal(f.role,'wing');
  // Явная команда продолжает иметь приоритет даже без игрока на подстраховке.
  a.sendPass(h,f,true);tactics.plan();assert.equal(h.role,'cut')
 }
}
