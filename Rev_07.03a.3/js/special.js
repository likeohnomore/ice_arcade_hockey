// Неравные составы. Все расстояния вдоль площадки считаем от своего лицевого
// борта. Роли распределяет общий планировщик, физика и кнопки не меняются.
'use strict';
Rink.special=(()=>{
 const {state:s,dir,opp,H,G,dist,clamp,speed,abs,geo:{FT}}=Rink;
 const K=H-G,blue=Rink.M+25*FT;
 const power={auto:'Авто',spread:'1–3–1',pair:'Два наверху'};
 const kill={auto:'Авто',box:'Квадрат',diamond:'Ромб'};
 const titles={...power,...kill,six:'2–3–1',five:'Пятёрка',four:'Ромб',three:'Треугольник',twoHigh:'Двое сверху',wall:'1–3',
  entry:'Вход',exit:'Выход',hunt:'Возврат шайбы'};
 const preferences=(v={})=>({
  power:typeof v?.power==='string'&&Object.hasOwn(power,v.power)?v.power:'auto',
  kill:typeof v?.kill==='string'&&Object.hasOwn(kill,v.kill)?v.kill:'auto'
 });
 function scheme(line){
  const n=line.all.length,r=line.rivals.length,choice=s.specialPlans?.[line.t];
  const style=s.profilesAI?.[line.t]||line.style;
  if(!s.rules||n<3||r<3||n===r)return null;
  if(n>r){
   if(n===6)return 'six';
   if(n===4)return 'four';
   if(choice?.power&&choice.power!=='auto')return choice.power;
   return r===3||style==='control'?'pair':'spread'
  }
  if(n===5)return 'five';
  if(n===3)return 'three';
  if(choice?.kill&&choice.kill!=='auto')return choice.kill;
  return style==='press'?'diamond':'box'
 }
 // Для 4×3 и 5×3 считаем именно занятые позиции. Кнопка или выбранная
 // соперником схема не раскрывают направление ещё не сделанной передачи.
 function make({point,job,along,fit,first,eta,give,assign,involved,openLane}){
  const mark=(line,card,shape)=>{
   line.card=card;line.shape=shape;
   if(line.call)line.call.card=card
  };
  function distribute(line,pool,spots,user){
   // Если человек действительно держит позицию, дублировать её не нужно.
   if(user&&fit(user)&&!pool.includes(user)&&spots.length>pool.length){
    const covered=first(spots,j=>dist(user,j));
    if(covered&&dist(user,covered)<44)spots.splice(spots.indexOf(covered),1)
   }
   assign(line,pool,spots);
   for(const m of pool)if(m.task)m.task.fast=!!m.task.fast||dist(m,m.task)>110;
   line.anchor=pool.find(m=>m.task?.back)||null
  }
  function attack(line,h,pool){
   const {t,flank:side,owner}=line,u=along(t,h),n=line.all.length,more=n>line.rivals.length;
   const shape=scheme(line);
   if(!shape||s.pin||line.cut?.manual||!owner)return false;
   // Не ломаем чистый выход или розыгрыш в своей зоне ради формального построения.
   const deep=K-u,front=line.rivals.filter(m=>fit(m)&&along(t,m)>u-14);
   const transition=u<blue+32||u<982&&front.length<2&&h.vy*dir(t)>88;
   if((!more&&u>blue)||(more&&u<440))return false;
   line.wing=null;line.offer=line.cut=null;
   const at=(id,x,z,extra)=>job(t,id,x,z,extra);
   const back={back:true},other=-side;
   let spots;
   if(!more){
    // После отбора ближний даёт выход, третий не летит вперёд без страховки.
    mark(line,'PK-EXIT','exit');
    const rail=abs(h.x)>142?side*91:side*170;
    spots=[at('insurance',other*49,clamp(u-98,G+53,550),back),
     at('outlet',rail,clamp(u+118,211,blue-25),{fast:true})];
    if(n>=4)spots.push(at('weak',other*144,clamp(u+63,193,blue-37)));
    if(n===5)spots.push(at('middle',side*30,clamp(u+153,270,blue-12)));
    line.rush=true
   }else if(transition){
    mark(line,'PP-ENTRY','entry');line.rush=true;
    const run=clamp(u+120,501,u<blue?blue-23:K-90);
    spots=[at('point',-side*54,u-123,back),at('weak',-side*159,run,{fast:true}),
     at('support',side*(abs(h.x)>110?36:145),Math.min(run,u+55),{fast:true})];
    if(n>=5)spots.push(at('trail',side*125,u-123,back));
    if(n===6)spots.push(at('secondWave',-side*78,Math.min(run,u+27)))
   }else{
    line.rush=false;
    const double=shape==='pair'||n===6,spread=shape==='spread';
    mark(line,'PP-SET',shape);
    // Владелец занимает один из адресов. Оставляем верх открытым для
    // возврата и страховки даже при сближении обоих крайних с воротами.
    const top=K-313,flank=K-(spread?177:146);
    const safety=at('point',double?-side*111:clamp(h.x*.23,-45,45),top,back);
    // Дальний бросок — закрыть обзор. Внизу — открыться у дальней штанги.
    const screen=deep>170&&abs(h.x)<147;
    const low=at('screen',screen?clamp(h.x*32/deep,-25,25):other*29,K-(screen?56:42));
    const cross=abs(h.x)>92&&deep<241;
    const weak=at('weak',other*(cross?(spread?141:116):double?131:151),cross?K-(spread?137:109):flank);
    const near=at('strong',side*(double?138:155),flank-14);
    const inside=at('bumper',side*27,K-121);
    const second=at('high',side*115,top+14,back);
    const full=[safety,weak,low,near,...(n===6?[second,inside]:double?[second]:spread?[inside]:[])];
    // Ближняя роль определяется по фактической позиции, а не номеру звена.
    const occupied=first(full,q=>dist(q,h)+(q.back&&deep<251?200:0));
    spots=full.filter(q=>q!==occupied);
    if(occupied===low)weak.y=opp(t)-dir(t)*102;
    if(occupied===safety&&!double){
     // При броске с синей ближний край остаётся на подстраховке.
     near.y=opp(t)-dir(t)*242;near.back=true
    }
    if(occupied===near&&deep<103&&spread)inside.x=side*81;
    const width=line.profile.width;
    for(const j of spots)if(!j.back&&j.id!=='screen')j.x*=width
   }
   distribute(line,pool,spots,line.user===h?null:line.user);
   const occupied=[h];
   for(const m of pool){
    const q=m.task;
    if(!q.back&&q.id!=='screen'&&q.id!=='weak'&&u>blue){
     openLane(line,m,q,occupied)
    }
    if(q.id==='weak'&&more&&!transition){
     // Под опекой дальний край меняет глубину, сохраняя ширину.
     const candidates=[q,...(along(t,q)>K-130?[-30,21]:[-52,53]).map(d=>point(t,q.x,along(t,q)+d))];
     const free=first(candidates,a=>{
      const c=Rink.passing.corridor(t,h,a,dist(h,a)/640);
      return -Math.min(22,c.lane)-.37*Math.min(65,c.space)+dist(q,a)*.11
     });
     Object.assign(q,{x:free.x,y:free.y})
    }
    occupied.push(q)
   }
   line.wing=pool.find(m=>m.task.id==='weak'||m.task.id==='outlet');
   return true
  }
  function defend(line,h,pool,user){
   const {t,flank:side}=line,n=line.all.length,u=along(t,h),z=u-G,p=s.p;
   const plan=scheme(line);if(!plan)return false;
   const short=n<line.rivals.length;
   if(!short&&u<blue)return false;
   const high=u>H-blue,low=z<103,triangle=n===3;
   const at=(id,x,v,extra)=>job(t,id,x,v,extra);
   const nearNet=at('slot',-side*29,G+42,{back:true,risk:.65,time:.24});
   const old=line.pressure;
   const joining=user&&fit(user)&&involved(user,p)&&!(along(t,user)>u+55&&h.vy*dir(t)<-68);
   const active=s.pin?.d;
   const press=active||(joining?user:null)||first(pool,m=>{
    const over=along(t,m)>u+24&&h.vy*dir(t)<-60;
    const last=along(t,m)<G+92&&abs(m.x)<55&&z>139;
    return eta(m,p)+(m.returnUntil>s.age&&dist(m,p)>117?.42:0)+(over?.70:0)+(last?.52:0)-(m===old?.14:0)
   });
   line.pressure=press;line.anchor=null;
   const still=p.still>=line.skill.stop;
   const trap=abs(h.x)>160&&(speed(h)<77||dist(h,p)>24||h.vx*side>66);
   const close=!short||still||trap||z<89&&abs(h.x)<103;
   const a=clamp(u-75,142,420);
   let spots;
   if(!short){
    // Потеря при розыгрыше. Двое страхуют синюю, один встречает вынос.
    mark(line,'PP-RECOVER','hunt');
    spots=[at('point',-side*63,clamp(u-272,457,747),{back:true}),
     at('rail',side*137,clamp(u-185,492,766),{back:true}),at('inside',h.x*.35,u-112)];
    if(n>=5)spots.push(at('weak',-side*141,u-83));
    if(n===6)spots.push(at('safety',-side*94,clamp(u-392,308,604),{back:true}))
   }else if(high){
    mark(line,'PK-ENTRY',triangle?'three':'wall');
    // 1–3 или 1–2. За спиной первого сохраняем глубину перед своей синей.
    const blueGuard=clamp(u-173,249,468);
    spots=[at('slot',triangle?-side*53:0,blueGuard-48,{back:true}),
     at('rail',side*(triangle?92:143),blueGuard+17)];
    if(!triangle)spots.push(at('weak',-side*139,blueGuard-7));
    if(n===5)spots.push(at('close',side*53,blueGuard+72))
   }else{
    const twoHigh=triangle&&line.rivals.filter(m=>fit(m)&&along(t,m)>G+230&&along(t,m)<487).length>=2&&!low;
    mark(line,'PK-ZONE',triangle?(twoHigh?'twoHigh':'three'):plan);
    const guard=at('post',side*47,G+69,{back:true}),middle=at('inside',side*9,G+149);
    const across=at('lane',-side*75,G+184);
    if(n===5)spots=[nearNet,guard,across,low?middle:at('top',-side*12,G+232)];
    else if(triangle)spots=[nearNet,twoHigh?across:low?middle:guard];
    else if(plan==='diamond'){
     spots=[nearNet,across,low?middle:abs(h.x)<67&&z>173?at('near',side*76,G+146):at('top',side*14,G+219)]
    }else{
     const wide=line.style==='press'||trap;
     across.x=-side*(wide?105:78);
     spots=[nearNet,low?middle:guard,across]
    }
   }
   if(press&&!active&&press!==user){
    pool.splice(pool.indexOf(press),1);
    const challenge=close||dist(press,h)<49;
    const lane=high?clamp(h.x*.82,-162,162):clamp(h.x*.69,triangle?-92:-128,triangle?92:128);
    const depth=high?clamp(u-65,400,670):low?G+35:clamp(a,G+94,G+(triangle?197:236));
    const hold=at('contain',lane,depth,{fast:dist(press,h)>129});
    if(!challenge&&short)give(press,hold);
    else give(press,{id:'press',x:p.x,y:p.y,fast:true})
   }
   distribute(line,pool,spots,press===user?null:user);
   if(user&&dist(user,nearNet)<41&&press!==user)line.anchor=user;
   return true
  }
  // Выбор только из видимых партнёров. Арбитр проверяет состав в момент
  // выпуска шайбы, в том числе в последний тик штрафа.
  function carry(h,line,rookie){
   const exit=line.card==='PK-EXIT',t=h.t,u=along(t,h),deep=K-u;
   if((!exit&&line.card!=='PP-SET')||(exit&&u>462))return null;
   const side=line.flank,call=line.call;
   const {options=[],direct,pressure=999}=call;
   const drive=exit?point(t,side*(u<G+24?164:194),u+158):
    deep<42?point(t,side*123,K-151):point(t,side*(direct?29:76),K-98);
   drive.fast=exit&&u>G+20;
   if(h.intent||h.down||h.stun||h.deke||s.pin||h.think>0||h.aiDelay>0)return drive;
   const att=s.age-s.p.controlAt,ready=s.age-s.p.lastPass>(rookie?.76:.36);
   const clear=q=>q.free&&q.space>26&&q.range>49&&q.range<383&&fit(q.f)&&Rink.actions.laneClear(h,q.f);
   const pass=q=>{
    call.choice=q.f.i;
    Rink.actions.arm(h,'pass',0,q.f)
   };
   h.think=line.skill.think;
   if(exit){
    const outlet=options.find(q=>q.gain>55&&q.lane>7&&q.range<255&&
     (u>G+148||q.f.x*side>50)&&clear(q));
    if(pressure>48&&ready&&outlet)pass(outlet);
    else if(pressure<91||att>.53){
     const {dx,dy}=Rink.actions.quickVector(h,false);
     h.intent={kind:'dump',pk:true,power:.57,dx,dy,x:h.x+dx*200,y:h.y+dy*200,left:.064,total:.064}
    }
    return drive
   }
   const range=dist(h,Rink.goal(t)),g=s.keepers.find(k=>k.t!==t);
   const shot=direct&&deep>31&&abs(h.x)<127;
   const rebound=h.secondChance>s.age&&deep>18&&range<175;
   const fire=()=>Rink.actions.arm(h,'shot',clamp(deep/300,.32,.88),null,false,g?.x>0?-13:13);
   if(rebound||shot&&(range<174||range<231&&line.from?.x*h.x<0||pressure<61&&range<248))fire();
   else{
    const seam=options.find(q=>(line.shape!=='spread'||q.space>42)&&q.f.x*h.x<0&&abs(q.f.x-h.x)>113&&along(t,q.f)>K-212&&q.lane>5&&clear(q));
    const better=options.find(q=>(line.shape!=='spread'||q.space>37)&&(q.gain>37||abs(q.f.x)+50<abs(h.x))&&clear(q));
    const reset=options.find(q=>q.lane>7&&clear(q)&&along(t,q.f)>blue);
    const screen=line.all.some(m=>m!==h&&m.task?.id==='screen'&&dist(m,Rink.goal(t))<91);
    if(line.shape==='spread'&&screen&&shot&&att>.31&&range<296&&!seam){fire();return drive}
    const target=seam||better||((!shot||pressure<78)&&reset);
    if(ready&&target&&(att>.26||pressure<63||deep<24))pass(target);
    else if((shot&&att>.34&&range<296)||(att>.67&&deep>35&&range<144))fire()
   }
   return drive
  }
  return {attack,defend,carry}
 }
 return {power,kill,titles,scheme,preferences,make}
})();
