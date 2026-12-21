// Проверка реальных координат игрока и шайбы до приёма. Шаг 1/120 с.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
for(const [,file]of read('index.html').matchAll(/<script src="([^"]+)"/g)){
 if(file==='js/view.js')break;
 vm.runInThisContext(read(file),{filename:file})
}
const {state:s,keys:k,match,actions:a}=Rink;
const step=n=>{for(let i=0;i<n;i++)match.tick()};
function setup(mode){
 match.begin(mode);k.y=-1;step(104);a.passKey();
 assert.equal(s.p.target,s.user);assert.equal(s.user.number,88)
}
function test(mode,x,y,options={}){
 setup(mode);
 const player=s.user;
 if(options.release){k.y=0;step(2)}
 if(options.aim){k.aimX=1;k.goalX=1}
 if(options.tv){k.screenX=0;k.screenY=-1}
 k.x=x;k.y=y;
 if(options.shot){a.actionDown();a.actionUp()}
 if(options.back)a.passKey();
 const points=[],puck=[];
 for(let n=0;n<75&&s.p.target===player;n++){
  step(1);points.push([player.x,player.y]);puck.push([s.p.x,s.p.y])
 }
 assert.equal(s.stats.complete[0],1);
 const input=s.events.find(e=>e.type==='receiverInput'),touch=s.events.find(e=>e.type==='receive');
 if(options.shift){
  assert.ok(input&&touch&&input.time<touch.time);
  assert.ok(s.events.find(e=>e.type==='receiverPath').time<touch.time)
 }else assert.ok(!input);
 if(options.shot||options.back){
  step(17);
  assert.equal(s.stats.one[0],options.shot?1:0);
  assert.equal(s.stats.pass[0],options.back?2:1)
 }
 return {points,puck}
}
for(const mode of ['pair','trio']){
 const base=test(mode,0,0);
 assert.equal(base.points.length,mode==='pair'?34:36);
 for(const args of [[0,-1],[.08,0],[.05,-.97],[0,0,{aim:true}],[.5,-.866,{tv:true}]]){
  assert.deepEqual(test(mode,...args),base)
 }
 for(const [x,y,release] of [[1,0,false],[-1,0,false],[0,1,false],[0,-1,true]]){
  const r=test(mode,x,y,{shift:true,release});
  assert.deepEqual(r.puck.slice(0,25),base.puck.slice(release?2:0,release?27:25));
  assert.notDeepEqual(r.points[24],base.points[release?26:24]);
  if(x)assert.ok(x*(r.points[24][0]-base.points[24][0])>5)
 }
 for(const sign of [-1,0,1]){
  test(mode,sign,0,{shift:!!sign,shot:true});
  test(mode,sign,0,{shift:!!sign,back:true})
 }
 for(const shoot of [true,false]){
  setup(mode);
  if(shoot)a.actionDown();else a.passKey();
  s.user.stun=.3;step(1);
  assert.ok(!s.p.target&&!s.p.route&&!k.queue&&!k.returnPass);
  setup(mode);
  if(shoot)a.actionDown();else a.passKey();
  a.take(s.men.find(p=>p.t===1));assert.ok(!k.queue&&!k.returnPass);
  setup(mode);a.actionDown();Rink.clearKeys();step(48);assert.equal(s.stats.one[0],0)
 }
 console.log(mode,base.points.length,'шагов до приёма. Проверены траектории, касание, перехват и отмена.')
}
