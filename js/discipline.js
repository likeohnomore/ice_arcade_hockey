// Решения полевых обеих команд. Пределы скорости, силы и судейство общие.
'use strict';
Rink.discipline=(()=>{
 const {state:s,dir,speed,dist,angle,diff,abs,gap,own}=Rink;
 const profiles={
  careful:{label:'Аккуратный',note:'Чаще играет клюшкой, заранее тормозит у синей и избегает поздних ударов.',
   approach:120,near:53,far:103,angle:.64,wind:.09,finish:76,drift:.46,brake:23,buffer:15,stop:1950,release:.015},
  medium:{label:'Средний',note:'Встречает плечом при страховке, в тесноте старается достать шайбу клюшкой.',
   approach:107,near:52,far:107,angle:.72,wind:.17,finish:79,drift:.52,brake:16,buffer:10,stop:1980,release:.065},
  rough:{label:'Грубый',note:'Чаще идёт в корпус и дольше завершает приём после паса. Выше риск офсайда.',
   approach:80,near:42,far:118,angle:.93,wind:.67,finish:87,drift:.61,brake:6,buffer:3,stop:2450,release:.22}
 };
 const normalize=k=>typeof k==='string'&&Object.hasOwn(profiles,k)?k:'medium';
 const current=()=>profiles[s.rules?.discipline]||profiles.medium;
 // Считаем страховкой полевого между атакой и своими воротами в пределах одной зоны.
 function supported(m,h){
  const d=dir(m.t);
  return s.lines[m.t].all.some(f=>f!==m&&!f.changing&&!f.down&&!f.stun&&!f.rush&&!f.block&&
   (h.y-f.y)*d>20&&abs(h.x-f.x)<200&&dist(f,h)<357)
 }
 // Оценка до выпада. У соперника могут измениться курс и положение ног.
 // Решение судьи по-прежнему зависит от фактического контакта.
 function safePoke(m,h){
  if(!s.rules||s.ruleDrill||current()===profiles.rough||speed(h)<65||dist(m,h)>57)return true;
  const a=Rink.turn(m.face,angle(m,s.p),1.05),c=Math.cos(a),b=Math.sin(a);
  const reach=Rink.geo.modelUnit,feet=[-1,1].map(i=>Rink.skating.blade(h,i));
  const pad=current()===profiles.careful?6:4.2;
  let from=m.stick;
  for(const time of [.012,.043,.09]){
   const f=Math.sin(Math.PI*time/.23);
   const length=(27+19*f)*reach,lateral=m.side*19*(1-.96*f)*reach;
   const tip={x:m.x+m.vx*time+c*length-b*lateral,y:m.y+m.vy*time+b*length+c*lateral};
   const ahead=v=>({x:v.x+h.vx*time,y:v.y+h.vy*time});
   if(gap(from,tip,ahead(s.p))<6)return true;
   if(feet.some(v=>gap(from,tip,ahead(v))<pad))return false;
   from=tip
  }
  return true
 }
 function wantsBody(m,h,rookie,lane,response=null){
  if(!h||h.t===m.t||h.keeper||h.down||h.stun||m.rush||m.block||m.drawLock>0||s.pin||s.p.frozen)return false;
  if(response&&response.kind!=='body')return false;
  const cfg=current(),d=dist(m,h),extra=response?.kind==='body';
  const attack=m.skill?.attack??0;
  if(speed(m)<cfg.approach-attack*36-(extra?18:0)+(rookie?28:0)||d<=cfg.near-(extra?5:0)||d>=cfg.far+attack*15+(extra?7:0)-(rookie?19:0)||
    abs(diff(m.face,angle(m,h)))>=cfg.angle+attack*.18-(rookie?.25:0)||Rink.visibleWind(h)>cfg.wind)return false;
  const deep=(h.y-own(m.t))*dir(m.t);
  const wall=Rink.boards.edge(h).gap;
  if(attack<-.3&&(!supported(m,h)||wall<25||lane>13||speed(m)<161))return false;
  if(cfg===profiles.rough)return true;
  const safe=supported(m,h);
  if(cfg===profiles.careful){
   if(!safe||wall<16||h.deke||h.brake||lane>18)return false;
   // Не вкатываться в спину и не бросаться поперёк линии передачи.
   if(abs(diff(h.face,angle(m,h)))<.60||s.men.some(f=>f!==m&&f!==h&&gap(m,h,f)<20))return false
  }
  if(!safe&&deep<330&&wall>24)return false;
  return lane<(extra?28:21)+attack*9||abs(h.x)>112-attack*36
 }
 function finish(m,h,plan){
  const cfg=current(),d=dist(m,h);
  if(plan.response&&(!Rink.reactions.enabled()||Rink.reactions.risk(m,h)!=='body'))return null;
  if(d>=cfg.finish||abs(diff(plan.angle,angle(m,h)))>=cfg.drift||
     (h.movePuck?abs(Rink.dekes.lean(h))>.53&&cfg!==profiles.rough:h.deke>(plan.deke||0)+.01)||s.pin||h.stun||h.down||m.block||s.p.frozen)return null;
  if(cfg!==profiles.rough&&Rink.visibleWind(h)>(cfg===profiles.careful?.08:.36))return null;
  // Один активный силовой на владельца. Остальные держат позиции.
  if(s.lines[m.t].all.some(f=>f!==m&&f.rush&&f.checkCarrier===h))return null;
  return Rink.defense.intercept(m,h,d)
 }
 function pullUp(m){
  if(!m.checkCarrier||(!s.aiOnly&&m===s.user)||!s.rules)return;
  // Отказ от движения плечом не гасит инерцию. Обычное столкновение всё ещё возможно.
  if(s.age-(m.checkCarrier.releasedAt??-1)<Rink.clamp(current().release-.095*(m.skill?.discipline??0)+.034*(m.skill?.attack??0),0,.28))return;
  m.rush=0;
  Rink.record('checkAborted',{team:m.t,number:m.number,reason:'released'})
 }
 // Длина вынужденного выноса. В одной и той же ситуации можно
 // переждать у борта, направить шайбу под подбор или выбить её на всю площадку.
 function relief(m,pressure,att,cornered){
  const cfg=current(),d=dir(m.t),p=s.p;
  const beforeCenter=(p.y-Rink.M)*d<0;
  if(!s.rules||!beforeCenter)return (cornered&&pressure<45&&att>.49||att>3.64)?486:0;
  const cautious=cfg===profiles.careful,rough=cfg===profiles.rough;
  const urgent=cornered&&pressure<(cautious?37:rough?58:45)&&att>(cautious?.63:rough?.38:.49);
  if(!urgent&&att<=3.64)return 0;
  if(rough||!cautious&&pressure<29)return 486;
  // За своей синей даже короткая скидка должна выйти за пределы зоны.
  // На подходе к центру уменьшаем скорость вдоль льда.
  const room=(Rink.opp(m.t)-p.y)*d;
  return Rink.clamp(room*(cautious?.30:.41),197,425)
 }
 // Для ИИ с шайбой. Партнёр мог не успеть выйти после смены владения.
 function waitForLine(m){
  if(!s.rules||s.rules.zone===m.t||s.rules.delay||m.intent||s.pin||m.stun||m.down)return false;
  const cfg=current(),d=dir(m.t);
  if(cfg===profiles.rough)return false;
  const y=Rink.official.depth(m.t,s.p.y),v=Math.max(0,m.vy*d);
  if(y>3||y<-(v*v/1870+cfg.brake))return false;
  if(!s.lines[m.t].all.some(f=>f!==m&&Rink.official.blade(f,m.t)>3))return false;
  if(s.lines[m.t].rivals.some(f=>!f.stun&&!f.down&&dist(f,m)<(cfg===profiles.careful?33:61)))return false;
  if(m.waitBlue===undefined)m.waitBlue=s.age;
  return s.age-m.waitBlue<(cfg===profiles.careful?.52:.28)
 }
 return {profiles,normalize,current,supported,safePoke,wantsBody,finish,pullUp,waitForLine,relief}
})();
