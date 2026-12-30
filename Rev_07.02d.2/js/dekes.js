// Стик сразу управляет коньками. Время жеста измеряется отдельно от скорости игры.
// Оси фиксируются по ходу в начале связки, даже если ТВ-камера успела повернуться.
'use strict';
Rink.dekes=(()=>{
 const {state:s,keys:k,view,cos,sin,hyp,dist,clamp,speed,mix,diff,abs,dir,opp,PI,dt,record}=Rink;
 const names={shoulder:'Обман плечом',wide:'Широкий переклад',drag:'Подтягивание',return:'Ложный уход',
  cut:'Торможение',spin:'Разворот',thread:'Между коньками',rail:'Самопас от борта',
  pull:'Обман вратаря',reach:'Одной рукой'};
 const times={shoulder:.36,wide:.38,drag:.4,return:.4,cut:.37,spin:.52,pull:.46,reach:.35};
 const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const course=m=>speed(m)>52?Math.atan2(m.vy,m.vx):m.face;
 const manual=m=>m===s.user&&!s.aiOnly;
 const casual=()=>view.touch||!!Rink.bind?.casual;
 const valid=m=>m&&s.p.holder===m&&s.phase==='live'&&!s.pin&&!s.p.frozen&&!m.down&&!m.stun&&!m.intent&&
  !m.rush&&!m.block&&!m.drawLock&&(!manual(m)||!k.held);
 const round=a=>Math.round(a/(PI/4));
 // Восемь направлений для подсказок, кнопочных связок и клавиатуры.
 function axis(a){
  const screen=k.screenX!=null&&view.optics;
  const ref=screen&&Rink.camera.controlsFrame();
  const yaw=screen?Math.atan2(ref.sinY,ref.cosY):0;
  return {a,screen:!!screen,base:round(a+yaw)*PI/4}
 }
 function sector(b){
  const x=b.screen?k.screenX:k.x,y=b.screen?k.screenY:k.y;
  if(hyp(x,y)<.59)return null;
  const n=round(diff(Math.atan2(y,x),b.base));
  return abs(n)===4?4:n
 }
 function finishZone(m,kind,a){
  const net=opp(m.t),z=(net-m.y)*dir(m.t);
  if(!s.keepers.some(g=>g.t!==m.t)||z<=0)return kind;
  if(kind==='drag'&&z<142&&z>27&&abs(m.x)<55&&sin(a)*dir(m.t)>.67&&
    !s.men.some(f=>f.t!==m.t&&!f.down&&(f.y-m.y)*dir(m.t)>-6&&abs(f.x-m.x)<54&&dist(f,m)<z+10))return 'pull';
  if(kind==='return'&&z<=21&&abs(m.x)<=Rink.N+15&&abs(cos(a))>.77&&
    speed(m)>39&&Math.hypot(abs(m.x)-Rink.N,z)<22)return 'reach';
  return kind
 }
 function end(m){m.movePuck=null;m.deke=0}
 function announce(m,id,side,source,upgrade=false){
  record(upgrade?'dekeChange':'deke',{id,side,team:m.t,number:m.number,source,x:m.x,y:m.y});
  if(!manual(m))return;
  if(s.mode==='match')Rink.accent(names[id],.64);
  else Rink.feedback(names[id])
 }
 function start(m,kind,side,a=course(m),source='stick',upgrade=false,stroke=null){
  if(!valid(m)||!times[kind]||(!upgrade&&(m.deke||m.dekeWait>0)))return false;
  const id=finishZone(m,kind,a),span=times[id],prev=m.movePuck;
  if(upgrade&&(!prev||!(prev.id==='shoulder'||prev.id==='cut'&&id==='spin')))return false;
  // С места, вплотную к защитнику, под силовой и у штанги нужен короткий боковой шаг
  // без замаха. В движении на свободном льду сначала загружаем ребро.
  const short=id==='shoulder'&&(speed(m)<80||abs(cos(a))>.77&&abs(m.y-opp(m.t))<32||
   s.men.some(f=>f.t!==m.t&&f.down<=0&&dist(m,f)<(f.rush>0?96:45)));
  const v=clamp(speed(m),70,304),turn=cos(a)*m.vy-sin(a)*m.vx;
  m.movePuck={id,a,side,span,v,short,at:s.age,from:m.face,oldLean:prev?lean(m):0,
   touch:manual(m)&&view.touch&&!s.dekeDrill?.demo,stickX:m.stick.x-m.x,stickY:m.stick.y-m.y};
  // Уже сделанный на первом движении шаг работает как замах. После
  // подтверждения переносим вес на другую ногу, не повторяя замах.
  if(stroke&&id==='shoulder'&&!short){
   const shift=side*((m.x-stroke.x)*sin(a)-(m.y-stroke.y)*cos(a));
   if(shift>2){
    const q=m.movePuck;
    q.load=clamp(shift/40,0,1);
    q.v=clamp(Math.max(q.v,stroke.v),165,280);
    // Внешний конёк гасит скорость первого шага. Толчок к выходу
    // выполняем один раз, с ограничением по скорости катания.
    q.plant={vx:m.vx,vy:m.vy};
    q.span+=.07+q.load*.122;
    Rink.skating.spray(m,5)
   }
  }
  m.contact=null;m.cutSide=side;m.deke=m.movePuck.span;
  m.dekeWait=Math.max(m.dekeWait,m.deke+.50);
  // Смена продолжения не даёт ещё один толчок.
  if(!upgrade){
   const push=({shoulder:82,wide:22,drag:36,return:42,cut:0,spin:0,pull:18,reach:0})[id];
   const gain=id==='shoulder'&&!short?0:side*clamp(push-Math.min(0,turn*side)*.72,0,135);
   m.vx-=sin(a)*gain;m.vy+=cos(a)*gain;
   Rink.playSound('swish')
  }
  if(id==='cut'||id==='spin')Rink.skating.spray(m,9);
  announce(m,id,side,source,upgrade);return true
 }
 // После прокидки нет адресата и нет права на гарантированный приём.
 // Столкновения с обоими коньками, крюком и бортом обрабатывает обычная физика.
 function release(m,a,source){
  if(!valid(m)||m.dekeWait>0||s.bank)return false;
  const p=s.p,dx=cos(a),dy=sin(a),side=Math.sign(m.x);
  const rail=abs(m.x)>Rink.B-81&&dy*dir(m.t)>.79&&Rink.bank.path(m,p);
  if(rail){
   Rink.bank.send(rail,m);m.dekeWait=.86;
   announce(m,'rail',-side,source);return true
  }
  let f=null,range=106;
  for(const z of s.men){
   if(z.t===m.t||z.down||z.stun)continue;
   const x=z.x-p.x,y=z.y-p.y,l=x*dx+y*dy;
   if(l<17||l>=range||abs(x*dy-y*dx)>Math.min(22,l*.39)||cos(z.face-a)>-.5)continue;
   f=z;range=l
  }
  if(!f)return false;
  const v=clamp(speed(m)*.82+54,213,286),time=range/v;
  const x=f.x+f.vx*time-p.x,y=f.y+f.vy*time-p.y;
  if(hyp(x,y)<9||x*dx+y*dy<8)return false;
  const vx=v*x/hyp(x,y),vy=v*y/hyp(x,y);
  const pathSide=Math.sign((m.y-f.y)*dx-(m.x-f.x)*dy)||-m.side;
  Rink.actions.release(m,vx,vy,clamp(time+.098,.23,.49));
  if(s.rules)Rink.official.directed(m,'thread');
  p.thread={owner:m,f,side:pathSide,a,until:s.age+.94};
  m.dekeWait=.86;m.follow=.12;announce(m,'thread',pathSide,source);Rink.playSound('pass');return true
 }
 function chase(m){
  const b=s.p.thread;
  if(!b||m!==b.owner)return null;
  const dx=cos(b.a),dy=sin(b.a);
  if(s.age>b.until||s.p.deflected||k.brake||k.x*dx+k.y*dy<.38){s.p.thread=null;return null}
  const before=(b.f.x-m.x)*dx+(b.f.y-m.y)*dy;
  // Объезжаем со стороны корпуса, затем режем к шайбе. На подбор идут обе команды.
  const goal=before>1?{x:b.f.x+dx*9-dy*b.side*21,y:b.f.y+dy*9+dx*b.side*21}:
   {x:s.p.x+s.p.vx*.12,y:s.p.y+s.p.vy*.12};
  const u=goal.x-m.x,v=goal.y-m.y,d=hyp(u,v)||1;
  return {x:u/d,y:v/d,fast:true}
 }
 function button(m,forced=0,initial=null){
  if(!valid(m)||m.dekeWait>0)return;
  const b=initial||axis(course(m)),n=sector(b);
  k.samples=k.gesture=k.combo=null;
  if(!initial&&!forced&&!n&&!casual()&&k.dekeButton&&speed(m)>52){
   k.combo={...b,m,first:null,at:s.inputTime,button:true};return
  }
  const side=forced||(abs(n)===2||abs(n)===1?Math.sign(n):-m.side);
  if(!forced&&n===4){k.combo={...b,m,first:4,at:s.inputTime,button:true};return}
  const id=!forced&&abs(n)===1?'wide':'shoulder';
  if(start(m,id,side,b.a,'button')&&!forced&&abs(n)===2&&k.dekeButton)
   k.combo={...b,m,first:n,at:s.inputTime,button:true}
 }
 // На телефоне события стика могут приходить чаще кадров. Учитываем и
 // промежуточные точки. Команда всегда исполняется на шаге матча.
 function finger(timeStamp){
  if(!view.touch||!valid(s.user)||s.aiOnly||s.dekeDrill?.demo||k.dekeButton)return;
  if(k.samples?.released)lift();
  const samples=k.samples??=[];
  if(samples.length>=48)samples.shift();
  samples.push([k.screenX,k.screenY,view.stickDistance,timeStamp])
 }
 function lift(up=false){
  // События move и up могут прийти в одном кадре. Доигрываем только
  // уже полученные точки. Отмена касания сразу отбрасывает всю связку.
  if(up&&!k.dekeButton&&(k.combo?.touch||k.samples?.length)){
   (k.samples??=[]).released=true;return
  }
  k.samples=null;
  if(!k.combo?.button){k.combo=null;k.gesture=null}
 }
 // Для касания и казуального стика опорная ось непрерывна.
 // Если палец уже вытянут, поперечный ход измеряем в пикселях,
 // иначе взмах в 25 пикселей на длинном рывке выглядел бы как дрожание.
 const reverseWindow=.24;
 function analogAxis(m,wait=false,now=s.inputTime){
  const a=course(m),screen=k.screenX!=null&&!!view.optics;
  // В учебном заходе без разгона ориентиром служит нарисованная стрелка.
  // Как только игрок задаёт собственный курс, берём его без округления.
  const lesson=s.dekeDrill;
  const guide=lesson&&!lesson.duel&&!lesson.challenge&&!lesson.actual&&names[lesson.id];
  const base=guide?axis(a).base:screen?Rink.camera.screenHeading(a,m):a;
  return {a,screen,base,m,touch:true,at:now,wait}
 }
 // Удержанный стик задаёт ход, даже если коньки ещё довершают вираж.
 // Храним наблюдение внутри текущего жеста, чтобы отрыв пальца, смена
 // владельца шайбы и пауза сбрасывали в том числе и историю разгона.
 function cruising(m,b,x,y,radius,now=s.inputTime){
  if(!b||b.m!==m||b.button||b.cut||b.zig||b.next!=null||b.wait)return false;
  const dir=Math.atan2(y,x),h=b.hold;
  if(hyp(x,y)<.4){b.hold=null;return false}
  if(!h||abs(diff(dir,h.dir))>.105||radius<h.peak-7){
   b.hold={dir,at:now,peak:radius};return false
  }
  h.peak=Math.max(h.peak,radius);
  // Короткое отклонение остаётся командой. Для нового курса при
  // поперечном ходе ждём дольше, чем при прямом разгоне.
  // Небольшой уход от оси во время разгона на ТВ-камере сам по себе
  // не должен мешать установить курс за те же 80 мс.
  const turning=b.first||b.diag&&b.cruise||abs(diff(dir,b.base))>.32;
  const minHold=b.first===4&&b.cruise ? reverseWindow : turning ? .18 : .08;
  if(now-h.at+1e-8<minHold||speed(m)<36)return false;
  if(!turning&&b.cruise&&b.base===h.dir){
   // Пока стик неподвижен, подстраиваем направление на льду под поворот ТВ-камеры.
   if(b.screen&&abs(diff(Rink.camera.screenHeading(course(m),m),b.base))<.12)b.a=course(m);
   return false
  }
  let a=course(m);
  if(turning){
   const [vx,vy]=b.screen?Rink.camera.inputVector(cos(h.dir),sin(h.dir),m):[x,y];
   a=Math.atan2(vy,vx)
  }
  k.combo=null;
  k.gesture={a,screen:b.screen,base:h.dir,m,touch:b.touch,at:now,
   steady:h.dir,last:0,cruise:true,hold:h};
  return true
 }
 function backForward(m,b){
  k.combo=k.gesture=null;
  const loose=s.dekeDrill?.loose;
  const allow=b.button||loose||Rink.dekeSchool?.allowLoose&&s.dekeDrill?.id!=='shoulder';
  if(allow&&release(m,b.a,b.button?'button':'stick'))return;
  // Свободный прокат, торможение и возврат из нейтрали сами по себе
  // не дают финт. Нужны установившийся ход и быстрый обратный жест.
  if(b.button||loose||!b.cruise||(b.interval??(b.since-b.at))>reverseWindow+1e-8)return;
  start(m,'shoulder',b.exitSide||-m.side,b.a,'stick')
 }
 function touchPoint(m,x,y,radius,now,stamp){
  const mag=hyp(x,y),dir=Math.atan2(y,x);
  let b=k.combo;
  if(b&&now-b.at>b.window&&!(b.next!=null&&b.since-b.at<=b.window)){
   if(s.dekeDrill&&!b.cut)s.dekeDrill.timeout=true;
   b=k.combo=null;k.gesture=analogAxis(m,true,now)
  }
  const coach=s.dekeDrill&&!s.dekeDrill.challenge&&names[s.dekeDrill.id];
  if(!b&&(m.dekeWait>0||m.deke))return;
  let g=k.gesture;
  if(!b&&(g?.m!==m||!g.touch||!g.screen&&k.screenX!=null))g=k.gesture=analogAxis(m,false,now);
  if(cruising(m,b||g,x,y,radius,now))return;
  if(!b){
   if(mag<.34){
    g.neutral??=now;
    // Долгое торможение с остановкой в центре завершает старый ход.
    if(now-g.neutral>.06)k.gesture=null;
    return
   }
   g.neutral=null;
   // После затяжного поворота принимаем новый ход без отпускания стика.
   if(g.wait||g.diag&&now-g.diag.at>.42){
    if(!g.wait)g=k.gesture=analogAxis(m,true,now);
    if(g.steady==null||abs(diff(dir,g.steady))>.075){g.steady=dir;g.at=now}
    if(now-g.at<.10)return;
    g=k.gesture=analogAxis(m,false,now);g.base=dir;return
   }
   const a=diff(dir,g.base),angle=abs(a),sign=Math.sign(a);
   const lateral=abs(sin(a))*radius;
   const limit=clamp(.36*radius,10,14);
   if(!g.diag&&angle<.31&&lateral<limit){
    // Прямой разгон задаёт привычное направление пальца даже при ТВ-диагонали.
    if(g.cruise)return;
    if(g.steady==null||abs(diff(dir,g.steady))>.035){g.steady=dir;g.at=now}
    if(now-g.at>=.04){g.base=g.steady;g.a=course(m)}
    return
   }
   if(speed(m)<36&&!coach&&!g.diag)return;
   if(g.diag&&g.diag.side!==sign&&angle<2.10&&mag>=.40&&lateral>=limit&&
      lateral+g.diag.peak>=clamp(.72*Math.min(radius,g.diag.radius),21,38)){
    k.combo={...g,at:now,first:-2*sign,window:.24,button:false,v:speed(m),
     next:2*sign,since:now,zig:true};
    return
   }
   if(angle<1.13){
    if(mag>=.4&&lateral>=limit){
     if(!g.diag)g.diag={side:sign,at:now,v:speed(m),peak:lateral,radius,x:m.x,y:m.y};
     else if(g.diag.side===sign)g.diag.peak=Math.max(g.diag.peak,lateral)
    }
    return
   }
   const first=angle>2.42?4:angle<2.24?sign*2:0;
   if(!first)return;
   k.combo={...g,at:now,stamp,first,window:coach?.46:.39,button:false,v:speed(m),x:m.x,y:m.y,radius};
   return
  }
  // Две встречные диагонали уже получены. Возврат на курс в том же
  // кадре не должен превращать обман плечом в ложный уход.
  if(b.zig)return;
  if(mag<.32){
   b.middle=true;b.next=null;return
  }
  const a=diff(dir,b.base),angle=abs(a);
  const back=b.first===4&&b.cruise;
  const n=angle<(back ? .65 : .37)?0:Math.sign(a)*(angle<1.09?1:angle<2.13?2:angle<2.70?3:4);
  if(back&&n===0)b.exitSide=angle>.15?Math.sign(a):0;
  const absN=abs(n),sector=absN===4?4:n;
  // Проход через середину круга немного по дуге на один-два кадра
  // попадает в боковой сектор. Это ещё часть одного взмаха назад.
  if(b.cruise&&!b.cut&&abs(b.first)===2&&angle>2.42&&
     now-b.at<(b.radius<32 ? .08 : .04)){
   b.first=4;b.at=now;b.stamp=stamp;b.next=b.arc=b.diag=null;b.middle=false;return
  }
  if(!b.cut&&sector===b.first){
   b.next=null;b.arc=null;return
  }
  if(b.cut&&sector===4){b.next=null;return}
  // На дуге не принимаем короткую промежуточную диагональ за конец движения.
  if(absN===3||!b.cut&&absN===1&&b.first!==4&&Math.sign(n)===Math.sign(b.first)){
   b.arc??=now;b.next=null;return
  }
  if(b.cut&&n!==-b.first)return;
  if(!b.cut&&b.first===4&&absN!==2&&n!==0)return;
  if(sector!==b.next){
   b.next=sector;b.since=now;
   // В длинном кадре физика догоняет только часть времени. Для двух
   // касаний в разных кадрах тоже используем фактическое время событий.
   b.interval=Number.isFinite(stamp-b.stamp)&&stamp>b.stamp?(stamp-b.stamp)/1000:null
  }
 }
 function touchInput(m){
  if(k.combo?.m!==m&&k.combo?.touch)lift();
  const now=s.inputTime,samples=k.samples;
  k.samples=null;
  if(samples){
   // Сохраняем интервалы даже для нескольких событий, склеенных браузером.
   const last=samples[samples.length-1]?.[3];
   for(const [x,y,r,time] of samples){
    const lag=Number.isFinite(last-time)?Math.max(0,last-time)/1000:0;
    touchPoint(m,x,y,r,now-lag,time)
   }
  }
  if(!samples?.released){
   const x=k.screenX??k.x,y=k.screenY??k.y;
   touchPoint(m,x,y,view.touch&&view.stickID!=null?view.stickDistance:hyp(x,y)*54,now)
  }
  const b=k.combo;
  if(samples?.released)k.combo=k.gesture=null;
  if(!b||b.next==null)return;
  const n=b.next;
  const rolling=b.arc!=null&&!b.middle;
  const definite=b.zig||n===0&&(b.first===4 ? b.cruise : !rolling&&!b.middle);
  const settle=definite ? 0 :
   n===0?(rolling?.09:.034):abs(n)===1?(rolling?.067:.024):
   b.first===4&&b.cruise ? .033 : .012;
  if(!samples?.released&&now-b.since<settle)return;
  if(rolling&&(b.since-b.arc>.10||n===4&&b.since-b.at>.12)&&(n===0||n===4)){
   k.combo=null;k.gesture=analogAxis(m,true,now);return
  }
  let kind,side=Math.sign(b.first);
  if(b.cut)kind='spin';
  else if(b.first===4){
   if(!n)return backForward(m,b);
   kind='drag';side=Math.sign(n)
  }else if(!n)kind='return';
  else if(n===4)kind='cut';
  else if(Math.sign(n)===-side){kind=abs(n)===1?'wide':'shoulder';side=-side}
  if(!kind)return;
  const ok=start(m,kind,side,b.a,'stick',!!b.cut,b.diag||b);
  if(ok&&kind==='cut'&&!samples?.released){
   b.cut=true;b.at=now;b.next=null;b.middle=false;b.arc=null;b.window=.33
  }else k.combo=k.gesture=null
 }
 function input(){
  const m=s.user;
  if(s.aiOnly||s.mode==='free'||!valid(m)||k.brake||s.draw&&!s.draw.done||s.bank&&s.bank.stage!=='finish'||
     s.checkDrill||s.creaseDrill||s.boardDrill||s.ruleDrill||s.lesson){
   k.combo=k.gesture=k.samples=null;return
  }
  if((view.touch||view.device==='pad'&&casual())&&!s.dekeDrill?.demo&&!k.combo?.button&&!k.dekeButton)return touchInput(m);
  let b=k.combo;
  if(b?.button&&b.first===null&&b.m===m){
   if(k.dekeButton&&sector(b))button(m,0,b);
   else if(!k.dekeButton||s.inputTime-b.at>.15)button(m,-m.side,b);
   return
  }
  const now=s.dekeDrill?.demo ? s.age : s.inputTime;
  const limit=b?.button ? .32 : b?.first===4&&b.cruise ? reverseWindow : .23;
  if(b&&(m!==b.m||b.button&&!k.dekeButton||now-b.at>limit+1e-8)){
   k.combo=null;k.gesture={...axis(course(m)),m,last:null,wait:true};return
  }
  if(s.dekeDrill?.demo&&!b)return;
  if(casual()&&!s.dekeDrill?.demo&&!k.dekeButton&&!m.deke&&m.dekeWait<=0&&
     cruising(m,b||k.gesture,k.screenX??k.x,k.screenY??k.y,54,now))return;
  if(!b){
   if(!casual()||m.dekeWait>0||m.deke||k.dekeButton||speed(m)<80){k.gesture=null;return}
   const g=k.gesture;
   const frame=g?.m===m?g:axis(course(m)),held=sector(frame);
   // На клавиатуре можно удерживать ход и по очереди нажать обе боковые клавиши.
   if(g?.m===m&&g.diag&&now-g.diag.at<=.32&&abs(held)===1&&Math.sign(held)===-g.diag.side){
    k.gesture=null;start(m,'shoulder',held,frame.a,'stick');return
   }
   if(g?.cruise&&held===null){
    g.neutral??=now;
    if(now-g.neutral>.08)k.gesture=null;
    return
   }
   if(g)g.neutral=null;
   if(g?.wait&&held!==null&&held!==0)return;
   if(g?.last===held&&g.m===m)return;
   const ref=g?.cruise?g:axis(course(m)),n=sector(ref);
   const diag=g?.m===m&&g.diag&&now-g.diag.at<=.32?g.diag:null;
   k.gesture=diag&&held===0?{...g,last:held}:{...ref,m,last:n,diag:abs(n)===1?{at:now,side:n}:null};
   if(n===4||abs(n)===2)k.combo={...ref,m,at:now,first:n,button:false};
   return
  }
  const n=sector(b),first=b.first,elapsed=now-b.at;
  if(n===first||n===null||elapsed<(b.button?.012:.033)){b.next=null;return}
  // Плавное прохождение диагонали остаётся обычным виражом.
  if(!b.button&&abs(n)===1&&Math.sign(n)===Math.sign(first)&&first!==4){
   b.arc??=now;
   if(now-b.arc>.044){k.combo=null;k.gesture={...b,last:n,wait:true}}
   return
  }
  // Короткое пересечение диагонали при перекате стика не завершает связку.
  if(b.next!==n){b.next=n;b.since=now}
  if(!(first===4&&b.cruise&&!n)&&now-b.since<.016)return;
  let kind,side=Math.sign(first);
  if(b.cut){
   if(n!==-first)return;
   kind='spin'
  }else if(first===4){
   if(abs(n)===2){kind='drag';side=Math.sign(n)}
   else if(n===0)return backForward(m,b);
  }else if(n===0)kind='return';
  else if(n===4)kind='cut';
  else if(!b.button&&Math.sign(n)===-side&&abs(n)<=2){kind=abs(n)===1?'wide':'shoulder';side=-side}
  if(!kind)return;
  const ok=start(m,kind,side,b.a,b.button?'button':'stick',b.cut||b.button&&first!==4);
  if(ok&&kind==='cut'){b.cut=true;b.at=now;b.next=null}
  else k.combo=null
 }
 // Два движения с общим временем. Корпус следует траектории коньков,
 // крюк может пройти с другой стороны. Новая команда броска имеет приоритет.
 function phase(m){return clamp(1-m.deke/m.movePuck.span,0,1)}
 function lean(m){
  if(m.replayLean!==undefined)return m.replayLean;
  if(!m.deke)return 0;
  if(!m.movePuck)return sin(m.deke/.36*PI)*m.cutSide;
  const {id,side,oldLean}=m.movePuck,t=phase(m),swing=sin(PI*t);
  // Сначала загрузка внешнего ребра, затем перенос веса и выход.
  const tilt=id==='shoulder'&&!m.movePuck.short?t<.42?-sin(PI*t/.42):sin(PI*(t-.42)/.58):
   id==='shoulder'||id==='pull'?-sin(2*PI*t):
   id==='return'||id==='reach'?sin(PI*t*1.35)*(1-ease((t-.75)*4)):
   id==='wide'?-.82*sin(PI*Math.min(1,t/.42))+.29*swing:id==='spin'?-swing:swing;
  return mix(oldLean,side*tilt,ease(t*9))
 }
 function guide(m,x,y){
  const q=m.movePuck;
  if(!q||!m.deke||m.intent||s.p.holder!==m||m.stun||m.down||s.pin)return null;
  const {id,a,side,v}=q,t=phase(m);
  let forward=1,lateral=0,brake=false;
  switch(id){
   case 'cut':forward=t<.18?0:-.62;lateral=.66;brake=t<.18;break;
   case 'spin':forward=.58;lateral=-.76;break;
   case 'return':forward=.88;lateral=t<.24?.49:-.45;break;
   case 'wide':lateral=q.touch?.33:.24;break;
   case 'shoulder':{
    if(q.short){lateral=q.touch?.76:.52;break}
    if(q.load){
     const step=1-ease((t-.51)/.28);
     forward=mix(1.15,.70-.37*q.load,step);
     lateral=(1.08+q.load*1.2)*step;
     const plant=(q.span-m.deke)/.058;
     if(plant<1){
      const f=clamp(q.v*.86,150,180),w=ease(plant),l=side*(124+q.load*60);
      m.vx=mix(q.plant.vx,cos(a)*f-sin(a)*l,w);
      m.vy=mix(q.plant.vy,sin(a)*f+cos(a)*l,w)
     }
     break
    }
    const shift=ease((t-.155)/.16);
    lateral=mix(-.19,q.touch?1.06:.92,shift);forward=mix(.96,.84,shift);
    if(!q.planted&&t>=.24){
     q.planted=true;
     const push=side*clamp(74-(cos(a)*m.vy-sin(a)*m.vx)*side*.55,0,124);
     m.vx-=sin(a)*push;m.vy+=cos(a)*push;
     Rink.skating.spray(m,6)
    }
    break
   }
   case 'pull':forward=.48;lateral=t<.24?-.25:.86;break;
   case 'reach':forward=.47;lateral=0;break;
   case 'drag':forward=.65;lateral=.65;break
  }
  const releaseAt=q.load ? .87 : id==='shoulder'&&!q.short ? .75 : .60;
  const lock=1-ease((t-releaseAt)/(1-releaseAt));
  const scale=q.load ? 1 : clamp(v/210,.56,1.08);
  const dx=cos(a),dy=sin(a);
  return {x:mix(x,(dx*forward-dy*lateral*side)*scale,lock),y:mix(y,(dy*forward+dx*lateral*side)*scale,lock),brake}
 }
 function rotate(m){
  const q=m.movePuck;
  if(!q||!m.deke||m.intent||m.down||m.stun)return;
  const t=phase(m);
  if(q.id==='spin'){
   const target=q.from+q.side*2*PI*ease(t);
   m.face=target+diff(m.course,target)*ease((t-.76)/.24);
   m.glance=m.face+q.side*.28*sin(PI*t)
  }else if(q.id==='cut'&&t<.42){
   m.face=Rink.turn(m.face,q.a+q.side*1.35,dt*11)
  }
 }
 function blade(m,k){
  const q=m.movePuck;
  if(!q||!m.deke||m.intent||s.pin)return;
  const {side,id,a}=q,t=phase(m),f=id==='spin'||id==='shoulder'?m.face:a;
  let front=29,lat=0;
  switch(id){
   case 'shoulder':
    if(q.short){lat=mix(-17,34,ease(t*3.1));break}
    lat=mix(-27,37,ease((t-.19)/.33));front=25+4*ease(t*2);break;
   case 'wide':lat=mix(-35,46,ease((t-.09)*3.25));front=19;break;
   case 'drag':front=29-29*sin(PI*Math.min(1,t*1.37));lat=mix(-12,39,ease((t-.19)*2.75));break;
   case 'return':lat=36*sin(Math.min(1,t*1.42)*PI);front=28;break;
   case 'cut':lat=27;front=25-48*ease(t*1.8);break;
   case 'spin':lat=12;front=32;break;
   case 'pull':front=30-40*sin(PI*Math.min(1,t*1.18));lat=mix(-35,41,ease((t-.23)*2.6));break;
   case 'reach':{
    const z=ease(t*3.5),d=dir(m.t);
    const x=mix(q.stickX,-Math.sign(cos(a))*8,z);
    const y=mix(q.stickY,d*20,z);
    const w=1-ease((t-.68)/.32);
    k.x=mix(k.x,m.x+x,w);k.y=mix(k.y,m.y+y,w);return
   }
  }
  const u=Rink.geo.modelUnit,w=1-ease((t-.71)/.29),enter=ease(t*6);
  const x=mix(q.stickX,(front*cos(f)-lat*side*sin(f))*u,enter);
  const y=mix(q.stickY,(front*sin(f)+lat*side*cos(f))*u,enter);
  k.x=mix(k.x,m.x+x,w);k.y=mix(k.y,m.y+y,w)
 }
 // Минимальная дистанция в относительном движении за один шаг, включая оба конца.
 function sweep(m,p,x,y){
  const ax=(m.tipX??m.stick.x)-x,ay=(m.tipY??m.stick.y)-y;
  const dx=m.stick.x-p.x-ax,dy=m.stick.y-p.y-ay;
  const t=clamp(-(ax*dx+ay*dy)/(dx*dx+dy*dy||1),0,1);
  return hyp(ax+dx*t,ay+dy*t)
 }
 return {names,course,axis,sector,casual,start,button,finger,lift,input,end,lean,guide,rotate,blade,chase,sweep}
})();
