// Проверка реальных обработчиков ввода без браузера. Подменяем события, устройство и DOM.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');

const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const storage=new Map();
function boot(w=1280,h=720,touch=false){
 const events={},nodes={};let counter=0;
 const el=id=>nodes[id]??=( {
  hidden:false,style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){}},
  getContext:()=>({}),getAttribute:()=>'',setAttribute(){},addEventListener(){},setPointerCapture(){},
  querySelectorAll:()=>[],lastChild:{append(){},remove(){}}
 });
 const pad={index:0,connected:true,mapping:'standard',id:'DualSense (Vendor: 054c)',axes:[0,0,0,0],
   buttons:Array.from({length:17},()=>({pressed:false}))};
 const pads=[pad];
 const ctx=vm.createContext({
  localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
  document:{getElementById:el,body:el('body'),addEventListener(){},hasFocus:()=>true,createElement:()=>el('temp'+counter++)},
  matchMedia:query=>({matches:touch&&query.includes('coarse')}),addEventListener:(e,fn)=>(events[e]??=[]).push(fn),
  navigator:{getGamepads:()=>pads},innerHeight:h,innerWidth:w,devicePixelRatio:1,
  clearTimeout,setTimeout,console
 });
 for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
  if(['js/mesh.js','js/players.js','js/actors.js','js/install.js','js/main.js'].includes(file))continue;
  vm.runInContext(read(file),ctx,{filename:file})
 }
 // Только кнопки, созданные ui.panels. Вёрстку проверяет браузер.
 const panel=el('panel'),items=[];
 panel.lastChild.append=b=>items.push(b);
 Object.defineProperty(panel,'innerHTML',{set(html){items.length=0;this.html=html},get(){return this.html}});
 panel.querySelectorAll=sel=>sel==='button'||sel==='.list button'?items:[];
 const game=vm.runInContext('Rink',ctx);
 game.view.muted=true;game.camera.resize();
 const key=(code,down=true,timeStamp)=>events[down?'keydown':'keyup'].forEach(f=>f({code,timeStamp,preventDefault(){}}));
 function poll(x,y,...b){
  pad.axes[0]=x;pad.axes[1]=y;pad.buttons.forEach((v,i)=>v.pressed=b.includes(i));game.pad.poll(game.state.inputTime*1000)
 }
 return {game,key,poll,el,pad,pads,ctx,items}
}
module.exports={boot,storage};
