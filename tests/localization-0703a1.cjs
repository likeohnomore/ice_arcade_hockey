'use strict';
// Run with Node. The browser test in qa-language.html covers actual menu events.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8');
const env={Rink:{}};
vm.runInNewContext(read('lexicon')+read('roster-locales')+read('i18n').replace('return {ice,get','return {use,ice,get'),env);
const {i18n,lexicon}=env.Rink;
const {choose}=i18n;
assert.equal(choose('ja',['ru']),'ja');
assert.equal(choose('fr',['de-DE','en-US']),'en');
assert.equal(choose(null,['ja-JP','ru']),'ja');
assert.equal(choose(null,['ru-RU']),'ru');
assert.equal(choose('zh',['zh-CN']),'en');
assert.equal(new Set(lexicon.map(x=>x[0])).size,lexicon.length);
for(const [i,lang] of ['ru','en','ja','ru'].entries()){
 i18n.use(lang);
 const column=i%3,foreign=lang!=='ru';
 for(const row of lexicon){
  assert(row.length===3&&row[column]?.trim(),row[0]);
  assert.equal(i18n.t(row[0]),row[column],row[0]);
  if(foreign)assert(!/[А-Яа-яЁё]/.test(row[column]),row[0])
 }
 const msg='Твой клуб · Северные Медведи · 87,2 · Выбрать клуб';
 if(foreign){
  assert.equal(i18n.t('87,2'),'87.2');
  for(const s of [msg,'Составы · Северные Медведи против команды «Стальные Волки»',
    'Сейчас · Авто · Высокие. Частота кадров не меняет темп матча.','Период 1 · Вбрасывание · 3 мин','1-й период завершён','МЕД 2 — 0 ВОЛ','Пас · №91 Громов','1-й период']){
   assert(!/[А-Яа-яЁё]/.test(i18n.t(s)),i18n.t(s))
  }
 }else assert.equal(i18n.t(msg),msg);
 assert.equal(i18n.t('3×3 · 17:28'),'3×3 · 17:28');
 console.log('OK',lang,lexicon.length)
}
