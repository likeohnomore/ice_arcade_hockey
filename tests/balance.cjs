'use strict';
// node tests/balance.cjs --out=../QA_05.07/series --jobs=5
// No browser, no mutation of the engine. Regulation only, since quick match OT has no clock.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {Worker,isMainThread,workerData}=require('node:worker_threads');
const base=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 let src=read(file);
 // Control series only: change the initial draw in the worker's memory.
 // All subsequent faceoffs follow the original formula. No files are patched.
 if(workerData?.first0&&file==='js/faceoff.js'){
  const choose='bot?(s.serial+Math.floor(s.age*1.72))%2:';
  assert(src.includes(choose));
  src=src.replace(choose,'bot?(s.serial===1?0:(s.serial+Math.floor(s.age*1.72))%2):')
 }
 vm.runInThisContext(src,{filename:file})
}
const {match,state:s,dt,rosters,dir,geo:{FT}}=Rink;
const round=n=>+n.toFixed(4);
const configs={
 base:{}, nhl:{rulesetId:'nhl'}, simple:{rulesetId:'simple'}, three:{n:3,rulesetId:'simple'},
 rookie:{difficulty:'rookie'}, pro:{difficulty:'pro'}, slow:{pace:.5}, turbo:{pace:1}, long:{length:2},
 careful:{discipline:'careful'}, rough:{discipline:'rough'}, react:{discipline:'rough',reactions:1}
};
const pairs=Array.from({length:24},(_,i)=>i<16?[2*i,2*i+1]:[i-16,47-i]);
function schedule(){
 const games=[];
 for(const [group,extra]of Object.entries(configs))for(const [i,pair]of pairs.entries())for(let flip=0;flip<2;flip++){
  const clubs=pair.map(k=>rosters.ranked[k].id);
  if(flip)clubs.reverse();
  games.push({id:group+'-'+String(i+1).padStart(2,'0')+'-'+flip,group,pair:i+1,flip,clubs,
   n:5,rulesetId:'khl',pace:.75,length:1,difficulty:'normal',discipline:'medium',reactions:0,...extra})
 }
 for(const [i,club]of rosters.ranked.entries())for(const wing of [-1,1]){
  games.push({id:'clone-'+String(i+1).padStart(2,'0')+'-'+(wing===1?1:0),group:'clone',pair:i+1,
   wing,clubs:[club.id,club.id],n:5,rulesetId:'khl',pace:.75,length:1,difficulty:'normal',discipline:'medium',reactions:0})
 }
 return games
}
function run(c,trace=false){
 const {n,pace,clubs,rulesetId,length,discipline,reactions,difficulty}=c;
 s.boardLevels=true;s.difficulty=difficulty;s.profilesAI=['balance','balance'];
 match.begin('match',true,n,null,{clubs,rulesetId,periods:3,length,discipline,reactions});
 assert.equal(s.rules.rulesetId,rulesetId);assert.equal(s.rules.periods,3);
 assert.deepEqual(s.clubs.map(c=>c.id),clubs);
 assert.equal(!!Rink.tactics.rookie(1),difficulty==='rookie');
 assert.equal(!!Rink.tactics.pro(1),difficulty==='pro');
 // Choose the same opening plan on the return leg and across treatments.
 const i=c.pair-1;
 s.draw.rival=c.wing?{kind:'wing',side:c.wing,timing:.5}:{kind:['back','wing','tie'][i%3],side:i%2?1:-1,timing:((i*5)%13)/12};
 const first={...s.draw.rival};
 const time=dt/pace;
 let steps=0,live=0,firstDraw=null,firstChosen=null,firstSeen=false;
 const out={...c,first,score:s.score,shots:s.shots,saves:s.saves,...s.stats,
  injuries:[0,0],entries:[0,0],early:[0,0],rush1:[0,0],rush2:[0,0],support:[0,0],
  peak:[0,0],hot:[0,0],poss:[0,0],tired:[0,0],samples:[0,0],uneven:[0,0],
  whistles:{},penaltyTypes:{},goals:[],examples:{},...(trace?{log:[]}:{})};
 const d=workerData?.detail?out.detail={controlled:[0,0],nearby:[0,0],open:[0,0],open2:[0,0],close:[0,0],scored:[0,0],lost:[0,0],won:[0,0],retained:[0,0]}:null;
 const chances=new Map(),loose=[];
 const exemplar=(key,e)=>{out.examples[key]??=[steps,e.team,e.number??null,e.round]};
 function event(e){
  const t=e.team;
  if(trace&&['goal','shot','pass','keeper','faceoff','drawResult','penalty','whistle','injury','blueEntry','provocation','shoulder','pull','block','pokeSteal','control','receive','response','delayedOffside','penaltySignal'].includes(e.type))
   out.log.push({at:steps,period:s.rules.period,clock:round(s.time),...e});
  if(d&&e.type==='shot'&&Math.abs(e.x)<=15*FT&&Math.hypot(e.x,e.y-Rink.opp(t))<=25*FT&&dir(t)*(Rink.opp(t)-e.y)>0){
   d.close[t]++;chances.set(e.id,t)
  }
  if(d&&e.type==='goal'&&chances.get(e.attempt)===t)d.scored[t]++;
  if(d&&e.type==='shoulder'&&(e.kind==='knock'||e.kind==='fall')){
   d.lost[t]++;loose.push({t,at:live})
  }
  if(e.type==='faceoff'&&firstChosen===null)firstChosen=t;
  if(e.type==='drawResult'&&!firstSeen){firstSeen=true;firstDraw=t}
  if(e.type==='whistle'){
   out.whistles[e.reason]=(out.whistles[e.reason]||0)+1;
   exemplar(e.reason,e)
  }
  if(e.type==='injury')out.injuries[t]++;
  if(e.type==='penalty')out.penaltyTypes[e.kind]=(out.penaltyTypes[e.kind]||0)+1;
  if(e.type==='support')out.support[t]++;
  if(e.type==='provocation')out.peak[t]=Math.max(out.peak[t],e.level);
  if(e.type==='goal'){
   out.goals.push([steps,t,s.rules.period,round(s.time),e.attempt,e.empty,s.p.putBack&&s.p.last?.t===t&&!s.p.holder]);
   if(e.empty)exemplar('empty',e)
  }
  // Controlled entry, even strength. Count the carrier plus nearby passing options
  // and defenders between the carrier and the attacking goal line.
  if(e.type==='blueEntry'){
   out.entries[t]++;if(e.numbers.length)out.early[t]++;
   const h=s.p.holder;
   if(!h||h.t!==t||h.keeper||s.men.length!==2*n||s.keepers.length!==2||s.rules.box.calls.length||e.numbers.length)return;
   let mates=1,def=0,open=false;
   for(const a of s.men){
    if(a===h||a.down||a.changing||a.stun)continue;
    const dy=(a.y-h.y)*dir(t);
    if(a.t===t&&dy>=-15*FT&&Math.abs(a.x-h.x)<=45*FT){
     mates++;
     if(d&&!open)open=Rink.actions.laneClear(h,a)
    }
    if(a.t!==t&&dy>=0&&dy<=(Rink.opp(t)-h.y)*dir(t)&&Math.abs(a.x-h.x)<=35*FT)def++
   }
   if(d){
    d.controlled[t]++;
    if(mates>1)d.nearby[t]++;
    if(open){d.open[t]++;if(def===1&&mates===2)d.open2[t]++}
   }
   if(def===1&&(mates===1||mates===2)){out['rush'+mates][t]++;exemplar('rush'+mates,e)}
  }
 }
 while(s.phase!=='end'&&!s.ot){
  if(++steps>Math.ceil(180*length*5/time))throw Error('timeout '+c.id+' '+s.phase);
  const old=s.time,period=s.rules.period;
  match.tick(time);
  for(const e of s.events)event(e);
  s.events.length=0;
  if(d&&loose.length){
   const h=s.p.holder;
   for(let j=loose.length-1;j>=0;j--){
    const {at,t}=loose[j];
    if(s.phase==='live'&&live-at<1){
     if(!h)continue;
     d[h.t===t?'won':'retained'][t]++
    }
    loose.splice(j,1)
   }
  }
  if(period===s.rules.period&&old>s.time){
   const elapsed=old-s.time;live+=elapsed;
   const h=s.p.holder;
   if(h)out.poss[h.t]+=elapsed;
   if(s.rules.box.calls.length){
    const [a,b]=Rink.penalties.sizes();if(a!==b)out.uneven[+(b>a)]+=elapsed
   }
   for(let t=0;t<2;t++)if(Rink.reactions.tension(t)>=70)out.hot[t]+=elapsed;
   if(steps%30===0){
    assert.ok([s.p,...s.men,...s.keepers].every(m=>Number.isFinite(m.x)&&Number.isFinite(m.y)),c.id);
    for(const a of s.men){
     out.samples[a.t]++;
     if(Rink.stamina.value(a.t,a.number)<30)out.tired[a.t]++
    }
   }
  }
 }
 const b=s.rules.box;
 for(const k of ['hot','poss','uneven'])out[k]=out[k].map(round);
 assert.equal(s.rules.period,3);assert.equal(s.time,0);
 assert.equal(out.goals.length,s.score[0]+s.score[1]);
 assert.equal(s.ot,s.score[0]===s.score[1]);
 assert.ok(Math.abs(live-180*length)<.001,c.id+' '+live);
 return {...out,firstChosen,firstDraw,steps,live:round(live),wall:round(steps*time),
  penalties:b.count,ppGoals:b.pp,penaltyShots:b.shots,tie:s.ot}
}
if(!isMainThread){
 for(const c of workerData.games){
  const f=path.join(workerData.out,c.id+'.json');
  const result=run(c,workerData.trace);
  if(workerData.first0){assert.equal(result.firstChosen,0);result.control='first0'}
  fs.writeFileSync(f,JSON.stringify(result)+'\n',{flag:'wx'})
 }
}else{
 const args=Object.fromEntries(process.argv.slice(2).map(v=>{const m=/^--(out|jobs|ids|trace|pilot|first0|detail)=(.+)$/.exec(v);assert(m,v);return m.slice(1)}));
 assert(args.out,'--out required');
 const out=path.resolve(args.out),count=Number(args.jobs||1);
 assert(Number.isInteger(count)&&count>=1&&count<=12);
 let games=schedule();
 if(args.first0==='yes'||args.detail==='yes')games=games.filter(g=>['base','clone'].includes(g.group));
 if(args.pilot==='yes')games=games.filter(g=>['base','pro','three','rough'].includes(g.group)&&[1,17].includes(g.pair));
 if(args.ids){
  const ids=args.ids.split(',');games=games.filter(c=>ids.includes(c.id));
  assert.equal(games.length,ids.length,'unknown/duplicate game')
 }
 fs.mkdirSync(out,{recursive:true});
 for(const c of games)assert(!fs.existsSync(path.join(out,c.id+'.json')),c.id+' exists');
 console.log('Start',games.length,'games');
 let left=count;
 for(let j=0;j<count;j++){
  const worker=new Worker(__filename,{workerData:{out,detail:args.detail==='yes',first0:args.first0==='yes',games:games.filter((_,i)=>i%count===j),trace:args.trace==='yes'}});
  worker.on('exit',code=>{if(code)process.exitCode=code;else if(!--left)console.log('Done',games.length)})
 }
}
