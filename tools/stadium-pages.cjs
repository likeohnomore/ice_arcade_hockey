// Publish only to a new version directory, never overwrite play or historical builds.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),parent=path.resolve(process.argv[2]||'../Pages_08.11');
const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const pack=require('./cache.cjs')(root,worker);
if(pack.worker!==worker)throw Error('Run node tools/cache.cjs first');
if(!fs.existsSync(path.join(parent,'.git')))throw Error('Choose a Pages checkout');
const dest=path.join(parent,JSON.parse(worker.split('/* bundle */')[1].split('/* end */')[0]).archive.path);
fs.mkdirSync(dest);
for(const name of [...Object.keys(pack.files),'sw.js','Kits_Rev_05.05.svg','qa-input.html','qa-language.html','qa-menu.html','qa-pwa.html']){
 const file=path.join(dest,name);fs.mkdirSync(path.dirname(file),{recursive:true});
 if(name==='index.html')fs.writeFileSync(file,pack.archiveHTML);
 else fs.copyFileSync(path.join(root,name),file)
}
fs.cpSync(path.join(root,'models'),path.join(dest,'models'),{recursive:true});
console.log(dest,pack.id,Object.keys(pack.files).length)
