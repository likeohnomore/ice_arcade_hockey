// Камеры сохраняются независимо от раскладок и от настроек макета.
'use strict';
Rink.profiles=(()=>{
const storage='led.view.v36';
const PRESETS={
  end:[
    {name:'Обзор',    zoom:85,  tilt:32, persp:72, diag:0},
    {name:'Баланс',   zoom:100, tilt:32, persp:72, diag:0},
    {name:'Крупно',   zoom:118, tilt:35, persp:65, diag:0},
    {name:'Весь лёд', zoom:40,  tilt:44, persp:42, diag:0}
  ],
  side:[
    {name:'Обзор',    zoom:85,  tilt:28, persp:68, diag:12},
    {name:'Баланс',   zoom:100, tilt:28, persp:68, diag:12},
    {name:'Крупно',   zoom:118, tilt:30, persp:62, diag:10},
    {name:'Весь лёд', zoom:40,  tilt:38, persp:35, diag:0}
  ]
};

const seed=cam=>({...PRESETS[cam][1],mode:1});
let side=true,profiles={end:seed('end'),side:seed('side')};
const markers=['always','loose','off'];
const current=()=>profiles[side?'side':'end'];
const key=()=>side?'side':'end';
function clean(p,k){
 const q=seed(k);if(!p)return q;
 for(const [a,lo,hi] of [['zoom',25,150],['tilt',0,90],['persp',0,100],['diag',0,24]])if(Number.isFinite(p[a]))q[a]=Rink.clamp(Math.round(p[a]),lo,hi);
 q.mode=[-1,0,1,2,3].includes(p.mode)?p.mode:-1;
 if(q.mode!==-1)Object.assign(q,PRESETS[k][q.mode]);return q
}
try{
 const data=JSON.parse(Rink.storage.getItem(storage));
 if(data){
  if(data.active==='side'||data.active==='end')side=data.active==='side';
  for(const cam of ['end','side']){
   const p=data[cam];profiles[cam]=clean(p,cam);
   if(p?.prev)profiles[cam].prev=clean(p.prev,cam);
   profiles[cam].marker=markers.includes(p?.marker)?p.marker:'always'
  }
 }
}catch{}
// A one-launch override for shared test links. No write until a manual edit.
if(/[?&]camera=tv(?:&|$)/.test(globalThis.location?.search||''))side=true;
function save(){
 Rink.main.clearFrameStats?.();
 try{Rink.storage.setItem(storage,JSON.stringify({...profiles,active:key()}))}catch{}
 Rink.view.viewWide=current().mode===3;
 if(Rink.view.w)Rink.camera.updateCam(1);
 Rink.view.redraw=true
}
function preset(i){
 const p=current(),cam=key(),marker=p.marker||'always';
 if(i===3&&p.mode===3)profiles[cam]={...(p.prev||seed(cam)),marker};
 else profiles[cam]={...PRESETS[cam][i],mode:i,marker,prev:i===3?clean(p,cam):undefined};
 save()
}
function adjust(name,value){
 const p=current();
 if(p.mode===3&&name!=='zoom')p.zoom=Rink.clamp(Math.round(Rink.view.optics.fitted||40),25,150);
 p[name]=Number(value);p.mode=-1;delete p.prev;save()
}
function switchTo(next){side=!!next;save()}
// Для серии на устройстве используем ракурс только в памяти этой страницы.
function testView(){
 side=true;profiles.side={...seed('side'),mode:-1,zoom:150,tilt:30,persp:62,diag:16,marker:'always'};
 Rink.view.viewWide=false
}
function reset(){profiles[key()]=seed(key());save()}
function marker(value){if(markers.includes(value)){current().marker=value;save()}}
Rink.view.viewWide=current().mode===3;
return {current,key,testView,preset,adjust,switchTo,reset,marker,markers,PRESETS,get side(){return side}};
})();
