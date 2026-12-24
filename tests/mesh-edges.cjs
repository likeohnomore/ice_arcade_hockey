'use strict';
// Сравниваем всю память изображения, включая область за пределами контура.
const {setup}=require('./mesh-lab.cjs'),assert=require('node:assert/strict');
const {extra,ctx,pending,counts,mark}=setup('pc','base','pixels');
const engines=['base','candidate'].map(extra);
const optics={Y:.5,Z:Math.sqrt(.75),sinY:0,cosY:1,qx:0,qy:0,qz:0,clipLocal:999};
let draws=0;
function pair(body){
 engines.forEach((g,i)=>{mark(i);body(g,i)});
 assert.ok(!pending());
 draws++
}
function frame(optics,paint){
 pair(({mesh:m},i)=>{
  if(i)m.begin(optics);else m.begin(1,optics);
  paint(m);
  m.finish(ctx,0,0)
 })
}
function plate(m,x,z,w){
 m.flat([x-w,0,z-w],[x+w,0,z-w],[x+w,0,z+w],[x-w,0,z+w],0xffffff)
}
frame(optics,m=>plate(m,0,0,180));
frame(optics,()=>{});
frame(optics,m=>plate(m,-74,100,2));
frame(optics,m=>plate(m,75,-85,3));
frame(optics,m=>plate(m,0,0,2));
for(const tilt of [0,1,30,89,90])for(const diag of [0,16,24])for(const clipLocal of [-100,-1,0,16,72,999]){
 const a=tilt*Math.PI/180,b=diag*Math.PI/180;
 const o={...optics,clipLocal,Y:Math.sin(a),Z:Math.cos(a),sinY:Math.sin(b),cosY:Math.cos(b),qx:.34,qy:-.22,qz:.002};
 frame(o,m=>{
  m.ball([0,5,18],14,18,30,0xf5fbff,[1,0,0],.85);
  m.rod([-72,3,-54],[68,6,92],1.2,0x203040);
  plate(m,-64,21,5);
  plate(m,67,-8,8)
 })
}
const pose={strike:1,block:0,grab:0,recoil:0,step:.6,breathe:0,rest:0};
for(const who of ['ref',false,8]){
 pair(g=>g.players.confrontation(ctx,[91,97],[pose,{...pose,strike:0,block:.75}],who));
 frame(optics,m=>plate(m,5,12,2))
}
assert.ok(counts.compared>60&&counts.compared<draws);
console.log({draws,compared:counts.compared,empty:draws-counts.compared});
