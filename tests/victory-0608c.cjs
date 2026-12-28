'use strict';
// Предпросмотр без записи турнира. Телефон, переключение эпизодов и вся траектория колонны.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:process.env.CHROME_CHANNEL||'chrome'});
 const url=pathToFileURL(path.resolve(__dirname,'../Led_Rev_06.08c.html')).href;
 try{
  const errors=[];
  for(const [w,h]of [[320,568],[740,360],[1366,768]]){
   const touch=w<1000,p=await browser.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{
    window.requestAnimationFrame=f=>window.frame=f;
    window.check=(ok,what)=>{if(!ok)throw Error(what)};
   });
   await p.goto(url+'#champions');
   await p.evaluate(()=>{
    const g=Rink,air=g.broadcast,v=g.view;
    check(air.kind==='victory'&&air.canJump&&air.duration===48.5,'direct link');
    air.frame(11);check(g.renderer.stats.models===5,'dancers');
    const box=id=>v.$(id).getBoundingClientRect();
    const a=box('airAward'),b=box('airSkip'),c=document.querySelector('.airFoot').getBoundingClientRect();
    const apart=(a,b)=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top;
    check(apart(a,b)&&apart(a,c)&&apart(b,c)&&[a,b,c].every(r=>r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight),'overlapping controls');
   });
   if(touch)await p.tap('#airAward');else await p.keyboard.press('n');
   await p.evaluate(()=>{
    const a=Rink.broadcast;
    a.frame(1.7);check(!a.canJump&&Rink.view.$('airLabel').textContent==='ВРУЧЕНИЕ','jump');
    a.suspend();a.frame(8);check(Rink.view.$('airLabel').textContent==='ВРУЧЕНИЕ','suspend');a.skip();
   });
   if(touch)await p.tap('#airSkip');else await p.keyboard.press('Space');
   await p.evaluate(()=>{
    const g=Rink,air=g.broadcast,v=g.view;
    check(!air.active&&v.screen==='home','skip');
    const old=g.camera.replayFrame;g.camera.replayFrame=(f,c)=>{window.seen={f,c};old(f,c)};
    for(const side of [false,true])for(const mode of [0,1,2,3]){
     g.profiles.switchTo(side);g.profiles.preset(mode);g.quality.set(mode%2?'60':'120');
     const prefs=JSON.stringify(g.profiles.current());
     air.setLights(!!(mode%2));
     check(air.celebrate()&&air.canJump,'preview');
     air.frame(25.8);
     const {c,f}=seen,{squad,official,award}=f.fest,cap=squad[0];
     check(f.award&&f.sideCam===side&&!!f.fade===!!(mode%2),'camera or lights');
     check(c.men.length===6&&c.keepers.length===1&&official.carry&&!cap.carry&&cap.award===official.award,'handover');
     check(squad.every(m=>!g.state.men.includes(m)&&m.replayKit&&m.arrival===1),'cast');
     air.frame(.6);check(cap.carry&&!official.carry&&award.z<55,'transfer');
     air.frame(2.2);check(award.z>78&&award.lift===1&&g.renderer.stats.models>=2,'lift');
     air.frame(7);check(!c.men.includes(official)&&v.$('airLabel').textContent==='КРУГ ПОЧЁТА','lap');
     air.frame(11.9);check(c.men.length===5&&g.renderer.stats.models===6&&v.$('airLabel').textContent==='ЧЕМПИОНЫ','group');
     air.frame(1.1);check(!air.active&&v.screen==='home'&&JSON.stringify(g.profiles.current())===prefs,'natural end');
     if(mode||innerWidth<1000)continue;
     // На всём пути модели остаются на льду, обходят ворота и не слипаются.
     const {FT}=g.geo;let minY=200,maxY=0;
     for(let i=0;i<1470;i++){
      g.cupVictory.set(f,i/60);
      for(const m of squad){
       const x=m.x/FT,y=m.y/FT;
       check(Math.abs(x)<40&&y>16&&y<184&&Number.isFinite(m.face),'boundaries');
       for(const n of squad.slice(m.slot+1))
        check(Math.hypot(m.x-n.x,m.y-n.y)>3.4*FT,'collision at '+[i,m.slot,n.slot]);
       minY=Math.min(minY,y);maxY=Math.max(maxY,y)
      }
     }
     check(minY<23&&maxY>177,'partial lap')
    }
    check(!g.storage.getItem('led.cup.0502'),'preview wrote a cup');
    for(const n of [4,8,16,32]){
     air.celebrate(n);check(!air.canJump&&air.duration===(n===4?9:6),'round');
     air.frame(2);check(!seen.f.award&&seen.c.men.length===5,'short show');air.skip()
    }
   });
   if(!touch)await p.evaluate(()=>{
    const {broadcast:a,pad,view:v}=Rink;
    const fake={index:0,connected:true,mapping:'standard',id:'Xbox',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[fake]});
    a.celebrate();pad.poll(1);fake.buttons[3].pressed=true;pad.poll(24);a.frame(.6);
    check(!a.canJump&&v.$('airLabel').textContent==='ВРУЧЕНИЕ','gamepad Y');
    fake.buttons[3].pressed=false;pad.poll(74);fake.buttons[0].pressed=true;pad.poll(116);
    check(!a.active&&v.screen==='home','gamepad A')
   });
   await p.goto(url+'#award');await p.reload();
   await p.evaluate(()=>{check(!Rink.broadcast.canJump&&Rink.broadcast.duration===24.5,'award link')});
   console.log(w,h,'champions, award, 8 presets, both quality levels and both skip actions OK');
   await p.close()
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
