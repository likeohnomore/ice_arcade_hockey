// Настоящие короткие нажатия. Задаём скорость и курс соперников, остальное рассчитывает матч.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {match,actions,state:s,keys:k,dt,defense,skating}=Rink;
const baseline=!!process.argv[2];
Rink.teams.ai=m=>{m.x+=m.vx*dt;m.y+=m.vy*dt;skating.stickPos(m)};
for(const kind of ['close','mid','far','traffic','screen']){
 const distances={close:[14,20,28,34],mid:[42,56,70,86],far:[96,110,124],traffic:[56,76],screen:[62,84]}[kind];
 const row={kind,attempts:0,hit:0,loose:0,miss:0,wrong:0,offPuck:0};
 for(const n of [3,5])for(const pad of [true,false])for(const range of distances)
 for(const vx of (kind==='screen'?[0]:[-155,0,155]))for(const error of [-.35,0,.35])for(const delay of [5,13]){
  match.begin('match',false,n,null,{rulesetId:n===3?'simple':'khl'});s.phase='live';s.draw.done=true;
  const u=s.user,[h,b]=s.lines[1].all;
  Object.assign(u,{x:0,y:640,vy:-104});Object.assign(h,{x:0,y:640-range,vx,face:vx<0?Math.PI:vx>0?0:Math.PI/2});
  s.men=[u,h];
  if(['traffic','screen'].includes(kind)){
   Object.assign(b,{x:kind==='screen'?0:Math.sign(error||1)*20,y:640-range*.48});
   s.men.push(b)
  }
  actions.take(h);skating.stickPos(h);Object.assign(s.p,h.stick);
  k.x=Math.sin(error);k.y=-Math.cos(error);
  Rink.hooks.defenseAssist=()=>!pad;
  defense.begin('pass','',pad);
  row.attempts++;
  if(k.contest?.target===b)row.wrong++;
  for(let i=0;i<delay;i++)match.tick();
  defense.finish('pass');
  for(let i=0;i<104&&!s.stats.hits[0]&&!s.stats.rough[0];i++)match.tick();
  row.hit+=s.stats.hits[0];row.loose+=s.stats.dislodged[0];row.offPuck+=s.stats.rough[0];
 }
 row.miss=row.attempts-row.hit;
 console.log(JSON.stringify(row));
 if(!baseline){assert.equal(row.wrong,0);if(kind==='close')assert.equal(row.hit,row.attempts);if(kind==='screen')assert.equal(row.offPuck,0)}
}
