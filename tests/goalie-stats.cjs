// Матчи целиком. Выпуск, первый контакт и исход попытки считаем раздельно.
module.exports=function monitor(game){
 const {state:s,dir,own,gap,dist}=game;
 const data={shots:{},firstPass:{passes:0,received:0,intercepted:0,unresolved:0,dumps:0},
  afterSave:{pushes:0,msToPush:0,followShots:0,msToShot:0},outletQuick:0};
 for(const k of ['clean','screen','one','second'])data.shots[k]={released:0,saves:0,goals:0,blocked:0};
 let shot,outlet,save;
 function finish(){
  if(outlet)data.firstPass.unresolved++;
  shot=outlet=save=null
 }
 function event(name,e){
  const p=s.p;
  if(outlet&&outlet.round!==s.serial){data.firstPass.unresolved++;outlet=null}
  if(name==='outlet'){
   data.outletQuick+=Number(e.quick);
   if(e.number===null)data.firstPass.dumps++
  }
  if(name==='pass'&&p.last?.keeper){
   if(outlet)data.firstPass.unresolved++;
   outlet={team:e.team,round:s.serial};
   data.firstPass.passes++
  }
  if(outlet&&(name==='control'||name==='receive'||name==='keeper'&&e.catchable)){
   data.firstPass[e.team===outlet.team?'received':'intercepted']++;
   outlet=null
  }
  if(name==='shot'){
   const g=s.keepers[1-e.team];
   const covered=s.men.some(m=>m!==p.last&&!m.down&&dist(m,p)>8&&gap(g,p,m)<7.15);
   const type=p.putBack?'second':e.one?'one':covered?'screen':'clean';
   shot={id:e.id,round:s.serial,team:e.team,c:data.shots[type]};shot.c.released++;
   if(type==='second'&&save&&save.round===s.serial&&save.team!==e.team){
    data.afterSave.followShots++;data.afterSave.msToShot+=Math.round((s.age-save.at)*1000)
   }
  }
  if(name==='keeperPush'&&save&&save.round===s.serial&&save.team===e.team&&!save.pushed){
   save.pushed=true;data.afterSave.pushes++;data.afterSave.msToPush+=Math.round(e.delay*1000)
  }
  if(!shot||shot.round!==s.serial||shot.id!==e.attempt)return;
  if(name==='block'&&!shot.blocked){shot.blocked=true;shot.c.blocked++}
  if(name==='keeper'&&shot.team!==e.team&&!shot.stopped){
   shot.stopped=true;shot.c.saves++;
   save=e.catchable?null:{at:s.age,team:e.team,round:s.serial}
  }
  if(name==='goal'&&shot.team===e.team){
   if(shot.stopped)shot.c.saves--;
   shot.c.goals++;shot=null
  }
 }
 return {event,data,finish}
}
