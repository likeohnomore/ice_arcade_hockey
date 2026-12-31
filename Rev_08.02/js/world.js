// Общий словарь координат. Ось Y идёт от ворот синих вниз к воротам красных.
// Логика работает с постоянным шагом, независимо от частоты отрисовки.
'use strict';
const Rink = (() => {
const PI=Math.PI,TAU=2*PI,abs=Math.abs,cos=Math.cos,sin=Math.sin,hyp=Math.hypot;
// Координаты симуляции. На фут приходится 6 единиц по каждой оси.
const FT=6,B=42.5*FT,H=200*FT,M=H/2,G=11*FT,N=(3+1/12)*FT,R=28*FT,dt=1/120;
const puckR=FT/8,postR=FT/12,netDepth=FT*40/12,aimLimit=N-postR-puckR-1.25;
const bodyR=FT*1.14,modelUnit=(1.85/.3048)*FT/68,keeperUnit=(1.91/.3048)*FT/69;
const puckH=FT/12,goalH=4*FT,goalEdge=puckR+FT/12;
const geo=Object.freeze({FT,puckR,puckH,postR,goalH,goalEdge,netDepth,aimLimit,bodyR,modelUnit,keeperUnit});
const record=(type,data={})=>{
 if(!state.events)return;
 if(state.events.length>=2400)state.events.splice(0,200);
 state.events.push({time:+state.age.toFixed(4),round:state.serial,type,...data});
 hooks.matchEvent?.(type,data)
};
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h)), mix=(a,b,t)=>a+(b-a)*t, approach=(a,b,d)=>a+clamp(b-a,-d,d);
const diff=(a,b)=>Math.atan2(sin(a-b),cos(a-b)),turn=(a,b,d)=>a+clamp(diff(b,a),-d,d);
const dist=(a,b)=>hyp(a.x-b.x,a.y-b.y),angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const opp=t=>t===0?G:H-G,own=t=>H-opp(t),dir=t=>t?1:-1;
const goal=t=>({x:0,y:opp(t)}), speed=s=>hyp(s.vx,s.vy);
function gap(a,b,p){
 const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
 return hyp(a.x+t*dx-p.x,a.y+t*dy-p.y);
}
const posts=[{x:N,y:G},{x:-N,y:G},{x:N,y:H-G},{x:-N,y:H-G}];

const state = {
 mode:'match', difficulty:'normal', phase:'ready', age:0, inputTime:0, inputStamp:null, serial:0, stageTime:0, time:90, ot:false,
 score:[0,0], shots:[0,0], saves:[0,0], stats:{}, men:[], keepers:[], p:null, user:null,
 notice:null, noticeT:0, marks:[], dust:[], aiOnly:false,
 resultText:'', resultUntil:0, shotStyle:'', goalTeam:-1, scorer:null,
 kick:0, flash:0, eventText:'', eventUntil:0, goalLabel:'', trial:null
};
// Время кнопки в секундах. События касания и клавиатуры сохраняют
// свой интервал даже между двумя кадрами. Без меток (тесты, демонстрация)
// используем часы ввода, идущие независимо от скорости шайбы и коньков.
const startHold=stamp=>({since:state.inputTime,stamp});
function heldFor(hold,stamp=state.inputStamp){
 if(!hold)return 0;
 if(Number.isFinite(stamp)&&Number.isFinite(hold.stamp))return Math.max(0,(stamp-hold.stamp)/1000);
 return Math.max(0,state.inputTime-hold.since)
}
const hooks = {smartPass:()=>false,sound:()=>{},finish:()=>{},resetInput:()=>{}};
const keys = {};
function cancelContest(){
 const c=keys.contest;
 if(c?.poking)c.s.poke=0;
 keys.contest=null
}
function clearKeys(){
 hooks.dropCommands?.();
 cancelContest();
 Object.assign(keys,{samples:null,combo:null,dekeButton:false,gesture:null,x:0,y:0,screenX:null,screenY:null,across:null,aimX:0,aimY:0,goalX:null,run:false,held:false,charge:null,quick:null,queue:0,queuedAim:null,brake:false,followUp:0,crease:null,returnPass:null,earlyUntil:0,defense:null,mark:null});
}
clearKeys();
function feedback(message){
 if(state.mode==='match')return;
 state.resultText=message;state.resultUntil=state.age+1.35;
}
function say(title,note='',t=1){state.notice={title,note};state.noticeT=t}
function accent(text,length=.8){
 state.eventText=text;state.eventUntil=state.age+length;
}
function impact(power){
 state.kick=Math.max(state.kick,power);
}
function playSound(name){hooks.sound(name)}
const tune = Object.freeze({
 speed:246, sprint:314, push:785, drag:75, brake:1090, faceoffWindow:.44,
 checkSpeed:364, checkTime:.21, hitClosing:118, dislodge:212, fallForce:350,
 passSpeed:642, wrist:636, slap:872, oneTimer:924, releaseTime:.39,
 reboundTime:.92, reboundWindow:.36, period:90, goalPause:1.75
});
return {
 state, keys, hooks, tune, startHold, heldFor, clearKeys, cancelContest, feedback, say, accent, impact, playSound,
 visibleWind:m=>Math.max(m.wind,m.intent?sin(PI*m.intent.left/m.intent.total):0),
 geo,record,PI,TAU,abs,cos,sin,hyp,B,H,M,G,N,R,dt,clamp,mix,approach,diff,turn,dist,angle,
 opp,own,dir,goal,speed,gap,posts,
 actions:{},skating:{},stops:{},tactics:{},goalies:{},teams:{},physics:{},match:{},arena:{},actors:{},camera:{},
 audio:{},ui:{},controls:{},pad:{},main:{},view:{}
};
})();
