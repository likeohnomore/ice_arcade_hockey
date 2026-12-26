'use strict';
// Adapt only the standalone study. Keep the original scripts on disk untouched.
module.exports=function refine(f,edit,range,read){
 if(f==='js/bench-panel.js'){
  const base=read(f),step=base.slice(base.indexOf('function step('),base.indexOf('function panel(')).trimEnd();
  range('let from=null,origin=false;', '// Отдельное решение',step+'\n '+read('prototype-c/bench.js').trim());
 }
 if(f==='js/roster-panel.js'){
  range('function gallery(focus){','function dress(focus=0){',`function gallery(){
   page='gallery';
   Rink.design.choose(side,null,club=>{
    if(club){if(draft[1-side].id===club.id)draft.reverse();else draft[side]=club}
    dress(side)
   },null,draft)
  }`);
  edit("const a=r.clubs;","const a=r.clubs.filter(c=>c.id!==draft[1-side].id||c.id===active.id);");
  edit("['Выбрать пару',()=>leaveStudio(true)", "['Применить',()=>leaveStudio(true)");
  edit("['‹ Предыдущий',()=>turn(-1,2)", "['‹ Пред. клуб',()=>turn(-1,2)");
  edit("['Следующий ›',()=>turn(1,3)", "['След. клуб ›',()=>turn(1,3)");
 }
 if(f==='js/review.js')edit("['Скачать JSON',()=>save(data),'hot reviewExport']", "['Скачать отчёт (.json)',()=>save(data),'reviewExport']");
 if(f==='js/gamepad.js'){
  edit("if(['bench','roster','cup','injury'].includes(view.screen)&&!move","if(['roster','cup','injury'].includes(view.screen)&&!move");
 }
 if(f==='js/quality.js'){
  edit("let choice='auto'", "let cap=false,choice='auto'");
  edit("get frameLimit(){return active==='60'?60:0}", "get capped(){return cap},setCap(value){cap=!!value},get frameLimit(){return cap||active==='60'?60:0}")
 }
 if(f==='js/main.js'){
  edit('let sampleTime=null','let prevCap, sampleTime=null');
  edit('prevQuality!==Rink.quality.choice','prevQuality!==Rink.quality.choice||prevCap!==Rink.quality.capped');
  edit('prevQuality=Rink.quality.choice;','prevQuality=Rink.quality.choice;prevCap=Rink.quality.capped;');
  edit('if(!count||prevMatch!==state.events', 'if(!count||prevQuality!==Rink.quality.choice||prevCap!==Rink.quality.capped||prevMatch!==state.events');
  edit('p99:percentile(.99)','p99:percentile(.99),slow:times.filter(x=>x>25).length,max:times[frames-1]');
 }
 if(f==='js/ui.js'){
  edit("$('status').classList.toggle('below',covered)","outputB.classList.toggle('below',covered)");
  edit("function pauseGame(){","function pauseGame(){if(view.screen==='play')Rink.design.resetPause();");
  edit("const quality=Rink.quality,", "const capKey='led.drawcap.v1';\nconst quality=Rink.quality,");
  edit('let graphicsPaused=false;',`let graphicsPaused=false;
if(!quickProfile&&!testMode&&!Rink.main.deviceTest&&!Rink.main.perf)
 quality.setCap(readPreference(capKey,{'on':1,'off':1},'off')==='on');`);
  edit("  ...['auto','120','60','full'].map",`  ...(!Rink.main.deviceTest&&!Rink.main.perf?[[quality.capped?'Лимит 60 кадров/с · Вкл':'Лимит 60 кадров/с · Выкл',()=>{
   quality.setCap(!quality.capped);temporaryGraphics=!remember(capKey,quality.capped?'on':'off');
   preferenceHint();closeGraphics()
  },'limitB','Для записи экрана. Ограничивает только отрисовку, сохраняя скорость игры и профиль графики.']]:[]),
  ...['auto','120','60','full'].map`);
  edit('Детальная арена и модели. Частота экрана без лимита игры, включая 120 и 144 Гц.','Детальная арена и модели. Без лимита доступны частоты экрана выше 60 Гц.');
  edit('Полная детализация площадки и моделей. Частота экрана без лимита игры.','Полная детализация площадки и моделей. Самая высокая нагрузка.');
  edit('До 60 кадров/с. Мягкий лёд','Всегда до 60 кадров/с. Мягкий лёд');
  edit("['Графика · '+quality.label,graphicsMenu","['Графика · '+quality.label+(quality.capped?' · до 60':''),graphicsMenu");
  edit("$('help').onclick=()=>help();",`$('benchB').onclick=()=>{if(view.screen==='play'&&!view.demonstrating)Rink.benchPanel.open()};
$('help').onclick=()=>help();`);
  edit("function showHUD(){",`function hideB(el,hidden){if(el.hidden!==!!hidden)el.hidden=!!hidden}
function showHUD(){`);
  edit("bar.hidden=!Rink.stamina?.active(m);","hideB(bar,!Rink.stamina?.active(m));");
  edit("$('strength').hidden=true;$('hud').classList.remove('uneven');",`hideB($('benchB'),!view.touch||view.demonstrating||!!state.benchPractice||state.mode!=='match'||!Rink.bench.open());
 if(!state.rules||state.penaltyShot||!['ready','live'].includes(state.phase)){
  hideB($('strength'),true);$('hud').classList.toggle('uneven',false)
 }`);
  edit("$('pad').classList.remove('airLesson');","$('pad').classList.toggle('airLesson',false);");
  edit("$('status').classList.remove('below');\n // На телефоне","$('status').classList.toggle('below',false);\n // На телефоне");
  // Avoid setting reflected DOM attributes to the same value every frame.
  const source=read(f).split('function showHUD(){')[1].split('function panels(')[0];
  for(const m of source.matchAll(/(\$\((?:id|'(?:again|main|pass|keys|deke|banner)')\))\.hidden=([^;\n]+);/g)){
   if(m[2]==='true')continue;
   const rhs=m[2]==='!title'?"!title&&!(state.draw&&state.phase==='ready')&&!(state.rules&&state.phase==='whistle')":m[2];
   edit(m[0],'hideB('+m[1]+','+rhs+');')
  }
  // One final write after the hints, face-off and rules have agreed on priority.
  // Training panels and penalty shots can override status directly.
  // Status references inside the HUD are redirected by build.cjs.
  edit('function showHUD(){', "const slotB={hidden:true,textContent:''};\nfunction showHUD(){");
  edit(" const hasResult=drill", " const outputB=$('status'),statusB=!drill&&!state.penaltyShot&&!view.demonstrating&&!state.benchPractice?slotB:outputB;\n const hasResult=drill");
  edit("if(state.draw)Rink.drawPanel.hud(state.draw);","if(state.draw)Rink.drawPanel.hud(state.draw,statusB);");
  edit("if(state.rules)Rink.rulePanel.hud();", "if(state.rules)Rink.rulePanel.hud(statusB);\n if(statusB===slotB){hideB(outputB,statusB.hidden);if(!statusB.hidden)write(outputB,statusB.textContent)}");
  edit("$('deke').disabled=!keys.dekeButton&&(state.user.dekeWait>0||keys.held);","const disabledB=!!(!keys.dekeButton&&(state.user.dekeWait>0||keys.held));if($('deke').disabled!==disabledB)$('deke').disabled=disabledB;");
 }
 if(f==='js/rule-panel.js'){
  edit("function hud(){\n  const r=s.rules;if(!r)return;\n  const status=$('status'),q=r.last;","function hud(status=$('status')){\n  const r=s.rules;if(!r)return;\n  const q=r.last;");
  edit("$('pad').hidden=true;status.hidden=true;","if(!$('pad').hidden)$('pad').hidden=true;status.hidden=true;");
  edit("if(msg){\n    ui.write(el,msg);el.hidden=false;\n    el.dataset.kind=",`if(el.hidden===!!msg)el.hidden=!msg;
   $('hud').classList.toggle('uneven',!!msg);
   if(msg){
    ui.write(el,msg);
    const kind=`);
  edit("$('hud').classList.add('uneven')", "if(el.dataset.kind!==kind)el.dataset.kind=kind");
  edit("banner.hidden=false;return","if(banner.hidden)banner.hidden=false;return");
  edit("if(s.phase==='ready'){$('pad').hidden=!view.touch;return}", "if(s.phase==='ready'){if($('pad').hidden===view.touch)$('pad').hidden=!view.touch;return}");
  edit("if(text){status.hidden=false;ui.write(status,text)}", "if(text){if(status.hidden)status.hidden=false;ui.write(status,text)}")
 }
 if(f==='js/draw-panel.js'){
  edit("function hud(q){\n  const ready=s.phase==='ready',banner=$('banner'),status=$('status');","function hud(q,status=$('status')){\n  const ready=s.phase==='ready',banner=$('banner');");
  edit("banner.dataset.signal=q.accepted?'ok':signal?'go':early?'early':'wait';","const signalB=q.accepted?'ok':signal?'go':early?'early':'wait';if(banner.dataset.signal!==signalB)banner.dataset.signal=signalB;");
  edit('banner.hidden=false;', 'if(banner.hidden)banner.hidden=false;');
  edit('status.hidden=true;', 'if(!status.hidden)status.hidden=true;');
  edit('status.hidden=false;', 'if(status.hidden)status.hidden=false;')
 }
}
