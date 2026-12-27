'use strict';
// This is an isolated menu study. Bundle the existing game without editing the alpha.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n?/g,'\n');
const art=read('prototype/app.js');
const graphic=name=>art.split('const art'+name+'=`')[1].split('</svg>')[0]+'</svg>';
let html=read('index.html');
const logo=html.match(/<h1 class="name"[\s\S]*?<\/h1>/)[0].replace('class="name"','class="logoA"');
const home=read('prototype-e/home.html').replace('<!--LOGO-->',()=>logo)
 .replace('<!--CUP-->',()=>graphic('Cup')).replace('<!--SCHOOL-->',()=>graphic('School'));
const menu=read('prototype-e/menu.js').replace('/*SAMPLE*/',()=>read('prototype-e/sample.json').trim());
const shell=read('prototype-e/shell.js');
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
  edit('});panel.scrollTop=0;', '});panel.scrollTop=0;Rink.design.group(panel,view.screen);Rink.chromeUI.mount(panel,view.screen);');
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
 if(f==='js/main.js')edit("if(globalThis.location?.hash==='#kits')", "if(globalThis.location?.hash==='#cup')Rink.cupPanel.preview();\nif(globalThis.location?.hash==='#kits')");
 if(f==='js/cup-panel.js'){
  edit('return {open,back,checkpoint,finish,leave,updateRules,exitOption,matchTitle:', 'return {open,back,preview,checkpoint,finish,leave,updateRules,exitOption,matchTitle:');
  range(' // Соседние строки',' function resumeData()',read('prototype-e/bracket.js').replace('/*TROPHY*/',()=>graphic('Cup')));

  range("   ...(stats?[['Статистика матча'", "   ['Новый Кубок',setup", "   ...(stats?Rink.review.options(()=>hub(stats),lastReview,stats):[]),");
  edit('leave();persist();hub(stats)','leave();persist();if(lastReview)Rink.design.result(lastReview,stats,null,()=>hub(stats));else hub(stats)');
 }
 if(f==='js/review.js'){
  edit("version:'05.07a'","version:'06.01e'");
  edit('Led_05.07a_match_','Led_06.01e_match_');
  edit('function markup(data){','function markup(data,full){');
  edit('function options(returnTo,data=capture()){',"function options(returnTo,data=capture(),full=''){");
  edit("ui.panels('Разбор матча',markup(data),","ui.panels('Разбор матча',markup(data,full),");
  edit("Моя игра</button></div>'+","Моя игра</button>'+(full?'<button aria-pressed=\"false\">Протокол</button>':'')+'</div>'+");
  edit("personal(data)+'</div>'+","personal(data)+'</div>'+(full?'<div class=\"reviewPage\" hidden>'+full+'</div>':'')+");
  edit('Лёд  /  Команды  /  05.07a','Лёд  /  Аналитика  /  06.01e');
 }
 if(f==='js/controls.js')edit("view.screen==='help')$('panel').querySelector('.list button').click()", "view.screen==='help')$('panel').querySelector('.dockC button').click()");
 if(f==='js/controls.js')edit("addEventListener('keydown',e=>{",`addEventListener('keydown',e=>{
 if(e.code==='Escape'&&Rink.design.back()){e.preventDefault();return}
 if(view.screen==='catalog'&&e.target?.tagName==='INPUT')return;`);
 if(f==='js/ui.js')edit("'home','drills','pause','end','review'","'home','drills','pause','end','review','catalog','guideA','bench','roster','cup','injury','strategy','specialPlan','pace','difficulty','rules','ruleConfirm','graphics','benchDrills','ruleSchool','penaltyMenu','example'");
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
 if(['js/lens-panel.js','js/perf-window.js','js/device-test.js'].includes(f))s=s.replaceAll('05.07a','06.01e');
 require('./patch.cjs')(f,edit,range,read);
 if(f==='js/ui.js'){
  const part=s.slice(s.indexOf(' const hasResult=drill'),s.indexOf(' // Свободный лёд'));
  edit(part,part.replaceAll("$('status')","statusB"));
  edit("if(!$('status').hidden&&!view.demonstrating){","if(!statusB.hidden&&!view.demonstrating){")
 }
 if(f==='js/ui.js'){
  edit('function resumeGame(){if(state.medical?.choice)return;','function resumeGame(){if(state.medical?.choice)return;Rink.pad.resetMenu?.();');
  edit('view.screen=\'play\';clearInput();match.begin','view.screen=\'play\';Rink.pad.resetMenu?.();clearInput();match.begin');
  edit("if(['pause','end','drills'].includes(view.screen))","if(view.screen==='drills')");
 }
 if(f==='js/interface.js'){
  edit('const rects=buttons.map(b=>{const r=b.getBoundingClientRect();return {b,x:r.left+r.width/2,y:r.top+r.height/2}});',
   "const rects=buttons.map(Rink.chromeUI.point);");
 }
 if(['js/draw-panel.js','js/lessons.js'].includes(f))
  edit("const buttons=$('panel').querySelectorAll('button');","const buttons=$('panel')._actions||$('panel').querySelectorAll('button');");
 if(f==='js/gamepad.js'){
  edit("let active=null,lastNav=0,nav=0,screen='',selection=null,enabled=true,horizontal=0;","let active=null,enabled=true;");
  edit("let samples=new Map(),reserveNeutral=false;","let samples=new Map();");
  edit("active=null;screen='';selection=null;","active=null;padMenu.reset();");
  range('function menu(move,press,now,lr){','  if(lens)Rink.lensPanel.close();',
   read('prototype-e/pad-menu.js')+"\nfunction menuBack(root,lens){\n  if(Rink.design.back())return;");
  range("  else if(view.screen==='help')available.at(-1).click();","// Внутри одного вызова",
   "  else if(['help','example'].includes(view.screen))root.querySelector('.backC')?.click();\n}");
  range("  const move=b[12]"," }else if(fire('pause'))","  padMenu.poll(b,lx,ly,press,now);");
  edit("}else if(fire('pause')){ui.pauseGame();screen=''}","}else if(fire('pause')){padMenu.fromIce(b,lx,ly);ui.pauseGame()}");
  edit("Rink.benchPanel.open();screen=''","padMenu.fromIce(b,lx,ly);Rink.benchPanel.open()");
  edit("   screen='';","");
  edit("if(view.device!=='pad'&&(b.some","if(view.screen!=='play'&&view.device!=='pad')padMenu.reset();\n if(view.device!=='pad'&&(b.some");

  edit("if(n!==-1)Rink.bind.capture('pad',n);","if(n!==-1){padMenu.block();Rink.bind.capture('pad',n)}");
  edit("Object.assign(Rink.pad,{poll,axis,projectAxes});","Object.assign(Rink.pad,{poll,axis,projectAxes,resetMenu:padMenu.reset});");
  edit("if(n===9)Rink.bind.cancel();","if(n===9){padMenu.block();Rink.bind.cancel()}");
 }
 if(f==='js/controls.js')edit("if(e.code==='Escape'&&Rink.design.back())","if(e.code==='Escape'&&view.screen==='example'){$('panel').querySelector('.backC')?.click();return}\n if(e.code==='Escape'&&Rink.design.back())");
 if(f==='js/ui.js'){
  edit('Исходная скорость игры из 03.12b.','Максимальный темп. На реакцию остаётся меньше времени.');
  edit('Вернуть отрисовку 05.06d.1 до перезагрузки.','Переключить на резервную отрисовку до перезагрузки.');
 }
 if(f==='js/roster-panel.js'){
  edit("show('№'+m.number+' · '+m.name,bio+content,",
   "const jersey=(paused?s.uniform:teams().length===2?K.resolve(teams(),context?.host,context?.uniform):null)?.sets[side]||K.get(club);\n  show('№'+m.number+' · '+m.name,'<div class=\"playerC\">'+kit.shirt(jersey,m.number)+bio+content+'</div>',");
  edit("['‹ Пред.',()=>step(-1),'muted'],['След. ›',()=>step(1),'muted']","['‹ Предыдущий',()=>step(-1),'muted'],['Следующий ›',()=>step(1),'muted']");
 }
 // Maintain the option order for menus which restore focus by logical index.
 if(f==='js/bindings.js')edit("panel.scrollTop=0","panel.scrollTop=0;Rink.chromeUI.mount(panel,'bindings')");
 if(f==='js/lens-panel.js'){
  edit('id="camDone">Готово','id="camDone">‹　Назад');
  s=s.replace(/ЛЁД &nbsp; \/ &nbsp; Rev [\w.]+/,'ЛЁД &nbsp; / &nbsp; ИЗОБРАЖЕНИЕ');
 }
 for(const [selector,key] of [['.list button','_items'],['button','_actions']]){
  const query="$('panel').querySelectorAll('"+selector+"')";
  s=s.replaceAll(query+'[',"($('panel')."+key+'||'+query+')[');
 }
 if(f==='js/rule-panel.js'){
  s=s.replaceAll("$('panel').scrollTop","($('panel').querySelector('.bodyC')||$('panel')).scrollTop");
  edit("const nav=$('panel').querySelectorAll('.list button');if(nav[1])nav[1].id='guideOpen';",
   "const guide=Array.from($('panel')._items||$('panel').querySelectorAll('.list button')).find(b=>b.textContent?.includes('Справка'));if(guide)guide.id='guideOpen';");
 }
 return s.replaceAll('localStorage.','studyStorage.');
}
const storage=`const studyStorage=Object.fromEntries(['getItem','setItem','removeItem'].map(method=>
 [method,(key,...args)=>localStorage[method]('led.0601e.'+key,...args)]));`;
