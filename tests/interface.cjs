'use strict';
const assert=require('node:assert/strict'),{boot,storage}=require('./fixture.cjs');
const {game:g,el}=boot(390,844,true),{state:s,ui,reactions:r,bench}=g;
function live(){s.phase='live';s.draw.done=true;s.tick++;g.official.before()}
function check(a,b){
 assert.deepEqual([r.tension(0),r.tension(1)],[a,b]);
 g.interface.hud();
 assert.deepEqual([el('heat0').dataset.value,el('heat1').dataset.value],[String(a),String(b)])
}
ui.lobby();assert.ok(el('resumeQuick').hidden);el('playFive').onclick();
assert.equal(s.rules.reactions,0);assert.ok(!r.enabled());live();check(0,0);
const [a,c]=bench.base(0),[b,d]=bench.base(1);
r.contact(a,b,'board');check(0,60);assert.equal(r.level(b,a),0);
r.contact(a,b,'board');check(0,60);
s.reactions.time+=1;r.contact(c,d,'offPuck');check(0,60);
assert.equal(s.reactions.changes[1].kind,'board');
r.contact(a,b,'offPuck');check(0,100);assert.equal(s.reactions.changes[1].delta,40);
r.contact(b,a,'late');check(34,100);
assert.equal(s.contactLab,null);assert.equal(s.rules.box.calls.length,0);
s.reactions.time++;r.contact(a,b,'clean');check(34,76);
assert.equal(s.reactions.changes[1].delta,-24);
for(const phase of ['whistle','ready','goal']){
 s.phase=phase;s.clockStep=3;
 const time=s.reactions.time;
 r.tick();r.contact(b,a,'board');assert.equal(s.reactions.time,time);check(34,76)
}
live();s.clockStep=2;r.tick();check(33,75);
s.rules.reactions=1;assert.ok(r.enabled());assert.equal(r.level(b,a),75);
s.rules.reactions=0;r.clear();assert.equal(r.level(b,a),0);check(33,75);
ui.pauseGame();const html=el('panel').innerHTML;
for(const text of ['Поздний силовой +34','Чистый силовой -24',a.number,b.number,...s.clubs.map(c=>c.name)])assert.ok(html.includes(text),text);
g.checkpoint.saveOption()[0][1].call({});ui.lobby();assert.ok(!el('resumeQuick').hidden);
const v=g.checkpoint.read();assert.equal(v.reactions.changes[1].delta,-24);
el('resumeQuick').onclick();check(33,75);assert.equal(s.reactions.changes[1].kind,'clean');
assert.ok(bench.choose(0,1));assert.notEqual(bench.base(0)[0].number,a.number);check(33,75);
delete v.reactions.changes;g.checkpoint.restore(v);check(33,75);assert.ok(!s.reactions.changes[1]);
live();s.clockStep=1;for(let i=0;i<100;i++)r.tick();check(0,0);
s.score=[2,1];s.stats.complete=[13,9];s.stats.hits=[4,7];s.phase='end';g.hooks.finish();
const report=el('panel').innerHTML;
assert.equal((report.match(/class="statRow"/g)||[]).length,27);
assert.ok(report.includes('<b>13</b><span>Точные пасы</span><b>9</b>'));
assert.ok(report.includes('<b>4</b><span>Силовые</span><b>7</b>'));
assert.doesNotMatch(report,/undefined|NaN/);
ui.lobby();g.scrumPanel.start('repeat');check(0,82);assert.equal(el('blue').textContent,'СИН');
g.scrumPanel.start('clean');check(0,0);
storage.clear();ui.lobby();assert.ok(el('resumeQuick').hidden);
console.log('OK · две независимые шкалы, реакции, остановки, смена звена, сохранение, старый формат, 27 строк и тренировка');
