// node tools/build.cjs && node tests/pause-0703a4.cjs
'use strict';
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
function prepare(rev){
const build=scripts('Led_Rev_'+rev+'.html');
const at=build.findIndex(s=>s.includes('Rink.mouseLock=(()=>'));assert(at>0);
build.splice(at,0,'window.install(document)');
return build
}
const build=prepare('07.03a.4');
const root='led.0703a4.',manual=root+'led.match.save.0501',copy=root+'interrupted',cupKey=root+'led.cup.0502';
const clone=o=>JSON.parse(JSON.stringify(o));
function fixture(data=new Map(),mobile=false,legacy=false){
 const handlers={},register=(k,cb)=>(handlers[k]??=[]).push(cb);
 let writes=0,block=false,focus=true,doc;
 const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{
  if(block)throw Error('quota');writes++;data.set(k,String(v))
 },removeItem:k=>{if(block)throw Error('quota');data.delete(k)}};
 const fire=(type,props={})=>(handlers[type]||[]).forEach(f=>f({type,preventDefault(){},...props}));
 const window={requestAnimationFrame:()=>1,addEventListener:register,install(d){
  doc=d;d.getElementById('onAir').querySelector=q=>q==='.airFoot'?{offsetTop:640,style:{}}:null;d.addEventListener=register;d.hasFocus=()=>focus;d.hidden=false
 }};
 const pad={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
 let connected=false;
 const {g}=setup(mobile?'mobile':'pc','base','game',legacy?prepare('07.03a.3'):build,{window,localStorage,navigator:{getGamepads:()=>connected?[pad]:[]}});
 const {state:s,view:v,checkpoint:cp}=g;
 v.muted=true;g.camera.render=()=>{};g.camera.replayFrame=()=>{};
 function start(n=5){g.ui.testMatch(n);g.controls.device(mobile?'touch':'keyboard')}
 function event(name){
  if(name==='hidden'||name==='visible'){doc.hidden=name==='hidden';fire('visibilitychange');return}
  if(name==='blur'||name==='focus')focus=name==='focus';
  fire(name)
 }
 return {g,s,v,cp,event,start,frame:window.gameFrame,data,pad,connect(){
   connected=true;
   // В минимальном DOM стенда имитируем видимую кнопку продолжения.
   const panel=v.$('panel'),button={offsetHeight:50,dataset:{},isConnected:true,focus(){doc.activeElement=this},
    matches:()=>false,closest:()=>null,scrollIntoView(){}};
   panel.contains=b=>b===button;panel.querySelectorAll=()=>[button]
  },
  fail(b){block=b},get writes(){return writes}}
}
if(require.main!==module){module.exports={fixture,clone,root,manual,copy,cupKey};return}
for(const mobile of [false,true])for(const name of ['blur','hidden','pagehide','freeze']){
 const a=fixture(new Map(),mobile),{s,v,g,cp}=a;
 a.start(mobile?3:5);a.frame(0);
 for(let i=1;i<=360;i++)a.frame(i*16.66);
 assert.equal(s.phase,'live');
 const point=[s.tick,s.time,...s.score,s.p.x,s.p.y],before=a.writes;
 v.stickID=2;v.buttonID=3;v.passID=4;v.heldKeys.add('KeyK');g.keys.held=g.keys.run=true;
 a.event(name);assert.equal(v.screen,'pause');
 assert.deepEqual([v.stickID,v.buttonID,v.passID,v.heldKeys.size,g.keys.run,g.keys.held],[null,null,null,0,false,false]);
 a.event('hidden');a.event('pagehide');a.event('visible');a.event('focus');a.event('pageshow');
 assert.equal(a.writes,before+1);
 a.frame(90000);assert.equal(v.screen,'pause');assert.deepEqual([s.tick,s.time,...s.score,s.p.x,s.p.y],point);
 assert(!cp.read());assert.equal(cp.interrupted().time,s.time);
 g.ui.resumeGame();a.frame(100000);assert.equal(s.tick,point[0]);a.frame(100020);assert(s.tick>point[0]);
 const b=fixture(a.data,mobile);assert(b.cp.resumeBackup());assert.equal(b.s.phase,'ready');assert.equal(b.s.time,point[1]);
 assert.equal(b.s.skaterCount,s.skaterCount);assert.deepEqual(b.s.score,s.score);assert(b.cp.discard());assert(!a.data.has(copy));
 console.log('OK',mobile?'touch':'keyboard',name,'pause / reset / duplicate / resume / reload')
}
{
 const a=fixture(),{g,s,v,cp}=a;
 a.event('blur');assert.equal(v.screen,'home');a.event('focus');a.start();
 a.connect();g.pad.poll(0);a.event('blur');a.pad.buttons[9].pressed=true;a.event('focus');g.pad.poll(50);
 assert.equal(v.screen,'pause');a.pad.buttons[9].pressed=false;g.pad.poll(75);
 assert.equal(v.screen,'pause');a.pad.buttons[9].pressed=true;g.pad.poll(95);assert.equal(v.screen,'play');
 a.event('blur');const raw=a.data.get(copy);assert(raw);
 for(const phase of ['whistle','goal','end']){
  s.phase=phase;assert(!cp.save());cp.backup();assert.equal(a.data.get(copy),raw)
 }
 s.phase='ready';s.rules.box.pending.push({});assert(!cp.save());s.rules.box.pending=[];
 for(const k of ['contactLab','benchPractice','penaltyPractice','lesson','ruleDrill','penaltyShot']){
  s[k]={};assert(!cp.save());s[k]=null
 }
 assert.equal(a.data.get(copy),raw);assert(!a.data.has(manual));
 console.log('OK neutral pad / menus / blocked episodes')
}
{
 const a=fixture(),{g,cp,data}=a;
 a.start();g.match.resetRound(3,'load');assert(cp.save(null));const prior=data.get(manual);
 a.start(3);a.event('blur');assert.equal(cp.read().n,5);assert.equal(cp.interrupted().n,3);
 const b=fixture(data);assert(b.cp.resumeBackup());assert.equal(b.s.skaterCount,3);
 b.fail(true);assert(!b.cp.save(prior));assert.equal(data.get(manual),prior);assert(data.get(copy));b.fail(false);
 b.s.time-=2;b.cp.backup();const other=data.get(copy);assert.notEqual(a.cp.backup(),'Автокопия создана');
 assert(a.cp.discard());assert.equal(data.get(copy),other);
 assert(b.cp.save(prior));assert(!data.has(copy));assert(!a.cp.save(prior));assert.equal(a.cp.read().n,3);
 const d=JSON.parse(prior);d.cfg.periods=1;d.cfg.rulesetId='khl';
 const old='led.0703a3.led.match.save.0501',legacy=new Map([[old,JSON.stringify(d)]]);
 const c=fixture(legacy);c.cp.restore(c.cp.read());assert.equal(c.s.rules.periods,1);assert.equal(c.s.draw.index,3);
 c.event('blur');assert.equal(legacy.get(old),JSON.stringify(d));
 c.s.time-=1;c.fail(true);assert.match(c.cp.backup(),/Не удалось/);assert(!c.cp.save());
 console.log('OK independent slots / blocked writes / concurrent tabs / legacy single period')
}
for(const size of [16,32]){
 const a=fixture(),{g}=a;a.start(3);assert(a.cp.save(null));
 const tournament=g.cup.create(size,'aurora',{length:2,difficulty:'normal'},117);
 const ids=g.cup.pair(tournament);
 g.ui.startGame('match',false,5,null,{...tournament.cfg,clubs:ids,host:g.cup.host(tournament),medical:{plans:ids.map(id=>g.cup.plan(tournament,id))}});
 g.state.time=76.25;g.state.rules.period=2;g.match.resetRound(5,'load');
 tournament.checkpoint=clone(g.checkpoint.snapshot());assert(g.cup.valid(tournament));assert(g.checkpoint.decode(tournament.checkpoint));
 a.data.set(cupKey,JSON.stringify(tournament));
 const b=fixture(a.data);let options;b.g.ui.panels=(title,body,items)=>{options=items};
 const choose=title=>{const row=options.find(q=>q[0]===title);assert(row,title);row[1]()};
 b.g.cupPanel.open();choose('Продолжить матч');
 assert.equal(b.s.rules.period,2);assert.equal(b.s.draw.index,5);assert.equal(b.s.time,76.25);
 b.s.time=63.75;b.event('blur');assert.equal(b.v.screen,'pause');
 assert.equal(JSON.parse(b.data.get(cupKey)).checkpoint.time,63.75);assert.equal(b.cp.read().n,3);assert(!b.data.has(copy));
 b.fail(true);b.s.time=42;b.g.cupPanel.exitOption()[1]();assert.equal(b.v.screen,'confirmExit');
 assert.equal(JSON.parse(b.data.get(cupKey)).checkpoint.time,63.75);
 b.fail(false);choose('Повторить запись');assert.equal(b.v.screen,'cup');assert.equal(JSON.parse(b.data.get(cupKey)).checkpoint.time,42);
 choose('Продолжить матч');assert.equal(b.s.time,42);b.s.time=21;
 const changed=b.data.get(cupKey)+' ';b.data.set(cupKey,changed);b.event('pagehide');
 assert.equal(b.data.get(cupKey),changed);assert.equal(b.cp.read().n,3);
 console.log('OK cup',size,'restore / write error / retry / stale tab')
}
{
 const a=fixture(),{s,g,v}=a;a.start();a.frame(0);
 for(let i=1;i<=360;i++)a.frame(i*16.66);
 assert.equal(s.phase,'live');assert(g.tape.enabled);g.physics.goalFor(0);
 for(let i=361;i<1100&&!g.replay.active;i++)a.frame(i*16.66);
 assert(g.replay.active);a.event('blur');assert(g.replay.paused);a.event('focus');
 for(let i=0;i<60;i++)g.replay.frame(.02,true);
 const tick=g.replay.tick;assert(g.replay.paused);g.replay.pause(false);g.replay.frame(.02,true);
 assert(g.replay.tick>tick);g.replay.finish();assert(g.replay.transitioning);a.event('pagehide');
 assert(g.replay.paused);assert(!g.replay.transitioning);assert(!a.cp.interrupted());
 console.log('OK replay / entry and exit')
}
{
 const a=fixture(),{s,g,v}=a;a.start();
 v.$('airSkip').focus=()=>{};
 assert(g.broadcast.preview(2));a.event('blur');a.event('focus');
 assert(g.broadcast.current.paused);a.frame(5600);assert.equal(g.broadcast.current.elapsed,0);
 g.broadcast.skip();assert(!g.broadcast.current.paused);
 console.log('OK broadcast pause / manual continuation')
}
