'use strict';
// State and navigation checks, no browser or network.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {setup,scripts}=require('./mesh-lab.cjs');
const file='Led_Rev_06.01c.html';
const html=fs.readFileSync(file,'utf8');
assert.doesNotMatch(html,/<script src=|<link rel="manifest"|navigator.serviceWorker.register/);
const storage=new Map([['led.cup.0502','cup-alpha'],['led.clubs.0501','["bears","lynx"]'],['led.input.v2','controls-alpha']]);
const prefix='led.0601c.';
const initial=Array.from(storage.entries());
const env={localStorage:{
 getItem(k){assert(k.startsWith(prefix),k);return storage.get(k)??null},
 setItem(k,v){assert(k.startsWith(prefix),k);storage.set(k,String(v))}
}};
const boot=()=>setup('mobile','base','game',scripts(file),env).g;
const g=boot(),v=g.view,$=v.$;
assert.equal(v.screen,'home');
assert.equal(g.state.aiOnly,true);
const t=g.state.age;
for(let i=0;i<80;i++)g.match.tick();
assert(g.state.age>t);
const find=id=>g.rosters.clubs.find(c=>c.id===id);
const ids=()=>Array.from(g.rosterPanel.ids());
assert.equal(g.rosters.ranked.length,32);
for(const c of g.rosters.ranked){
 g.design.chooseClub(0,c);
 assert.equal(ids()[0],c.id);
 assert.notEqual(ids()[0],ids()[1]);
 assert.ok($('choose0').innerHTML.includes(c.name));
 assert.match($('choose0').innerHTML,/jersey/);
}
g.rosterPanel.apply(['wolves','storm']);
g.design.chooseClub(0,find('storm'));
assert.deepEqual(ids(),['storm','wolves']);
g.rosterPanel.apply(['bad','wolves']);
assert.deepEqual(ids(),['storm','wolves']);
g.bind.select('standard');
g.bind.setMobileDeke('button');
g.bind.setMobileAssist(false);
const key=prefix+'led.input.v2';
const preferences=JSON.parse(storage.get(key));
preferences.profiles.standard.pc.shoot.fill(null);
preferences.profiles.standard.pad.shoot[0]=null;
storage.set(key,JSON.stringify(preferences));
const next=boot();
assert.deepEqual(Array.from(next.rosterPanel.ids()),ids());
assert.equal(next.bind.mobileDeke,'button');
assert.equal(next.bind.mobileAssist,false);
assert.equal(next.bind.hint('shoot','pc'),'Не назначено');
assert.equal(next.bind.hint('shoot','pad'),'RB');
assert.equal(next.bind.lookupCode('pc','KeyK'),undefined);
assert.equal(next.bind.lookupCode('pad',2),undefined);
const data=require('../prototype-c/sample.json');
assert(data.finished&&data.totals.shots.every(n=>n>0));
let panel,leave=0,rematch=0;
g.ui.panels=(title,body,options)=>{panel={title,body,options}};
const click=t=>panel.options.find(o=>o[0]===t)[1]();
for(const cup of [false,true]){
 const before=leave;
 g.design.result(data,'<p>Полный протокол</p>',cup?null:()=>{rematch++},()=>{leave++});
 assert.equal(v.screen,'end');assert.equal(panel.title,'Победа!');
 assert.equal((panel.body.match(/class="statA"/g)||[]).length,4);
 assert.doesNotMatch(panel.body,/Полный протокол|shotMap|reviewPage/);
 if(!cup)click('Реванш');
 else assert(!panel.options.some(o=>o[0]==='Реванш'));
 for(let i=0;i<3;i++){
  click('Расширенная статистика');
  assert.equal(v.screen,'review');assert.equal((panel.body.match(/class="reviewPage"/g)||[]).length,4);
  assert.match(panel.body,/Полный протокол/);
  click('Назад');
  assert.equal(v.screen,'end');assert.equal(leave,before)
 }
 click(cup?'К Кубку':'В главное меню');
 assert.equal(leave,before+1)
}
assert.equal(rematch,1);
for(const [k,val] of initial)assert.equal(storage.get(k),val);
console.log('OK · demo, 32 clubs, isolation, saved bindings, match + cup, report round trips');
