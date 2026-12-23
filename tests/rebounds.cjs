// Одни и те же моменты старта для сравнения ревизий.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const skaters=Number(process.argv[6]||3);
assert.ok([3,5].includes(skaters));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,match,goalies}=Rink;
const count=Number(process.argv[3]||50);
assert.ok(Number.isInteger(count)&&count>0);
const total=[0,1].map(()=>({shots:0,goals:0,followShots:0,followGoals:0}));
// Измеряем и предыдущий движок через те же игровые события. Не меняем ход матча.
const crease={rebounds:0,straight:0,nearDefender:0,first:{shooter:0,mate:0,defender:0,other:0},
 pickupMs:0,nearestFt:0,shotsInRecovery:0,secondSaves:0,boxes:0,blocks:0,active:0,clearances:0};
let chance,secondId,nearest=0,delay=0;
function audit(event,e){
 const p=s.p;
 if(event==='keeper'&&secondId!=null&&secondId===e.attempt&&e.shot){crease.secondSaves++;secondId=null}
 if(event==='contact'&&['body','pad','poke'].includes(e.part)&&p.savedAttempt!=null&&p.savedAttempt===e.attempt&&
    p.last&&!p.last.keeper&&(!chance||chance.id!==e.attempt||chance.round!==s.serial)){
  const g=s.keepers.find(u=>u.t!==p.last.t);
  if(!g||g.lastTouch!==s.age)return;
  const r=Math.min(...s.men.filter(m=>m.t===g.t&&m.down<=0&&m.stun<=0).map(m=>Rink.dist(m,p)));
  if(!Number.isFinite(r))return;
  nearest+=r/Rink.geo.FT;crease.rebounds++;
  if(r<6*Rink.geo.FT)crease.nearDefender++;
  if(Math.abs(p.vx)<Math.abs(p.vy)*.58&&p.vy*Rink.dir(g.t)>0)crease.straight++;
  chance={id:e.attempt,at:s.age,round:s.serial,who:p.last.number,team:p.last.t}
 }
 if(chance&&(event==='control'||event==='receive')&&e.attempt===chance.id&&chance.round===s.serial&&p.rebound>0&&!chance.taken){
  const who=e.team!==chance.team?'defender':e.number===chance.who?'shooter':'mate';
  crease.first[who]++;delay+=s.age-chance.at;chance.taken=true
 }
 if(event==='shot'){
  secondId=p.putBack?e.id:null;
  if(p.putBack&&s.keepers.some(g=>g.t!==e.team&&g.recover>0))crease.shotsInRecovery++
 }
 if(event==='block'&&e.active)crease.active++;
 if(event==='box')crease.boxes++;
 if(event==='clear')crease.clearances++
}
// Не обрезаем начало журнала при длинном овертайме. В игре остаётся кольцевой буфер.
const cards=[{},{}];
s.traceAI=e=>{
 assert.ok(!e.conflict,'Конфликт ролей '+JSON.stringify(e));
 assert.ok(e.roles.every(r=>Number.isFinite(r[3]+r[4])),'Некорректная цель');
 const table=cards[e.t];table[e.card]=(table[e.card]||0)+1
};
const auditGoal=require('./goalie-stats.cjs')(Rink);
const log=(type,data)=>s.events.push({time:+s.age.toFixed(4),round:s.serial,type,...data});
let byLabel;
Rink.record=(event,data)=>{
 if(event==='goal'&&!s.p.holder&&s.p.last?.t===data.team&&s.p.lastShot==='ДОБИВАНИЕ')byLabel[data.team]++;
 auditGoal.event(event,data);audit(event,data);log(event,data)
};
// Можно продолжить серию с другого стартового номера, сохранив прежние условия.
const start=Number(process.argv[5]||0);
assert.ok(Number.isInteger(start)&&start>=0);
const results=[];
const surfaces={stick:0,skate:0,pad:0,body:0,poke:0,board:0,post:0,glove:0,blocker:0,mask:0,bar:0,mesh:0,glass:0};
let longestLoose=0;
const shoulder=Rink.shoulder?{brush:0,hold:0,knock:0,fall:0}:undefined;
const boards=Rink.boards?{count:0,corners:0,longest:0,outcomes:{},third:0}:undefined;
let ot=0;
for(let i=start;i<start+count;i++){
 chance=secondId=null;byLabel=[0,0];match.begin('match',true,skaters);s.age=i*3.711;
 // Овертайм заканчивается только голом. После шести минут отличаем
 // продолжающуюся игру от зависания без бросков и смены владения.
 let unchanged=0,holder=null;
 for(let j=0;j<144000&&s.phase!=='end';j++){
  match.tick();
  longestLoose=Math.max(longestLoose,s.p.loose);
  if(j%12===0){
   assert.ok(Number.isFinite(s.p.x+s.p.y+s.p.vx+s.p.vy));
   assert.ok(s.p.loose<8,'Свободная шайба недоступна, матч '+i)
  }
  if(j>=43200&&s.phase!=='end'){
   assert.ok(s.ot,'Матч '+i+' затянулся до овертайма');
   assert.ok(s.p.loose<8,'Шайба недоступна в матче '+i);
   unchanged=holder&&s.p.holder===holder?unchanged+1:0;holder=s.p.holder;
   assert.ok(unchanged<8/Rink.dt,'Владение без движения в матче '+i);
   if(j%7200===0)console.log('Долгий овертайм',i,j/120,'с, броски',s.shots)
  }
 }
 assert.equal(s.phase,'end','Матч '+i);auditGoal.finish();
 crease.blocks+=s.stats.blocks[0]+s.stats.blocks[1];
 const touches={};
 for(const e of s.events)if(e.type==='contact'){
  assert.ok(Object.hasOwn(surfaces,e.part)&&Number.isFinite(e.before+e.after));
  surfaces[e.part]++;touches[e.part]=(touches[e.part]||0)+1
 }
 if(s.stats.dislodged){
  const checks=s.events.filter(e=>e.type==='shoulder');
  for(const e of checks){
   assert.ok(Object.hasOwn(shoulder,e.kind)&&Number.isFinite(e.force+e.closing));
   shoulder[e.kind]++
  }
  for(const t of [0,1]){
   const own=checks.filter(e=>e.team===t);
   assert.equal(s.stats.hits[t],own.filter(e=>e.kind!=='brush').length);
   assert.equal(s.stats.dislodged[t],own.filter(e=>e.kind==='knock'||e.kind==='fall').length);
   assert.equal(s.stats.falls[t],own.filter(e=>e.kind==='fall').length)
  }
 }
 if(boards&&s.stats.pins){
  const starts=s.events.filter(e=>e.type==='pin'),ends=s.events.filter(e=>e.type==='unpin');
  assert.equal(starts.length,ends.length,'Прижим без выхода в матче '+i);
  assert.equal(starts.length,s.stats.pins[0]+s.stats.pins[1]);
  assert.equal(ends.filter(e=>e.kind==='loose').length,s.stats.scrums[0]+s.stats.scrums[1]);
  for(const [j,e] of ends.entries()){
   const p=starts[j];assert.ok(p.round===e.round&&p.time<=e.time&&p.team===e.team);
   assert.ok(e.seconds<.67&&e.seconds>=0);
   boards.count++;boards.longest=Math.max(boards.longest,e.seconds);
   if(p.corner)boards.corners++;
   boards.outcomes[e.kind]=(boards.outcomes[e.kind]||0)+1;
   if(e.kind==='loose'){
    const pickup=s.events.slice(s.events.indexOf(e)+1).find(r=>r.type==='control'||r.type==='receive');
    if(pickup&&pickup.round===e.round&&![p.number,p.target].includes(pickup.number))boards.third++
   }
  }
 }
 results.push({i,boxes:s.stats.boxes,active:s.stats.activeBlocks,clears:s.stats.clears,secondSaves:s.stats.secondSaves,pins:s.stats.pins,scrums:s.stats.scrums,dislodged:s.stats.dislodged,falls:s.stats.falls,touches,blocks:s.stats.blocks,saves:s.saves,pickups:s.stats.rebounds,initialAge:i*3.711,seconds:+(s.age-i*3.711).toFixed(3),ot:s.ot,score:s.score,shots:s.shots,
  passes:s.stats.pass,complete:s.stats.complete,hits:s.stats.hits,followShots:s.stats.followShots,followGoals:s.stats.followGoals});
 if(s.ot)ot++;
 if(s.stats.followGoals)assert.deepEqual(s.stats.followGoals,byLabel);
 for(const t of [0,1]){
  const a=total[t];
  assert.ok(byLabel[t]<=s.stats.followShots[t]&&byLabel[t]<=s.score[t]);
  a.shots+=s.shots[t];a.goals+=s.score[t];
  a.followShots+=s.stats.followShots[t];a.followGoals+=byLabel[t]
 }
}
const f=crease.first,taken=f.shooter+f.mate+f.defender;
f.other=crease.rebounds-taken;
crease.nearestFt=+(nearest/(crease.rebounds||1)).toFixed(2);
crease.pickupMs=Math.round(delay*1000/(taken||1));
const longest=Math.max(...results.map(r=>r.seconds));
const version=read('index.html').match(/name="version" content="([^"]+)"/)?.[1];
longestLoose=+longestLoose.toFixed(3);
console.log({version,count,ot,longest,longestLoose,total,crease,boards,shoulder,surfaces});
if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify({skaters,version,node:process.version,v8:process.versions.v8,
 count,ot,longest,longestLoose,total,crease,boards,shoulder,surfaces,goalie:auditGoal.data,cards,results},null,2)+'\n');
if(path.resolve(root)===path.resolve(__dirname,'..')){
 match.begin('match',false,skaters);
 for(const g of s.keepers){
  g.lastTouch=s.age-.05;
  const puck={x:g.x,y:g.y,frozen:null,shot:false};
  assert.equal(goalies.touch(g,puck),null);
  puck.shot=true;assert.equal(goalies.touch(g,puck),'body');
  puck.x+=30;assert.equal(goalies.touch(g,puck),null)
 }
}
