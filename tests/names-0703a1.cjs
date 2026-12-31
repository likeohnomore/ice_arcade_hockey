'use strict';
// Run with Node. The names are presentation data. The games keep canonical club IDs and numbers.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8');
const env={Rink:{state:{},geo:{},storage:{getItem:()=>null},clamp:(v,a,b)=>Math.max(a,Math.min(v,b))}};
for(const name of ['lexicon','roster-locales','i18n','penalties','club-data','rosters','squad']){
 const src=read(name);
 vm.runInNewContext(name==='i18n'?src.replace('return {ice,get','return {use,ice,get'):src,env)
}
const g=env.Rink,l=g.i18n,all=g.rosters.clubs,rows=g.localTeams.clubs,people=g.localTeams.players;
const snapshot=()=>JSON.stringify(all.map(c=>[c.id,c.average,c.name,c.abbr,[...g.squad.pool(c).values()]]));
const before=snapshot(),keys=new Set(all.flatMap(c=>Array.from(g.squad.pool(c).values(),m=>m.name)));
assert.equal(all.length,32);assert.equal(rows.length,32);
assert.equal(keys.size,people.length);
assert.equal(new Set([...g.lexicon,...people].map(a=>a[0])).size,g.lexicon.length+keys.size);
for(const [lang,col,player] of [['ru',1,0],['en',3,1],['ja',5,2],['en',3,1],['ru',1,0]]){
 l.use(lang);
 const latin=lang==='en',foreign=lang!=='ru';
 for(const k of [col,col+1])assert.equal(new Set(rows.map(r=>r[k])).size,32);
 assert.equal(new Set(people.map(r=>r[player])).size,keys.size);
 for(const [key,us,jp] of people){
  assert(keys.has(key));assert.match(us,/^[A-Z][A-Za-z’]+$/);assert.match(jp,/^[\p{Script=Han}々]+$/u);
  const local=latin?us:foreign?jp:key;
  assert.equal(l.t(key),local);
  assert(l.t('№91 '+key+' · Центр').includes('№91 '+local+' · '),key)
 }
 for(const club of all){
  const row=rows.find(r=>r[0]===club.id),pool=[...g.squad.pool(club).values()];
  assert.equal(pool.length,37);assert.equal(new Set(pool.map(m=>l.t(m.name))).size,37);
  assert.equal(club.name,row[1]);assert.equal(club.abbr,row[2]);
  assert.equal(l.t(club.name),row[col]);assert.equal(l.t(club.abbr),row[col+1]);
  assert.equal(l.t(club.abbr+' · 3:2'),row[col+1]+' · 3:2');
  if(foreign)assert.match(l.t(club.abbr),/^[A-Z]{3}$/);
  for(const term of [club.name,club.abbr,row[col],row[col+1],...(lang==='ja'?row.slice(7):[])]){
   assert(l.matches(club,term),club.id+' '+term)
  }
  assert(l.t('Составы · '+club.name+' против команды «'+all[0].name+'»').includes(row[col]))
 }
 if(lang==='ja')for(const s of ['サッポロ','さっぽろ','ＳＰＫ','ｻｯﾎﾟﾛ','Sapporo','エゾベアーズ'])assert(l.matches(all[0],s),s);
 assert.equal(snapshot(),before);
 console.log('OK',lang,rows.length,'clubs',people.length,'keys',all.length*37,'cards')
}
