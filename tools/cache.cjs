// Проверка и подготовка версии автономной игры. Использовать после изменения ресурсов.
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const read=(dir,f)=>fs.readFileSync(path.join(dir,f));
const marker=/\/\* bundle \*\/[\s\S]*?\/\* end \*\//;
function pack(dir,source,options={}){
 const index=read(dir,'index.html'),html=index.toString();
 const revision=html.match(/<meta name="version" content="Rev ([\w.]+)"/)[1];
 const paths=['index.html','manifest.webmanifest','icons/apple-touch-icon.png',
  ...JSON.parse(read(dir,'manifest.webmanifest')).icons.map(i=>i.src.replace(/^\.\//,'')),
  ...Array.from(html.matchAll(/<(?:script src|link href)="((?:css|js)\/[\w.-]+)"/g),m=>m[1])];
 const files={};
 for(const file of new Set(paths)){
  if(file==='js/sound-data.js'){
   // У этой сборки тот же звуковой банк, что и у предыдущей.
   if(options.bank){files[file]='git:'+options.bank;continue}
   const data=read(dir,file);
   files[file]='git:'+crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex')
  }else files[file]=sha(read(dir,file))
 }
 const archiveHTML=html.replace('<link rel="manifest" href="./manifest.webmanifest">','<meta name="led-channel" content="../play/">');
 const archive=options.single?null:{path:'Rev_'+revision,index:sha(archiveHTML)};
 if(!marker.test(source))throw Error('Не найдена таблица кэша');
 const id=sha(JSON.stringify([files,archive,source.replace(marker,'')])).slice(0,20);
 const worker=source.replace(marker,()=>'/* bundle */'+JSON.stringify({revision,id,files,archive},null,1)+'/* end */');
 return {id,worker,archiveHTML,files}
}
module.exports=pack;
if(require.main===module){
 const worker=read(root,'sw.js').toString();
 const result=pack(root,worker);
 if(process.argv.includes('--check')){
  if(worker!==result.worker)throw Error('Обновите список ресурсов командой node tools/cache.cjs')
 }else fs.writeFileSync(path.join(root,'sw.js'),result.worker);
 console.log(result.id,Object.keys(result.files).length)
}
