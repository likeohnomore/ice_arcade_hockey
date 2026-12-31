'use strict';
// Node 20+. Проверяет рабочий sw.js с изолированными моделями сети, CacheStorage и окон.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const pack=require('../tools/cache.cjs'),dir=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(dir,f)),source=read('sw.js').toString();
const testBank=process.env.LED_TEST_BANK==='1';
const release=pack(dir,source,testBank?{bank:'96e57a42c0edae425fef5d9b6191096c1476d7e3'}:{});
assert.equal(release.worker,source,'Список ресурсов не соответствует сборке');
const store=new Map(),base='https://hockey.test/ice/play/',prior='led-hockey:https://hockey.test/ice/Rev_07.02g.1/:old';
const files=Object.keys(release.files),app={id:'a',url:base+'?start',frameType:'top-level'};
const caches={
 async open(key){
  if(store.has(key))return store.get(key);
  const items=new Map(),cache={items,async match(k){return items.get(k)?.clone()},
   async put(k,r){if(limit&&k.endsWith(limit))throw Error('quota');items.set(k,r)},
   async delete(k){return items.delete(k)},async keys(){return [...items.keys()].map(url=>({url}))}};
  store.set(key,cache);return cache
 },
 async keys(){return [...store.keys()]},async delete(key){return store.delete(key)}
};
let online=true,other=false,skipped=0,limit='',bad='',once='',count=0;
function worker(id,scope=base){
 const listeners={},self={registration:{scope},clients:{async claim(){},async matchAll(){
  return [app,{id:'outside',url:'https://hockey.test/other/'},...(other?[{id:'tab',url:base+'index.html'}]:[])]
 }},skipWaiting:async()=>{skipped++},addEventListener:(k,fn)=>listeners[k]=fn};
 let code=source.replace('"id": "'+release.id+'"','"id": "'+id+'"');
 const stub=Buffer.from('Rink.soundData={};');
 if(testBank){
  const digest=crypto.createHash('sha1').update('blob '+stub.length+'\0').update(stub).digest('hex');
  code=code.replaceAll(release.files['js/sound-data.js'].slice(4),digest)
 }
 async function fetch(url){
  count++;if(!online)throw Error('offline');
  const f=url.slice(scope.length).split('?')[0];
  if(f===once){
   if(!url.includes('?led='))return new Response('stale asset');
   once=''
  }
  const data=testBank&&f==='js/sound-data.js'?stub:f==='index.html'&&scope!==base?release.archiveHTML:read(f);
  return new Response(f===bad?'mixed release':data)
 }
 vm.runInNewContext(code,{self,fetch,caches,crypto:crypto.webcrypto,URL,TextEncoder,Request,Response,console});
 const wait=(k,arg={})=>{let done;listeners[k]({...arg,waitUntil:x=>done=x});return done};
 return {
  install:()=>wait('install'),activate:()=>wait('activate'),
  async query(type){let result;await wait('message',{source:app,data:{type},ports:[{postMessage:r=>result=r}]});return result},
  get(f,opts){let result;listeners.fetch({request:new Request(new URL(f,scope),opts),respondWith:v=>result=v});return result}
 }
}
(async()=>{
 await caches.open(prior);await caches.open('other-project');
 const a=worker('A'),b=worker('B');
 bad='js/sound-data.js';await assert.rejects(a.install(),/сборки/);bad='';
 await a.install();await a.activate();assert((await a.query('VERIFY')).ready);assert.equal(skipped,0);
 const start=count;online=false;
 for(const f of [...files,'','?source=home','index.html?q=1','js/install.js?v=7']){
  const res=await a.get(f);assert.equal(res.status,200,f);assert((await res.arrayBuffer()).byteLength>0)
 }
 assert.equal(count,start);assert.equal(a.get('qa-menu.html'),undefined);
 assert.equal(a.get('../other/'),undefined);assert.equal(a.get('index.html',{method:'POST'}),undefined);
 console.log('OK offline',files.length,'resources, no network',testBank?'(test audio)':'');
 await assert.rejects(b.install(),/offline/);online=true;
 for(const name of ['js/install.js','index.html','manifest.webmanifest']){
  bad=name;await assert.rejects(b.install(),/сборки/);bad='';
  assert((await a.query('VERIFY')).ready);assert(!store.has('led-hockey:'+base+':B'))
 }
 limit='css/menu.css';await assert.rejects(b.install(),/quota/);limit='';
 limit='js/sound-data.js';once='index.html';await b.install();assert.equal(once,'');assert((await a.query('STATUS')).ready);
 other=true;assert((await b.query('APPLY')).busy);assert.equal(skipped,0);
 other=false;assert((await b.query('APPLY')).applying);assert.equal(skipped,1);
 await b.activate();assert(!store.has('led-hockey:'+base+':A'));assert(store.has(prior)&&store.has('other-project'));
 const cache=await caches.open('led-hockey:'+base+':B');
 cache.items.delete(base+'js/install.js');online=false;
 assert.equal((await b.get('js/install.js')).status,503);assert(!(await b.query('STATUS')).ready);
 online=true;bad='js/install.js';assert.equal((await b.get('js/install.js')).status,503);bad='';
 assert((await b.query('REPAIR')).ready);
 console.log('OK broken network, mixed assets, quota, waiting tabs, cache isolation, recovery');
 const archive=worker('archive','https://hockey.test/ice/Rev_07.03a.4/');
 await archive.install();await archive.activate();online=false;
 assert.match(await (await archive.get('')).text(),/name="led-channel"/);
 assert.match(await (await b.get('')).text(),/rel="manifest"/);
 assert((await b.query('VERIFY')).ready);console.log('OK archive and play side by side');
 const ref=(await b.query('STATUS')).bank;
 const item=await (await caches.open(ref.key)).match(ref.url);
 await caches.delete(ref.key);assert(!(await b.query('STATUS')).ready);
 const original=await caches.open('led-hockey:'+base+':5e28c67e2c33f93f9117');
 original.items.set(base+'js/sound-data.js',item);
 original.items.set(base+'index.html',new Response('old'));
 online=true;const c=worker('C');await c.install();await c.activate();online=false;
 assert.equal(original.items.size,1);
 assert((await c.query('VERIFY')).ready);
 assert.equal((await archive.get('js/sound-data.js')).status,200);
 original.items.clear();assert.equal((await c.get('js/sound-data.js')).status,503);
 limit='';online=true;assert((await c.query('REPAIR')).ready);
 console.log('OK shared bank, in-place upgrade without duplicate writes, recovery')
})().catch(err=>{console.error(err);process.exitCode=1});
