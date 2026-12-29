// Звуковая сцена 06.10. Время сцены принадлежит видео, события матча — физике.
// Случайные вариации звука не расходуют последовательность симуляции.
'use strict';
(()=>{
 const {state:s,view:v,audio:A,soundData:assets}=Rink;
 const $=id=>document.getElementById(id),root=$('mixPanel'),shade=$('mixVeil'),launch=$('sound'),now=()=>performance.now();
 const pref='led.sound.v1',mx={B:100,U:100,A:100},limits={B:.50,U:.25,A:.84};
 let seed=21701;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const level=k=>mx[k]*limits[k]/100,clamp=x=>Math.max(0,Math.min(100,x));
 let local=true;
 try{
  const p=JSON.parse(Rink.storage.getItem(pref));
  for(const k of Object.keys(mx))if(Number.isInteger(p?.[k])&&p[k]>=0&&p[k]<=100)mx[k]=p[k];
  if(p?.muted===true)v.muted=true
 }catch{}
 function save(){
  try{Rink.storage.setItem(pref,JSON.stringify({...mx,muted:v.muted}));local=true}catch{local=false}
 }
 let ctx,out,fx,amb,icebus,arena,room,field,actionBus,films;
 const media={},bed={},pending=new Map(),failures=new Set();
 let sleepTimer,suspended=false,mode='',screen='',prior=null,stamp=0,slip=0,wall=0;
 let lastNav=-1e6,lastRange=-1e6,lastCue=-1e6,lastKey='',navNo=0;
 const front=()=>v.screen==='home'&&!$('home').hidden;
 const on=()=>!!ctx&&ctx.state==='running'&&!v.muted&&!suspended&&!document.hidden;
 const blocked=()=>v.muted||suspended||document.hidden||Rink.main.deviceTest;
 const keys=['B','U','A'];
 const cues={"nav0":[0.005,0.023],"nav1":[0.033,0.023],"nav2":[0.061,0.023],"nav3":[0.089,0.023],"select":[0.117,0.035],"back":[0.157,0.031],"tab":[0.193,0.027],"on":[0.225,0.03],"off":[0.26,0.032],"range":[0.297,0.018],"deny":[0.32,0.044],"club":[0.369,0.036],"kit":[0.41,0.031],"squad":[0.446,0.033],"pause":[0.484,0.039],"resume":[0.528,0.034],"save":[0.567,0.041],"start":[0.613,0.042],"cup":[0.66,0.044],"win":[0.709,1.00935417],"loss":[1.72335417,0.762875],"skate0":[2.49122917,0.544],"skate1":[3.04022917,0.533],"skate2":[3.57822917,0.566],"skate3":[4.14922917,0.483],"skate4":[4.63722917,0.883],"stick0":[5.52522917,0.457],"stick1":[5.98722917,0.56],"stick2":[6.55222917,0.495],"stick3":[7.05222917,0.49],"puck0":[7.54722917,0.59],"puck1":[8.14222917,0.61],"puck2":[8.75722917,0.567],"puck3":[9.32922917,0.577]};
 function gain(parent,init=0){
  const g=ctx.createGain();g.gain.value=init;g.connect(parent);return g
 }
 function ramp(bus,value,d=.015){
  if(!bus)return;
  const t=ctx.currentTime,p=bus.gain;p.cancelScheduledValues(t);p.setTargetAtTime(value,t,d)
 }
 function decode(id){
  if(media[id])return Promise.resolve(media[id]);
  if(pending.has(id))return pending.get(id);
  const job=(async()=>{
   try{
    const raw=atob(assets[id].data),b=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
    const decoded=await ctx.decodeAudioData(b.buffer);
    media[id]=decoded;return decoded
   }catch(e){failures.add(id);console.warn('Лёд · Не удалось открыть звук',id,e);ui();return null}
  })();
  pending.set(id,job);job.finally(()=>pending.delete(id));return job
 }
 const stable=['pads','power','menuStands','rink','stands','replay'];
 function trimFilms(keep){
  for(const k of Object.keys(media))if(!stable.includes(k)&&k!==keep)delete media[k]
 }
 function wake(){
  if(blocked())return;
  clearTimeout(sleepTimer);
  if(!ctx){
   if(!(window.AudioContext||window.webkitAudioContext))return;
   try{ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})}catch{return}
   out=gain(ctx.destination,.95);fx=gain(out,level('U'));amb=gain(out,level('B'));icebus=gain(amb);
   arena=gain(ctx.destination,level('A'));room=gain(arena);field=gain(arena);actionBus=gain(arena,1);films=gain(arena,1);
   ctx.onstatechange=()=>{if(ctx.state==='running'){priming=null;sync()}ui()};
   if(!media.pads)preparePads();
   updateMix();setTimeout(preload,15)
  }
  if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
 }
 let loading=false;
 async function preload(){
  if(!ctx||loading||blocked())return;
  loading=true;
  const queue=mode==='menu'?['power','menuStands','rink','stands']:['rink','stands','power','menuStands'];
  for(const k of queue){
   if(blocked())break;
   if(media[k]||failures.has(k))continue;
   if((k==='power'||k==='menuStands')?!mx.B:!mx.A)continue;
   if(await decode(k)){initBeds(k);updateMix();ui()}
  }
  loading=false;
 }
 // Дорожки трибун замкнуты на участках плавного перехода из 07h.
 const loops=new Map();
 function loop(id,key,parent,start,len){
  const buf=media[id];if(!buf||loops.has(key))return;
  const src=ctx.createBufferSource(),g=bed[key]=gain(parent);
  src.buffer=buf;src.loop=true;
  const lead=buf.duration-assets[id].duration>.02?.02302:0;
  src.loopStart=start+lead;src.loopEnd=Math.min(buf.duration,start+len+lead);
  src.connect(g);src.start(0,src.loopStart);loops.set(key,src)
 }
 function initBeds(id){
  if(id==='stands'){
   for(const k of ['base','watch','push','awayPush'])loop(id,k,room,...assets[id].index[k])
  }else if(id==='power'||id==='menuStands')loop(id,id==='power'?'power':'stands',amb,0,assets[id].duration)
 }
 function updateMix(){
  if(!ctx)return;
  const muted=!!blocked(),menu=mode==='menu',game=mode==='play';
  ramp(out,muted?0:.95);ramp(amb,level('B'));ramp(fx,level('U'),.012);
  ramp(arena,muted?0:level('A'));ramp(icebus,menu?.366:0,.055);
  ramp(bed.power,menu?.81:0,menu?.21:.069);ramp(bed.stands,menu?.505:0,.10);
  ramp(room,game?(s.mode==='match'?1:.27):mode==='pause'?.10:mode==='replay'?.28:0,.09);
  ramp(field,game?1:0,.018);
  if(!game){ramp(bed.base,1);for(const n of ['watch','push','awayPush'])ramp(bed[n],0)}
  else if(bed.base)ramp(bed.base,.87,.10)
 }
 function preparePads(){
  const data=atob(assets.pads.data),n=data.length/4;
  const buf=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:48000});
  for(let ch=0;ch<2;ch++){
   const dst=buf.getChannelData(ch);
   for(let j=0,i=ch*n*2;j<n;j++,i+=2){
    dst[j]=((data.charCodeAt(i)|data.charCodeAt(i+1)<<8)<<16>>16)/32768
   }
  }
  media.pads=buf
 }
 let priming=null,currentClick=null;
 function releaseClick(){
  if(!currentClick)return;
  const {amp,src}=currentClick,t=ctx.currentTime;
  amp.gain.setTargetAtTime(0,t,.0006);
  try{src.stop(t+.003)}catch{}
  currentClick=null
 }
 function clearPriming(){
  if(priming){try{priming.stop()}catch{}priming=null}
 }
 function play(key,bus,level=1,rate=1,pan=0){
  if(!ctx||ctx.state==='closed'||suspended||v.muted||!media.pads||!cues[key])return;
  // Fade a preceding click only when two distinct presses overlap.
  const short=bus===fx&&cues[key][1]<=.05;
  if(short)releaseClick();
  const src=ctx.createBufferSource();src.buffer=media.pads;
  const [offset,len]=cues[key];src.playbackRate.value=rate;
  let dest=bus;
  if(level!==1||short)dest=gain(bus,level);
  if(short)currentClick={amp:dest,src};
  if(pan&&ctx.createStereoPanner){
   const b=ctx.createStereoPanner();b.pan.value=pan;src.connect(b);b.connect(dest)
  }else src.connect(dest);
  if(ctx.state!=='running'){
   clearPriming();priming=src;
   setTimeout(()=>{if(priming===src&&ctx.state!=='running')clearPriming()},170)
  }
  src.onended=()=>{if(currentClick?.src===src)currentClick=null;if(dest!==bus)dest.disconnect();src.disconnect();if(priming===src)priming=null};
  src.start(0,offset,len)
 }

 function ice(name){
  if(!on()||!media.pads||!front()||!mx.B||mode!=='menu')return;
  const t=ctx.currentTime;
  const blades=['edge','swish','brake','push'].includes(name);
  if(blades){
   if(t<slip)return;slip=t+.55+random()*.57;
   play('skate'+(name==='brake'?4:Math.floor(random()*4)),icebus,.74,.96+random()*.09,(random()-.5)*.8)
  }else if(['pass','pickup','shot','slap','stick','post','save','boards','block','wall','hit','shoulder','goal'].includes(name)){
   if(t<wall)return;wall=t+.29;
   const a=['shot','slap','post','goal','save'].includes(name);
   play((a?'puck':'stick')+Math.floor(random()*4),icebus,a?.89:name==='pickup'?.48:.73,.94+random()*.11,(random()-.5)*.85);
   if(a){
    if(!bed.stands)return;
    const t0=bed.stands.gain,base=.505;
    t0.cancelScheduledValues(t);t0.setTargetAtTime(base*1.52,t,.175);t0.setTargetAtTime(base,t+.44,.43)
   }
  }
 }

 function cue(key,force=false){
  if(v.muted||suspended||!mx.U)return;
  if(!ctx||!media.pads)return;
  const t=now();
  if(!force){
   if(t-lastCue<55&&lastKey!=='nav'&&lastKey!=='range')return;
   if(key==='nav'&&(t-lastNav<78||t-lastCue<48))return;
   if(key==='range'&&t-lastRange<72)return;
   if(key===lastKey&&t-lastCue<65)return
  }
  lastCue=t;lastKey=key;
  if(key==='nav'){lastNav=t;navNo=(navNo+1+Math.floor(random()*3))%4}
  if(key==='range')lastRange=t;

  play(key+(key==='nav'?navNo:''),fx,1,key==='range'?.97+random()*.06:1)
 }

 const voices=new Set(),recent=new Map();
 function stopVoice(q,d=.012){
  if(!q||q.stopped)return;
  q.stopped=true;ramp(q.amp,0,d*.25);
  try{q.src.stop(ctx.currentTime+d)}catch{}
 }
 function flush(group){
  for(const q of voices)if(!group||q.group===group)stopVoice(q)
 }
 function emit(id,k,bus,level=1,delay=0,rate=1,group='ice',offset=0,length=Infinity){
  if(!on()||!mx.A||!media[id])return null;
  const src=ctx.createBufferSource(),amp=gain(bus,level),buf=src.buffer=media[id];
  const [a,d]=assets[id].index?.[k]||[0,buf.duration];
  const len=Math.min(d-offset,length,buf.duration-a-offset);
  if(len<=.002){amp.disconnect();return null}
  const when=ctx.currentTime+delay;
  src.playbackRate.value=rate;src.connect(amp);
  const q={src,amp,group,key:k,when,offset};
  voices.add(q);
  src.onended=()=>{voices.delete(q);src.disconnect();amp.disconnect()};
  if(len<d-offset-.001){amp.gain.setValueAtTime(level,when+Math.max(0,len/rate-.043));amp.gain.linearRampToValueAtTime(0,when+len/rate)}
  src.start(when,a+offset,len);
  return q
 }
 // No deferred playback of old game events if loading took too long.
 function sound(id,k,g=1,delay=0,group='arena',rate=1){
  if(!mx.A||blocked()||!ctx)return;
  const bus=group==='ice'?field:actionBus;
  if(media[id])return emit(id,k,bus,g,delay,rate,group);
  if(failures.has(id)||group==='ice')return;
  const stamp=ctx.currentTime,epoch=round;
  decode(id).then(buf=>{
   if(buf&&id==='stands'&&!bed.base){initBeds(id);updateMix()}
   const wait=delay-(ctx.currentTime-stamp);
   if(buf&&epoch===round&&on()&&mode==='play'&&wait>-.16)emit(id,k,bus,g,Math.max(0,wait),rate,group)
  })
 }
 const rink=(k,g,d,group,rate)=>sound('rink',k,g,d,group,rate);
 const hall=(k,g=1,d=0)=>sound('stands',k,g,d);
 let matchId,round=0,lastPressure=-1,pressure=0,boost=0,team=0,wasLive=false,duck=0;
 let nextDrum=0,stroke=0,phrase=0,limit=0,hold=0,step=0,lastSignal=null;
 const host=()=>s.uniform?.host??0;
 function reset(){
  round++;flush();recent.clear();matchId=s.events;lastSignal=null;
  lastPressure=-1;pressure=boost=duck=0;wasLive=false;nextDrum=hold=step=phrase=stroke=limit=0
 }
 const hands=[3,0,4,1,5,2,4,0,1,5,3,2],ticks=[.006,-.012,.013,-.009,.008,.003,-.012,.017,-.008,.005,-.011,.009];
 const shapes=[[[0,0],[1,-3.3],[2,-1.7]],[[0,0],[2,-2.5]],[[0,0],[2,-1.6],[3,-4.4]],[[0,0],[1,-3.8],[2,-1.3],[3,-4.2]]];
 function party(win){
  const roll=[[1.53,-3.15],[1.724,-4.75],[1.916,-4.1],[2.095,-3],[2.27,-3.7],[2.441,-2.35],[2.804,-2]];
  const big=[[1.16,-3.3],[1.365,-5.7],[1.57,-4.4],[1.77,-3.1],[1.965,-4.9],[2.16,-2.35],[2.554,-2.1],[3.36,-3.54],[3.58,-5.26],[3.792,-3.77],[4,-3.64],[4.202,-5.2],[4.404,-2.7],[4.805,-2.1]];
  (win?big:roll).forEach(([t,db],i)=>rink('dr'+[0,3,2,4,1,5,0,2,1,3,0,4,5,2][i],10**(db/20),t,'party'))
 }
 function crowd(t){
  if(t-lastPressure<.047)return;
  const dt=lastPressure<0?.05:Math.min(.15,t-lastPressure);lastPressure=t;
  const puck=s.p,live=s.phase==='live'&&s.mode==='match';
  const owner=puck.holder??puck.last;
  if(live&&!wasLive){hold=t+.63;phrase=stroke=0;nextDrum=hold;limit=3}
  wasLive=live;
  if(live&&owner&&team!==owner.t){
   team=owner.t;hold=t+.56;stroke=0;nextDrum=Math.max(nextDrum,hold);pressure*=.54
  }
  const away=team!==host(),distance=Math.hypot(puck.x,puck.y-Rink.opp(team));
  const depth=1-clamp(distance/8.4)*.01;
  const context=(s.ot?.13:s.time<60?.08:0)+(s.rules?.stage==='cup'?.04:0);
  const close=distance<310&&Math.abs(puck.x)<119;
  const target=live&&owner?Math.min(1,.05+depth*depth*.76+(close?.19:0)+(puck.shot?.26:0)+(puck.rebound>0?.14:0)+context):0;
  pressure+=(target-pressure)*(1-Math.exp(-dt/(target>pressure?.27:.64)));
  const h=Math.min(1,Math.max(pressure,boost));boost=Math.max(0,boost-dt*.84);
  const quiet=t<duck;
  ramp(bed.base,(1-.40*h)*(quiet?.53:1),.16);
  ramp(bed.watch,(.17+.65*h)*(away?.81:1)*(quiet?.27:1),.18);
  const lift=live&&!quiet?(.045+h**1.07*.977)*(1+context):0;
  ramp(bed.push,away?0:lift,.23);ramp(bed.awayPush,away?lift:0,.23);
  if(!live||quiet||t<hold||t+.055<nextDrum||s.draw?.practice||s.lesson||s.ruleDrill)return;
  if(!stroke){
   if(!owner||h<.12){nextDrum=t+.23;return}
   if(!limit){limit=3;nextDrum=t+1.63;return}
   phrase++;limit--;step=Math.max(t,nextDrum)
  }
  const group=shapes[(away?[1,2,0,1]:[0,0,3,0])[phrase%4]];
  const [sub,db]=group[stroke]||group[0],j=(phrase*3+stroke)%12;
  const beat=(away?1.96:1.93)-h*.064;
  const vol=Math.min(-.55,(away?-6.65:-5.72)+Math.min(5.9,h*6.52)+ticks[j]*28)+db;
  rink('dr'+hands[j],10**(vol/20),Math.max(0,nextDrum-t),'beat');
  if(++stroke>=group.length){stroke=0;nextDrum=step+beat}
  else nextDrum=step+beat*group[stroke][0]/8+ticks[(j+1)%12]
 }

 const contact={stick:'poke',skate:'block',block:'block',wall:'wall',glass:'glass',boards:'boards',nudge:'nudge',shoulder:'hit',hit:'hit',shot:'shot',slap:'slap',glove:'glove',save:'pad',post:'post',bar:'bar',drop:'drop'};
 function eventOnIce(k){
  if(s.aiOnly){if(v.screen==='home')ice(k);return}
  if(!on()||!mx.A||v.screen!=='play'||Rink.replay.active||Rink.broadcast.active)return;
  if(matchId!==s.events)reset();
  if(mode!=='play')sync();
  const t=ctx.currentTime;
  if(k==='whistle'&&s.phase==='end')k='final';
  if(k==='whistle'&&s.phase==='whistle'&&s.rules?.last?.reason==='period')k='end';
  if(k==='goal'||k==='final'||k==='end'||k==='whistle'){
   const signal=k+'/'+s.tick+'/'+(s.rules?.sequence||0);
   if(signal===lastSignal)return;
   lastSignal=signal;stroke=0;hold=t+1;flush('beat');boost=0;
   if(k==='goal'){
    const home=s.goalTeam===host();
    duck=t+2.9;rink('net',.86);
    if(home){hall('goalH',.916);hall('goalLift',.92,.208);party(false)}
    else{hall('goalA');hall('groanA',1,.016)}
    rink(home?'home':'away',1,.535,'horn')
   }else if(k==='whistle'){
    duck=t+.65;rink('whistle',.88)
   }else{
    duck=t+2.88;rink(k,.89,0,'horn');hall(k==='final'?'victory':'period',.9);
    if(k==='final'&&s.score[host()]>s.score[1-host()])party(true)
   }
   return
  }
  const gap=k==='edge'?.25:k==='pickup'?.13:k==='wall'||k==='boards'?.105:.055;
  if(t-(recent.get(k)??-1)<gap)return;recent.set(k,t);
  if(k==='start'){rink('start',1);return}
  if(k==='pass'||k==='pickup'||k==='edge'||k==='swish'||k==='brake'||k==='push'){
   const blade=!['pass','pickup'].includes(k);
   const id=blade?'skate'+(k==='brake'?4:Math.floor(random()*4)):(k==='pass'?'puck':'stick')+Math.floor(random()*4);
   play(id,field,({edge:.37,push:.65,brake:.86,swish:.47,pass:.84,pickup:.43})[k],.96+random()*.08);
   return
  }
  if(!contact[k])return;
  if(k==='shot'||k==='slap'){
   boost=Math.max(.67,pressure+.17);hold=t+.37;
   if(!media.replay&&!pending.has('replay')&&!failures.has('replay')&&Rink.tape.enabled)decode('replay')
  }
  const away=(s.p.last?.t??team)!==host();
  if(k==='post'||k==='bar'||k==='glove'){
   if(t-(recent.get('answer')??-5)>.62){
    hall(away?'phew':k==='glove'?'sigh':'groan',.85,.075);recent.set('answer',t)
   }
   hold=t+.63;boost=.55
  }else if(k==='save'){hall('chance',away?.71:.88,.04);boost=.88;hold=t+.15}
  if(k==='drop'){flush('party');flush('horn');flush('arena');duck=0}
  const volume=({hit:.93,nudge:.63,boards:.94,drop:.76,block:.82,stick:.78,shoulder:.77})[k]??.92;
  rink(contact[k],volume,0,'ice',.975+random()*.05)
 }
 let film=null,filmId='',lastMovie=null,replayAt=null;
 function clearFilm(){
  stopVoice(film,.025);film=null;filmId='';lastMovie=null;replayAt=null
 }
 function scene(k,t,paused){
  if(!on()||!mx.A)return;
  if(!media[k]){
   if(!pending.has(k)&&!failures.has(k))decode(k).then(()=>trimFilms(filmId));
   filmId=k;return
  }
  if(k!==filmId||paused){stopVoice(film);film=null;filmId=k}
  if(paused)return;
  if(film){
   const drift=film.offset+ctx.currentTime-film.when-t;
   if(Math.abs(drift)<.19)return;
   stopVoice(film)
  }
  if(t<assets[k].duration-.024)film=emit(k,k,films,1,0,1,'film',t)
 }
 function movie(a){
  const k=a.fest?a.fest.final?'cup':a.fest.dance===9?'semi':'win':a.entry?a.entry.final?'final':'entrance':
   a.kind==='stats'?'stats':({6:'short',9:'middle',14:'long',24:'show'})[a.duration];
  if(a!==lastMovie){clearFilm();lastMovie=a;trimFilms(k)}
  scene(k,a.elapsed+(k==='cup'&&!a.fest.dance?24:0),a.paused)
 }
 // The real replay may be paused, scrubbed or switch angles. Use only its two wipes
 // and the on-ice crossing. Never trigger the scoring routine or replay a horn.
 function replay(r){
  if(!on()||!mx.A)return;
  if(!media.replay&&!failures.has('replay'))decode('replay');
  if(r.transitioning){
   if(!replayAt?.wipe&&media.replay){
    const exit=r.exiting;
    emit('replay',exit?'exit':'intro',films,.88,0,1,'wipe',exit?5.54:0,exit?.46:.64);
    replayAt={wipe:true}
   }
   return
  }
  if(!r.active)return;
  const left=r.seconds;
  if(!r.paused&&replayAt?.angle===r.angle&&replayAt.left>0&&left<=0&&replayAt.left<.15){
   rink('net',.39,0,'iceReplay',.75);hall('chance',.46)
  }
  replayAt={angle:r.angle,left}
 }
 function sync(){
  const sc=v.screen,b=Rink.broadcast,r=Rink.replay;
  if(!b||!r)return;
  if(matchId!==s.events)reset();
  const next=b.active?'film':r.active||r.transitioning?'replay':sc==='play'?'play':
   (s.aiOnly||['home','end','cup','drills'].includes(sc))?'menu':'pause';
  if(next!==mode||sc!==screen){
   const old=mode;screen=sc;mode=next;
   if(old==='film'||old==='replay'){clearFilm();flush('wipe');flush('iceReplay');trimFilms('')}
   if(next==='pause'||next==='menu'||next==='film'){
    // Дать финальной сирене дозвучать, в том числе при сокращённых остановках.
    for(const q of voices){
     const outro=old==='play'&&sc==='end'&&s.phase==='end'&&['horn','arena','party'].includes(q.group);
     if(!outro&&!(next==='film'&&old==='play'&&q.group==='horn'))stopVoice(q)
    }
    round++;wasLive=false
   }
   if(old==='film'&&next==='play')flush('horn');
   if(next==='replay'){flush('ice');flush('beat');wasLive=false}
   if(next==='play'&&old!=='play'){recent.clear();lastPressure=-1;wasLive=false}
   if(!root.hidden&&sc!=='home'&&sc!=='pause')panel(false,false);
   updateMix();
   if(ctx&&!blocked())preload()
  }
  if(!on()||!mx.A)return;
  if(mode==='play')crowd(ctx.currentTime);
  else if(mode==='film')movie(b.current);
  else if(mode==='replay')replay(r)
 }
 // Controls integrated with the game's Settings and Pause menus.
 function ui(){
  const enabled=!v.muted;
  $('soundLabel').textContent=enabled?'Звук':'Звук выкл.';
  launch.setAttribute('aria-label',enabled?'Настройки звука':'Настройки звука, звук выключен');
  $('mxAudio').setAttribute('aria-pressed',String(enabled));
  $('mxAudio').setAttribute('aria-label',enabled?'Выключить звук':'Включить звук');
  const caption=$('mxAudio').querySelector('span');
  if(caption)caption.textContent=enabled?'Звук вкл.':'Включить';
  root.classList.toggle('music',!!(enabled&&on()&&mx.B&&media.power&&mode==='menu'));
  for(const k of keys){
   const e=$('mx'+k),value=mx[k]+'%';e.value=mx[k];e.style.setProperty('--v',value);
   e.setAttribute('aria-valuetext',value);$('mx'+k+'V').textContent=value
  }
  $('mxInfo').textContent=!local?'Настройки действуют до закрытия страницы':
   !window.AudioContext&&!window.webkitAudioContext?'Браузер не поддерживает звук':
   failures.size?'Часть звуков недоступна':!enabled?'Все звуки выключены':
   !mx.A&&!mx.B&&!mx.U?'Все шкалы на нуле':v.connected?'↑ ↓  Выбор    ·    ← →  Громкость':''
 }
 root.hidden=shade.hidden=true;
 let underlying=null;
 function panel(open,focus=true){
  if(open===!root.hidden)return;
  root.hidden=shade.hidden=!open;
  if(open){
   prior=document.activeElement;underlying=v.screen==='pause'?$('shade'):$('home');
   underlying.inert=true;ui();$('mxB').focus({preventScroll:true})
  }else{
   if(underlying)underlying.inert=false;
   underlying=null;
   if(focus)(prior?.offsetHeight?prior:launch).focus({preventScroll:true});
   prior=null
  }
 }
 function snapshot(el){
  const name=el.textContent.replace(/\s+/g,' ').trim(),sc=v.screen,id=el.id;
  const is=q=>el.matches(q);
  if(is('.saveMatch'))return name.startsWith('Обновить')&&!el.dataset.ask?'select':'save';
  if(sc==='cup'&&/^Сохранить заявку/.test(el.dataset.original||name))return 'save';
  if(sc==='cup'&&/^(Начать Кубок|Заменить Кубок)/.test(el.dataset.original||name))return 'cup';
  if(is('.benchBtn,.squadEntry,.cardsBtn,.lineSlot,.linePick'))return 'squad';
  if(is('.exitC'))return el.dataset.confirm?'back':'select';
  if(is('.backC,.backA,#playBackC,#camClose,#camDone,.cupExit')||/^(Назад|Отмена|Закрыть|Вернуться|В главное меню|К сетке|К тренировкам)/i.test(name))return 'back';
  if(is('.clubA,#flipA')||/Пред\. клуб|След\. клуб/.test(name))return 'club';
  if(is('#styleA')||/^(Вид со спины|Вид спереди|Обе формы|Сравнить соперников)/.test(name))return 'kit';
  if(is('#clubs,#benchB')||/^(Звено |Заменить игрока|Составы)/.test(name))return 'squad';
  if(is('[data-front],[data-tab],.lineTab,.targetClub,#help')||el.closest('.tabsA,.stagesE,#bindTabs'))return 'tab';
  if(is('summary'))return el.parentElement.open?'off':'on';
  if(is('[aria-disabled=true]')||/Недоступно|Недоступен|Занято/.test(name))return 'deny';
  if(id==='pause')return 'pause';
  if(is('.resumeMatch,#resumeQuick,.loadMatch')||/^Продолжить( матч)?[›\s]*$/.test(name))return 'resume';
  if(id==='play')return Rink.rulePanel.selected.rulesetId==='simple'?'start':'select';
  if(id==='playFive'||/^(Играть [35]×[35]|3×3 · упрощённые|Реванш)/.test(name))return 'start';
  if(id==='sound'||/^Звук (выключен|включён)/.test(name))return 'sound';
  if(is('.replayEntry')&&Rink.broadcast.mode==='arcade')return 'deny';
  if(is('.replayEntry,.airDance,.airLights,.limitB,.autoB,.injuryToggle'))return name.includes('Выкл')?'on':'off';
  if(is('[role=switch]'))return el.getAttribute('aria-checked')==='true'?'off':'on';
  if(!is('#normal,#rookie,#pro')&&el.hasAttribute('aria-pressed'))return el.getAttribute('aria-pressed')==='true'?'off':'on';
  if(/выкл[.ю]|вкл[.ю]|включен|отключен/i.test(name)&&name.length<80)return /выкл[.ю]|отключен/i.test(name)?'on':'off';
  return sc==='play'?'':'select'
 }
 // A press only plays feedback. Navigation and game commands still belong to
 // the original click / keyboard / gamepad handlers and can be cancelled.
 let held=null,keyboard=null,action=null;
 const hit=e=>e.target?.closest?.('button,summary');
 const usable=el=>!!el&&!el.disabled&&!el.closest('[inert],[hidden],#pad')&&!Rink.replay.active&&!Rink.broadcast.active&&!(v.screen==='bindings'&&(Rink.bind.editing||Rink.bind.testing));

 function startFeedback(el){
  if(!usable(el)||v.muted||!mx.U)return '';
  const key=root.contains(el)?(el.id==='mxFold'?'back':''):el===launch?'select':snapshot(el);
  if(!key||key==='save'||key==='sound')return '';
  cue(key,true);return key
 }
 function down(e){
  stamp=0;
  if(e.button!==0||e.isPrimary===false)return;
  held=keyboard=null;
  const el=hit(e);
  if(!el?.matches('#mxAudio'))wake();
  if(!usable(el))return;
  // Wait only on touch lists where the initial contact can become a scroll.
  const list=e.pointerType==='touch'&&el.closest('#poolA,.bodyC,.mxWrap,.boardE');
  const scrolling=list&&list.scrollHeight-list.clientHeight>2;
  held={el,id:e.pointerId,x:e.clientX,y:e.clientY,up:0,key:scrolling?'':startFeedback(el),scrolling}
 }
 function release(e){
  if(!held||held.id!==e.pointerId)return;
  const h=held;
  if(e.type==='pointercancel'||h.scrolling&&Math.hypot(e.clientX-h.x,e.clientY-h.y)>10){
   held=null;return
  }
  if(ctx&&ctx.state!=='running')wake();
  h.up=now();
  if(h.scrolling&&h.el===hit(e))h.key=startFeedback(h.el)
 }
 function beginKey(e){
  if(e.repeat||!['Enter','NumpadEnter','Space'].includes(e.code))return;
  const el=hit(e);
  if(!usable(el)||el.closest('#hud')||v.screen==='play')return;
  held=null;
  keyboard={el,key:startFeedback(el),code:e.code,up:0}
 }
 function click(e){
  const el=hit(e);
  if(!usable(el)||action)return;
  const pointer=e.detail>0||!!e.pointerType;
  const downEvent=pointer?held:keyboard;
  const matched=downEvent?.el===el&&(!downEvent.up||now()-downEvent.up<800);
  if(pointer)held=null;else keyboard=null;
  if(el.id!=='mxAudio')wake();
  let key=matched?downEvent.key:'';
  if(!key)key=startFeedback(el);
  action={e,el,key};setTimeout(()=>{if(action?.e===e)action=null},0);
 }
 function complete(e){
  if(!action||action.e!==e)return;
  sync();action=null
 }
 function event(key){
  sync();
  if(!action?.key||key==='save'||key==='deny'||key==='win'||key==='loss')cue(key,true)
 }
 function transition(key){
  // Handle keys, controllers and script activation before constructing the next screen.
  if(!action?.key)cue(key,true)
 }

 function focusable(){return [...root.querySelectorAll('button,input')].filter(e=>e.offsetHeight&&!e.disabled)}
 function aim(delta){
  const els=focusable();if(!els.length)return;
  const i=els.indexOf(document.activeElement);
  els[(i+els.length+delta)%els.length].focus({preventScroll:true});
  document.activeElement.scrollIntoView({block:'nearest'});cue('nav')
 }
 function control(dx,dy){
  const el=document.activeElement;
  if(dx&&el?.type==='range'&&root.contains(el)){
   el.value=clamp(+el.value+dx*5);el.dispatchEvent(new Event('input',{bubbles:true}));return
  }
  if(dy){

   const group=el?.closest('#mxFaders,.mxHead');
   if(group){
    const a=el.getBoundingClientRect(),x=a.left+a.width/2;
    let dist=1e6,best;
    for(const c of focusable()){
     const b=c.getBoundingClientRect(),d=(b.top+b.height/2-a.top-a.height/2)*dy;
     if(d<15)continue;
     const score=d+Math.abs(x-b.left-b.width/2)*.28;if(score<dist){dist=score;best=c}
    }
    if(best){best.focus({preventScroll:true});best.scrollIntoView({block:'nearest'});cue('nav');return}
   }
  }
  aim(dx||dy)
 }
 let padDir='',due=0;
 function pad(b,press,x,y,t){
  if(root.hidden&&v.screen==='play')return false;
  if(!on()&&!v.muted&&document.activeElement?.id!=='mxAudio'&&b.some((_,i)=>press(i)))wake();

  if(root.hidden||shade.hidden&&!root.contains(document.activeElement))return false;

  if(press(1)||press(9)){panel(false);cue('back');return true}
  if(press(0)){if(root.contains(document.activeElement))document.activeElement.click();return true}
  let dx=+b[15]-b[14]||Math.sign(x)*Number(Math.abs(x)>.56);
  let dy=+b[13]-b[12]||Math.sign(y)*Number(Math.abs(y)>.56);
  if(dx&&dy)dy=0;
  const dir=dx||dy*2;
  if(dir&&(padDir!==dir||t>due)){due=t+(padDir===dir?165:382);control(dx,dy)}
  padDir=dir;return true
 }
 function key(e){
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const code=e.code;
  if(!e.repeat&&e.target?.id!=='mxAudio'&&!['ShiftLeft','ShiftRight'].includes(code))wake();
  beginKey(e);

  if(!root.hidden){
   if(code==='Tab')stamp=now();
   e.stopImmediatePropagation();

   if(code==='Escape'){e.preventDefault();panel(false);cue('back');return}
   if(code==='Tab'){e.preventDefault();aim(e.shiftKey?-1:1);return}
   if(code.startsWith('Arrow')){
    e.preventDefault();control(code==='ArrowLeft'?-1:code==='ArrowRight'?1:0,code==='ArrowUp'?-1:code==='ArrowDown'?1:0)
   }
   return
  }
  if(!['play','bindings'].includes(v.screen)){
   if(code.startsWith('Arrow')||code==='Tab')stamp=now();
   if(code==='Escape'&&!e.repeat){
    if(v.screen!=='pause'&&(!front()||!$('settingsA').hidden)&&!Rink.broadcast.active&&!Rink.replay.active)cue('back')
   }
  }
 }

 function sleep(){
  clearTimeout(sleepTimer);
  if(!ctx)return;
  sleepTimer=setTimeout(()=>{
   if(blocked()&&ctx.state==='running')ctx.suspend().catch(()=>{})
  },110)
 }
 function mute(){
  if(v.muted){sleep();releaseClick();clearPriming();flush();clearFilm();round++}
  else {wake();if(!action?.key)cue('on',true);preload()}
  updateMix();save();ui()
 }
 function hide(){suspended=true;sleep();held=keyboard=action=null;clearPriming();flush();clearFilm();round++;updateMix()}
 function show(){if(!document.hidden){suspended=false;if(ctx&&!v.muted){wake();preload()}updateMix();ui()}}
 for(const k of keys)$('mx'+k).oninput=e=>{
  mx[k]=clamp(+e.target.value);
  if(k==='U'&&!mx.U){releaseClick();clearPriming()}
  if(k==='A'&&!mx.A){flush();clearFilm();round++}
  if(!v.muted){wake();preload()}
  if(ctx)ramp(k==='U'?fx:k==='B'?amb:arena,blocked()&&k==='A'?0:level(k),.012);
  if(k==='U')cue('range');
  ui();save()
 };
 $('mxAudio').onclick=()=>Rink.ui.toggleSound();
 launch.onclick=()=>panel(true);
 $('mxFold').onclick=shade.onclick=()=>{panel(false);if(!action?.key)cue('back')};
 window.addEventListener('keydown',key,true);
 window.addEventListener('keyup',e=>{if(keyboard?.code===e.code)keyboard.up=now()},true);
 window.addEventListener('pointerdown',down,true);
 window.addEventListener('pointerup',release,true);
 window.addEventListener('pointercancel',release,true);
 window.addEventListener('click',click,true);
 window.addEventListener('click',complete);
 document.addEventListener('focusin',()=>{if(stamp>0&&now()-stamp<80){stamp=0;cue('nav')}},true);
 document.addEventListener('input',e=>{if(!root.contains(e.target)&&e.target.type==='range'&&v.screen!=='play')cue('range')},true);

 window.addEventListener('blur',hide);window.addEventListener('focus',show);
 window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);
 document.addEventListener('visibilitychange',()=>document.hidden?hide():show());

 if(window.AudioBuffer)preparePads();
 Object.assign(A,{unlock:wake,quiet:()=>{flush('ice');ramp(field,0)},sync,mute,pad,event,transition,
  ice,open:()=>panel(true),nav:()=>cue('nav'),back:()=>{if(v.screen!=='pause')cue('back')}});
 Rink.hooks.sound=eventOnIce;ui();
})();
