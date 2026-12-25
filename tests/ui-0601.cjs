// Проверка автономного HTML без игрового окружения, сети и хранилища.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const html=fs.readFileSync(path.resolve(__dirname,'..','Led_Rev_06.01.html'),'utf8');
const code=html.match(/<script>([\s\S]+?)<\/script>/)[1];
assert.doesNotMatch(code,/\b(localStorage|indexedDB|sessionStorage|fetch|serviceWorker)\b/);
const handlers={},listen=(event,f)=>{handlers[event]=f};
const app={innerHTML:'',querySelector:()=>null,focus(){},addEventListener:listen};
const ctx={document:{getElementById:()=>app,addEventListener:listen},window:{scrollTo(){}}};
vm.runInNewContext(code+'\nthis.model=state;this.teams=pair;this.catalog=data;',ctx);
const state=ctx.model;
const verify=(screen)=>assert.equal(state.screen,screen);
function click(...ids){
 for(const id of ids){
  assert.ok(app.innerHTML.includes('data-id="'+id+'"'),state.screen+' → '+id);
  handlers.click({target:{closest:()=>({dataset:{id}})}});
 }
}
function escape(){
 handlers.keydown({key:'Escape',preventDefault(){}});
}
verify('home');
click('settings','length-5','league-1','speed-0','back');
assert.ok(app.innerHTML.includes('3×20 мин')&&app.innerHTML.includes('NHL')&&app.innerHTML.includes('0,5×'));
click('school','device-1','device-2','device-0');escape();verify('home');
click('pick-0','club-1');assert.equal(ctx.teams()[0].id,'storm');
click('swap');assert.equal(ctx.teams()[0].id,'wolves');
const seen=new Set();
for(let i=0;i<4;i++)for(let j=0;j<4;j++)if(i!==j){
 click('pick-0','club-'+i,'pick-1','club-'+j,'start');
 assert.equal(state.quick.join(),[i,j].join());
 verify('ice');
 for(let line=0;line<3;line++){
  click('pause','line-'+line);verify('ice');
  click('finish','back');verify('ice');
  assert.equal(state.line,line);
  const c=ctx.teams()[0];
  assert.ok(app.innerHTML.includes(c.lines[line][0][1]));
  const frame=app.innerHTML.match(/base64,([^"]+)"/)[1];
  assert.equal(Buffer.from(frame,'base64').toString('ascii',8,12),'WEBP');
  seen.add(frame);
 }
 escape();verify('pause');click('resume');verify('ice');
 click('pause','end','defeat');verify('result');
 click('start','pause','exit');verify('home');
}
assert.equal(seen.size,36);
for(let lose=0;lose<=3;lose++){
 click('cup');
 for(let round=0;round<3;round++){
  verify('cup');assert.equal(state.round,round);
  click('next');verify('ice');assert.equal(ctx.teams()[0].id,'wolves');
  click('pause','exit','back');verify('home');
  assert.equal(state.quick.join(),'3,2');
  click('cup','next','pause','end','back','end',lose===round?'defeat':'victory');
  if(lose===round)break;
 }
 verify('cup');assert.equal(state.outcome,lose===3?'win':'loss');
 click('reset','back');verify('home');assert.equal(state.round,0);
}
console.log('OK · 12 пар, 36 кадров, настройки, подсказки, смена звена, реванш, выход из Кубка, три вылета и титул');
