// Оценка до выпуска. После выпуска шайбу ведёт только физика.
'use strict';
Rink.passing=(()=>{
const {state,clamp,dist,speed,hyp,abs,dir,B,H,G,N,R,tune}=Rink;
const active=o=>o.down<=0&&o.stun<=0;
function target(from,x,y,v,kind){
 const dx=from.x-x,dy=from.y-y;
 const r=hyp(dx,dy)||1,reach=Math.min(16,r*.23);
 return {x,y,tipX:x+dx*reach/r,tipY:y+dy*reach/r,speed:v,kind}
}
// Сохраняем исходную математику для «Стандарта», ИИ и выхода от вратаря.
function classic(from,f){
 const r=dist(from,f);
 const v=clamp(468+r*.85,490,tune.passSpeed+65);
 const flight=clamp((r-14)/v,.04,1.1);
 const lead=flight*clamp(.65-flight*.37,.38,.62);
 const x=clamp(f.x+f.vx*lead,-B+20,B-20),y=clamp(f.y+f.vy*lead,23,H-23);
 const a=Math.atan2(from.y-y,from.x-x),reach=Math.min(16,r*.23);
 return {x,y,tipX:x+Math.cos(a)*reach,tipY:y+Math.sin(a)*reach,speed:v,kind:'standard'}
}
// Один и тот же критерий для обеих команд. Прогноз ограничен по времени,
// иначе защитник, который сейчас разгоняется, «пролетает» мимо линии.
function corridor(t,from,to,seconds){
 const dx=to.x-from.x,dy=to.y-from.y;
 let lane=90,space=100;
 for(const o of state.men){
  if(o.t===t||!active(o))continue;
  const span=Math.min(seconds,.25),vx=o.vx*span,vy=o.vy*span;
  const rx=dx-vx,ry=dy-vy;
  const miss=(x,y)=>{
   const u=clamp(((x-from.x)*rx+(y-from.y)*ry)/(rx*rx+ry*ry||1),0,1);
   return hyp(x-from.x-rx*u,y-from.y-ry*u)
  };
  lane=Math.min(lane,miss(o.x,o.y)-10,miss(o.stick.x,o.stick.y)-9,
   Rink.gap(from,to,o)+Math.min(8,hyp(vx,vy)*.4)-10);
  space=Math.min(space,hyp(to.x-o.x-vx,to.y-o.y-vy),dist(to,o)+9)
 }
 return {lane,space}
}
function validIce(x,y){
 const cx=clamp(x,-B+R,B-R),cy=clamp(y,R,H-R);
 if(hyp(x-cx,y-cy)>R-20)return false;
 return abs(x)>N+23||Math.min(abs(y-G),abs(y-H+G))>45
}
// Пересечение отрезка с реальным прямоугольником ворот и запасом на шайбу.
function netBetween(a,b,pad=Rink.geo.puckR+Rink.geo.postR){
 const w=N+pad,x=b.x-a.x,y=b.y-a.y;
 if(Math.min(a.x,b.x)>w||Math.max(a.x,b.x)<-w)return false;
 for(const z of [G,H-G]){
  const rear=z+(z===G?-1:1)*Rink.geo.netDepth;
  const lo=Math.min(z,rear)-pad,hi=Math.max(z,rear)+pad;
  if(Math.max(a.y,b.y)<lo||Math.min(a.y,b.y)>hi)continue;
  const start=y?Math.max(0,((y>0?lo:hi)-a.y)/y):0;
  const end=y?Math.min(1,((y>0?hi:lo)-a.y)/y):1;
  if(Math.min(a.x+x*start,a.x+x*end)<=w&&Math.max(a.x+x*start,a.x+x*end)>=-w)return true
 }
 return false
}
function evaluate(t,from,route){
 const at={x:route.tipX,y:route.tipY};
 const seconds=dist(from,at)/route.speed;
 const {lane,space}=corridor(t,from,at,seconds);
 const crowded=state.keepers.some(g=>g!==from&&Rink.gap(from,at,g)<15);
 const throughNet=Rink.systems.enabled()?netBetween(from,at):[G,H-G].some(y=>Rink.gap(from,at,{x:0,y})<N+2);
 route.safe=lane>0&&space>17&&!crowded&&!throughNet;
 route.margin=Math.min(lane,space-17,crowded||throughNet?-30:80);
 return route
}
function smart(t,from,f){
 const distance=dist(from,f),v=clamp(468+distance*.85,490,tune.passSpeed+65);
 const skater=speed(f);
 // Под крюк учитываем тормозной путь. При резком движении нельзя мгновенно остановиться.
 let time=clamp((distance-24)/v,.035,.82);
 const stop=Math.min(time,skater/tune.brake);
 const drift=skater>0?stop*(1-.5*tune.brake*stop/skater):0;
 let x=f.x+f.vx*drift,y=f.y+f.vy*drift;
 if(!validIce(x,y)){x=f.x;y=f.y}
 let best=evaluate(t,from,target(from,x,y,v,'stick'));
 if(skater<52||distance<69||f.brake||f.rush>0)return best;
 // Две поправки времени для поперечного паса и для уходящего вперёд партнёра.
 for(let i=0;i<2;i++){
  const dt=Math.min(.57,time);
  const length=hyp(f.x+f.vx*dt-from.x,f.y+f.vy*dt-from.y);
  time=clamp((length-24)/v,.04,.82)*(1+.15*time)
 }
 let score=clamp(best.margin,-40,24);
 for(const fraction of [.92,.67]){
  const lead=Math.min(time*fraction,105/skater);
  if((lead-drift)*skater<8)continue;
  x=f.x+f.vx*lead;y=f.y+f.vy*lead;
  if(!validIce(x,y)||!validIce(x+f.vx*.085,y+f.vy*.085))continue;
  const route=evaluate(t,from,target(from,x,y,v,'lead'));
  if(!route.safe||route.margin<3||state.men.some(o=>o.t!==t&&active(o)&&
   hyp(o.x+o.vx*Math.min(time,.25)-x,o.y+o.vy*Math.min(time,.25)-y)<27))continue;
  const value=clamp(route.margin,-40,24)+fraction*14+clamp((y-f.y)*dir(t)*.08,-5,5);
  if(value>score){best=route;score=value}
 }
 return best
}
function assisted(s){
 return !state.aiOnly&&!s.keeper&&s===state.user&&s.t===0&&Rink.hooks.smartPass()
}
function route(s,f,from){
 if(assisted(s))return smart(s.t,from,f);
 const route=classic(from,f);
 return Rink.systems.enabled()?evaluate(s.t,from,route):route
}
return {netBetween,classic,route,corridor,assisted,validIce}
})();
