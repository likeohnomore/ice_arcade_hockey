'use strict';
// Каталог берёт те же SVG, что примерочная. Запуск из корня проекта.
const fs=require('node:fs'),path=require('node:path');
const {kits,rosters,crests,kitPanel}=require('../tests/fixture.cjs').boot().game;
const file='Kits_Rev_05.05.svg';
const at=(svg,x,y,w,h)=>svg.replace('<svg ',`<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
const type=(x,y,n,s,fill='#effaff',align='start',weight=700)=>
 `<text x="${x}" y="${y}" font-size="${n}" fill="${fill}" text-anchor="${align}" font-weight="${weight}">${s}</text>`;
const cards=rosters.clubs.map((club,i)=>{
 const home=kits.get(club),away=kits.get(club,1);
 return `<g transform="translate(${32+(i%4)*336} ${126+Math.floor(i/4)*176})">
 <title>${club.name}. Дома — ${home.color.toLowerCase()}, в гостях — ${away.color.toLowerCase()}</title>
 <rect width="322" height="162" rx="14" fill="#132f49" stroke="#285071"/>
 <path d="M1 47H321" stroke="#27516c"/>
 ${type(14,31,18,club.name)}${type(306,30,15,club.abbr,'#94b9d1','end')}
 ${at(crests.badge(home),14,65,78,78)}
 ${at(kitPanel.shirt(home),108,56,96,91)}
 ${at(kitPanel.shirt(away),214,56,96,91)}
 <path d="M123 152h66" stroke="${kits.hex(home.main)}" stroke-width="4" stroke-linecap="round"/>
 <path d="M229 152h66" stroke="${kits.hex(away.main)}" stroke-width="4" stroke-linecap="round"/>
 </g>`
});
const data=`<svg xmlns="http://www.w3.org/2000/svg" width="1394" height="1566" viewBox="0 0 1394 1566" font-family="Arial, sans-serif" role="img" aria-labelledby="heading description">
<title id="heading">Лёд · Клубная форма и эмблемы</title>
<desc id="description">32 клуба. В каждой карточке слева эмблема, в центре домашняя форма, справа выездная.</desc>
<rect width="1394" height="1566" fill="#07192c"/>
<path d="M40 32H53L45 59H32ZM59 32H72L64 59H51Z" fill="#ff5742"/>
${type(88,55,24,'ЛЁД   /   АРКАДНЫЙ ХОККЕЙ','#ffcc65')}
${type(32,101,36,'Клубная форма и эмблемы')}
${type(1362,54,18,'32 КЛУБА     /     64 КОМПЛЕКТА     /     REV 05.05','#8fdcd6','end')}
${type(1362,98,20,'Слева домашняя форма, справа выездная','#c5deed','end',400)}
${cards.join('\n')}
</svg>\n`;
fs.writeFileSync(path.resolve(__dirname,'..',file),data);
if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2],file),data);
