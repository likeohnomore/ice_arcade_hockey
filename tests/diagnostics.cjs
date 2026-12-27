'use strict';
// node tests/diagnostics.cjs · также вызывается в трёх матчах tests/balance-input.cjs
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const clone=v=>JSON.parse(JSON.stringify(v));
function validate(r,version='05.07a'){
 const {totals:t,possession:p,controlled:c,tracking,shots,goals,fouls,faceoffs}=r;
 assert.equal(r.version,version);assert.equal(tracking.partial,false);
 assert.ok(Math.abs(p.teamSeconds[0]+p.teamSeconds[1]+p.looseSeconds-p.liveSeconds)<.0021);
 assert.ok(p.controlledSeconds<=p.teamSeconds[0]);
 if(p.percent[0]!=null)assert.ok(Math.abs(p.percent[0]+p.percent[1]-100)<.002);
 if(r.finished&&!r.ot)assert.equal(p.liveSeconds,r.settings.length*60*r.settings.periods);
 for(const side of [0,1]){
  const list=shots.filter(a=>a.team===side);
  assert.equal(list.length,t.shots[side]);
  assert.equal(list.filter(a=>a.one).length,t.one[side]);
  assert.equal(list.filter(a=>a.rebound).length,t.followShots[side]);
  assert.equal(list.filter(a=>a.flight==='high').length,t.highShots[side]);
  assert.equal(goals.filter(a=>a.team===side).length,t.score[side]);
  assert.equal(goals.filter(a=>a.team===side&&a.powerPlay).length,t.ppGoals[side]);
  assert.equal(faceoffs.filter(a=>a.winner===side).length,t.draws[side]);
  assert.equal(fouls.filter(a=>a.team===side&&a.verdict==='penalty').length,t.penalties[side])
 }
 const score=[0,0];
 for(const [i,a] of goals.entries()){
  assert.equal(a.id,i+1);score[a.team]++;
  assert.deepEqual(clone(a.score),score);assert.ok(Object.values(a.crossing).every(Number.isFinite));
  if(a.shotId)assert.equal(shots[a.shotId-1].goalId,a.id)
 }
 for(const [i,a] of shots.entries()){
  assert.equal(a.id,i+1);assert.ok([a.x,a.y,a.shooter.x,a.shooter.y,a.speed,a.distance,a.aimX].every(Number.isFinite));
  assert.ok(['slap','wrist','oneTimer','rebound'].includes(a.type));
  if(a.goalId)assert.equal(goals[a.goalId-1].shotId,a.id)
 }
 for(const key of Object.keys(c)){
  assert.ok(Number.isInteger(c[key])&&c[key]>=0&&c[key]<=(key==='goals'?t.score[0]:t[key][0]),key+' '+c[key])
 }
 assert.equal(c.shots,shots.filter(a=>a.controlled).length);assert.equal(c.goals,goals.filter(a=>a.controlled).length);
 assert.ok(c.pass>=c.complete)
}
module.exports=validate;
if(require.main===module){
 const version=process.argv[2]||'05.07a';
 const check=r=>validate(r,version);
 const {g}=setup('pc','base','game',scripts('Led_Rev_'+version+'.html'),{window:{requestAnimationFrame:()=>1,addEventListener(){}},navigator:{getGamepads:()=>[]}});
 const {state:s,view:v}=g;
 const start=()=>g.ui.startGame('match',false,5,null,{rulesetId:'khl',periods:3,length:1,clubs:['aurora','wolves']});
 const report=()=>clone(g.review.capture()),live=()=>{s.phase='live';s.draw.done=true};
 const restore=q=>g.checkpoint.restore(g.checkpoint.decode(clone(q)));
 start();check(report());assert.equal(report().possession.percent[0],null);
 live();
 for(const h of [s.user,s.men.find(x=>x.t===1),null]){
  s.p.holder=h;g.official.before();g.official.after()
 }
 const p=report().possession;
 assert.ok(p.controlledSeconds>0&&p.looseSeconds>0);assert.deepEqual(p.percent,[50,50]);
 const shot=(m,pow)=>{live();s.p.holder=s.p.last=m;g.actions.arm(m,'shot',pow);g.actions.fire(m)};
 shot(s.user,.9);g.physics.goalFor(0,.6,1.2);
 for(let i=0;i<2500;i++)g.record('marker',{number:77});
 assert.equal(report().recent.length,0);check(report());
 assert.deepEqual(report().goals[0].crossing,{x:.1,y:10.792,z:.2});
 assert.equal(report().controlled.goals,1);
 g.match.resetRound(0,'goal');const cp=clone(g.checkpoint.snapshot()),prev=report();restore(cp);
 assert.equal(report().tracking.segments,2);assert.deepEqual(report().shots,prev.shots);assert.deepEqual(report().possession,p);
 shot(s.men.find(x=>x.t===1),.3);g.physics.goalFor(1);g.match.resetRound(0,'goal');
 live();s.p.holder=s.p.last=s.user;g.physics.goalFor(0);
 const d=report();check(d);
 assert.deepEqual(d.goals.map(a=>a.shotId),[1,2,null]);assert.equal(d.goals[2].type,'carry');
 assert.equal(d.shots[1].type,'wrist');assert.equal(d.shots[1].controlled,false);
 const panel=v.$('panel'),map={},group=()=>Array.from({length:3},()=>({setAttribute(){}}));
 const tabs=group(),filters=group(),pages=group();
 panel.querySelectorAll=q=>({'.reviewSwitch button':tabs,'.shotFilters button':filters,'.reviewPage':pages})[q];
 panel.querySelector=q=>q==='.shotMap'?map:null;
 let body;g.ui.panels=(title,html)=>{body=html};
 g.review.options(()=>{})[0][1]();assert.match(body,/Владение/);tabs[1].onclick();
 assert.match(map.innerHTML,/Голы · 3/);assert.match(map.innerHTML,/Проход/);assert.ok(!/NaN|undefined/.test(map.innerHTML));
 filters[2].onclick();assert.match(map.innerHTML,/Голы · 1/);assert.doesNotMatch(map.innerHTML,/Проход/);
 tabs[2].onclick();assert.equal(pages[2].hidden,false);assert.equal(pages[1].hidden,true);assert.deepEqual(report(),d);
 delete cp.matchLog;restore(cp);assert.equal(report().tracking.partial,true);assert.equal(report().shots.length,0);assert.equal(s.score[0],1);
 start();live();const u=s.user;
 g.actions.jab(u);s.user=s.men.find(x=>x!==u&&!x.t);g.record('pokeSteal',{team:0,number:u.number});
 assert.equal(report().controlled.steals,1);
 g.penalties.signal(u,'trip',null,{stop:true});assert.equal(report().controlled.penalties,1);
 start();assert.equal(report().controlled.penalties,0);check(report());
 console.log('OK · часы, голы, журнал, карта, фильтры, смена игрока, штрафы, загрузка, реванш')
}
