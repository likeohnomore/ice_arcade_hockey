// Единственный слой, в котором создаются ссылки на DOM и контекст сцены.
'use strict';
Object.assign(Rink.view,{
 $:id=>document.getElementById(id),
 can:document.getElementById('rink'),
 // Прозрачный верхний слой для разметки управления и подсказок.
 c:document.getElementById('rink').getContext('2d',{alpha:true}),
 w:0, h:0, dpr:1, touch:matchMedia('(pointer:coarse)').matches,
 reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,
 screen:'home',muted:false,viewWide:false,camera:{x:0,y:Rink.M,z:1,cx:0,cy:0},
 heldKeys:new Set(),stickID:null,origin:null,buttonID:null,passID:null,showUntil:0,lastUi:'',
 demonstrating:false,demoFrame:0,currentType:'match',device:'keyboard',mouse:null,mouseButton:null,connected:false
});
