// Одинаковые старты при смене сборки. Запуск node tests/strength-stats.cjs [папка] [игр на формат].
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,match:m,dt}=Rink;
const trials=Number(process.argv[3]||6);
for(const n of [5,3]){
 const out={n,games:trials,minutes:trials*3,penalties:[0,0],pp:[0,0],fouls:{},jabs:0,steals:0,shots:0,goals:0,shortClears:0,uneven:0,ot:0};
 for(let i=0;i<trials;i++){
  s.difficulty='normal';s.profilesAI=['balance','balance'];
  m.begin('match',true,n,null,{rulesetId:n===3?'simple':'khl',discipline:'medium',length:1,periods:3});
  s.age=i*.73;s.draw.rival={kind:['wing','tie','back'][i%3],side:i%2?1:-1,timing:(i*5%13)/12};
  let steps=0;
  while(s.phase!=='end'&&!s.ot&&steps++<500/dt){
   m.tick();
   if(s.phase==='live'&&!s.penaltyShot){
    if(s.lines[0].all.length!==s.lines[1].all.length)out.uneven+=dt;
    assert.ok(s.men.includes(s.user));
    if(steps%17===0)for(const l of s.lines){
     assert.ok(l.all.length>=3&&l.all.length<=5+Number(l.all.some(m=>m.extra)));assert.equal(new Set(l.all.map(v=>v.number)).size,l.all.length);
     assert.ok(!s.rules.box.calls.some(q=>q.t===l.t&&l.all.some(v=>v.number===q.number)));
     assert.ok([s.p,...l.all].every(v=>[v.x,v.y,v.vx,v.vy].every(Number.isFinite)))
    }
   }
   if(s.events.length>120||s.phase==='end'||s.ot){
    for(const ev of s.events){
     if(ev.type==='penalty')out.fouls[ev.kind]=(out.fouls[ev.kind]||0)+1;
     if(ev.type==='clear'&&ev.pk)out.shortClears++;
     if(ev.type==='penaltySignal'&&ev.kind==='trip'&&process.env.TRIPS)console.error(JSON.stringify(ev.contact))
    }
    s.events.length=0
   }
  }
  assert.ok(s.phase==='end'||s.ot);out.ot+=+s.ot;
  for(let t=0;t<2;t++){
   out.penalties[t]+=s.rules.box.count[t];out.pp[t]+=s.rules.box.pp[t];out.jabs+=s.stats.pokes[t];
   out.steals+=s.stats.steals[t];out.shots+=s.shots[t];out.goals+=s.score[t]
  }
 }
 out.uneven=Math.round(out.uneven);
 console.log(JSON.stringify(out))
}
