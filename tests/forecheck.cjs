// Один и тот же сценарий на трёх уровнях. Без команд после приёма шайбы.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=f=>fs.readFileSync(path.resolve(root,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,match,actions:A,dt}=Rink;
function setup(level,x,y,face,range=39,offset=0){
 s.difficulty=level;
 match.begin();s.phase='live';s.age=3;
 const h=s.user,d=s.men[3];
 Object.assign(h,{x,y,face,course:face});
 Object.assign(d,{x:x+offset,y:y-range,face:Math.PI/2,course:Math.PI/2});
 for(const m of s.men)if(m.i){
  m.y=m.t===0?820:355;m.x=(m.i===1?-178:178)
 }
 A.take(h);
 for(const m of s.men)Rink.skating.stickPos(m);
 Object.assign(s.p,h.stick);
 return {h,d}
}
function trial(level,x,y,face,range,offset){
 const {h}=setup(level,x,y,face,range,offset);
 let first;
 for(let i=1;i<=480;i++){
  match.tick();
  if(!first&&(s.stats.pokes[1]||s.stats.pins[1]||s.stats.hits[1]))first=i;
  if(s.p.holder!==h)return [first||0,i]
 }
 return [first||0,0]
}
const results=[];
for(const level of ['normal','rookie','pro'])for(const [x,y] of [[108,991],[-108,991],[0,610],[90,293],[242,720],[0,1169]])for(let i=0;i<8;i++){
 const [first,loss]=trial(level,x,y,i*Math.PI/4,y>1134?95:39,0);
 results.push({level,x,y,i,first,loss})
}
const version=read('index.html').match(/name="version" content="([^"]+)"/)[1];
const byLevel={};
for(const level of ['normal','rookie','pro']){
 const list=results.filter(a=>a.level===level);
 const times=list.filter(a=>a.first).map(a=>a.first).sort((a,b)=>a-b);
 byLevel[level]={trials:list.length,idle:list.filter(a=>!a.first&&!a.loss).length,attempts:times.length,losses:list.filter(a=>a.loss).length,
  medianMs:Math.round((times[(times.length-1)>>1]+times[times.length>>1])*dt*500)}
}
console.log(version,byLevel);
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify({version,step:dt,byLevel,results},null,2)+'\n');
if(root===path.resolve(__dirname,'..')){
 assert.equal(results.filter(a=>!a.first&&!a.loss).length,0);
 assert.ok(byLevel.rookie.medianMs>byLevel.normal.medianMs+300);
 assert.ok(byLevel.pro.medianMs<byLevel.normal.medianMs);
 // После паса и разгона время набирается заново.
 const {h}=setup('normal',108,991,0);
 for(let j=0;j<52;j++)match.tick();
 assert.ok(s.p.still>.4&&s.p.holder===h);
 k.y=-1;for(let j=0;j<18;j++)match.tick();
 assert.equal(s.p.still,0);
 setup('normal',90,760,0,180);s.p.still=2;A.passKey();match.tick();
 assert.equal(s.p.still,0);assert.ok(s.p.target);
 A.take(s.p.target);assert.equal(s.p.still,0);
 match.resetRound();assert.ok(!s.p.still)
}
if(root===path.resolve(__dirname,'..')){
 // Дополнительная сетка стартов, включая касательное столкновение у борта.
 for(const level of ['normal','rookie','pro'])for(const x of [-220,-130,-65,0,65,130,220])
 for(const y of [145,415,600,875,990,1075])for(let i=0;i<8;i++){
  const [first,loss]=trial(level,x,y,i*Math.PI/4,41,0);
  assert.ok(first||loss,[level,x,y,i].join('/'))
 }
 console.log('Ещё 1008 стартов без пассивного ожидания')
}
