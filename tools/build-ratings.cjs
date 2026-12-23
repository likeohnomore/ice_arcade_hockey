'use strict';
// Сборка автономной лаборатории. Адаптеры ниже применяются только к копии кода в памяти.
// У каждого места подключения есть проверка на изменение исходной формулы.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replaceAll('\r\n','\n');
function hook(src,needle,into){
 if(src.split(needle).length!==2)throw Error('Проверь место подключения рейтингов: '+needle);
 return src.replace(needle,()=>into)
}
function moduleText(file,adapt,src){
 if(!adapt)return src;
 if(file==='js/skating.js'){
  src=hook(src,'-2,5,21),aTo','-2,5,21*(s.lab?.catch??1)),aTo');
  src=hook(src,'mix(tune.speed,tune.sprint,s.sprint)','mix(tune.speed,tune.sprint,s.sprint)*(s.lab?.speed??1)');
  src=hook(src,'tune.push*thrust','tune.push*thrust*(s.lab?.accel??1)');
  src=hook(src,'brake?tune.brake:985','brake?tune.brake*(s.lab?.turn??1):985');
  src=hook(src,'turnRate*dt','turnRate*dt*(s.lab?.turn??1)')
 }
 if(file==='js/shoulder.js'){
  // В силовом участвуют оба профиля. При равной опоре сохраняются
  // исходная сила и обмен импульсом. Обычные столкновения не усиливаются.
  src=hook(src,'if(eligible)Rink.fouls.body',`const leverage=eligible?(hit.lab?.strength??1)/(h.lab?.strength??1):1;
  const squareContact=clamp(force/225,0,1);
  force*=leverage;
  if(eligible)Rink.fouls.body`);
  src=hook(src,'const j=closing*(.54+.082*clamp(force/440,0,1));',`const base=.54+.082*clamp(force/440,0,1);
  // При скользящем касании вклад опоры мал. Половина скорости
  // сближения гасит относительное движение, остальное разводит игроков.
  const push=clamp((leverage-1)*.55,-.12,.15)*squareContact;
  const j=closing*Math.max(.5,base+push);`)
  // В упражнении шайба при потере сохраняет прежний ход. От плеча ей
  // передаётся лишь часть толчка, иначе она продолжает ехать с крюком.
  src=hook(src,'actions.release(h,hx*.78+dx*j*.67,hy*.78+dy*j*.67,h.stun+.065)',`const blade=hit.lab?.bladeTransfer??.67;
   actions.release(h,hx*.78+dx*j*blade,hy*.78+dy*j*blade,h.stun+.065)`)
 }
 if(file==='js/physics.js'){
  src=hook(src,'s===p.target?12:11','s===p.target?12*(s.lab?.catch??1):11');
  src=hook(src,'if(reach<9&&','if(reach<9*(s.lab?.poke??1)&&')
 }
 if(file==='js/actions.js')src=hook(src,'const v=a.one?tune.oneTimer:mix(tune.wrist,tune.slap,a.power);','const v=(a.one?tune.oneTimer:mix(tune.wrist,tune.slap,a.power))*(s.lab?.shot??1);');
 if(file==='js/goalie-play.js'){
  src=hook(src,'g.read+=every','g.read+=every*(g.lab?.read??1)');
  src=hook(src,'g.plant=.045+','g.plant=.045*(g.lab?.read??1)+');
  src=hook(src,'g.tx=tx;g.ty=net+d*h;','g.tx=clamp(tx+(g.lab?.offset??0),-N+4,N-4);g.ty=net+d*h;');
  src=hook(src,'dt*accel);','dt*accel*(g.lab?.slide??1));');
  src=hook(src,'-cap,cap)','-cap*(g.lab?.slide??1),cap*(g.lab?.slide??1))');
  src=hook(src,'dx*(pushing?15:g.cover>0?14:10)','dx*(pushing?15:g.cover>0?14:10)*(g.lab?.slide??1)');
  src=hook(src,'since>=.061','since>=.061*(g.lab?.reset??1)');
  src=hook(src,'since<.061+(reverse?.031:0)','since<(.061+(reverse?.031:0))*(g.lab?.reset??1)');
 }
 if(file==='js/goalies.js'){
  src=hook(src,'const pocket=threshold','const pocket=(g.lab?.soft??1)*threshold');
  src=hook(src,'const rotate=(part===','const rotate=(g.lab?.soft??1)*(part===');
  src=hook(src,"g.recover=part==='poke'?.15:.255","g.recover=part==='poke'?.15:.255*(g.lab?.reset??1)")
 }
 return src
}
// Фиксируем движок лаборатории 05.01d до появления навыков в матче.
// Повторное применение коэффициентов к текущей игре исказило бы сравнения.
const paths=["js/world.js","js/skating.js","js/stops.js","js/passing.js","js/dekes.js","js/flight.js","js/actions.js","js/tactics.js","js/special.js","js/systems.js","js/contacts.js","js/goalies.js","js/goalie-play.js","js/discipline.js","js/reactions.js","js/teams.js","js/shoulder.js","js/boards.js","js/bank.js","js/crease.js","js/physics.js","js/defense.js","js/faceoff.js","js/penalties.js","js/fouls.js","js/penalty-shot.js","js/officiating.js","js/bench.js","js/scrum.js","js/match.js"];
const snapshot=[...read('Led_Rev_04.05.html').matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map(m=>m[1]);
function engine(adapt=true){
 if(!snapshot[paths.length-1]?.includes('Object.assign(Rink.match,'))throw Error('Нужен движок 04.05');
 return paths.map((f,i)=>moduleText(f,adapt,snapshot[i])).join('\n;\n')
}
function build(){
 const code=[engine(),read('ratings/model.js'),"Rink.view.c=document.getElementById('ice').getContext('2d');",
 read('js/mesh.js'),hook(read('js/players.js'),'helmet:0x08448f}', 'helmet:0x08448f},\n  {main:0xe9f3fb,light:0xffffff,dark:0x61798f,trim:0x4c6986,pants:0x394659,helmet:0x394659}').replaceAll('k=kits[s.t]','k=kits[s.kit??s.t]').replaceAll('k=kits[g.t]','k=kits[g.kit??g.t]'),read('ratings/replay.js'),read('ratings/app.js')].join('\n;\n');
 const html=hook(hook(read('ratings/page.html'),'/*STYLE*/',read('ratings/layout.css')),'/*SCRIPT*/',code).replace(/[ \t]+$/gm,'').trimEnd()+'\n';
 fs.writeFileSync(path.join(root,'Led_Ratings_05.01.html'),html);
 return html
}
module.exports={engine,build};
if(require.main===module)console.log('Led_Ratings_05.01.html',build().length);
