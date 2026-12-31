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
// Test the assembled messages. The final delimiter is often outside the dictionary entry.
const pairs={ru:'«»',ja:'「」',fr:'«»',de:'„“',cs:'„“',sk:'„“',fi:'””',sv:'””',kk:'«»'};
const moves=['Обман плечом','Широкий переклад','Подтягивание','Ложный уход','Торможение','Разворот','Между коньками','Самопас от борта','Обман вратаря','Одной рукой'];
let count=0;
for(const lang of l.codes){
 l.use(lang);
 const [open,close]=pairs[lang]||'“”';
 const t=s=>l.t(s);
 function check(raw,...tokens){
  const v=t(raw),info=lang+' · '+raw+' → '+v;
  for(const token of tokens)assert(v.includes(token),info+' / '+token);
  if(!['ru','kk'].includes(lang))assert(!/[А-Яа-яЁё]/.test(v),info);
  assert(!/[{}�]|undefined|NaN|\bnull\b/.test(v),info);
  return v
 }
 function quoted(raw,...fields){
  const v=check(raw,...fields.map(x=>open+t(x)+close));
  const marks=v.match(/[«»„“”「」]/g)||[];
  assert.equal(marks.join(''),(open+close).repeat(fields.length),lang+' '+v);
  count++
 }
 for(const c of all){
  quoted('Победа над командой «'+c.name+'» · 3:2 · 2 ОТ',c.name);
  quoted('По разнице с «'+c.name+'» · 32',c.name);
  check(c.abbr+' · 1/16 · 2:1 · 3 пер.',t(c.abbr),'1/16','2:1','3');
 }
 for(const m of moves){
  quoted('✓ Игра распознала «'+m+'».',m);
  quoted('Получился приём «'+m+'».',m);
  quoted('Получил обратный пас после приёма «'+m+'».',m)
 }
 quoted('Поменять кнопки команд «Бросок» и «Пас»?','Бросок','Пас');
 quoted('Mouse2 занята командой «Бросок». Передать её команде «Пас»?','Бросок','Пас');
 quoted('F13 уже назначена на «Бросок» на клавиатуре. Выбери свободную клавишу.','Бросок');
 quoted('Сначала освободи Mouse2 в «У ворот» у команды «С ходу».','У ворот','С ходу');
 quoted('Сначала освободи кнопку в разделе «У ворот» у команды «С ходу». Общие кнопки действуют во всех ситуациях.','У ворот','С ходу');
 quoted('Пас · Нет кнопки для «Бросок»','Бросок');
 for(const n of [1,2,3]){
  check(n+'-й период · 13:15',String(n),'13:15');
  check(n+'-й период завершён',String(n));
  check('Овертайм '+n+' завершён',String(n));
  check(n+'-Й ОВЕРТАЙМ',String(n));
  check(n+'-Й ПЕРЕРЫВ',String(n))
 }
 for(const tag of ['вверх ↑','вправо →']){
  check('Веди '+tag+' за центр, держи «Бросок» и нажми «Вынос»',t('«Бросок»'),t('и нажми'),t('«Вынос»'),tag.slice(-1));
  check('Рывок '+tag+' · подбери шайбу у ворот',tag.slice(-1))
 }
 check('Красные №97 · удаление','97',t('· удаление'));
 check('Победитель №12 · 1/4, текущий раунд','12','1/4',t(', текущий раунд'));
 check('ШТРАФНОЙ БРОСОК · №29','29');
 check('После загрузки начнём с вбрасывания в центре.');
 console.log('OK',lang)
}
console.log('PASS',count,'quoted messages')
