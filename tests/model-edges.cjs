'use strict';
// Предельные ракурсы на P60, в том числе с переходом между масштабами.
const {setup,scripts}=require('./mesh-lab.cjs');
const assert=require('node:assert/strict');
const runs=['d','d.1'].map(x=>{
 const {g,canvas,ctx}=setup('p60','base','game',scripts('Led_Rev_05.06'+x+'.html'));
 
 const v=g.view,s=g.state;
 v.muted=true;g.ui.startGame('match',false,5,null,{rulesetId:'nhl',clubs:['brook','wolves'],periods:3,length:2});
 s.phase='live';s.draw.done=true;
 return ({side,tilt,zoom,persp,diag,x,y,quality})=>{
  g.quality.set(quality);
  g.profiles.switchTo(side);
  Object.assign(g.profiles.current(),{mode:-1,zoom,tilt,persp,diag});
  Object.assign(s.p,{x:x*6,y:y*6});
  g.camera.updateCam(1);g.camera.render();
  return ctx.getImageData(0,0,canvas.width,canvas.height).data
 }
});
let n=0,changed=0,worst=0;
for(const side of [false,true])for(const tilt of [0,1,30,89,90])for(const persp of [0,100])for(const a of [[150,-37,32],[85,0,100],[150,35,165]]){
 const [zoom,x,y]=a,spec={side,tilt,persp,zoom,x,y,diag:24,quality:['full','120','60'][(n+tilt+(side?1:0))%3]};
 const [c,d]=runs.map(fn=>fn(spec));
 assert.equal(c.length,d.length);
 let diff=0,max=0;
 for(let i=0;i<c.length;i++)if(c[i]!==d[i]){diff++;max=Math.max(max,Math.abs(c[i]-d[i]))}
 if(diff){changed++;worst=Math.max(worst,max);console.log({...spec,diff,max})}
 n++;
}
console.log({n,changed,worst});

assert.equal(changed,0);
