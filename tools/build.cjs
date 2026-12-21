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
const out=path.join(root,'Led_Rev_03.09a.html');
fs.writeFileSync(out,html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]+>\s*/g,'')+'\n');
console.log(out);
if(process.argv[2]){
 const dir=path.resolve(process.argv[2]);
 if(dir===root)throw Error('Для публикации выберите отдельную папку');
 fs.mkdirSync(dir,{recursive:true});
 for(const name of ['manifest.webmanifest','icons'])
  fs.cpSync(path.join(root,name),path.join(dir,name),{recursive:true});
 const hash=require('node:crypto').createHash('sha256').update(html).update(read('manifest.webmanifest')).update(read('sw.js'));
 for(const name of fs.readdirSync(path.join(root,'icons')).sort())hash.update(fs.readFileSync(path.join(root,'icons',name)));
 fs.writeFileSync(path.join(dir,'sw.js'),read('sw.js').replace('03.09a-1',hash.digest('hex').slice(0,16))+'\n');
 fs.writeFileSync(path.join(dir,'index.html'),html+'\n');
 const engine=read('index.html').split('<script src="js/view.js">')[0];
 const scripts=Array.from(engine.matchAll(/<script src="(js\/[^"]+)"><\/script>/g),m=>'<script>\n'+read(m[1])+'\n</script>').join('\n');
 const lab=read('tools/lab.html').replace('<!--ENGINE-->',()=>scripts).replace('/*POSITIONS*/',()=>read('tests/positions.json'));
 fs.writeFileSync(path.join(dir,'lab.html'),lab+'\n');
 console.log(dir)
}
