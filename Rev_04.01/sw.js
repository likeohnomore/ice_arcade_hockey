'use strict';
// Кэш привязан к пути этой игры. Другие игры того же аккаунта GitHub Pages не затрагиваются.
const base=self.registration.scope;
const prefix='led-hockey:'+base+':';
const version=prefix+'d8c5c5e39589759d';
const index=new URL('index.html',base).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version);
 const response=await fetch(index,{cache:'reload'});
 if(!response.ok)throw Error('Не загружена игра');
 const html=await response.clone().text();
 const files=['manifest.webmanifest','icons/apple-touch-icon.png','icons/ice-192.png','icons/ice-512.png','icons/ice-maskable.png'];
 for(const m of html.matchAll(/<(?:script src|link href)="((?:css|js)\/[\w.-]+)"/g))files.push(m[1]);
 await cache.addAll(files.map(f=>new Request(new URL(f,base),{cache:'reload'})));
 await cache.put(index,response)
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||!request.url.startsWith(base))return;
 const url=new URL(request.url);
 url.search='';url.hash='';
 const main=url.href===base||url.href===index;
 if(!main&&!/^(icons\/|js\/|css\/|manifest\.webmanifest$)/.test(url.href.slice(base.length)))return;
 event.respondWith((async()=>{
  const cache=await caches.open(version);
  return (await cache.match(main?index:request))||fetch(request)
 })())
});
