'use strict';
// Run in Node from the repository root. No browser or downloaded dependencies.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const env={Rink:{state:{},geo:{},storage:{getItem:()=>null},clamp:(v,a,b)=>Math.max(a,Math.min(v,b))}};
const files=[...read('index.html').matchAll(/<script src="js\/(lexicon|roster-locales|locale-[\w-]+|i18n)\.js"/g)].map(m=>m[1]);
for(const name of files.concat(['penalties','club-data','rosters','squad'])){
 const src=read('js/'+name+'.js');
 vm.runInNewContext(name==='i18n'?src.replace('return {ice,get','return {use,ice,get'):src,env)
}
const g=env.Rink,l=g.i18n,all=g.rosters.clubs,rows=g.localTeams.clubs,people=g.localTeams.players;
const snap=()=>JSON.stringify(all.map(c=>[c.id,c.average,c.name,c.abbr,[...g.squad.pool(c).values()]]));
const before=snap(),langs=['ru','en','ja','de','fr','cs','tr','zh-Hans','ko','kk','sv','fi','sk'];
const options=Array.from(read('index.html').matchAll(/<option lang="[^"]+" value="([^"]+)"/g),m=>m[1]);
assert.deepEqual(options,langs);
assert.deepEqual([...l.codes],langs);
assert.equal(l.choose('de',['zh-CN']),'de');
assert.equal(l.choose('jp',['it-IT','fr-FR']),'fr');
assert.equal(l.choose(null,['xx']),'en');
assert.equal(l.choose('zh',['en-US']),'zh-Hans');
assert.equal(l.choose(null,['ZH_hans_CN']),'zh-Hans');
assert.equal(g.lexicon.length,2227);assert.equal(new Set(g.lexicon.map(row=>row[0])).size,2227);
assert.equal(people.length,716);assert.equal(all.length,32);
for(const lang of [...langs,'ja','en','ru']){
 l.use(lang);
 const pack=g.countries[lang],n=langs.indexOf(lang),foreign=n!==0;
 const source=pack?JSON.parse(read('locales/rosters/'+lang+'.json')):null;
 if(pack){
  assert.equal(pack.ui.length,g.lexicon.length);
  // The guided drill should name the same controls as the buttons on the ice.
  const drill=l.t('Двигайся к воротам. При входе в зону нажми «Пас». Когда шайба пройдёт середину площадки по ширине, нажми «С ходу».');
  for(const key of ['Пас','С ходу'])assert(drill.includes(l.t(key)),lang+' '+key+' '+drill);
  for(const key of ['Отборы клюшкой','Силовые','Броски']){
   assert.equal(l.t('· '+key),'· '+l.t(key),lang+' '+key)
  }
  assert.equal(pack.players.length,716);
  assert.equal(source.locale,lang);
  assert.equal(Object.keys(source.players).length,716);
  assert.equal(Object.keys(source.clubs).length,32);
  assert.deepEqual(JSON.parse(JSON.stringify(pack.clubs)),source.clubs);
  assert.equal(l.choose(null,[lang+'-'+source.country]),lang)
 }
 const clubs=new Set(),abbr=new Set(),names=new Set();
 for(const [i,row] of g.lexicon.entries()){
  const v=pack?pack.ui[i]:row[n];
  assert(v?.trim(),lang+' '+i);
  if(pack){
   assert(!/(0xE2|<unk>|[{}□�]|Ordförande|unit description|City name)/i.test(v),lang+' '+i+' '+v);
   if([0,6,776,1412,1812].includes(i))assert(v.includes('07.03a.5'));
   if(i===103)assert(v.includes('↑ ↓')&&v.includes('← →'));
   if(i===2148)assert(v.includes('↖ ↗')&&v.includes('↗ ↖'));
   if(i===1533)assert(['5×5','5×4','3×3','4×3'].every(f=>v.includes(f)));
   if(i===1951)assert(v.includes('56')&&v.includes('60'))
  }
  assert.equal(l.t(row[0]),v,lang+' '+i+' '+row[0]);
  if(!['ru','kk'].includes(lang))assert(!/[А-Яа-яЁё]/.test(v),lang+' '+i+' '+v)
 }
 for(const [i,row] of people.entries()){
  const name=l.t(row[0]);names.add(name);
  assert.equal(name,pack?source.players[row[0]]:row[n]);
  if(pack)assert.equal(pack.players[i],name);
  assert(l.t('№91 '+row[0]+' · Центр').includes(name),lang+' '+name)
 }
 for(const c of all){
  const pool=Array.from(g.squad.pool(c).values(),m=>l.t(m.name));
  const row=rows.find(r=>r[0]===c.id);
  const local=l.t(c.name),code=l.t(c.abbr);
  assert.equal(local,pack?source.clubs[c.id].name:row[1+n*2]);clubs.add(local);
  assert.equal(code,pack?source.clubs[c.id].abbr:row[2+n*2]);abbr.add(code);
  if(foreign)assert.match(code,/^[A-Z]{3}$/);
  assert.equal(new Set(pool).size,37);
  assert.equal(l.t(c.abbr+' · 3:2'),code+' · 3:2');
  for(const term of [c.name,c.abbr,local,code,...(lang==='ja'?row.slice(7):[])]){
   assert(l.matches(c,term),lang+' '+c.id+' '+term)
  }
  assert(l.t('Составы · '+c.name+' против команды «Стальные Волки»').includes(local));
 }
 assert.equal(clubs.size,32);assert.equal(abbr.size,32);assert.equal(names.size,716);
 if(lang==='sv')assert(l.matches(all.find(c=>c.id==='bears'),'ostersunds'));
 if(lang==='fi')assert(l.matches(all.find(c=>c.id==='citadel'),'hameenlinna'));
 if(lang==='sk')assert(l.matches(all.find(c=>c.id==='granite'),'zilina'));
 if(lang==='ja')for(const s of ['サッポロ','さっぽろ','ＳＰＫ','ｻｯﾎﾟﾛ','Sapporo'])assert(l.matches(all.find(c=>c.id==='bears'),s));
 if(pack){
  assert.equal(l.t('2-й период завершён'),pack.forms[1].replace('%','2'));
  assert.equal(l.t('2-й период'),pack.forms[0].replace('%','2'))
 }
 assert.equal(snap(),before);
 console.log('OK',lang,2227,'strings',clubs.size,'clubs',names.size,'names',all.length*37,'cards')
}
