'use strict';
// Independently validate the draft catalogs without exposing untranslated game UI.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const env={Rink:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','js','roster-locales.js'),'utf8'),env);
const {players,clubs}=env.Rink.localTeams;
for(const [locale,cc] of Object.entries({de:'DE',fr:'FR',cs:'CZ',tr:'TR','zh-Hans':'CN',ko:'KR',kk:'KZ'})){
 const pack=require('../locales/rosters/'+locale+'.json');
 assert.equal(pack.locale,locale);assert.equal(pack.country,cc);
 assert.equal(Object.keys(pack.clubs).length,clubs.length);
 const teams=clubs.map(([id])=>pack.clubs[id]);
 for(const key of ['abbr','name'])assert.equal(new Set(teams.map(t=>t[key])).size,32);
 for(const team of teams){
  assert.match(team.abbr,/^[A-Z]{3}$/);
  assert(team.name&&team.name.length<=30&&!/[<>&]/.test(team.name))
 }
 assert.equal(Object.keys(pack.players).length,players.length);
 const list=players.map(([name])=>pack.players[name]);
 assert.equal(new Set(list).size,players.length);
 const format=cc==='CN'?/^\p{Script=Han}{3}$/u:cc==='KR'?/^\p{Script=Hangul}{3}$/u:cc==='KZ'?/^\p{Script=Cyrillic}\. \p{Script=Cyrillic}+$/u:/^\p{Script=Latin}\. \p{Script=Latin}+$/u;
 for(const n of list)assert.match(n,format,locale+' '+n);
 console.log('OK',cc,teams.length,'clubs',list.length,'names')
}
