// Адаптер для входных последовательностей из 03.12. Исполняем сборку целиком,
// включая цикл кадров, остановки, повторы, модели и сброс ввода. Экран не рисуем.
'use strict';
const {setup,scripts}=require('./mesh-lab.cjs');
const source=scripts('Led_Rev_06.09.html');
function boot(innerWidth=1280,innerHeight=720,touch=false){
 const listeners={},window={requestAnimationFrame:()=>1,addEventListener:(k,fn)=>(listeners[k]??=[]).push(fn)};
 const pad={index:0,connected:true,mapping:'standard',id:'DualSense',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
 const pads=[pad],navigator={getGamepads:()=>pads};
 const {g,doc}=setup(touch?'mobile':'pc','base','game',source,{innerWidth,innerHeight,devicePixelRatio:1,window,navigator});
 g.view.muted=true;g.camera.render=()=>{};
 function poll(x,y,...b){
  pad.axes[0]=x;pad.axes[1]=y;pad.buttons.forEach((v,i)=>v.pressed=b.includes(i));g.pad.poll(g.state.inputTime*1000)
 }
 function key(code,down=true,timeStamp){
  const ev={code,timeStamp,preventDefault(){this.defaultPrevented=true}};
  for(const f of listeners[down?'keydown':'keyup'])f(ev)
 }
 poll(0,0);
 return {game:g,el:doc.getElementById,poll,key,pad,pads,frame:window.gameFrame}
}
module.exports={boot};
