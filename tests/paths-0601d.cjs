const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});
try{
const page=await browser.newPage({viewport:{width:1366,height:768},offline:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f});
await page.goto(pathToFileURL(path.resolve('Led_Rev_06.01d.html')).href);
await page.evaluate(()=>{
window.frame(25);Rink.view.muted=true;
window.pad={index:0,connected:true,mapping:'standard',id:'DualSense',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
window.t=10000;window.go=(key)=>{
if(key!==undefined)pad.buttons[key].pressed=true;
Rink.pad.poll(window.t+=60);
if(key!==undefined){pad.buttons[key].pressed=false;Rink.pad.poll(window.t+=50)}
};
Rink.controls.device('pad');go();
});
const routes={home:'',settings:'[data-front=settingsA]',rules:'#rules',clubs:'#clubs',kits:'#styleA',catalog:'#choose0',guide:'#help',bind:'#help .dockC>.nextC',drills:'#practice',cup:'#cup',cupDraw:'#cup .dockC>.nextC',pause:'#playFive #pause',team:'#playFive #pause .tabsA>button:nth-child(2)',opts:'#playFive #pause .tabsA>button:nth-child(3)',bench:'#playFive #pause .benchBtn',players:'#playFive #pause .benchBtn [data-tab=players]',reserve:'#playFive #pause .benchBtn [data-tab=players] .linePick',net:'#playFive #pause .benchBtn [data-tab=net]',review:'#playFive #pause .matchReview',shots:'#playFive #pause .matchReview .reviewSwitch>button:nth-child(2)',cam:'#cameraButton',draw:'#practice .list>button:not([hidden]):last-child',plan:'#teamPlan'};
for(const [w,h] of [[1366,768],[844,390],[390,844]]){
await page.setViewportSize({width:w,height:h});
let n=0;
for(const [id,pathStr] of Object.entries(routes)){
const data=await page.evaluate(async p=>{
  const $=s=>document.querySelector(s);
  if(Rink.view.screen==='lens')Rink.lensPanel.close();
  if(Rink.view.screen==='bindings')Rink.bind.close();
  if(Rink.view.screen==='strategy')Rink.ui.closePlan();
  Rink.ui.lobby();$('[data-front=playA]').click();$('#playFive').focus();go();
  for(const s of p.split(' ').filter(Boolean)){$(s).click();go()}
  const root=$(Rink.view.screen==='home'?'#home':Rink.view.screen==='lens'?'#lensPanel':'#panel');
  const all=[...root.querySelectorAll('button,input[type=range],summary')].filter(e=>e.offsetHeight&&!e.disabled);
  const title=b=>b?.id||b?.dataset.id||b?.dataset.action||b.innerText.trim().split('\n')[0].slice(0,20);
  const todo=[document.activeElement],seen=new Set(),covered=new Set();
  while(todo.length){
   const b=todo.shift();
   if(seen.has(b)||!all.includes(b))continue;
   seen.add(b);
   for(const k of [12,13,14,15]){
    if(b.type==='range'&&k>13)continue;
    b.focus();go();let el=b;
    for(let i=0;i<8;i++){
     const body=root.querySelector('.bodyC'),top=body?.scrollTop;
     go(k);el=document.activeElement;
     if(el!==b||top===body?.scrollTop)break
    }
    if(el!==b&&!seen.has(el))todo.push(el);
    {const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    if(!el.contains(hit))covered.add(title(el))}
   }
  }
  return {s:Rink.view.screen,count:all.length,missed:all.filter(e=>!seen.has(e)).map(title),covered:[...covered]};
},pathStr);
n+=data.count;
if(!data.count||data.missed.length||data.covered.length)errors.push([w,id,data])
}
console.log(w,Object.keys(routes).length,n)
}
if(errors.length)throw Error(JSON.stringify(errors));
}finally{await browser.close()}})()
