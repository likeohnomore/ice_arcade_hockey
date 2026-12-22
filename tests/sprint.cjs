'use strict';
const assert=require('node:assert/strict'),{boot}=require('./fixture.cjs');
for(const scheme of ['casual','standard'])for(const side of [true,false]){
 const {game:g,poll,pad,pads}=boot(),{state:s,keys:k,view:v}=g;
 g.bind.select(scheme);g.profiles.switchTo(side);g.ui.startGame('solo');
 const run=(a,...buttons)=>poll(side?a:0,side?0:-a,...buttons);
 run(.68);assert.equal(k.run,false);
 run(.82);assert.equal(k.run,scheme==='casual');
 run(.78);assert.equal(k.run,scheme==='casual');
 run(.74);assert.equal(k.run,false);
 for(const defense of [false,true]){
  g.ui.startGame('solo');
  const u=s.user;
  if(defense){s.p.holder=null;s.p.y=u.y+98;s.mode='match';s.skaterCount=3}
  pad.buttons[7].value=defense?0:.58;
  for(let i=0;i<64;i++){
   run(.68,...defense?[7]:[]);
   if(defense)g.skating.move(u,k.x,k.y,k.run,s.p,k.brake);else g.match.tick()
  }
  assert.equal(k.run,true);assert.equal(u.back,false);assert.equal(u.sprint,1);
  assert.ok(g.speed(u)>g.tune.sprint*.985,[scheme,side,defense,g.speed(u)]);
  assert.ok(Math.hypot(k.x,k.y)<.7,'Сохраняем точность ввода');
  for(let i=0;i<50;i++){run(.68,6,7);g.skating.move(u,k.x,k.y,k.run,null,k.brake)}
  assert.equal(u.sprint,0);assert.equal(g.speed(u),0);
  run(.1,7);g.skating.move(u,k.x,k.y,k.run,null,k.brake);assert.equal(u.sprint,0);
  pad.buttons[7].value=0
 }
 g.ui.startGame('match',false,5);s.phase='live';s.draw.done=true;
 const player=s.user;player.y=g.M-140;player.x=0;g.actions.take(s.lines[1].all[3]);
 for(let i=0;i<60;i++){run(.68,7);g.match.tick()}
 assert.ok(player.sprint>.9&&!player.back&&g.speed(player)>300);
 run(1,7);pads.pop();g.pad.poll(2000);assert.equal(v.screen,'pause');assert.ok(!k.run&&!v.padBoost);
 pads.push(pad);g.ui.resumeGame();run(.68);assert.equal(k.run,false);
 run(.68,7);assert.equal(k.run,true)
}
console.log('Проверены обе схемы и камеры, неполное отклонение, аналоговый и цифровой курок, отход назад, тормоз, отключение и возврат геймпада.');
