'use strict';
// Проверка маршрута отрисовки и переключения. Для WebGL записываем команды,
// исполнение шейдеров на настоящем устройстве проверяется отдельно.
const {setup,scripts}=require('./mesh-lab.cjs'), assert=require('node:assert/strict');
const {g,doc,ctx,canvas}=setup('p60','base','game',scripts('Led_Rev_05.06d.2.html'));
const {state:s,view:v,renderer:r}=g;
v.muted=true;g.quality.set('120');g.profiles.switchTo(true);
Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['brook','wolves'],periods:3,length:2});
s.phase='live';s.draw.done=true;g.camera.updateCam(1);
const render=()=>{g.camera.render();return {...r.stats}};
r.toggle();render();r.toggle();
const a=render(),b=render();
assert.ok(a.models>0);assert.ok(a.bakes>0);assert.equal(a.sprites,0);
assert.equal(b.sprites,a.bakes);assert.equal(b.bakes,0);assert.ok(b.bytes>0&&b.bytes<=8*1024*1024);
assert.ok(!r.eligible(s.user,g.motion.at(s.user),v.optics));
for(const k of s.keepers)assert.ok(!r.eligible(k,g.motion.at(k),v.optics));
g.quality.set('full');assert.equal(render().sprites,0);
r.toggle();const c=render();assert.equal(c.sprites,0);assert.equal(c.bakes,0);
assert.equal(c.models,b.models);assert.equal(c.bytes,0);
console.log('OK · sprites, reuse, scale reset, manual CPU',b)
