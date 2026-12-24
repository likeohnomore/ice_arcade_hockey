'use strict';
// node tests/perf-compare.cjs ../QA_Perf_05.06 ../QA_Perf_05.06a > ../QA_Perf_05.06a/base.md
const {readFileSync}=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [before,after]=process.argv.slice(2);
const fmt=x=>x==null?'—':x.toFixed(2).replace('.',',');
const diff=(a,b)=>a==null||b==null?'—':fmt(b-a);
const row=cols=>console.log('| '+cols.join(' | ')+' |');
const title=cols=>{console.log('');row(cols);row(cols.map(()=> '---'))};
const key=r=>[r.trial,r.id,r.camera,r.n,r.pace,r.hz||'rAF',r.model||'on'].join('/');
const names=['light','ab','pilot','clock','budget','camera','low','scale','full','abclock','stress'];
const load=(dir,name)=>JSON.parse(readFileSync(path.join(dir,name+'.json'),'utf8'));
const pairs=[];
for(const name of names){
 const old=load(before,name),now=load(after,name);
 for(const k of ['suite','seconds','warm','repeat','sha256'])assert.equal(now.meta[k],old.meta[k],name+' '+k);
 assert.equal(now.meta.planned,now.runs.length);assert.equal(now.runs.length,old.runs.length);
 const byKey=new Map(old.runs.map(r=>[key(r),r]));
 for(const r of now.runs){
  const prev=byKey.get(key(r));assert.ok(prev,name+' '+key(r));byKey.delete(key(r));
  assert.deepEqual(prev.canvas,r.canvas);assert.ok(r.live.frames>0);
  assert.equal(r.rows.length,r.all.frames);
  assert.equal(r.rows.filter(x=>x[7]==='live').length,r.live.frames);
  if(r.hz){
   assert.equal(r.rows.length,r.hz*now.meta.seconds);
   assert.equal(r.rows.reduce((a,x)=>a+x[6],0),120*r.pace*now.meta.seconds)
  }
  pairs.push({name,prev,r})
 }
 assert.equal(byKey.size,0)
}
assert.equal(pairs.length,102);
console.log('# Контрольная сборка 05.06 · повтор 102 прогонов\n');
const meta=load(after,'light').meta;
console.log('SHA-256 '+meta.sha256+'. '+meta.platform+' '+meta.arch+', '+meta.model+', Chrome '+meta.browser+', Playwright '+meta.playwright+', Node '+meta.node+'. '+meta.renderer+'.\n');
console.log('Сопоставлены обе серии по сборке, длительности, профилю, повтору, камере, числу полевых, темпу, частоте и режиму моделей. Проверены длина исходных рядов и число тактов на заданном времени. Разность равна повтору минус первый замер, в мс или вызовах/с. Сравнение двух запусков одной версии показывает разброс стенда. Частота показа не измерялась.\n');
console.log('## Частота вызовов браузера · активная игра');
title(['Серия','№ / профиль / камера / состав / темп / режим / модели','Ранее','Повтор','Δ выз./с','p95 было','p95 стало','Δ p95','p99','JS ср.','Модели с метками ср.','Δ модели ср.']);
for(const {name,prev,r} of pairs)if(!r.hz){
 const a=prev.live,b=r.live;
 row([name,key(r),fmt(a.rafHz),fmt(b.rafHz),diff(a.rafHz,b.rafHz),fmt(a.interval.p95),fmt(b.interval.p95),diff(a.interval.p95,b.interval.p95),fmt(b.interval.p99),fmt(b.js.mean),fmt(b.actorsInRender?.mean),diff(a.actorsInRender?.mean,b.actorsInRender?.mean)])
}
console.log('\n## Полное и активное время · повтор\n\nДлинные интервалы превышают 1,5 периода для заданной цели. На границах остановок счётчик серий сбрасывается. Срезано до применения темпа.');
title(['Серия','Конфигурация','Окно','мс','Выз./с','p95','p99','>25 мс, % / подряд','>12,5 мс, % / подряд','>50 мс','Срезано, мс','Без такта, %']);
for(const {name,r} of pairs)if(!r.hz)for(const w of ['all','live']){
 const q=r[w];
 const late=target=>{
  let count=0,current=0,worst=0;
  for(const x of r.rows){
   if(w==='live'&&x[7]!=='live'||x[0]<=1500/target){current=0;continue}
   count++;worst=Math.max(worst,++current)
  }
  return fmt(count*100/q.frames)+' / '+worst
 };
 row([name,key(r),w,fmt(q.ms),fmt(q.rafHz),fmt(q.interval.p95),fmt(q.interval.p99),late(60),late(120),q.over50ms,fmt(q.clampedMs),fmt(q.zeroPct)])
}
console.log('\n## Заданное время · без измерения показа\n\nВ clock сцена не рисуется. Количество тактов относится ко всему окну, p95 работы кода при рисовании к активной игре.');
title(['Серия','Конфигурация','Такты за окно','Без шага, %','Δ п. п.','JS p95 ранее','JS p95 повтор','Δ мс']);
for(const {name,r,prev} of pairs)if(r.hz){
 const a=prev.live.js.p95,b=r.live.js.p95;
 row([name,key(r),r.rows.reduce((t,x)=>t+x[6],0),fmt(r.all.zeroPct),diff(prev.all.zeroPct,r.all.zeroPct),...name==='clock'?['—','—','—']:[fmt(a),fmt(b),diff(a,b)]])
}
