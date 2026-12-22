// Сравнение при одном темпе катания. Меняем начальный розыгрыш, повторяем для всех настроек.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,match:m,dt}=Rink;
const sum=pair=>pair[0]+pair[1];
function simulate(n,discipline,length,i){
 const rulesetId=n===3?'simple':'khl';
 s.difficulty='normal';s.profilesAI=['balance','balance'];
 m.begin('match',true,n,null,{rulesetId,discipline,length,periods:3});
 s.age=i*.73;
 s.draw.rival={kind:['wing','tie','back'][i%3],side:i%2?1:-1,timing:(i*5%13)/12};
 const tally={};
 let planned=0,launched=0,clock=0,wall=0;
 const seen=new Set(),r=s.rules;
 while(s.phase!=='end'&&!s.ot&&wall<length*60*3*3){
  const before=s.time,period=r.period;
  m.tick();wall+=dt;
  if(period===r.period)clock+=Math.max(0,before-s.time);
  for(const z of s.men){
   if(z.challenge&&z.challenge!==z.logged){z.logged=z.challenge;planned++}
   if(z.rush&&!z.launched)launched++;
   z.launched=!!z.rush
  }
  if(s.tick%300===0||s.ot||s.phase==='end'){
   for(let j=s.events.length-1;j>=0;j--){
    const e=s.events[j];if(seen.has(e))break;
    seen.add(e);tally[e.type]=(tally[e.type]||0)+1;
    if(e.type==='rough')tally[e.kind]=(tally[e.kind]||0)+1;
    if(e.type==='onside'&&e.reason==='clear')tally.tagUp=(tally.tagUp||0)+1
   }
  }
 }
 assert.ok(s.phase==='end'||s.ot);
 if(s.stats.late){assert.equal(sum(s.stats.late),tally.late||0);assert.ok(sum(s.stats.hits)+sum(s.stats.rough)<=sum(s.stats.checks))}
 assert.ok(Math.abs(clock-length*60*3)<.03,clock);
 const calls=k=>r.history.filter(q=>q.reason===k).length;
 return {games:1,minutes:Math.round(clock/60),shots:sum(s.shots),goals:sum(s.score),planned,launched:s.stats.checks?sum(s.stats.checks):launched,
  hits:sum(s.stats.hits),lost:sum(s.stats.dislodged),falls:sum(s.stats.falls),rough:sum(s.stats.rough),late:tally.late||0,
  pins:sum(s.stats.pins),pokes:sum(s.stats.pokes),steals:sum(s.stats.steals),
  entries:tally.blueEntry||0,delayed:tally.delayedOffside||0,tagUp:tally.tagUp||0,
  races:tally.icingRace||0,offside:calls('offside'),icing:calls('icing'),cover:calls('cover')}
}
const trials=Number(process.argv[3]||4);
for(const discipline of (process.argv[4]||'careful,medium,rough').split(','))
 for(const n of (process.argv[5]||'3,5').split(',').map(Number))
 for(const length of (process.argv[6]||'1').split(',').map(Number)){
  const result={version:read('index.html').match(/name="version" content="([^"]+)"/)[1],n,discipline,length};
  for(let i=0;i<trials;i++)for(const [k,v] of Object.entries(simulate(n,discipline,length,i)))result[k]=(result[k]||0)+v;
  console.log(JSON.stringify(result))
 }
