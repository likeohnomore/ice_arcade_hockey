'use strict';
// node prototype/build.cjs — автономная витрина. Все клубы, форма и кадры из замороженной альфы.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {setup,scripts}=require('../tests/mesh-lab.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replaceAll('\r\n','\n');
const ids=['wolves','storm','bears','falcons'];
const {g,canvas}=setup('pc','base','game',scripts('Led_Rev_05.07a.html'),
 {innerWidth:1152,innerHeight:648,devicePixelRatio:1});
g.view.muted=true;
g.profiles.testView();
g.quality.set('60');
g.controls.device('keyboard');
const clubs=ids.map(id=>{
 const c=g.rosters.clubs.find(c=>c.id===id);
 return {id,name:c.name,abbr:c.abbr,rating:Math.round(c.average),badge:g.kitPanel.badge(c),
  shirts:[0,1].map(n=>g.kitPanel.shirt(g.kits.get(c,n))),
  lines:[0,1,2].map(n=>c.cards.filter(p=>p.line===n).map(p=>[p.number,p.name]))};
});
const pairs={};
for(const a of clubs)for(const b of clubs){
 if(a===b)continue;
 g.ui.startGame('match',false,5,null,{clubs:[a.id,b.id],rulesetId:'khl',periods:3,length:1});
 g.profiles.switchTo(true);
 Object.assign(g.profiles.current(),{mode:-1,zoom:146,tilt:40,persp:56,diag:12});
 const kits=g.state.uniform.sets.map(q=>q.index),frames=[];
 for(let n=0;n<3;n++){
  if(n)assert.ok(g.bench.choose(0,n));
  assert.equal(g.state.lines[0].all[0].number,a.lines[n][0][0]);
  g.camera.updateCam(1);
  g.camera.render();
  frames.push(canvas.toBuffer('image/webp',76).toString('base64'));
 }
 pairs[a.id+'-'+b.id]={kits,frames};
}
const html=read('shell.html').replace('/*STYLE*/',()=>read('font.css')+read('style.css'))
 .replace('/*DATA*/',()=>JSON.stringify({clubs,pairs})).replace('/*APP*/',()=>read('app.js'));
fs.writeFileSync(path.resolve(__dirname,'..','Led_Rev_06.01.html'),html);
console.log(Object.keys(pairs).length+' пар, '+Buffer.byteLength(html)+' байт');
