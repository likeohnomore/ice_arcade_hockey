// Одна попытка. Часы матча и всех штрафов стоят, физика и вратарь те же.
'use strict';
Rink.penaltyShot=(()=>{
 const {state:s,keys:k,dt,dir,opp,match,skating,actions,physics,goalies,record}=Rink;
 function start(e){
  const t=1-e.t,d=dir(t);
  s.rules.award=null;Rink.hooks.resetInput();
  match.resetRound(0,'attempt');
  const u=match.player(t,0,0,Rink.M-d*15),g=match.goalie(1-t);
  u.number=e.victim;Rink.rosters?.bind(u);g.number=Rink.bench.goalName(1-t);Rink.rosters?.bind(g);s.men=[u];s.keepers=[g];s.draw=null;s.user=u;
  s.phase='live';s.penaltyShot={t,wait:.75,age:0,furthest:0,launched:false,u,g};
  Rink.tactics.reset();s.rules.box.shots[t]++;
  s.p.holder=s.p.last=u;skating.stickPos(u);Object.assign(s.p,u.stick);
  s.noticeT=0;
  record('penaltyShot',{team:t,number:u.number})
 }
 function miss(reason){
  const q=s.penaltyShot;
  if(!q||s.phase!=='live')return;
  record('penaltyShotMiss',{team:q.t,number:q.u.number,reason});
  Rink.official.blow('miss',q.t,0,reason,q.u.number)
 }
 function advance(){
  const q=s.penaltyShot,{u,g,t}=q,d=dir(t),p=s.p;
  s.tick++;s.age+=dt;s.kick*=.86;
  if((q.wait-=dt)>0)return;
  if(!q.started){q.started=true;Rink.playSound('whistle')}
  const cpu=t===1||s.aiOnly;
  const along=(u.y-Rink.M)*d;
  const lateral=cpu?Math.sin(along*.013+q.u.number)*.21:k.x;
  if((q.age+=dt)>8||along<q.furthest-35||u.movePuck?.id==='spin')return miss('Попытка завершена');
  q.furthest=Math.max(q.furthest,along);
  if(p.holder===u){
   for(const name of ['deke','dekeWait','follow','cool','glide'])u[name]=Math.max(0,u[name]-dt);
   if(u.movePuck&&!u.deke)Rink.dekes.end(u);
   if(!cpu)Rink.dekes.input();
   if(cpu&&!u.intent&&(opp(t)-u.y)*d<145)actions.arm(u,'shot',.84,null,false,g.x>=0?-13:13);
   skating.move(u,lateral,cpu?d*.75:k.y,!cpu&&k.run,null,!cpu&&k.brake);
   physics.wall(u,Rink.geo.bodyR,.07);skating.stickPos(u);
   if((opp(t)-u.y)*d<8)return miss('Игрок за линией ворот')
  }
  goalies.guard(g);
  physics.battle();
  if(s.phase!=='live')return;
  if(p.frozen||p.touchedBy||p.bounce?.kind==='board'||p.bounce?.kind==='glass')return miss(p.frozen||p.touchedBy?'Вратарь отбил бросок':'Мимо ворот');
  if(!p.holder)q.launched=true;
  if(q.launched&&(p.holder||p.vy*d<=0||(p.y-opp(t))*d>Rink.geo.goalEdge))return miss('Одна попытка · без добивания')
 }
 return {start,advance,miss}
})();
