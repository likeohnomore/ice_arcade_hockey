'use strict';
// Заданный ритм 60 Гц проверяет объём работы и совпадение тактов. Это не замер FPS телефона.
const {setup,scripts,source}=require('./mesh-lab.cjs');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
async function trial(build,n,profile){
 const parts=scripts('Led_Rev_'+build+'.html');
 // Подсчёт обращений к обозначениям клавиатуры только на стенде.
 const i=parts.findIndex(p=>p.includes('const {hint}=Rink.bind;'));
 assert.ok(i>=0);
 parts[i]=parts[i].replace('const {hint}=Rink.bind;','const hint=k=>{window.hints++;return Rink.bind.hint(k)};');
 const {g,doc,play,win,canvas}=setup('mobile','base','game',parts);
 const gl=require('./gl-trace.cjs')(doc),tape=structuredClone(source);
 Object.assign(tape.settings,{rulesetId:'simple',clubs:['aurora','wolves']});
 g.quality.set(profile);
 const {state:s,view:v,renderer:r}=g,hud=g.ui.showHUD;
 let frames=0,triangles=0,atlas=0,bytes=0,draws=0,ready=false;
 win.hints=0;
 g.ui.showHUD=()=>{
  hud();
  if(v.screen!=='play'||!s.rules)return;
  if(!ready){ready=true;Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});g.camera.updateCam(1)}
  if(s.phase!=='live'||s.tick<216)return;
  const f=v.optics;v.optics=g.camera.display();g.scene.frame(v.optics);
  gl.calls.length=0;
  try{r.prepare(v.optics)}finally{v.optics=f;g.scene.frame(f)}
  assert.equal(r.stats.path,'webgl2');
  frames++;atlas+=r.stats.atlasPixels;triangles+=r.stats.triangles;
  bytes+=r.stats.uploadBytes;draws+=r.stats.drawCalls
 };
 const {states,events,final,accepted}=JSON.parse(await play({mode:'check',scene:'crease',hz:60,tape,n,side:true,mobile:true}));
 const hash=createHash('sha256').update(JSON.stringify([states,events,final,accepted])).digest('hex');
 assert.ok(frames>0&&triangles>0);
 const m={frames,atlas,triangles,bytes,draws,hints:win.hints,canvas:[canvas.width,canvas.height],hash};
 console.log(JSON.stringify({build,n,profile,...m}));return m
}
(async()=>{
 const baseline=await trial('05.06e.1',5,'120');
 const a=await trial('05.06e.3',5,'120'),b=await trial('05.06e.3',3,'120'),c=await trial('05.06e.3',5,'60');
 assert.deepEqual({...a,hints:0},{...baseline,hints:0});
 assert.equal(a.hints,baseline.hints);
 assert.equal(a.hash,c.hash);assert.equal(a.frames,c.frames);
 assert.deepEqual(b.canvas,a.canvas);assert.ok(c.canvas[0]<a.canvas[0]&&c.atlas<a.atlas)
})().catch(err=>{console.error(err);process.exitCode=1});
