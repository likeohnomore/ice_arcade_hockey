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
function moduleText(file,adapt){
 let src=read(file);
 if(!adapt)return src;
 if(file==='js/skating.js'){
  src=hook(src,'-2,5,21),aTo','-2,5,21*(s.lab?.catch??1)),aTo');
  src=hook(src,'mix(tune.speed,tune.sprint,s.sprint)','mix(tune.speed,tune.sprint,s.sprint)*(s.lab?.speed??1)');
  src=hook(src,'tune.push*thrust','tune.push*thrust*(s.lab?.accel??1)');
  src=hook(src,'brake?tune.brake:985','brake?tune.brake*(s.lab?.turn??1):985');
  src=hook(src,'turnRate*dt','turnRate*dt*(s.lab?.turn??1)')
 }
 if(file==='js/shoulder.js')src=hook(src,'if(eligible)Rink.fouls.body','if(eligible)force*=(hit.lab?.strength??1)/(h.lab?.strength??1);\n  if(eligible)Rink.fouls.body');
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
function engine(adapt=true){
 const files=[...read('index.html').split('<script src="js/flight-drill.js">')[0].matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m=>m[1]);
 if(files.at(-1)!=='js/match.js')throw Error('Изменилась сборка движка');
 return files.map(f=>moduleText(f,adapt)).join('\n;\n')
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
