// Feed standard Gamepad API snapshots through the real input path in the offline build.
'use strict';
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path');
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{channel:'chrome'});
 try{
 for(const [id,hz] of [['Xbox',60],['DualSense',120],['Xbox',144]]){
  const page=await browser.newPage({viewport:{width:1366,height:768},offline:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f});
  await page.goto(pathToFileURL(path.resolve('Led_Rev_06.10.html')).href);
  const passed=await page.evaluate(([id,hz])=>{
   window.frame(25);Rink.view.muted=true;
   const pad={index:0,connected:true,mapping:'standard',id,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
   Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
   let t=10000,checked=0;
   const $=s=>document.querySelector(s),focus=()=>document.activeElement;
   const check=(v,why)=>{
    if(!v)throw Error(why+' @ '+Rink.view.screen+' '+(focus().id||focus().outerHTML.slice(0,200)));
    ++checked
   };
   const at=s=>check(focus().matches(s),s);
   const screen=s=>check(Rink.view.screen===s,s);
   const tick=(keys=[],x=0,y=0,dt=1000/hz)=>{
    pad.buttons.forEach((b,i)=>b.pressed=keys.includes(i));pad.axes=[x,y,0,0];
    Rink.pad.poll(t+=dt)
   };
   const tap=k=>{tick([k]);tick()};
   const label=n=>check(focus().innerText.startsWith('Звено '+n),'line '+n);
   const A=0,B=1,LB=4,RB=5,Start=9,U=12,D=13,L=14,R=15;
   tick();tick([],0.94,0.82);at('#play');
   tick([],0.81,0.91);at('#play');
   tick();tap(L);at('#playFive');tap(L);at('#playFive');
   tick([D],1,0);at('#cup');tick();tap(D);at('#cup');
   tap(R);at('#practice');tap(A);screen('drills');tap(B);at('#practice');
   tap(Start);at('#practice');
   tap(RB);at('[data-front=settingsA][aria-pressed=true]');
   tap(LB);at('[data-front=playA][aria-pressed=true]');
   $('#playFive').focus();tap(A);screen('play');
   tick([Start],0,-1);tick([],0,-1,850);screen('pause');at('.nextC');
   check($('.padHelpD').innerText.includes(id==='DualSense'?'R1':'RB'),'legend');
   check(getComputedStyle(focus()).outlineWidth==='3px','highlight');
   tick();tap(L);at('.benchBtn');tap(A);screen('bench');label(1);
   tick([],0,1);label(2);
   for(let i=1;i<=Math.floor(.385*hz);i++)tick([],0,1);
   label(2);tick([],0,1);label(3);tick();
   tap(U);label(2);tap(L);at('[data-tab=lines]');
   tap(R);at('[data-tab=players]');tap(L);tap(RB);at('[data-tab=players][aria-pressed=true]');
   tap(D);tap(D);at('.linePick');const name=focus().innerText;
   tap(A);check(!!$('.reselectB'),'reserves');tap(B);at('.linePick');
   check(focus().innerText===name,'restore player');
   tap(B);at('.benchBtn');tap(R);at('.nextC');tap(Start);screen('play');
   tick([Start,U]);tick([U],0,0,620);at('.nextC');tick();tap(B);screen('play');
   Rink.ui.lobby();$('#choose0').focus();tick();tap(A);screen('catalog');
   for(let i=0;i<10;i++)tap(D);
   check($('#poolA').scrollTop>0,'catalog scroll');
   for(let i=0;i<10;i++)tap(U);
   at('.tabsA button');tap(B);at('#choose0');
   tap(RB);$('#cameraButton').focus();tap(A);screen('lens');tap(D);tap(D);at('input[type=range]');
   const before=Number(focus().value);tap(before<Number(focus().max)?R:L);
   check(Math.abs(Number(focus().value)-before)===1,'slider');
   tap(B);at('#cameraButton');
   $('#help').focus();tap(A);screen('guideA');tap(D);tap(D);tap(A);screen('bindings');
   at('[data-dev=pad]');tap(L);at('[data-dev=pc]');tap(R);at('[data-dev=pad]');
   tap(LB);at('[data-dev=pc][aria-pressed=true]');tap(RB);at('[data-dev=pad][aria-pressed=true]');
   tap(D);tap(D);at('[data-context]');tap(D);at('.cap');tap(D);at('.cap');tap(L);at('.cap');tap(R);at('.cap');
   tap(B);screen('guideA');tap(B);at('#help');
   pad.connected=false;tick();check(Rink.view.device==='keyboard','disconnect');
   pad.connected=true;tap(L);check(Rink.view.device==='pad','reconnect');
   Rink.benchPanel.practice('injury');screen('injury');
   const second=Rink.squad.candidates()[1].number;
   tick([],0,1);tick([Start],0,1);screen('injury');at('.replacement.preferred');
   tick();tick([],0,1);tick();check(focus()===$('.replacement:nth-child(2)'),'second reserve');
   tap(A);screen('play');check(Rink.state.user.number===second,'picked reserve');
   return checked
  },[id,hz]);
  if(errors.length)throw Error(errors.join('\n'));
  console.log(id,hz,passed,'OK');
  await page.close()
 }
 }finally{await browser.close()}
})()
