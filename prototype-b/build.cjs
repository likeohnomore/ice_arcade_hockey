'use strict';
// This is an isolated menu study. Bundle the existing game without editing the alpha.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8');
const art=read('prototype/app.js');
const graphic=name=>art.split('const art'+name+'=`')[1].split('</svg>')[0]+'</svg>';
let html=read('index.html');
const logo=html.match(/<h1 class="name"[\s\S]*?<\/h1>/)[0].replace('class="name"','class="logoA"');
const home=read('prototype-b/home.html').replace('<!--LOGO-->',()=>logo)
 .replace('<!--CUP-->',()=>graphic('Cup')).replace('<!--SCHOOL-->',()=>graphic('School'));
const menu=read('prototype-b/menu.js').replace('/*SAMPLE*/',()=>read('prototype-b/sample.json').trim());
function patch(f){
 let s=read(f);
 const edit=(a,b)=>{assert.equal(s.split(a).length,2,'Check anchor '+f+' '+a);s=s.replace(a,()=>b)};
 const range=(a,b,out)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);edit(s.slice(i,j),out+'\n ')};
 if(f==='js/interface.js')range('function home(clubs,pair){','function resume()', 'function home(clubs,pair){Rink.design.home(clubs,pair)}');
 if(f==='js/roster-panel.js'){
  range('function pick(close=false,part,focus){','function list(focus=false){',`function apply(ids){
   if(!r.valid(ids))return;
   choice=ids.slice();
   try{localStorage.setItem(key,JSON.stringify(choice))}catch{}
   home()
  }
  function pick(){
   page='pick';
   Rink.design.choose(side,context?.clubs[0],club=>{
    if(context){closeContext(club);return}
    if(club){Rink.design.chooseClub(side,club);cursor=0}
    list()
   },context?null:()=>{returnToPicker=()=>pick();preview()})
  }`);
  edit('return {open,studio,browse','return {apply,open,studio,browse');
 }
 if(f==='js/ui.js'){
  edit("if(e.ctrlKey||e.altKey||e.metaKey)return;", "if(e.ctrlKey||e.altKey||e.metaKey||e.target?.tagName==='INPUT')return;");
  edit("const panel=$('panel');panel.dataset.screen","const panel=$('panel');panel.classList.toggle('groupedA',false);panel.dataset.screen");
  edit('});panel.scrollTop=0;', '});panel.scrollTop=0;Rink.design.group(panel,view.screen);');
  edit("'.list button')?.focus?.({preventScroll:true})","'.list button:not([hidden])')?.focus?.({preventScroll:true})");
  edit('function help(fromPause=false){','function help(fromPause=false){Rink.design.guide(fromPause)}\nfunction mobileHelp(fromPause=false){');
  edit('if(!view.touch){Rink.bind.show(fromPause);return}', '');
  edit('toggleSound, help, pauseGame','toggleSound, help, mobileHelp, pauseGame');
  edit("panels('Управление',phone+defense+tips,","panels('Настройки телефона',defense+tips+'<details><summary>Все подсказки для телефона</summary>'+gestures+phone+'</details>',");
  edit("const tips='<p><b>Финты на ходу.", "const gestures='<p><b>Финты на ходу.");
  edit("</p><b>Дополнительный ввод</b>", "</p>';\n const tips='<b>Дополнительный ввод</b>");
  edit("['Понятно',fromPause?pauseGame:lobby,'hot']","['Назад',()=>Rink.design.guide(fromPause,'touch'),'hot']");
  edit("if(view.screen==='home'&&e.code==='Enter'", "if(view.screen==='home'&&!$('playA').hidden&&e.code==='Enter'");
  const old=s.match(/const showResult=.*$/m)[0];
  const rematch=old.split("['Реванш',")[1].split(",'hot']")[0];
  edit(old,`const showResult=()=>{if(!review){view.screen='end';panels('Матч завершён',table+smart,[['Реванш',${rematch},'hot'],['В главное меню',lobby]]);return}
   Rink.design.result(review,table+smart,${rematch},lobby)};`);
 }
 if(f==='js/cup-panel.js'){
  range("   ...(stats?[['Статистика матча'", "   ['Новый Кубок',setup", "   ...(stats?Rink.review.options(()=>hub(stats),lastReview,stats):[]),");
  edit('leave();persist();hub(stats)','leave();persist();if(lastReview)Rink.design.result(lastReview,stats,null,()=>hub(stats));else hub(stats)');
 }
 if(f==='js/review.js'){
  edit("version:'05.07a'","version:'06.01b'");
  edit('Led_05.07a_match_','Led_06.01b_match_');
  edit('function markup(data){','function markup(data,full){');
  edit('function options(returnTo,data=capture()){',"function options(returnTo,data=capture(),full=''){");
  edit("ui.panels('Разбор матча',markup(data),","ui.panels('Разбор матча',markup(data,full),");
  edit("Моя игра</button></div>'+","Моя игра</button>'+(full?'<button aria-pressed=\"false\">Протокол</button>':'')+'</div>'+");
  edit("personal(data)+'</div>'+","personal(data)+'</div>'+(full?'<div class=\"reviewPage\" hidden>'+full+'</div>':'')+");
  edit('Лёд  /  Команды  /  05.07a','Лёд  /  Аналитика  /  06.01b');
 }
 if(f==='js/controls.js')edit("view.screen==='help')$('panel').querySelector('.list button').click()", "view.screen==='help')$('panel').querySelector('.list button:last-child').click()");
 if(f==='js/controls.js')edit("addEventListener('keydown',e=>{",`addEventListener('keydown',e=>{
 if(e.code==='Escape'&&Rink.design.back()){e.preventDefault();return}
 if(view.screen==='catalog'&&e.target?.tagName==='INPUT')return;`);
 if(f==='js/gamepad.js'){
  edit("if(press(1)||press(9)&&view.screen==='pause'){","if(press(1)||press(9)&&view.screen==='pause'){\n  if(Rink.design.back())return;");
  edit("view.screen==='home'?$('playFive'):available[0]","view.screen==='home'&&available.includes($('playFive'))?$('playFive'):available[0]");
 }
 if(f==='js/ui.js'||f==='js/gamepad.js')edit("'home','drills','pause','end','review'","'home','drills','pause','end','review','catalog','guideA','bench'");
 if(f==='js/bindings.js'){
  edit('Тренировка → Школа финтов','Тренировка → Атака → Школа финтов');
  edit("if(!editing||e.target===$('bindCancel'))","if(!editing||e.target===$('emptyA')||e.target===$('bindCancel'))");
  edit("$('bindCover').hidden=true;", "if($('emptyA'))$('emptyA').remove();$('bindCover').hidden=true;");
  edit('if(!group[action]||occupied.includes(group[action][0]))','if(!group[action]||(group[action][0]!=null&&occupied.includes(group[action][0])))');
  edit('for(const val of list){','for(const val of list){if(val===null)continue;');
  edit("map[current].pass.map(n=>label(n)).join(' или ')", "map[current].pass.filter(n=>n!=null).map(n=>label(n)).join(' или ')||'Не назначено'");
  edit('function label(code,dev=current){',"function label(code,dev=current){if(code==null)return 'Не назначено';");
  edit('label(map[dev][action][0],dev)', 'label(map[dev][action].find(v=>v!=null),dev)');
  edit('map[dev][a]?.some(test)','map[dev][a]?.some(v=>v!=null&&test(v))');
  edit('Если кнопка занята, действия обменяются кнопками.','Если кнопка занята, прежнее назначение очистится.');
  edit("const from=lookupCode(dev,code),old=group[action][index];","const from=lookupCode(dev,code);");
  edit('if(from)group[from][group[from].indexOf(code)]=old;','if(from)group[from][group[from].indexOf(code)]=null;');
  edit("actionName(from)+' — '+label(old)","actionName(from)+' — '+hint(from,current)");
  edit('back=fromPause?ui.pauseGame:ui.lobby;', 'back=()=>Rink.design.guide(fromPause,current);');
  edit("$('bindCancel').textContent='Отмена · Esc';",`$('bindCancel').textContent='Отмена · Esc';
   if(!$('emptyA'))$('bindCancel').insertAdjacentHTML('beforebegin','<button class="btn" id="emptyA">Очистить</button>');
   $('emptyA').onclick=()=>{
    if(!editing)return;
    const group=copy(map[current]);group[action][index]=null;
    if(set(current,group)){save();cancel();paint();note(actionName(action)+' · '+hint(action,current),'warn')}
   };`);
 }
 if(['js/lens-panel.js','js/perf-window.js','js/device-test.js'].includes(f))s=s.replaceAll('05.07a','06.01b');
 require('./patch.cjs')(f,edit,range,read);
 if(f==='js/ui.js'){
  const part=s.slice(s.indexOf(' const hasResult=drill'),s.indexOf(' // Свободный лёд'));
  edit(part,part.replaceAll("$('status')","statusB"));
  edit("if(!$('status').hidden&&!view.demonstrating){","if(!statusB.hidden&&!view.demonstrating){")
 }
 return s.replaceAll('localStorage.','studyStorage.');
}
const storage=`const studyStorage=Object.fromEntries(['getItem','setItem','removeItem'].map(method=>
 [method,(key,...args)=>localStorage[method]('led.0601b.'+key,...args)]));`;
