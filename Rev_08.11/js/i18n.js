'use strict';
// Localize presentation only. The simulation, events, bindings and save schema
// keep their original values, including while a lobby is being translated.
Rink.i18n=(()=>{
 const key='led.0811.locale.v1', codes=['ru','en','ja',...Object.keys(Rink.countries)];
 const ice=[
  [[[4,28],[88,28],[88,52],[62,52],[62,104],[88,104],[88,128],[4,128],[4,104],[30,104],[30,52],[4,52]],
   [[118,28],[194,28],[194,54],[132,54],[132,102],[194,102],[194,128],[118,128],[100,110],[100,46]],
   [[206,28],[302,28],[302,52],[237,52],[237,66],[290,66],[290,89],[237,89],[237,104],[302,104],[302,128],[206,128]]],
  [[[4,0],[39,0],[39,17],[4,17]],[[49,0],[84,0],[84,17],[49,17]]]
 ];
 const active=typeof MutationObserver==='function'&&typeof document!=='undefined'&&document.documentElement;
 const decimal=/\d,\d/;
 const cyr=/[А-Яа-яЁё]/, textMap=new WeakMap(),attrsMap=new WeakMap(),logos=new WeakMap();
 const attrs=['aria-label','title','alt','placeholder','aria-description','aria-valuetext','data-deke'];
 const words=new Map(),casefold=new Map(),cache=new Map();
 let language='ru',fragments,observer;
 const normalize=s=>s.trim().replace(/\s+/g,' ');
 function supported(value){
  if(typeof value!=='string')return;
  const tag=value.toLowerCase().replace(/_/g,'-');
  if(tag==='zh'||tag.startsWith('zh-'))return 'zh-Hans';
  const base=tag.split('-')[0];
  return codes.includes(base)?base:undefined
 }
 function choose(saved,languages){
  if(supported(saved))return supported(saved);
  for(const item of languages){
   const code=supported(item);
   if(codes.includes(code))return code
  }
  return 'en'
 }
 const clubRows=new Map(Rink.localTeams.clubs.map(row=>[row[0],row]));
 // Match full-width text and either Japanese syllabary. Only the search key changes.
 const searchKey=s=>s.normalize('NFKC').toLowerCase().replace(/ё/g,'е')
  .replace(/\p{Script=Latin}\p{M}*/gu,c=>c.normalize('NFD').replace(/\p{M}/gu,''))
  .replace(/ı/g,'i').replace(/ß/g,'ss')
  .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s.’'・-]/g,'');
 function matches(c,query){
  if(!query)return true;
  const row=clubRows.get(c.id);
  const fields=[c.name,c.abbr,t(c.name),t(c.abbr)];
  if(language==='ja'&&row)fields.push(row[7],row[8],row[7]+row[5].replace(/^[一-龯]+/u,''));
  const term=searchKey(query);
  return fields.some(field=>searchKey(field).includes(term))
 }
 function sortName(c){
  return language==='ja'?clubRows.get(c.id)?.[7]||t(c.name):t(c.name)
 }
 function use(code){
  language=code;cache.clear();words.clear();casefold.clear();
  if(code==='ru')return;
  const col=codes.indexOf(code),pack=Rink.countries[code];
  function add(row,local){
   const ru=normalize(row[0]),en=local||row[col]||row[1];
   words.set(ru,en);
   if(!casefold.has(ru.toLowerCase()))casefold.set(ru.toLowerCase(),en)
  }
  Rink.lexicon.forEach((row,i)=>add(row,pack?.ui[i]));
  for(const [id,ru,abbr,en,us,ja,jp] of clubRows.values()){
   const team=pack?.clubs[id];
   add([ru,en,ja],team?.name);add([abbr,us,jp],team?.abbr)
  }
  Rink.localTeams.players.forEach((row,i)=>add(row,pack?.players[i]));
  // Prefer entire captions. For scores and numbered messages use the longest
  // matching pieces, respecting Cyrillic boundaries including the letter ё.
  if(!fragments){
   fragments=new Map();
   for(const key of [...words.keys()].sort((a,b)=>b.length-a.length)){
    const phrase=key.toLowerCase(),first=/[а-яё]+/.exec(phrase);
    if(!first)continue;
    if(!fragments.has(first[0]))fragments.set(first[0],[]);
    fragments.get(first[0]).push({phrase,offset:first.index})
   }
  }
 }
 // The opening quote may be part of a translated fragment. The closing
 // delimiter after a variable club, action or move has no Cyrillic token.
 const quotes={ja:'「」',de:'„“',cs:'„“',sk:'„“',sv:'””',fi:'””',fr:'«»',kk:'«»'};
 function compose(s){
  const lower=s.toLowerCase(),re=/[а-яё]+/g;
  let m,start=0,out='';
  while((m=re.exec(lower))){
   const choices=fragments.get(m[0]);
   if(!choices)continue;
   for(const {phrase,offset} of choices){
    const from=m.index-offset,to=from+phrase.length;
    if(from<start||!lower.startsWith(phrase,from)||(cyr.test(phrase.slice(-1))&&cyr.test(s.charAt(to))))continue;
    const token=s.slice(from,to);
    out+=s.slice(start,from)+(lookup(token)??token);
    start=to;re.lastIndex=to;break
   }
  }
  const result=out+s.slice(start);
  if(!s.includes('»')||!result.includes('»'))return result;
  const pair=quotes[language]||'“”';
  return result.replace(/[«»]/g,char=>pair[char==='«'?0:1])
 }
 function lookup(s){return words.get(s)??casefold.get(s.toLowerCase())}
 function t(value){
  if(language==='ru'||typeof value!=='string'||(!cyr.test(value)&&!decimal.test(value)))return value;
  if(cache.has(value))return cache.get(value);
  let s=normalize(value),result=lookup(s);
  if(result==null){
   const forms=Rink.countries[language]?.forms;
   s=s.replace(/(\d+)-й период завершён/gi,(_,n)=>forms?forms[1].replace('%',n):language==='ja'?'第'+n+'ピリオド終了':'Period '+n+' complete');
   s=s.replace(/(\d+)-й период/gi,(_,n)=>forms?forms[0].replace('%',n):language==='ja'?'第'+n+'ピリオド':'Period '+n);
   s=s.replace(/против команды «([^»]+)»/g,(_,name)=>(forms?forms[2]+' ':language==='ja'?'対 ':'vs ')+name);
   result=compose(s);
   if(['en','ja','ko','zh-Hans'].includes(language))result=result.replace(/(\d),(?=\d)/g,'$1.')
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
 // In gamepad instructions this is an adverbial phrase, on the Cup dock an action.
 function caption(el,source){
  if(language!=='ru'&&source&&source.startsWith('В меню')&&el.closest('.backC'))return t('В главное меню');
  if(el.tagName==='SMALL'&&el.parentElement?.id==='benchB'&&source==='Замены'){
   const compact={fr:'Chang.',tr:'Değiş.',kk:'Ауыс.',sk:'Stried.'};
   if(compact[language])return compact[language]
  }
  return t(source)
 }
 function updateText(n){
  if(!n.parentElement||/^(SCRIPT|STYLE|OPTION|TEXTAREA|NOSCRIPT)$/.test(n.parentElement.tagName))return;
  const source=original(n);
  if(!cyr.test(source)&&!decimal.test(source))return;
  // The self-pass and an icing call share the same Russian caption.
  let out=caption(n.parentElement,source);
  if(language!=='ru'&&n.parentElement.id==='pass'){
   if(source==='ПРОБРОС')out=Rink.countries[language]?.forms[3]||(language==='ja'?'バンク':'BANK');
   if(source==='ТОЧНО')out=Rink.countries[language]?.forms[4]||(language==='ja'?'狙う':'AIM')
  }
  if(out===n.data)return;
  textMap.set(n,[source,out]);n.data=out
 }
 function attribute(el,name){
  const value=el.getAttribute(name);
  if(!value)return;
  let map=attrsMap.get(el);
  const old=map?.get(name),source=old&&old[1]===value?old[0]:value,out=caption(el,source);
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
  $('langChoice').value=code;$('langCode').textContent=code.split('-')[0].toUpperCase();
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
  try{saved=localStorage.getItem(key)??localStorage.getItem('led.release.1.locale.v1')??localStorage.getItem('led.0810.locale.v1')??localStorage.getItem("led.0809.locale.v1")??localStorage.getItem("led.0808.locale.v1")??localStorage.getItem("led.0807.locale.v1")??localStorage.getItem("led.0806.locale.v1")??localStorage.getItem("led.0805.locale.v1")??localStorage.getItem("led.0804.locale.v1")??localStorage.getItem("led.0803.locale.v1")??localStorage.getItem("led.0802.locale.v1")??localStorage.getItem("led.0801.locale.v1")??localStorage.getItem("led.locale.v1")}catch{}
  const preview=new URLSearchParams(location.search).get('lang');
  apply(choose(supported(preview)||saved,navigator.languages||[navigator.language||'en']),false);
  const select=document.getElementById('langChoice');
  // Native picker for touch and mouse. The in-game list also works with a pad.
  select.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.code==='Tab')return;
   if(['Enter','Space'].includes(e.code)){
    e.preventDefault();e.stopPropagation();if(!e.repeat)Rink.design.languages()
   }else if(e.code==='Escape'){
    e.stopPropagation();select.blur()
   }
  });
  select.addEventListener('change',()=>{
   apply(select.value,true);select.blur();
   if(preview)try{
    const url=new URL(location.href);url.searchParams.delete('lang');history.replaceState(history.state,'',url)
   }catch{}
  })
 }
 if(active)document.addEventListener('DOMContentLoaded',mount,{once:true});
 return {ice,get language(){return language},t,raw,same,choose,matches,sortName,codes:codes.slice()}
})();
