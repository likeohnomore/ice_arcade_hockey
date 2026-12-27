// Real offline build. Exercise the game slot, the draw preview and the controller path.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 const errors=[],url=pathToFileURL(path.resolve(__dirname,'..','Led_Rev_06.01e.html')).href;
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768},hasTouch:true});
  page.setDefaultTimeout(2800);
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f});
  await page.goto(url+'#cup');
  const start=()=>page.evaluate(()=>{
   window.frame(25);Rink.view.muted=true;
   window.slot='led.0601e.led.cup.0502';
   window.btn=t=>[...document.querySelectorAll('#panel button')].find(e=>e.innerText.trim().startsWith(t));
   window.pad={connected:true,index:0,id:'DualSense',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
   window.t=10000;
   Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
   window.go=key=>{
    if(key!==undefined)pad.buttons[key].pressed=true;
    Rink.pad.poll(t+=60);
    if(key!==undefined){pad.buttons[key].pressed=false;Rink.pad.poll(t+=50)}
   }
  });
  await start();
  assert.equal(await page.locator('.stagesE button').count(),5);
  assert.equal(await page.evaluate(()=>localStorage.getItem(slot)),null);
  await page.click('#panel .backC');
  assert.equal(await page.locator('#panel h2').textContent(),'Первая встреча');
  await page.goto(url+'?mode=home');await start();
  const viewports=[[1366,768],[1920,1080],[320,568],[360,740],[390,844],[412,915],[540,720],[658,360],[739,390],[740,390],[844,390],[912,420],[1024,768]];
  let grids=0,visited=0;
  for(const size of [16,32]){
   const total=Math.log2(size);
   for(const wins of [0,1,-1,total]){
    const [guest,log]=await page.evaluate(([size,wins])=>{
     const C=Rink.cup;
     let c;
     for(let i=1;i<=128;i++){
      c=C.create(size,'bears',{difficulty:'normal'},i);
      if(C.host(c)===1&&c.field.indexOf('bears')>=size/2)break
     }
     const guest=C.host(c);
     for(let i=0;i<Math.abs(wins);i++){
      c=C.advance(c,C.pair(c),wins<0?[1,2]:[3,2],i+1)
     }
     if(!C.valid(c))throw Error('fixture');
     localStorage.setItem(slot,JSON.stringify(c));return [guest,C.run(c)]
    },[size,wins]);
    assert.equal(guest,1);
    await page.reload();await start();
    await page.evaluate(()=>{
     window.savedCup=localStorage.getItem(slot);document.querySelector('#cup').click();
     const open=btn('Сетка Кубка');open.focus();open.click();
    });
    for(const [width,height] of viewports){
     await page.setViewportSize({width,height});
     await page.waitForFunction(()=>!!document.querySelector('.boardE')&&
      document.querySelectorAll('.laneE:first-child .matchE').length===(innerWidth<=739||innerHeight<=510?3:7),null,{polling:20});
     const result=await page.evaluate(([size,total,wins])=>{
      const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
      const c=JSON.parse(window.savedCup),C=Rink.cup;
      const check=(v,why)=>{if(!v)throw Error([size,wins,innerWidth,stage,why].join(' / '))};
      let stage=0,count=0;
      const seen=new Set(),tabs=all('.stagesE button');
      const visible=b=>{
       const {left,top,width,height}=b.getBoundingClientRect();
       return b.contains(document.elementFromPoint(left+width/2,top+height/2))
      };
      check(tabs.length===total&&tabs.every(visible),'tabs');
      check(visible($('.dockC .backC'))&&visible($('.dockC .nextC')),'dock');
      for(;stage<total;stage++){
       tabs[stage].click();
       check(visible($('.matchE[data-round="'+stage+'"].pathE')||$('.matchE[data-round="'+stage+'"]')),'round not visible');
       check(tabs[stage].matches('[aria-pressed=true]'),'stage');
       check($('.treeE').scrollWidth<=$('.treeE').clientWidth+1,'horizontal scroll');
       const matches=all('.matchE'),boxes=matches.map(b=>b.getBoundingClientRect());
       check(matches.filter(b=>+b.dataset.round===stage).length===(size>>(stage+1)),'count');
       for(const [j,b] of matches.entries()){
        const a=boxes[j],r=+b.dataset.round,i=+b.dataset.index,id=+b.dataset.num;
        count++;seen.add(id);
        check([...b.children].every(row=>row.scrollWidth<=row.clientWidth+1)&&a.width>145&&a.height>50,'overflow '+id);
        check(!boxes.slice(j+1).some(x=>Math.min(a.bottom,x.bottom)>Math.max(a.top,x.top)+1&&Math.min(a.right,x.right)>Math.max(a.left,x.left)+1),'overlap '+id);
        const game=c.rounds[r]?.[i],ids=r<=c.rounds.length?C.entrants(c,r):[];
        const rows=[...b.querySelectorAll('.sideE')];
        check(rows.length===2,'rows');
        rows.forEach((row,n)=>{
         const team=ids[2*i+n];
         const target=team?C.club(team).name:'Победитель №'+(size-2*(size>>r)+2*i+n+1);
         check(row.querySelector('.nameE').textContent===target,'pair '+id);
         check(row.querySelector('b').textContent===(game?String(game.score[n]):''),'score '+id);
         check(row.classList.contains('wonE')===!!(game&&game.score[n]>game.score[1-n]),'winner');
         check(row.classList.contains('userE')===(team===c.user),'user')
        });
        if(game?.ot)check(b.querySelector('.metaE strong').innerText.includes('ОТ'),'OT')
       }
      }
      check(seen.size===size-1,'complete bracket');
      $('.dockC .nextC').click();
      const b=document.activeElement;
      check(b.matches('.ownE')&&visible(b),'my club');
      check(+b.dataset.round===(wins<0?0:Math.min(wins,total-1)),'my stage');
      if(wins<0)check(!$('.jointE.linkedE'),'loser path');
      check(localStorage.getItem(slot)===window.savedCup,'view mutated slot');
      return count
     },[size,total,wins]);
     grids+=total;visited+=result
    }
    await page.evaluate(()=>{Rink.controls.device('pad');go();go(5)});
    assert.equal(await page.locator('.stagesE [aria-pressed=true]').getAttribute('data-stage'),String((Math.min(Math.max(0,wins),total-1)+1)%total));
    await page.evaluate(()=>{go(4);go(13);go(15);go(14);go(1)});
    assert.match(await page.evaluate(()=>document.activeElement.innerText),/Сетка Кубка/);
    if(wins===0){
     await page.evaluate(()=>{
      document.activeElement.click();
      btn('Мой клуб').click();
     });
     await page.keyboard.press('ArrowRight');
     assert.equal(await page.evaluate(()=>document.activeElement.dataset.round),'1');
     await page.keyboard.press('ArrowLeft');
     assert(await page.evaluate(()=>document.activeElement.matches('.ownE')));
     await page.keyboard.press('Escape');
     assert.match(await page.evaluate(()=>document.activeElement.innerText),/Сетка Кубка/);
     // A checkpoint stores the user's score first even when drawn second.
     await page.evaluate(()=>{
      document.querySelector('.nextC').click();
      const s=Rink.state;s.phase='live';s.score=[7,4];
      if(!Rink.cupPanel.checkpoint())throw Error('checkpoint');
      Rink.cupPanel.leave();Rink.cupPanel.open();btn('Сетка Кубка').click()
     });
     assert.deepEqual(await page.locator('.matchE.ownE b').allTextContents(),['4','7']);
    }
    console.log(size,wins,'played',log.length,'OK')
   }
  }
  const original=await page.evaluate(()=>localStorage.getItem(slot));
  await page.goto(url+'#cup');await start();
  assert.equal(await page.locator('.matchE .crownE').count(),1);
  assert.equal(await page.evaluate(()=>localStorage.getItem(slot)),original);
  await page.click('#panel .backC');
  assert.equal(await page.locator('#panel h2').textContent(),'Кубок твой!');
  await page.goto(url+'?mode=home');
  await page.setViewportSize({width:390,height:844});
  await page.reload();await start();
  const old=await page.evaluate(()=>localStorage.getItem(slot));
  await page.tap('#cup');await page.locator('#panel button').filter({hasText:'Новый Кубок'}).first().tap();
  await page.tap('#panel .nextC');
  await page.locator('#panel button').filter({hasText:'Вся сетка'}).first().tap();
  await page.tap('.stagesE button:last-child');
  assert.equal(await page.locator('.matchE').count(),3);
  await page.tap('#panel .nextC');
  assert(await page.evaluate(()=>document.activeElement.matches('.ownE')));
  await page.tap('.ownE');assert.equal(await page.evaluate(()=>document.activeElement.dataset.round),'1');
  await page.tap('#panel .backC');assert.equal(await page.locator('#panel h2').textContent(),'Первая встреча');
  assert.equal(await page.evaluate(()=>localStorage.getItem(slot)),old);
  assert.deepEqual(errors,[]);
  console.log(grids,'round views,',visited,'cards checked, guest checkpoint, draw preview, touch + keyboard + gamepad OK')
 }finally{await browser.close()}
})()
