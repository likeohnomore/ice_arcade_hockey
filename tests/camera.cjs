// Воспроизводимые команды в координатах льда и раздельная проверка экранного ввода.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'},headless:true,args:['--disable-background-networking']});
 try{
 for(const [w,h,touch] of [[1280,720,false],[1920,1080,false],[844,390,true],[390,844,true]]){
  const page=await b.newPage({offline:true,viewport:{width:w,height:h},hasTouch:touch,isMobile:touch});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   localStorage.setItem('led.match.rules.v1',JSON.stringify({rulesetId:'simple'}));
   window.requestAnimationFrame=f=>window.frame=f;
   window.pad={connected:true,mapping:'standard',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
   Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]})
  });
  const url=pathToFileURL(path.resolve(__dirname,'..',w===1280||w===390?'index.html':'Led_Rev_03.12e.html')).href;
  await page.goto(url);
  const check=await page.evaluate(touch=>{
   const {view:v,ui,scene,profiles:P,camera:C,actions:A,keys,state:s,match,geo,dt,physics}=Rink;
   const check=(cond,msg)=>{if(!cond)throw Error(msg)};
   const near=(a,b)=>Math.abs(a-b)<.00001;
   const update=()=>{C.updateCam(1);C.render();ui.showHUD()};
   const spot=(x,y)=>{const a=C.project({x,y});return [a.sx*innerHeight/1080,a.sy*innerHeight/1080]};
   const field=(x,y)=>{Object.assign(s.user,{x,y});Rink.skating.stickPos(s.user);Object.assign(s.p,{x,y,vx:0,vy:0});C.updateCam(1)};
   const controls=['#main','#pass','#joy','.scorebox','#status','#banner'];
   const safe=(x,y,line,ids=controls)=>{
    const [u,j]=spot(x,y);
    check(u>0&&u<innerWidth&&j>0&&j<innerHeight,'вне кадра '+line+' '+[u,j]);
    for(const id of ids){
     const el=document.querySelector(id),r=el.getBoundingClientRect();
     if(!r.width)continue;
     check(u<r.left-3||u>r.right+3||j<r.top-3||j>r.bottom+3,'скрыта '+line+' '+id+' '+[x,y,u,j])
    }
   };
   window.frame(10);if(touch)Rink.controls.device('touch');
   ui.startGame('match');s.phase='live';A.take(s.user);s.age=10;
   check(Rink.H/geo.FT===200&&Rink.B/geo.FT===42.5&&Rink.R/geo.FT===28&&Rink.G/geo.FT===11,'размеры');
   check(near(2*(Rink.N-geo.postR)/geo.FT,6)&&near(geo.puckR*2/geo.FT*304.8,76.2),'створ / шайба');
   let tested=0,poses=0;
   for(const side of [false,true]){
    P.switchTo(side);P.reset();
    for(const tilt of [0,1,14,32,89,90])for(const persp of [0,100]){
     P.adjust('tilt',tilt);P.adjust('persp',persp);if(side)P.adjust('diag',24);
     field(118,147);C.render();
     const [a,b]=spot(118,147),m=C.mouse(a,b);poses++;
     check([a,b,...C.vector(.25,-.7)].every(Number.isFinite),'числа '+tilt);
     if(tilt===0){check(m===null,'прицел на уровне льда');continue}
     check(m&&near(m.x,118)&&near(m.y,147),'инверсия '+[side,tilt,persp]);
     for(const [x,y]of [[1,0],[0,-1],[.6,.8],[-.44,.19]]){
      const [u,j]=C.vector(x,y),[r,t]=spot(118+u,147+j);
      check(near(Math.hypot(u,j),Math.hypot(x,y))&&near((r-a)*y,(t-b)*x)&&(r-a)*x+(t-b)*y>0,'стик '+[side,tilt,persp,x,y])
     }
    }
    for(const mode of [0,1,2,3]){
     P.preset(mode);
     const k=v.optics.k;
     for(const [x,y] of [[0,18],[0,1182],[20,66],[-20,66],[-20,1134],[20,1134],...scene.RINK_LOOP.map(p=>[p.x*5.96,600+(p.y-100)*5.96])]){
      field(x,y);ui.showHUD();safe(x,y,[side,mode]);tested++;check(near(k,v.optics.k),'скачок зума')
     }
     if(mode===3){for(const p of Rink.posts)safe(p.x,p.y,'оба створа')}
    }
    P.reset();field(0,280);s.p.z=1.2*geo.FT;s.p.shot=true;update();
    check(C.project(s.p,1.2).sy<C.project(s.p).sy,'вертикаль');
    s.p.z=0;s.p.shot=false;
    if(touch){
     for(const sign of [-1,1]){
      for(let j=0;j<=140;j++){
       const a=sign*(j-70)/70;
       const x=side?250:233*a,y=side?600+430*a:1150;
       Object.assign(s.p,{x,y,vx:side?0:sign*197,vy:side?sign*369:0});
       physics.wall(s.p,geo.puckR,.2);
       Object.assign(s.user,{x:s.p.x*.95,y:s.p.y});
       C.updateCam(j===0?1:1/60);
       safe(s.p.x,s.p.y,'движение вдоль борта '+[j,sign,side])
      }
     }
    }
    for(const t of [0,1]){
     ui.startGame('match');s.phase='live';field(0,Rink.opp(t));physics.goalFor(t);update();check(s.phase==='goal','отображение гола');
     safe(0,s.p.y,'гол '+[side,t]);const g=s.keepers[1-t];safe(g.x,g.y,'вратарь '+[side,t]);
    }
    ui.startGame('match');s.phase='live';s.age=10;A.take(s.user)
   }
   let ref=null,series=0;
   for(const side of [false,true])for(const mode of [0,1,2,3]){
    ui.startGame('pair',true);P.switchTo(side);P.preset(mode);
    const path=[];
    for(let i=0;i<221;i++){
     ui.teachPass();match.tick();C.updateCam(dt);
     if([104,125,155,167].includes(i))C.render();
     path.push([s.p.x,s.p.y,s.user.number,s.p.target?.number])
    }
    check(s.score[0]===1&&s.scorer.number===88,'бросок с ходу');
    const trace=JSON.stringify([path,s.events]);
    if(ref!==null)check(trace===ref,'камера изменила игровой мир');
    ref=trace;series++
   }
   P.preset(1);ui.startGame('trio');if(touch)Rink.controls.device('touch');
   ui.pauseGame();Rink.lensPanel.open();
   document.getElementById('camFlight').click();
   check(v.previewFlight&&s.p.z===0,'проба не меняет физику');
   C.render();document.getElementById('camFlight').click();
   return {poses,tested,series}
  },touch);
  await page.keyboard.press('Digit3');
  const profile=()=>page.evaluate(()=>{const p=Rink.profiles.current();return [Rink.profiles.side,p.mode,p.zoom,p.tilt,p.persp,p.diag,p.marker||'always']});
  assert.deepEqual(await profile(),[true,2,118,30,62,10,'always']);
  await page.evaluate(()=>{const e=document.getElementById('cam-diag');e.value='19';e.dispatchEvent(new Event('input'));document.getElementById('camMarker').click()});
  assert.equal(await page.locator('[data-preset][aria-pressed=true]').count(),0);
  const custom=[true,-1,118,30,62,19,'loose'];assert.deepEqual(await profile(),custom);
  await page.keyboard.press('Digit4');await page.keyboard.press('Digit4');assert.deepEqual(await profile(),custom);
  await page.keyboard.press('KeyV');await page.keyboard.press('KeyR');
  assert.deepEqual(await profile(),[false,1,100,32,72,0,'always']);
  await page.keyboard.press('KeyV');assert.deepEqual(await profile(),custom);
  await page.evaluate(()=>{document.getElementById('camDone').click();window.frame(44)});
  await page.setViewportSize({width:h,height:w});
  await page.evaluate(()=>Rink.camera.resize());assert.deepEqual(await profile(),custom);
  assert.deepEqual(await page.evaluate(()=>[Rink.view.screen,Rink.state.age,Rink.keys.held]),['pause',0,false]);
  await page.reload();assert.deepEqual(await profile(),custom);
  const faceoff=await page.evaluate(()=>{
   const {keys,controls,ui,match,state:s,actions}=Rink;
   return [-1,1].map(y=>{
    ui.startGame('match');
    s.stageTime=.03;controls.setMotion(0,y);actions.passKey();
    for(let i=0;i<5;i++)match.tick();
    return s.user.number
   })
  });assert.deepEqual(faceoff,[17,88]);
  const stick=await page.evaluate(()=>{
   const {ui,profiles:P,keys,camera:C,state:s,view:v,controls}=Rink;P.reset();ui.startGame('trio');
   window.pad.axes=[1,0,0,-1];Rink.pad.poll(200);
   const p=C.project(s.user),q=C.project({x:s.user.x+keys.x,y:s.user.y+keys.y});
   const result=[keys.goalX,q.sx>p.sx,Math.abs(q.sy-p.sy)<1e-5];
   window.pad.axes=[1,0,0,1];Rink.pad.poll(220);result.push(keys.goalX);
   controls.device('touch');v.stickID=2;v.rawMove=[1,0];controls.stickMove();result.push(keys.y<-.9);
   return result
  });assert.deepEqual(stick,[-1,true,true,1,true]);
  assert.deepEqual(errors,[]);console.log(w,h,check);await page.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

