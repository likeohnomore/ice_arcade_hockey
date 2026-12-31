'use strict';
// Run separately from the roster and UI round-trip tests. No browser required.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
global.Rink={countries:{}};
require('../js/lexicon.js');
const {lexicon,countries}=Rink;
const panel=fs.readFileSync(path.join(__dirname,'../js/rule-panel.js'),'utf8');
const cases={
 ru:['Проброс','Подножка','Зацеп','обоюдн','малый штраф'],
 en:['Icing','Tripping','Hooking','coincidental','minor penalty'],
 ja:['アイシング','トリッピング','フッキング','同時','マイナー'],
 sv:['Icing','Tripping','Hooking','kvittade','mindre straff'],
 fi:['Pitkä kiekko','Kampitus','Koukkaaminen','samanaikaiset','pieni rangaistus'],
 sk:['Zakázané uvoľnenie','Podrazenie','Hákovanie','vzájomné','menší trest'],
 de:['Icing','Beinstellen','Haken','gleichzeitige','kleine Strafe'],
 fr:['Dégagement interdit','Faire trébucher','Accrochage','simultanées','mineure'],
 cs:['Zakázané uvolnění','Podražení','Hákování','souběžné','menší trest'],
 tr:['Icing','Çelme takma','Kancalama','karşılıklı','küçük ceza'],
 'zh-Hans':['长传死球','绊人','钩人','同时','小罚'],
 ko:['아이싱','트리핑','후킹','동시','마이너'],
 kk:['Проброс','Аяқтан шалу','Таяқпен ілу','екі командаға','кіші айып']
};
const numeric={765:[9,10],1074:[29],1075:[17],1307:[10,60],1532:[5,30],1610:[17],1611:[17],1719:[29],1754:[17],1767:[97],1811:[97],1929:[8],1931:[13],1935:[24],2061:[1,3],2062:[2,3],2063:[3],2123:[97],2158:[97],2159:[0,100,97]};
const formations={1127:['3x3'],1533:['5x5','5x4','3x3','4x3'],1555:['5x4'],1557:['4x5'],1559:['5x3'],1561:['3x5'],1563:['4x3'],1565:['3x4'],1965:['5x3'],1976:['4x3']};
const guide=[1516,1518,1519,1520,1521,1522,1524,1532,1533];
for(const id of guide)assert(panel.includes(lexicon[id][0]),'missing Russian key '+id);
for(const [lang,expected] of Object.entries(cases)){
 const index=['ru','en','ja'].indexOf(lang);
 if(index<0)require('../js/locale-'+lang+'.js');
 const pack=countries[lang],v=pack?pack.ui:lexicon.map(a=>a[index]);
 const note=i=>lang+' '+i+' '+v[i];
 for(const [k,id] of [1252,1279,1280,1293,1556].entries()){
  assert(v[id].toLowerCase().includes(expected[k].toLowerCase()),note(id))
 }
 for(const [id,values] of Object.entries(numeric)){
  const numbers=v[id].match(/[0-9]+/g)?.map(Number)||[];
  for(const n of values)assert(numbers.includes(n),note(id))
 }
 for(const [id,values] of Object.entries(formations)){
  const pairs=v[id].replace(/[×対v]/g,'x').match(/[3-5]x[3-5]/g);
  assert.deepEqual(pairs,values,note(id))
 }
 for(const id of [1532,1556])assert(!/minderårig|alaikäi|neplnolet|malolet|Minderjähr|mineur d’âge|nezletil|reşit olmayan|未成年|미성년|кәмелет/i.test(v[id]),note(id));
 for(const symbol of '↑↓←→')assert.equal(v[103].split(symbol).length,2,note(103));
 assert.equal(new Set(v.slice(1278,1287)).size,9,note(1278));
 if(pack){
  const button=pack.forms[3];
  assert.notEqual(button,v[418],note(418));
  for(const id of [2039,2041,2070])assert(v[id].includes(button),note(id));
  assert.equal(v[1401],v[2194],note(1401));
  assert.equal(v[1576],v[956]+' ·',note(1576))
 }
 console.log('OK',lang,'penalties / faceoffs / drills / formations / timing')
}
