'use strict';
// Эталон кадра 05.06e.1 для проверки оптимизаций. Меняем только палитру и два
// слоя следов в копии для теста. Старый алгоритм проекции и отрисовки сохраняется.
const assert=require('node:assert/strict');
module.exports=function cleanIce(bundle){
 const i=bundle.findIndex(s=>s.includes('const SCRATCHES='));
 const j=bundle.findIndex(s=>s.includes('for(const m of state.marks)'));
 assert.ok(i>=0&&j>=0);
 const ref=bundle.slice();
 ref[i]=ref[i].replace('i<680','i<0')
  .replace('#d8ebf6','#cadde9').replace('#f3fbff','#dfeaf1').replace('#e2f1fa','#d2e2ed')
  .replace('#f7fcff','#f1f7fa').replace('#e8f4fc','#d5e5ee');
 ref[j]=ref[j].replace('for(const m of state.marks)','for(const m of [])');
 return ref
};
