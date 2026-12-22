// Дисциплина общая для обеих команд и не меняет трактовку правил.
'use strict';
const assert=require('node:assert/strict');
const {boot,storage}=require('./fixture.cjs');
const key='led.match.rules.v1';
const {game:g,items,el}=boot(393,724,true);
const {state:s,rulePanel:p,discipline:d,official:o,actions:a,match,ui,dir,shoulder}=g;
assert.equal(p.selected.rulesetId,'khl');
assert.equal(p.selected.discipline,'medium');
assert.equal(p.selected.periods,3);assert.equal(p.selected.length,2);
assert.equal(o.config({discipline:'constructor'}).discipline,'medium');
assert.equal(o.config({discipline:['careful']}).discipline,'medium');
storage.set(key,JSON.stringify({rulesetId:'simple',length:5}));
const legacy=boot().game.rulePanel.selected;
assert.equal(legacy.rulesetId,'simple');assert.equal(legacy.length,5);assert.equal(legacy.discipline,'medium');
storage.clear();
const panel=el('panel'),query=panel.querySelectorAll;
panel.querySelectorAll=sel=>sel==='button[data-field]'?
 Array.from(panel.innerHTML.matchAll(/id="(opt-[^"]+)" data-field="([^"]+)" data-value="([^"]+)"/g),
  ([,id,field,value])=>Object.assign(el(id),{id,dataset:{field,value},focus(){}})):query(sel);
const choose=label=>{const b=items.find(b=>b.innerHTML.includes(label));assert.ok(b,label);b.onclick()};
ui.lobby();p.open();panel.scrollTop=115;
el('opt-discipline-rough').onclick();assert.equal(panel.scrollTop,115);
choose('Отмена');assert.equal(p.selected.discipline,'medium');
p.open();el('opt-rulesetId-nhl').onclick();el('opt-length-5').onclick();
el('opt-discipline-careful').onclick();choose('Сохранить');
assert.equal(boot().game.rulePanel.selected.discipline,'careful');
el('play').onclick();choose('3×3 · упрощённые');
assert.equal(s.rules.rulesetId,'simple');assert.equal(s.rules.discipline,'careful');
const original=s.rules,clock=s.time,level=s.difficulty;
ui.pauseGame();choose('Правила ·');el('opt-discipline-rough').onclick();choose('Готово');
assert.equal(s.difficulty,level);assert.equal(s.rules,original);assert.equal(s.time,clock);
assert.equal(s.rules.discipline,'rough');assert.equal(s.rules.hybrid,false);
assert.ok(p.stats().includes('Грубый'));
const saved=boot().game.rulePanel.selected;
assert.equal(saved.rulesetId,'nhl');assert.equal(saved.length,5);assert.equal(saved.discipline,'rough');
function start(n,discipline,auto=true){
 match.begin('match',auto,n,null,{rulesetId:'khl',discipline});
 s.phase='live';s.draw.done=true;s.age=3;
 assert.equal(s.rules.hybrid,n===5);
 for(const [i,f] of s.men.entries())Object.assign(f,{x:160+i*6,y:600,vx:0,vy:0,drawLock:0})
}
let scenes=0;
for(const n of [3,5])for(const t of [0,1])for(const discipline of ['careful','medium','rough']){
 start(n,discipline);
 const [m,b]=s.lines[t].all,h=s.lines[1-t].all[0],sign=dir(t),angle=sign*Math.PI/2;
 Object.assign(h,{x:0,y:600,face:-angle});
 Object.assign(m,{x:0,y:600-sign*70,vy:sign*184,face:angle});
 a.take(h);Object.assign(s.p,{x:0,y:600});
 if(discipline==='careful')assert.equal(d.wantsBody(m,h,false,9),false);
 Object.assign(b,{x:86,y:600-sign*143});
 assert.equal(d.wantsBody(m,h,false,9),true,discipline+' '+t);
 h.x=m.x=240;
 if(discipline!=='medium')assert.equal(d.wantsBody(m,h,false,9),discipline==='rough');
 h.x=m.x=0;h.deke=.4;
 assert.equal(d.finish(m,h,{angle,deke:0}),null);h.deke=0;
 shoulder.start(m,angle);a.release(h,207,0);
 s.age+=.04;d.pullUp(m);assert.equal(!m.rush,discipline==='careful');
 if(m.rush){s.age+=.06;d.pullUp(m);assert.equal(!m.rush,discipline!=='rough')}
 start(n,discipline);
 const [c,f]=s.lines[t].all;
 a.take(c);Object.assign(s.p,{x:0,y:o.line(t)-10*sign,vy:0});
 Object.assign(c,{x:0,y:s.p.y});Object.assign(f,{x:20,y:o.line(t)-18*sign});
 assert.equal(!!o.support(f),discipline==='careful');
 f.y=o.line(t)+36*sign;
 assert.equal(d.waitForLine(c),discipline!=='rough');s.age+=.6;assert.equal(d.waitForLine(c),false);
 s.rules.delay={team:t};assert.equal(o.support(f)[1],-sign);
 scenes++
}
// Проверка выноса по положению шайбы при нажатии, в том числе при пересечении линии.
let shots=0;
for(const n of [3,5])for(const style of ['careful','medium','rough'])for(const tv of [true,false])
for(const behind of [true,false])for(const cross of [true,false])for(const hold of [.1,.32]){
 g.profiles.switchTo(tv);start(n,style,false);const u=s.user;
 const line=o.line(1),off=behind?8:-8;Object.assign(u,{x:20,y:line+off});
 a.take(u);Object.assign(s.p,{x:u.x,y:u.y});a.actionDown();s.inputTime+=hold;
 if(cross)s.p.y=line-off;
 a.actionUp();assert.equal(s.stats.clears[0],Number(behind&&hold<.23));
 if(s.stats.clears[0])assert.equal(s.p.holder,null);else assert.equal(u.intent?.kind,'shot');
 shots++
}
console.log('OK · Настройки, пауза, зеркальные ситуации',scenes,'· Бросок или вынос у синей',shots);
