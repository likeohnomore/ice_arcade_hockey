// Звук арены. Все тембры создаются при запуске через Web Audio.
'use strict';
(() => {
const { hooks, state, view } = Rink;

let ctx=null,master=null,hiss=null;
const lastSound=Object.create(null);
function unlock(){
 if(view.muted)return;
 try{
  if(!ctx){
   ctx=new (window.AudioContext||window.webkitAudioContext)();
   master=ctx.createGain();master.gain.value=.67;master.connect(ctx.destination);
   hiss=ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.85),ctx.sampleRate);
   const samples=hiss.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  if(master)master.gain.setTargetAtTime(.67,ctx.currentTime,.015)
 }catch{ctx=null}
}

function quiet(){
 if(master&&ctx)master.gain.setTargetAtTime(0,ctx.currentTime,.01)
}

function envelope(node,start,seconds,level,attack=.005){
 const gain=ctx.createGain();
 gain.gain.setValueAtTime(.0001,start);
 gain.gain.exponentialRampToValueAtTime(level,start+attack);
 gain.gain.exponentialRampToValueAtTime(.0001,start+seconds);
 node.connect(gain);gain.connect(master)
}

function tone(a,b,span,level,delay=0,wave='triangle'){
 const n=ctx.createOscillator(),t=ctx.currentTime+delay;
 n.type=wave;n.frequency.setValueAtTime(a,t);n.frequency.exponentialRampToValueAtTime(b,t+span);
 envelope(n,t,span,level);n.start(t);n.stop(t+span+.01)
}

function noise(frequency,span,level,attack=.003,delay=0,resonance=.7){
 const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),t=ctx.currentTime+delay;
 s.buffer=hiss;filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=resonance;
 s.connect(filter);envelope(filter,t,span,level,attack);
 s.start(t,Math.random()*.15);s.stop(t+span+.01)
}
const wood={stick:[920,230,.055,.092],skate:[364,94,.086,.092],pickup:[440,136,.064,.057],pass:[548,142,.099,.098],shot:[429,70,.136,.154],
 block:[230,45,.15,.19],slap:[312,55,.21,.23],nudge:[90,56,.082,.061],shoulder:[130,48,.162,.148],hit:[166,34,.24,.21],wall:[132,42,.14,.12],
 boards:[114,39,.235,.22],post:[1670,1460,.32,.115],save:[238,50,.17,.126]};
hooks.sound=name=>{
 if(state.aiOnly||view.muted||!ctx||ctx.state!=='running')return;
 const t=ctx.currentTime;
 if(t-(lastSound[name]??-1)<(name==='edge'?.15:.06))return;
 lastSound[name]=t;
 if(wood[name]){
  tone(...wood[name]);
  noise(name==='save'?430:1790,.117,name==='pickup'?.052:.144);
  if(name==='slap'||name==='shot')noise(3100,.175,.1,.02);
  if(name==='post')tone(2790,2740,.4,.031);
  if(name==='boards'||name==='hit')noise(316,.32,.27);
  if(name==='shoulder')noise(470,.18,.19);
  if(name==='save')noise(760,.64,.082,.094)
 }
 switch(name){
  case 'edge':noise(3900,.16,.031,.023);break;
  case 'brake':noise(2450,.35,.17,.035);noise(5600,.17,.07);break;
  case 'swish':case 'push':noise(2700,.19,.076,.032);break;
  case 'whistle':tone(1980,2210,.175,.051);tone(2120,2190,.065,.037,.086);break;
  case 'goal':
   noise(630,1.58,.22,.21);noise(1530,1.28,.17,.24,.18);
   for(const pitch of [147,184.75,220]){
    tone(pitch,pitch*.995,.87,.084,.053,'sawtooth');
    tone(pitch,pitch*.985,.55,.06,.47,'sawtooth')
   }
 }
};

Object.assign(Rink.audio, { unlock, quiet, envelope, tone, noise });
})();
