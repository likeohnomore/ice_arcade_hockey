// Одни и те же моменты старта для сравнения ревизий.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,match,goalies}=Rink;
const count=Number(process.argv[3]||50);
assert.ok(Number.isInteger(count)&&count>0);
const total=[0,1].map(()=>({shots:0,goals:0,followShots:0,followGoals:0}));
const log=Rink.record;
let byLabel;
Rink.record=(event,data)=>{
 if(event==='goal'&&!s.p.holder&&s.p.last?.t===data.team&&s.p.lastShot==='ДОБИВАНИЕ')byLabel[data.team]++;
 log(event,data)
};
let ot=0;
for(let i=0;i<count;i++){
 byLabel=[0,0];match.begin('match',true);s.age=i*3.711;
 for(let j=0;j<43200&&s.phase!=='end';j++)match.tick();
 assert.equal(s.phase,'end','Матч '+i);
 if(s.ot)ot++;
 if(s.stats.followGoals)assert.deepEqual(s.stats.followGoals,byLabel);
 for(const t of [0,1]){
  const a=total[t];
  assert.ok(byLabel[t]<=s.stats.followShots[t]&&byLabel[t]<=s.score[t]);
  a.shots+=s.shots[t];a.goals+=s.score[t];
  a.followShots+=s.stats.followShots[t];a.followGoals+=byLabel[t]
 }
}
console.log({root,count,ot,total});
if(path.resolve(root)===path.resolve(__dirname,'..')){
 match.begin('match');
 for(const g of s.keepers){
  g.lastTouch=s.age-.05;
  const puck={x:g.x,y:g.y,frozen:null,shot:false};
  assert.equal(goalies.touch(g,puck),null);
  puck.shot=true;assert.equal(goalies.touch(g,puck),'body');
  puck.x+=30;assert.equal(goalies.touch(g,puck),null)
 }
}
