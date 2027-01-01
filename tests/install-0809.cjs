'use strict';
// Проверяем экран установки. Системное окно и события браузера моделируются.
const vm=require('node:vm'),assert=require('node:assert/strict');
const script=require('node:fs').readFileSync(require('node:path').join(__dirname,'../js/install.js'),'utf8');
const upcoming=()=>new Promise(r=>setImmediate(r));
function emitter(){
 const handlers={};
 return {addEventListener(key,fn){(handlers[key]??=[]).push(fn)},fire(key,args){for(const fn of handlers[key]||[])fn(args)}}
}
function start(opts={}){
 const window=emitter(),sw=emitter(),events=[],elements=new Map();window.top=window;
 const get=id=>{
  if(!elements.has(id))elements.set(id,{hidden:false,dataset:{},textContent:'',focus(){},querySelector:q=>get(q.slice(1))});
  return elements.get(id)
 };
 const view={screen:'home',$:get};
 const ui={
  panels(title,info,buttons){for(const [label,action,style]of buttons)get(style.split(' ')[0]).click=action},
  lobby(){view.screen='home'}
 };
 const location={href:'https://test.local/ice/Rev_08.09/',protocol:'https:',reload:()=>events.push('reload'),assign:url=>events.push(url)};
 const worker={...emitter(),state:'activated',postMessage({type},[port]){
  events.push(type);port.postMessage(type==='APPLY'?{busy:opts.busy,applying:!opts.busy}:{ready:true})
 }};
 const reg={...emitter(),active:worker,waiting:null,async update(){if(opts.fail)throw Error('offline')}};
 sw.register=async()=>reg;
 const navigator={serviceWorker:sw,standalone:opts.standalone,userAgent:opts.ios?'iPhone':'Desktop'};
 const document={querySelector:q=>q.includes('led-channel')?(opts.archive?{content:'../play/'}:null):{content:'Rev 08.09'}};
 const MessageChannel=class{
  constructor(){this.port1={close(){}};this.port2={postMessage:data=>queueMicrotask(()=>this.port1.onmessage({data}))}}
 };
 vm.runInNewContext(script,{Rink:{view,ui,main:{}},window,navigator,document,matchMedia:()=>emitter(),isSecureContext:true,
  addEventListener:window.addEventListener,location,URL,MessageChannel,setTimeout,clearTimeout});
 return {events,view,window,sw,reg,get,worker}
}
(async()=>{
 for(const mode of [{},{standalone:true},{ios:true},{archive:true}]){
  const {events,get,window,view}=start(mode);await upcoming();
  get('install').onclick();await upcoming();
  assert.equal(view.screen,'install');assert.equal(get('offlineTitle').textContent,'Можно играть без сети');
  if(mode.archive){
   get('appChannel').click();assert(events.includes('https://test.local/ice/play/#install'));continue
  }
  if(mode.ios)assert.match(get('appHow').textContent,/Safari/);
  if(mode.standalone){assert(get('appHow').hidden);assert(get('appPrompt').hidden)}
  else{
   let count=0;
   for(const outcome of ['dismissed','accepted']){
    window.fire('beforeinstallprompt',{preventDefault(){},async prompt(){count++;return {outcome}}});
    assert(!get('appPrompt').hidden);await get('appPrompt').click();await get('appPrompt').click();
    assert(get('appPrompt').hidden)
   }
   assert.equal(count,2);window.fire('appinstalled');assert(get('appHow').hidden)
  }
  get('muted').click();assert.equal(view.screen,'home')
 }
 for(const duringMatch of [false,true]){
  const opts={busy:true,fail:true},a=start(opts);await upcoming();
  const {get,reg,worker,sw,events,view}=a;
  get('install').onclick();await get('appCheck').click();
  assert.match(get('appNote').textContent,/доступна/);
  reg.waiting={...worker,state:'installed'};sw.fire('controllerchange');await upcoming();
  assert(!events.includes('reload'));await get('appApply').click();
  assert.match(get('appNote').textContent,/вкладки/);
  opts.busy=false;await get('appApply').click();
  if(duringMatch)view.screen='play';
  sw.fire('controllerchange');assert.equal(events.includes('reload'),!duringMatch)
 }
 console.log('OK desktop, iOS help, installed, archive, cancel, accept, offline, busy, manual restart, match guard')
})().catch(err=>{console.error(err);process.exitCode=1});