const tag=s=>'<script>\n'+s+'\n</script>';
html=html.replace('content="Rev 05.07a"','content="Rev 06.01e"').replace(/<section id="home">[\s\S]*?<\/section>/,()=>home)
 .replace('<button class="icon" id="pause"','<button class="icon" id="benchB" hidden aria-label="Замены">⇄<small>Замены</small></button>\n<button class="icon" id="pause"')
 .replace(/<title>.*?<\/title>/,'<title>Лёд · 06.01e</title>')
 .replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]+>\s*/g,'')
 .replace('<script src="js/install.js"></script>','')
 .replace(/<link href="(css\/[^"]+)" rel="stylesheet">/g,(_,f)=>'<style>\n'+read(f)+'\n</style>')
 .replace('</head>',()=>'<style>\n'+read('prototype/font.css')+'\n'+read('prototype-e/style.css')+'\n'+read('prototype-e/mobile.css')+'\n'+read('prototype-e/arena.css')+'\n'+read('prototype-e/bracket.css')+'\n</style>\n</head>')
 .replace(/<script src="(js\/[^"]+)"><\/script>/g,(_,f)=>(f==='js/world.js'?tag(storage):'')+(f==='js/ui.js'?tag(menu+'\n'+shell):'')+tag(patch(f)))
 .replace(/[ \t]+$/gm,'');
assert(!html.match(/<(script src|link href|link rel="manifest")/));
fs.writeFileSync(path.join(root,'Led_Rev_06.01e.html'),html.trimEnd()+'\n');