const tag=s=>'<script>\n'+s+'\n</script>';
html=html.replace('content="Rev 05.07a"','content="Rev 06.01b"').replace(/<section id="home">[\s\S]*?<\/section>/,()=>home)
 .replace('<button class="icon" id="pause"','<button class="icon" id="benchB" hidden aria-label="Замены">⇄<small>Замены</small></button>\n<button class="icon" id="pause"')
 .replace(/<title>.*?<\/title>/,'<title>Лёд · 06.01b</title>')
 .replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]+>\s*/g,'')
 .replace('<script src="js/install.js"></script>','')
 .replace(/<link href="(css\/[^"]+)" rel="stylesheet">/g,(_,f)=>'<style>\n'+read(f)+'\n</style>')
 .replace('</head>',()=>'<style>\n'+read('prototype/font.css')+'\n'+read('prototype-b/style.css')+'\n'+read('prototype-b/mobile.css')+'\n</style>\n</head>')
 .replace(/<script src="(js\/[^"]+)"><\/script>/g,(_,f)=>(f==='js/world.js'?tag(storage):'')+(f==='js/ui.js'?tag(menu):'')+tag(patch(f)))
 .replace(/[ \t]+$/gm,'');
assert(!html.match(/<(script src|link href|link rel="manifest")/));
fs.writeFileSync(path.join(root,'Led_Rev_06.01b.html'),html.trimEnd()+'\n');
