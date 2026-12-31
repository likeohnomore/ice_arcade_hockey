'use strict';
// Геометрия проекции при добиваниях и дальних бросках. Восстанавливаем
// каждый такт из записи и сравниваем углы при обратной перемотке.
const assert=require('node:assert/strict');
const {setup,scripts}=require('./mesh-lab.cjs');
const {g}=setup('pc','base','game',scripts('Led_Rev_07.03a.5.html'));
const {state:s,view:v,geo:{FT}}=g;
v.muted=true;g.ui.setLevel('normal',false);g.squad.setAuto(true);
g.ui.startGame('match',false,5,null,{rulesetId:'standard',periods:3,length:1,clubs:['aurora','wolves']});
let goals=0,returns=0,count=0;
for(let i=0;i<32000&&v.screen==='play';i++){
 g.match.tick();
 if(!(i%4))g.camera.updateCam(1/30);
 if(s.phase==='goal'&&s.stageTime<=.085&&g.replay.open()){
  const r=g.replay,c=g.tape.clip,tick=s.tick;
  goals++;
  g.camera.replayFrame=()=>{};
  for(let i=0;i<16&&r.transitioning;i++)r.frame(.08,true);
  r.change(2);assert.equal(r.angle,'eye');
  for(const [w,h,touch] of [[1280,720,false],[375,690,true]]){
   v.w=w;v.h=h;v.touch=touch;
   const frames=new Map();
   let wasOverhead=false;
   g.camera.replayFrame=(f,q)=>{
    const dx=q.p.x/FT-f.worldX,dy=q.p.y/FT-f.worldY,z=q.p.z/FT;
    const h=dx*f.sinY+dy*f.cosY,dist=(h*f.Z+z*f.Y)*f.invD,scale=f.k/(1-dist);
    const x=(f.cx+(dx*f.cosY-dy*f.sinY)*scale)/f.W,y=(f.cy+(h*f.Y-z*f.Z)*scale)/f.H;
    assert.ok(dist<.8&&x>.01&&x<.99&&y>.09&&y<.73,JSON.stringify({goals,w,t:q.tick-c.tick,x,y}));
    assert.equal(q.keepers.includes(q.goalie),!f.mask);
    const item=[f.mask,f.sinY,f.cosY,f.k,f.worldX,f.worldY,x,y];
    if(frames.has(q.tick))assert.deepEqual(item,frames.get(q.tick));
    else{
     count++;frames.set(q.tick,item);
     if(wasOverhead&&f.mask)returns++;
     wasOverhead=!f.mask
    }
   };
   for(let t=c.start;t<=c.end;t++){r.jump(t);r.frame(0,true)}
   for(let t=c.end;t>=c.start;t-=3){r.jump(t);r.frame(0,true)}
   assert.equal(frames.get(c.tick)[0],false);
   assert.equal(s.tick,tick)
  }
  r.finish();for(let i=0;i<20&&r.active;i++)r.frame(.08,true)
 }
 if(!g.replay.active&&g.replay.transitioning)g.replay.reveal(.08);
 if(s.phase==='end'||goals>=4)break
}
assert.equal(goals,4);assert.ok(returns>0);
console.log({goals,returns,count});

