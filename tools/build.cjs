// Сборка автономной копии. Запуск из любой папки, без внешних зависимостей.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replaceAll('\r\n','\n').trimEnd();
const html=read('index.html')
 .replace(/<link href="(css\/[^"]+)" rel="stylesheet">/g,(_,file)=>'<style>\n'+read(file)+'\n</style>')
 .replace(/<script src="(js\/[^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>');
if(/<script\s+src=|<link[^>]+stylesheet/i.test(html))throw Error('Остались внешние зависимости');
const out=path.join(root,'Led_Rev_07.03a.5.html');
fs.writeFileSync(out,html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]+>\s*/g,'')+'\n');
console.log(out);
if(process.argv[2]){
 const dir=path.resolve(process.argv[2]);
 if(dir===root)throw Error('Для публикации выберите отдельную папку');
 fs.mkdirSync(dir,{recursive:true});
 fs.cpSync(path.join(root,'icons'),path.join(dir,'icons'),{recursive:true});
 for(const name of ['manifest.webmanifest','Kits_Rev_05.05.svg'])
  fs.writeFileSync(path.join(dir,name),fs.readFileSync(path.join(root,name),'utf8').replaceAll('\r\n','\n'));
 fs.writeFileSync(path.join(dir,'index.html'),html+'\n');
 const {worker}=require('./cache.cjs')(dir,read('sw.js')+'\n',{single:true});
 fs.writeFileSync(path.join(dir,'sw.js'),worker);
 // Публичная бета содержит только игру и её ресурсы. Старые лаборатории
 // по-прежнему можно собрать локально при помощи --labs.
 if(!process.argv.includes('--labs')){console.log(dir);return}
 // На лабораторных страницах нет меню и переключателя языка.
 const engine=read('index.html').split('<script src="js/view.js">')[0]
  .replace('<script src="js/lexicon.js"></script>','')
  .replace('<script src="js/roster-locales.js"></script>','')
  .replace(/<script src="js\/locale-[a-zA-Z-]+\.js"><\/script>/g,'')
  .replace('<script src="js/i18n.js"></script>','');
 const scripts=Array.from(engine.matchAll(/<script src="(js\/[^"]+)"><\/script>/g),m=>'<script>\n'+read(m[1])+'\n</script>').join('\n');
 const lab=read('tools/lab.html').replace('<!--ENGINE-->',()=>scripts).replace('/*POSITIONS*/',()=>read('tests/positions.json'));
 // Предыдущая версия уже включена в ветку как автономная игра.
 // Для стенда оставляем только симуляцию, без рендера и ввода обеих игр.
 const old=[];
 for(const [,code]of read('Led_Rev_03.09a.html').matchAll(/<script>([\s\S]*?)<\/script>/g)){
  old.push(code.replace(/^[ \t]+$/gm,''));
  if(code.includes('Object.assign(Rink.match,'))break
 }
 if(!old.at(-1)?.includes('Object.assign(Rink.match,'))throw Error('Не найден движок 03.09a');
 const current=Array.from(engine.matchAll(/<script src="(js\/[^"]+)"><\/script>/g),m=>read(m[1]));
 const pair=[old,current].map(code=>'(()=>{\n'+code.join('\n;\n')+'\n;return Rink})()').join(',\n');
 const compare=read('tools/goalies.html').replace('/*ENGINES*/',()=>pair).replace('/*SCENES*/',()=>read('tools/goalie-scenes.js'));
 fs.writeFileSync(path.join(dir,'goalies.html'),compare+'\n');
 fs.writeFileSync(path.join(dir,'lab.html'),lab+'\n');
 console.log(dir)
}
