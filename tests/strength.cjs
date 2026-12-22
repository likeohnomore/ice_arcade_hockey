// Зеркальные розыгрыши. t — атакующая команда, side — сторона шайбы.
'use strict';
const assert=require('node:assert/strict');
const {boot,storage}=require('./fixture.cjs'),{game:g,items,el,key,poll}=boot();
const {state:s,penalties:b,match,official:o,tactics,actions,systems,dt}=g;
g.hooks.finish=()=>{};
function setup(n,r,t=0,side=1,human=false,rulesetId=n===4?'simple':'khl'){
 s.difficulty='normal';s.profilesAI=['balance','balance'];
 s.specialPlans=[g.special.preferences(),g.special.preferences()];
 match.begin('match',!human,n===4?3:5,null,{rulesetId,length:5});
 const live=()=>{s.phase='live';s.draw.done=true;s.tick++;o.before()};
 live();
 for(let i=0;i<n-r;i++){
  b.signal(s.lines[1-t].all[1],'trip',null,{stop:true});o.restart();live()
 }
 s.age=4;
 const y=z=>t?z:1200-z,attack=s.lines[t],defend=s.lines[1-t];
 assert.equal(attack.all.length,n);assert.equal(defend.all.length,r);
 function place(m,x,u){
  Object.assign(m,{x:x*side,y:y(u),vx:0,vy:0,lock:0,drawLock:0,aiDelay:0,think:0,face:g.dir(m.t)*Math.PI/2});
  g.skating.stickPos(m)
 }
 const off=[[163,962],[-154,979],[-36,1081],[25,822],[26,948]];
 const def=[[81,968],[-29,1082],[45,1052],[-82,935],[68,883]];
 attack.all.forEach((m,i)=>place(m,...off[i]));
 defend.all.forEach((m,i)=>place(m,...def[i]));
 const own=m=>{
  actions.take(m);g.skating.stickPos(m);Object.assign(s.p,m.stick);
  m.aiDelay=m.think=0;s.p.controlAt=s.age-.56;s.rules.zone=t;
  for(const l of s.lines)l.next=0
 };
 const h=attack.all[0];own(h);s.events=[];
 return {h,y,attack,defend,place,own}
}
// Повторяем при одинаковых направлениях атаки, темпе и расстановке.
// Считаем только первую непрерывную смену, до свистка или потери состава.
function lab(){
 const totals={},groups={manual:{},partner:{},rival:{}};
 for(const [n,r] of [[5,5],[5,4],[5,3],[4,3]]){
  const line=totals[n+'x'+r]={trials:0,passes:0,received:0,shots:0,goals:0,afterSwitch:0,clears:0,blocked:0};
  for(const t of [0,1])for(const side of [-1,1])for(let i=0;i<6;i++){
   const {h,place,own,attack,defend}=setup(n,r,t,side);
   s.age+=i*.23;
   place(h,124+i*13,891+i*24);
   place(defend.all[0],76+i*12,900+i*13);
   place(attack.all[1],-116-i*5,1000-(i%3)*16);
   own(h);s.events=[];line.trials++;
   const positions=new Map(attack.all.map(m=>[m.number,m.x]));
   let cross=null,last=null;
   for(let j=0;j<6/dt&&s.phase==='live';j++){
    match.tick();
    if(j%30===0&&s.phase==='live')verify();
    for(const ev of s.events){
     if(ev.type==='clear'&&ev.team===1-t)line.clears++;
     if(ev.type==='block'&&ev.team===1-t)line.blocked++;
     if(ev.team!==t)continue;
     if(ev.type==='pass'){line.passes++;last={x:positions.get(ev.from),to:ev.to}}
     if(ev.type==='receive'){
      line.received++;
      cross=last&&last.to===ev.number&&last.x*ev.x<0&&Math.abs(last.x-ev.x)>95?{at:s.age,to:ev.number}:null
     }
     if(ev.type==='shot'){
      line.shots++;if(cross&&cross.to===ev.number&&s.age-cross.at<.8)line.afterSwitch++
     }
     if(ev.type==='goal')line.goals++
    }
    s.events.length=0;
    for(const m of attack.all)positions.set(m.number,m.x)
   }
  }
  assert.ok(line.shots>0&&line.received>0);
  if(n!==r)assert.ok(line.afterSwitch>0)
 }
 // Отдельный сценарий с ручным вводом. Синтетическая команда не моделирует человека.
 for(const t of [0,1])for(const side of [-1,1]){
  const {h}=setup(5,4,t,side,true);
  if(!t){s.user=h;g.keys.x=-side;g.keys.y=-.3}
  for(let j=0;j<5/dt&&s.phase==='live';j++){
   const user=s.user;
   if(!t&&j===5)actions.passKey();
   match.tick();
   for(const e of s.events){
    if(!['pass','shot','pokeStart','pokeSteal','penaltySignal','clear','receive'].includes(e.type))continue;
    const g=e.team===1?groups.rival:(e.from??e.number)===user.number?groups.manual:groups.partner;
    g[e.type]=(g[e.type]||0)+1
   }
   s.events.length=0
  }
 }
 console.log(JSON.stringify({totals,groups}))
}
if(process.env.STRENGTH_LAB)lab();
function verify(){
 for(const line of s.lines)for(const m of line.all){
  assert.ok(m.task&&Number.isFinite(m.task.x)&&Number.isFinite(m.task.y),[line.card,m.i,m.task?.id]);
  assert.ok(!b.box().calls.some(q=>q.t===line.t&&q.number===m.number))
 }
}
for(const t of [0,1])for(const side of [-1,1])for(const [n,r] of [[5,5],[5,4],[5,3],[4,3]]){
 const {attack:a,defend:d,h,y}=setup(n,r,t,side);
 tactics.plan();verify();
 if(n===r){assert.equal(a.shape,null);assert.equal(d.shape,null);continue}
 assert.equal(a.card,'PP-SET');assert.equal(d.card,'PK-ZONE');
 const jobs=l=>l.all.map(m=>m.task),off=jobs(a),def=jobs(d);
 assert.ok(off.some(j=>j.back&&y(j.y)<880));
 assert.ok(off.some(j=>j.id==='weak'&&j.x*side< -108));
 assert.ok(off.some(j=>j.id==='screen'&&y(j.y)>1060));
 assert.ok(def.some(j=>j.id==='slot'&&j.x*side<0&&y(j.y)>1060));
 assert.equal(def.filter(j=>['press','contain'].includes(j.id)).length,1);
 assert.equal(off.filter(j=>j.back).length,n===5&&r===3?2:1);
 assert.equal(a.shape,n===4?'four':r===3?'pair':'spread');
 const before=s.men.map(m=>[m,m.x,m.y]),control=s.control;
 b.advance(120);assert.equal(s.control,control);assert.equal(s.p.holder,h);
 for(const [m,x,z] of before){assert.equal(m.x,x);assert.equal(m.y,z)}
 assert.equal(d.all.length,n);
 for(const m of d.all.slice(r))assert.ok(m.x< -230);
 tactics.plan();verify();assert.equal(a.shape,null);assert.equal(d.shape,null)
}
for(const t of [0,1]){
 const {h,attack:a,defend:d,own,place}=setup(5,4,t);
 s.specialPlans[t].power='pair';s.specialPlans[1-t].kill='diamond';
 tactics.plan();assert.equal(a.shape,'pair');assert.equal(d.shape,'diamond');
 assert.equal(a.all.filter(m=>m.task.back).length,2);
 place(h,93,650);own(h);tactics.plan();verify();
 assert.equal(a.card,'PP-ENTRY');assert.equal(d.card,'PK-ENTRY');
 assert.ok(a.all.slice(1).every(m=>g.official.depth(t,m.task.y)<0));
 place(h,20,1030);own(h);
 for(const [i,m] of d.all.entries())place(m,147,870+i*49);
 tactics.plan();systems.carry(h,a,false);assert.equal(h.intent?.kind,'shot');
 for(const profile of ['khl','nhl','simple'])for(const expire of [false,true]){
  const {attack,defend,own,place}=setup(5,4,t,1,false,profile),m=defend.all[0];
  place(m,157,972);place(attack.all[0],172,938);own(m);tactics.plan();
  assert.equal(defend.card,'PK-EXIT');assert.equal(attack.card,'PP-RECOVER');
  systems.carry(m,defend,false);assert.equal(m.intent?.pk,true);
  if(expire)b.advance(120);
  actions.fire(m);const source=s.rules.source,exempt=!expire&&profile!=='simple';
  assert.equal(source.exempt,exempt);assert.equal(!!s.rules.ice,!exempt);
  assert.equal(source.strength[1-t],expire?5:4);
  assert.equal(g.speed(s.p)>560,exempt);
  if(!expire)b.advance(120);
  assert.equal(!!s.rules.ice,!exempt);assert.equal(source.strength[1-t],expire?5:4)
 }
}
{
 const {defend:d,own}=setup(5,4);
 const m=d.all[0];own(m);
 b.box().calls[0].left=dt*2;s.rules.fraction=.86;
 m.intent={kind:'dump',dx:0,dy:1,power:.57,pk:true};
 actions.fire(m);assert.equal(s.rules.source.exempt,false);
 assert.equal(g.speed(s.p)<400,true);assert.equal(d.all.length,5);
 o.after();assert.equal(d.all.length,5)
}
{
 const {defend:d,h,place}=setup(5,4,1,1,true);
 s.user=d.all[0];place(s.user,137,962);g.keys.contest={s:s.user,pressure:true};
 tactics.plan();assert.equal(d.pressure,s.user);assert.ok(!d.all.some(m=>m.task.id==='press'));
 const user=s.user;b.advance(120);tactics.plan();assert.equal(s.user,user);assert.equal(s.p.holder,h);verify()
}
g.ui.lobby();
const button=label=>items.find(m=>m.innerHTML.includes(label)).onclick();
el('teamPlan').onclick();button('Большинство');button('Два наверху');button('Меньшинство');button('Ромб');
assert.equal(storage.get('led.special.power'),'pair');assert.equal(boot().game.state.specialPlans[0].kill,'diamond');
button('Большинство');key('Escape');key('Escape',false);assert.equal(g.view.screen,'strategy');
button('Меньшинство');for(const m of items)Object.assign(m,{offsetHeight:55,focus(){},scrollIntoView(){}});poll(0,0,1);poll(0,0);assert.equal(g.view.screen,'strategy');
for(const [id,n] of Object.entries({power:'5×4',kill:'4×5',doublePower:'5×3',doubleKill:'3×5',four:'4×3',three:'3×4'})){
 g.rulePanel.practice(id);assert.ok(b.message().startsWith(n));
 g.ui.redo();assert.ok(b.message().startsWith(n));g.ui.pauseGame();button('Тактика ·');
 button('Большинство');button('1–3–1');button('Назад');button('Продолжить');
 assert.ok(b.message().startsWith(n));assert.equal(s.specialPlans[0].power,'spread')
}
console.log('OK: 16 зеркальных расстановок, 12 выносов, ручной прессинг, смена тактики, 6 упражнений');
