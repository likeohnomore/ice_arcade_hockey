'use strict';
// G1–G7. Работаем с тем же игровым состоянием и теми же постановками, что и в лаборатории.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
vm.runInThisContext(read('tools/goalie-scenes.js'),{filename:'tools/goalie-scenes.js'});
let count=0;
for(const n of [3,5])for(const team of [0,1])for(const side of [-1,1]){
 const setup=(id,v)=>goalieScene(Rink,id,v,n,team,side);
 let open;
 for(let id=1;id<=7;id++)for(const v of [0,1]){
  const sim=setup(id,v),{g,Z,p,events}=sim;
  const states=new Set();
  while(!sim.done){
   sim.advance();
   const k=sim.frame;states.add(g.choice);
   assert.ok(k<=244&&[g.x,g.y,g.tx,g.ty,g.body,g.eye,p.x,p.y,p.vx,p.vy].every(Number.isFinite));
   assert.ok(Math.abs(g.x)<=Rink.N-4+.001&&Z(g)>=6.999&&Z(g)<=30.001);
   if(id===1&&v&&k===119)assert.ok(g.drop<.01&&Math.abs(g.vy)<1&&Z(g)>24);
   if(id===2&&k===55)assert.equal(g.vision,v?'screen':'clear');
   if(id===3&&k===55){
    assert.ok(g.tx*side>0&&g.x*side>0);
    if(!v){assert.equal(g.choice,'pass');open=Z(g)}
    else{assert.equal(g.transfer,null);assert.ok(Z(g)>open+6)}
   }
   if(id===4&&k>=56&&k<=114)assert.ok(g.tx*side>10);
   if(id===4&&k===181)assert.equal(Math.sign(g.tx*side),v?1:-1);
   if(id===6&&k===25&&!v)assert.ok(g.drop>.9);
   if(id===6&&k===65&&v)assert.ok(g.drop<.2);
  }
  if(id===1)assert.equal(events[0].at,v?132:73);
  if(id===5){
   assert.equal(states.has('poke'),!!v);
   if(v)assert.ok(events.some(e=>e.label==='Выбил клюшкой'))
  }
  if(id===6){
   assert.ok(events.some(e=>e.label==='Добивание'));
   if(!v)assert.ok(states.has('second'))
  }
  if(id===7){
   assert.equal(events[1].label.startsWith(v?'Вынос':'Первый пас'),true);
   assert.equal(events[1].at,v?82:45)
  }
  count++
 }
 // Меняем скрытое намерение. При непрозрачном заслоне меняем и скорость
 // шайбы, не трогая доступную вратарю геометрию. Сравниваем следующий шаг.
 function hidden(screen,sign){
  const sim=setup(screen?2:3,+screen),{g,p}=sim;
  while(sim.frame<55)sim.advance();
  p.target=sim.s.lines[sign>0?0:1].all[1];
  p.holder.intent={x:sign*160,y:80};
  p.route={tipX:sign*80,tipY:78};Rink.keys.queuedAim={x:sign,y:0};
  if(screen)p.vx=sign*520;
  g.read=0;Rink.goalies.guard(g);
  return [g.tx,g.ty,g.x,g.y,g.vx,g.vy,g.choice,g.head]
 }
 for(const screened of [false,true])assert.deepEqual(hidden(screened,1),hidden(screened,-1));
 // По тому же лучу заслон может поставить и свой игрок.
 const {s,g,p}=setup(2,1);
 const a=s.lines[1-team].all[1],b=s.lines[team].all[0];
 for(const k of ['x','y'])[a[k],b[k]]=[b[k],a[k]];
 assert.equal(Rink.goaliePlay.ray(g,p,0),false);
 b.down=1;assert.equal(Rink.goaliePlay.ray(g,p,0),true)
}
assert.equal(count,112);
console.log(count,'эпизодов вратарей, оба цвета, оба фланга, 3×3 и 5×5');
