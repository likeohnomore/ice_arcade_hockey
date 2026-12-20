// Сборка автономной копии. Запуск из любой папки, без внешних зависимостей.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').trimEnd();
const html=read('index.html')
 .replace(/<link href="(css\/[^"]+)" rel="stylesheet">/g,(_,file)=>'<style>\n'+read(file)+'\n</style>')
 .replace(/<script src="(js\/[^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>');
if(/<script\s+src=|<link[^>]+stylesheet/i.test(html))throw Error('Остались внешние зависимости');
const out=path.join(root,'Led_V03_5.html');
fs.writeFileSync(out,html+'\n');
console.log(out);


