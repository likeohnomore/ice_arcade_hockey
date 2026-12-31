'use strict';
// Localize presentation only. The simulation, events, bindings and save schema
// keep their original values, including while a lobby is being translated.
Rink.i18n=(()=>{
 const key='led.locale.v1', codes=['ru','en','ja'];
 const ice=[
  [[[4,28],[88,28],[88,52],[62,52],[62,104],[88,104],[88,128],[4,128],[4,104],[30,104],[30,52],[4,52]],
   [[118,28],[194,28],[194,54],[132,54],[132,102],[194,102],[194,128],[118,128],[100,110],[100,46]],
   [[206,28],[302,28],[302,52],[237,52],[237,66],[290,66],[290,89],[237,89],[237,104],[302,104],[302,128],[206,128]]],
  [[[4,0],[39,0],[39,17],[4,17]],[[49,0],[84,0],[84,17],[49,17]]]
 ];
 const active=typeof MutationObserver==='function'&&typeof document!=='undefined'&&document.documentElement;
 const cyr=/[А-Яа-яЁё]/, textMap=new WeakMap(),attrsMap=new WeakMap(),logos=new WeakMap();
 const attrs=['aria-label','title','alt','placeholder','aria-description','aria-valuetext','data-deke'];
 const words=new Map(),casefold=new Map(),cache=new Map();
 let language='ru',fragments,observer;
 const normalize=s=>s.trim().replace(/\s+/g,' ');
 function choose(saved,languages){
  if(codes.includes(saved))return saved;
  for(const item of languages){
   const code=item.toLowerCase().split('-')[0];
   if(codes.includes(code))return code
  }
  return 'en'
 }
 function use(code){
  language=code;cache.clear();words.clear();casefold.clear();
  if(code==='ru')return;
  const col=codes.indexOf(code);
  for(const row of Rink.lexicon){
   const ru=normalize(row[0]),en=row[col]||row[1];
   words.set(ru,en);
   if(!casefold.has(ru.toLowerCase()))casefold.set(ru.toLowerCase(),en)
  }
  // Prefer entire captions. For scores and numbered messages use the longest
  // matching pieces, respecting Cyrillic boundaries including the letter ё.
  if(!fragments){
   const parts=[...words.keys()].sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
   fragments=new RegExp('(^|[^а-яё])('+parts.join('|')+')(?![а-яё])','gi')
  }
 }
 function lookup(s){return words.get(s)??casefold.get(s.toLowerCase())}
 function t(value){
  if(language==='ru'||typeof value!=='string'||!cyr.test(value))return value;
  if(cache.has(value))return cache.get(value);
  let s=normalize(value),result=lookup(s);
  if(result==null){
   s=s.replace(/(\d+)-й период завершён/gi,(_,n)=>language==='ja'?'第'+n+'ピリオド終了':'Period '+n+' complete');
   result=s.replace(fragments,(_,prefix,k)=>prefix+(lookup(k)??k))
  }
  result=value.slice(0,value.length-value.trimStart().length)+result+value.slice(value.trimEnd().length);
  if(cache.size>=2048)cache.clear();
  cache.set(value,result);return result
 }
 function original(n){
  const pair=textMap.get(n);
  return pair&&pair[1]===n.data?pair[0]:n.data
 }
 function raw(el){
  if(language==='ru'||!el.childNodes)return el.textContent;
  if(el.nodeType===3)return original(el);
  return Array.from(el.childNodes,n=>n.nodeType===8?'':raw(n)).join('')
 }
 function same(el,value){
  return el.textContent===value||(language!=='ru'&&el.childNodes?.length===1&&original(el.firstChild)===value)
 }
 function updateText(n){
  if(!n.parentElement||/^(SCRIPT|STYLE|OPTION|TEXTAREA|NOSCRIPT)$/.test(n.parentElement.tagName))return;
  const source=original(n);
  if(!cyr.test(source))return;
  const out=t(source);
  if(out===n.data)return;
  textMap.set(n,[source,out]);n.data=out
 }
 function attribute(el,name){
  const value=el.getAttribute(name);
  if(!value)return;
  let map=attrsMap.get(el);
  const old=map?.get(name),source=old&&old[1]===value?old[0]:value,out=t(source);
  if(out===value)return;
  if(!map)attrsMap.set(el,map=new Map());
  map.set(name,[source,out]);el.setAttribute(name,out)
 }
 function visit(n){
  if(n.nodeType===3){updateText(n);return}
  if(n.nodeType!==1||n.matches('script,style,option,textarea,noscript'))return;
  if(n.hasAttributes())for(const k of attrs)if(n.hasAttribute(k))attribute(n,k);
  for(let child=n.firstChild;child;child=child.nextSibling)visit(child)
 }
 function apply(code,persist){
  if(!codes.includes(code))return;
  observer?.disconnect();use(code);
  if(persist)try{localStorage.setItem(key,code)}catch{}
  const $=id=>document.getElementById(id);
  document.documentElement.lang=code;
  $('langChoice').value=code;$('langCode').textContent=code.toUpperCase();
  for(const [id,index] of [['letters',0],['dots',1],['rpLetters',0],['rpDots',1]]){
   const el=$(id);if(!el)continue;
   if(!logos.has(el))logos.set(el,el.getAttribute('d'));
   el.setAttribute('d',code==='ru'?logos.get(el):ice[index].map(poly=>'M'+poly.map(v=>v.join(' ')).join('L')+'Z').join(' '))
  }
  visit(document.body);visit(document.querySelector('title'));
  for(const meta of document.querySelectorAll('meta[name=description],meta[name=application-name],meta[name=apple-mobile-web-app-title]'))attribute(meta,'content');
  if(code!=='ru')observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs})
 }
 function mount(){
  observer=new MutationObserver(records=>{
   for(const r of records){
    if(!r.target.isConnected)continue;
    if(r.type==='childList'){for(const n of r.addedNodes)if(n.isConnected)visit(n)}
    else if(r.type==='attributes')attribute(r.target,r.attributeName);
    else updateText(r.target)
   }
  });
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  const preview=new URLSearchParams(location.search).get('lang');
  apply(choose(codes.includes(preview)?preview:saved,navigator.languages||[navigator.language||'en']),false);
  const select=document.getElementById('langChoice');
  select.addEventListener('keydown',e=>e.stopPropagation());
  select.addEventListener('change',()=>{apply(select.value,true);select.blur()})
 }
 if(active)document.addEventListener('DOMContentLoaded',mount,{once:true});
 return {ice,get language(){return language},t,raw,same,choose}
})();
