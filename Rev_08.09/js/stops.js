// В упражнении действуют те же ускорение, поворот и тормоз, что и в матче.
'use strict';
(() => {
const {state, dt, M, angle, dist, speed, playSound, hooks, clearKeys, skating} = Rink;
const routes = [
  [0,M+186,0,M], [-132,400,-132,186], [132,360,132,186],
  [-140,M+140,0,M], [140,M+140,0,M]
];
function create(){
 return {index:0,total:routes.length,hits:0,radius:36,results:[],wait:0};
}
function setRoute(){
 const trial=state.trial, s=state.user;
 const [x,y,tx,ty]=routes[trial.index];
 trial.goal={x:tx,y:ty};
 trial.start={x,y};
 trial.fast=false;
 trial.closest=Infinity;
 trial.wait=0;
 trial.result=null;
 const course=angle(trial.start,trial.goal);
 Object.assign(s,{x,y,face:course,course,glance:course});
 skating.stickPos(s);
}
function evaluate(){
 const t=state.trial,s=state.user;
 const v=speed(s),r=dist(s,t.goal);
 if(v>=145)t.fast=true;
 if(!t.fast)return;
 t.closest=Math.min(t.closest,r);
 // Отдельно фиксируем промах на скорости, чтобы не ждать разворота у борта.
 const beyond=r>t.radius+22 && r>t.closest+35;
 if(v>12&&!beyond)return;
 t.result=r<=t.radius;
 t.results.push(t.result);
 if(t.result)t.hits++;
 t.wait=1.05;
 playSound(t.result?'pass':'wall');
 clearKeys();
}
function next(){
 const t=state.trial;
 t.wait-=dt;
 if(t.wait>0)return;
 hooks.resetInput();
 if(t.index+1===t.total){
  state.phase='end';hooks.finish();return
 }
 t.index++;
 Rink.match.resetRound();
}
Object.assign(Rink.stops,{create,setRoute,evaluate,next});
})();
