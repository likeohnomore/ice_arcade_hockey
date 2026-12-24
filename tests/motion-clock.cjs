'use strict';
// Искусственное прямолинейное движение изолирует вывод от решений ИИ.
// Внешний файл по желанию задаёт только интервалы, без передачи данных по сети.
const {setup,scripts}=require('./mesh-lab.cjs'),assert=require('node:assert/strict');
const fs=require('node:fs');
const bundle=scripts('Led_Rev_05.06e.2.html');
const near=(x,y)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<1e-6,x+' != '+y);
function fixture(perf=false){
 const game=setup('p60','base','game',perf?bundle.map(s=>s.replace("globalThis.location?.hash!=='#perf'","false")):bundle);
 const {g,win}=game,{state:s,view:v}=g;
 v.muted=true;g.profiles.switchTo(true);
 g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['brook','wolves'],periods:3,length:2});
 s.phase='live';s.draw.done=true;
 v.playRate=.75;const u=s.user,p=s.p,goalie=s.keepers[0];
 Object.assign(u,{x:0,y:610,face:Math.PI-.02,course:Math.PI-.03});
 Object.assign(u.stick,{x:5,y:605});
 Object.assign(p,{x:5,y:605,z:1,vx:120,vy:0,holder:u});
 g.camera.updateCam(1);g.camera.render=()=>{};
 return {...game,s,u,p,v,goalie,loop:win.gameFrame}
}
function boundaries(){
 const {g,s,p,u,v,goalie,loop}=fixture(),m=g.motion,l=g.camera;
 const advance=()=>{
  s.tick++;p.x+=2;p.y-=1;p.z+=.25;u.x+=2;u.stick.x+=2;goalie.x+=1;
  u.face=-Math.PI+.02;u.course=-Math.PI+.03
 };
 g.match.tick=advance;
 loop(0);loop(1000/60);assert.equal(s.tick,1);
 near(m.alpha,.5);near(m.at(p).x,6);near(m.at(u).x,1);near(m.at(p).z,1.125);
 near(m.at(u).stick.x,6);near(m.at(goalie).x,.5);
 near(m.at(u).face,Math.PI);near(m.at(u).course,Math.PI);
 assert.notEqual(l.display(),v.optics);
 const cameraY=l.display().worldY;
 loop(20);near(m.alpha,.8);near(m.at(p).x,6.6);
 assert.notEqual(l.display().worldY,cameraY);
 assert.equal(s.tick,1);near(u.x,2);near(p.x,7);near(p.z,1.25);
 loop(60);assert.equal(s.tick,5);near(m.at(u).x,8.8);near(m.at(p).x,13.8);
 const before=s.tick;
 loop(270);assert.equal(s.tick-before,7);assert.equal(m.at(u),u);assert.equal(l.display(),v.optics);
 loop(278);assert.ok(m.active);
 g.ui.pauseGame();assert.equal(m.at(u),u);
 loop(300);const saved=s.tick;loop(500);assert.equal(s.tick,saved);
 g.ui.resumeGame();loop(517);g.profiles.switchTo(false);assert.equal(m.at(p),p);
 m.before(.75);advance();p.x+=200;u.x+=100;m.prepare(.4,.75);
 assert.equal(m.at(u),u);assert.equal(m.at(p),p);
 m.before(.75);advance();s.serial++;m.prepare(.6,.75);assert.equal(m.active,false);
 m.before(.75);advance();s.phase='goal';m.prepare(.3,.75);assert.equal(m.active,false);
 s.phase='live';m.before(.75);advance();m.prepare(.5,1);assert.equal(m.active,false);
 m.before(.75);advance();u.number++;p.frozen=goalie;m.prepare(.4,.75);
 assert.equal(m.at(u),u);assert.equal(m.at(p),p);
 console.log('OK · ракурс, высота, углы, клюшка, голкипер, пауза, смена состава, перестановка, гол, темп, 210 мс')
}
function latency(){
 // От первого изменённого такта до первого отличающегося положения модели.
 for(const rate of [.5,.75,1])for(const hz of [60,90,120,144]){
  const {g,s,u,p,v,loop}=fixture();
  v.playRate=rate;
  let start=-1,n=0,worst=0;
  g.match.tick=()=>{s.tick++;if(s.tick%10===0){u.x+=.1;p.x+=.1;u.stick.x+=.1}};
  for(let i=0;i<=hz*6;i++){
   const ix=u.x;loop(i*1000/hz);
   if(u.x!==ix)start=i;
   if(start>=0&&g.motion.at(u).x>u.x-.1+1e-7){
    worst=Math.max(worst,i-start);n++;start=-1
   }
  }
  assert.ok(n>=35);assert.ok(worst<=1);
  console.log({rate,hz,n,worst})
 }
}
function clock(rows){
 const {g,s,u,p,loop}=fixture(true);
 const perf=g.main.perf;
 assert.ok(perf);
 g.match.tick=()=>{
  s.tick++;s.age+=g.dt;
  u.x=s.tick*.01;p.x=5+u.x;u.stick.x=p.x
 };
 let t=0,n=0,moved=0,frames=0;
 loop(0);
 for(const [ms] of rows){
  assert.ok(Number.isFinite(ms)&&ms>0);
  const x=g.motion.at(u).x,tick=s.tick;
  loop(t+=ms);frames++;
  const shown=g.motion.at(u).x;
  if(s.tick===tick){n++;if(shown>x+1e-8)moved++}
  assert.ok(shown>=x-1e-8&&shown<=u.x+1e-8);
  near(g.motion.at(p).x-shown,5);
  near(g.motion.at(u).stick.x,g.motion.at(p).x)
 }
 console.log({frames,steps:s.tick,zero:n,moved});
 assert.ok(n>0&&moved/n>.95)
}
boundaries();latency();
for(const file of process.argv.slice(2))clock(JSON.parse(fs.readFileSync(file,'utf8')).rows);
