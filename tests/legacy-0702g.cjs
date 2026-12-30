'use strict';
// Запускается с текущей сборкой. Если рядом есть сборка 07.02e, создаём запись и в ней.
const assert=require('node:assert/strict');
const {fixture,clone,root,manual,copy,cupKey}=require('./pause-0702g.cjs');
const old=k=>k.replace('0702g','0702e');
const useOld=require('node:fs').existsSync(require('node:path').resolve(__dirname,'..','Led_Rev_07.02e.html'));
function check(a,v){
 const {g,s}=a;
 assert.equal(s.rules.reactions,0);assert(!s.rules.enabledFeatures.includes('reactions'));
 assert.equal(s.contactLab,null);assert(!g.reactions.enabled());
 assert.deepEqual(clone(s.score),v.score);assert.equal(s.rules.period,v.period);assert.equal(s.time,v.time);
 assert.equal(s.rules.discipline,'rough');assert.deepEqual(clone(s.rules.box.calls),v.box.calls);
 assert.deepEqual(clone(s.clubs.map(c=>c.id)),v.clubs);
 assert.deepEqual(clone(g.squad.snapshot().plans),v.medical.plans);
 assert(g.reactions.tension(1)>0);assert(!g.reactions.report().includes('Ответы ИИ'));
 assert.equal(g.reactions.level(s.lines[1].all[0],s.user),0)
}
for(const n of [3,5])for(const size of n===3?[0]:[0,16,32]){
 const a=fixture(new Map(),false,useOld),{g,s,cp}=a;
 const settings={length:2,discipline:'rough',reactions:1};
 const cup=size?g.cup.create(size,'aurora',settings,117):null;
 const ids=cup?g.cup.pair(cup):['aurora','wolves'];
 const opts=cup?{...cup.cfg,host:g.cup.host(cup),medical:{plans:ids.map(id=>g.cup.plan(cup,id))}}:settings;
 g.ui.startGame('match',false,n,null,{...opts,clubs:ids});
 assert.equal(s.rules.reactions,useOld?1:0);
 s.rules.period=2;s.time=81.25;s.score=[2,1];s.phase='live';s.draw.done=true;
 s.tick++;g.official.before();
 const hitter=s.lines[0].all[0],target=s.lines[1].all[0];
 g.reactions.contact(hitter,target,'offPuck');s.reactions.time+=1;
 assert(g.penalties.signal(hitter,'board',target,{stop:true}));
 assert.equal(s.phase,'whistle');assert.equal(s.rules.last.reason,'penalty');
 g.official.restart();assert.equal(s.rules.box.calls.length,1);assert(g.reactions.tension(1)>0);
 const v=clone(cp.snapshot());assert(cp.decode(v));
 if(!useOld){v.cfg.reactions=1;v.cfg.enabledFeatures.push('reactions')}
 assert.equal(v.cfg.reactions,1);
 const data=new Map([[old(root+'led.match.rules.v1'),JSON.stringify(v.cfg)]]);
 if(cup){
  cup.cfg=v.cfg;cup.checkpoint=v;data.set(old(cupKey),JSON.stringify(cup))
 }else{
  data.set(old(manual),JSON.stringify(v));
  data.set(old(copy),JSON.stringify({...v,time:v.time-1}))
 }
 const prior=[...data],b=fixture(data);
 assert.equal(b.g.rulePanel.selected.reactions,0);
 if(cup){
  let items;b.g.ui.panels=(t,body,i)=>{items=i};b.g.cupPanel.open();
  items.find(r=>r[0]==='Продолжить матч')[1]();check(b,v);
  assert(b.g.cupPanel.checkpoint());assert.equal(JSON.parse(data.get(cupKey)).checkpoint.cfg.reactions,0)
 }else{
  b.cp.restore(b.cp.read());check(b,v);
  assert(b.cp.resumeBackup());check(b,{...v,time:v.time-1});
  assert(b.cp.save());assert(!data.has(copy));
  const reload=fixture(data);assert(!reload.cp.interrupted());assert.equal(reload.cp.read().cfg.reactions,0)
 }
 for(const [key,value]of prior)assert.equal(data.get(key),value);
 console.log('OK',useOld?'07.02e':'fixture',n,size||'match','penalty / tension / roster / score / legacy slots')
}
for(const mode of ['clean','repeat','match','offer','refusal']){
 const a=fixture(),{s,g}=a;g.scrum.practice(mode);
 assert(g.reactions.enabled());assert(s.rules.enabledFeatures.includes('reactions'));assert(!a.cp.canSave());
 if(mode==='repeat')assert(g.reactions.tension(1)>0);
 g.ui.startGame('match',false,5,null,{reactions:1,clubs:['aurora','wolves']});
 assert(!g.reactions.enabled());assert.equal(s.rules.reactions,0);assert.equal(s.contactLab,null);
 console.log('OK lab -> match',mode)
}
{
 const src=fixture();src.start(3);src.event('blur');
 const raw=src.data.get(copy);assert(raw);
 const data=new Map([[old(copy),raw]]);
 const a=fixture(data),button=a.v.$('resumeQuick');
 assert.equal(button.hidden,false,'При первом входе с одной автокопией должна быть видна кнопка продолжения');
 button.onclick();assert.equal(a.s.skaterCount,3);assert.equal(a.v.screen,'play');assert(a.cp.discard());
 const b=fixture(data);assert(!b.cp.interrupted());assert(b.v.$('resumeQuick').hidden);assert.equal(data.get(old(copy)),raw);
 console.log('OK first launch with only recovery / discard / reload')
}
