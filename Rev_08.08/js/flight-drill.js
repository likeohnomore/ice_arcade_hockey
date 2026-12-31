// Три пары с одинаковой расстановкой. В упражнении неподвижны только
// хоккеисты. Результат появляется после события от обычной физики матча.
'use strict';
Rink.flightDrill=(()=>{
 const {state:s,dir,opp,dt,geo,flight,match,actions,physics}=Rink;
 const scenes=[
  ['Щиток','Низом','Верхом','Сравни бросок в щиток и над ним'],
  ['Перекладина','Под планку','В планку','Сравни чистый бросок и рикошет'],
  ['Крюк','По льду','Навес','Перебрось шайбу через крюк защитника']
 ];
 function setup(t=0,index=(s.serial-1)%3){
  const d=dir(t),y=opp(t),x=index===0?-d*11.3:0;
  const [title,low,high,task]=scenes[index];
  const player=match.player(t,0,x+d*11.25,y-188*d);
  const a={index,t,x,title,low,high,task,player,started:false,done:false,peak:0,time:0};
  s.phase='live';s.men=[player];s.keepers=[];s.user=player;
  if(index===0){
   const g=match.goalie(1-t);g.drop=1;
   s.keepers.push(g)
  }
  if(index===2){
   const f=match.player(t,2,0,y-d*40),m=match.player(1-t,1,-d*14.5,y-101*d);
   f.course=f.face=-d*Math.PI/2;m.course=m.face=d>0?0:Math.PI;
   m.side=-1;
   s.men.push(f,m);a.mate=f;a.foe=m
  }
  s.airDrill=a;return a
 }
 function ready(q){
  const {player:u,t,x}=q,d=dir(t);
  Object.assign(s.p,{x,y:opp(t)-d*(q.index===2?234:172)});
  if(q.mate){
   u.y=s.p.y-16*d;
   q.mate.stick={x,y:q.mate.y-16*d};
   q.foe.y=opp(t)-d*128;
   q.foe.stick={x,y:q.foe.y-d*10};
   q.foe.lock=2
  }
  u.stick={x,y:s.p.y};s.p.holder=s.p.last=u;s.p.lock=0
 }
 function launch(high){
  const q=s.airDrill;
  if(!q||q.started)return;
  q.started=true;q.choice=high;q.player.follow=.23;
  const {player:u,t,index}=q,p=s.p;
  if(index===2){
   // Контрольный опыт «по льду» отключает только выбор подкидки.
   actions.sendPass(u,q.mate,false,!high)
  }else{
   const speed=745,at=(Math.abs(p.y-opp(t))+(index===0?-14:0))/speed;
   const z=index===0?(high?20:0):(high?flight.barZ-geo.puckH/2:geo.goalH-2);
   actions.release(u,0,dir(t)*speed,.25);
   Object.assign(p,{shot:true,attempt:++s.sequence,origin:{x:p.x,y:p.y}});
   if(z){p.vz=z/at+flight.gravity*at*.5;p.air='high'}
   s.shots[t]++;Rink.playSound('shot')
  }
 }
 function advance(q){
  if(!q.started||q.done)return;
  s.age+=dt;s.tick++;q.time+=dt;
  q.player.follow=Math.max(0,q.player.follow-dt);
  const p=s.p;
  if(s.phase==='live'&&!p.frozen&&!p.holder)physics.puckStep();
  q.peak=Math.max(q.peak,p.z);
  const hit=p.bounce?.kind;
  if(hit&&!q.hit)q.hit=hit;
  const result=s.phase==='goal'?(q.index===0?'Гол над щитком':'Гол под планкой'):
   p.frozen?'Вратарь поймал':p.holder===q.mate?'Партнёр принял пас':
   q.hit==='bar'?'Отскок от перекладины':q.hit==='stick'?'Крюк прервал пас':
   q.hit==='pad'?'Щиток отбил шайбу':q.hit?'Рикошет':q.time>.9?'Мимо':'';
  if(result&&!q.result){q.result=result;q.end=q.time+(q.hit?.075:0)}
  if(q.time>=q.end){
   q.done=true;s.noticeT=0;s.phase='live';s.kick=0;s.flash=0
  }
 }
 function choose(high){
  const q=s.airDrill;
  if(q.done){
   const t=q.t,index=q.index;
   match.resetRound(0,'replay',false,{t,index})
  }
  launch(high)
 }
 return {setup,ready,advance,choose}
})();
