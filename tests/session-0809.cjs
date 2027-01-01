'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
function synthetic(){
 const events={},on=(name,f)=>events[name]=f;
 const s={mode:'match',events:[],phase:'live',skaterCount:5,men:{length:10},keepers:{length:2}};
 const g={main:{},penalties:{short:t=>!t&&s.men.length<10},state:s,view:{screen:'play',can:{width:720,height:1400}},crowd:{mode:()=>'off'},quality:{active:'60',frameLimit:60},
  profiles:{current:()=>({}),key:()=>'end'},renderer:{},tape:{bytes:20},broadcast:{},replay:{}};
 const doc={hidden:false,addEventListener:on,querySelector:()=>null};
 vm.runInNewContext(fs.readFileSync(path.join(root,'js/session-perf.js'),'utf8'),{Rink:g,location:{hash:'#session'},performance:{now:()=>1},
  window:{addEventListener:on},document:doc,screen:{width:375,height:690},devicePixelRatio:2});
 const z=g.main.session,read=z.snapshot;
 let n=0;const frame=z.wrap(()=>{if(++n%2)z.draw();z.step()});
 for(let i=0;i<=432000;i++)frame(i*1000/120);
 const out=read(),t=out.phases.live;
 assert.equal(t.canvasFps,60);assert.equal(t.callbacksHz,120);assert.equal(t.stepsHz,120);
 assert.equal(t.drawIntervals.p95Ms,16.7);assert.equal(t.callbacks.p99Ms,8.3);assert.equal(t.drawIntervals.over25,0);
 assert.deepEqual([...out.marks.map(x=>x.live.durationMs)],[300000,900000,1800000,3600000]);
 assert.deepEqual([...out.marks.map(x=>x.interval.durationMs)],[300000,600000,900000,1800000]);
 assert.equal(out.liveByMinute.length,60);assert(out.liveByMinute.every(m=>m.canvasFps===60));
 assert.equal(out.liveByMatch[0].live.draws,t.draws);assert.equal(out.inputMode,'player');
 doc.hidden=true;events.visibilitychange();frame(3800000);doc.hidden=false;events.visibilitychange();frame(4000000);
 g.view.screen='pause';frame(5000000);g.view.screen='play';frame(6000000);
 assert.equal(read().phases.live.durationMs,3600000);
 s.bench=[{queue:[1]}];s.men.length=9;s.keepers.length=1;
 frame(6000030);frame(6000050);frame(6000350);frame(6000360);
 const jump=read();
 assert.equal(jump.phases.live.maxConsecutiveOver25,2);assert.equal(jump.worstLiveGaps[0].ms,310);
 assert.equal(jump.phases.live.callbacks.maxMs,300);assert.equal(jump.phases.live.callbacks.over25,2);
 for(const id of ['emptyNet','shortHanded','lineChange'])assert.equal(jump.overlappingLiveSituations[id].callbacks.p99Ms,'>200');
 g.replay.active=true;frame(6000370);frame(6000380);g.replay.paused=true;frame(6100000);
 assert.equal(read().phases.replay.durationMs,10);
 g.replay.active=false;g.view.muted=true;s.events=[];frame(6100010);frame(6100020);
 assert.equal(read().liveByProfile.length,2);assert.equal(read().matches,2);
 for(let i=1;i<=200;i++){s.events=[];frame(6100020+20*i);frame(6100030+20*i)}
 assert.equal(read().liveByMatch.length,32);assert(read().matchesTruncated);
 assert.equal(read().liveByProfile.length,96);assert.equal(read().profilesTruncated,true);
 console.log('Synthetic 60 min, 120/60 Hz, checkpoint times, interruptions, stalls, special teams, replay and memory bound OK')
}
synthetic();
