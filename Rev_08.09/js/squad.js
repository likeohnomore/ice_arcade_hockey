'use strict';
// Заявка существует отдельно от каталога. Номера одинаковых клубов по разные стороны льда независимы.
Rink.squad=(()=>{
 const {state:s,rosters:r,clamp,record}=Rink;
 const pos=['Крайний','Центр','Защитник','Вратарь'];
 // Имена и номера постоянны во всех сохранениях. Фамилии резерва не повторяют основной каталог.
 const reserveNames=[
  'Быковский Вязов Данилевский Осокин Черняк',
  'Лучинин Пронинский Мальков Шахин Мокров',
  'Залесский Гладилин Лебедин Костров Вешняков',
  'Булавин Перцев Тихий Ласкин Поливанов',
  'Боровик Ивлев Лесной Холоднов Сажин',
  'Надеждин Беседин Сологуб Рыжков Линников',
  'Подольский Юмашев Куличев Воронцов Горбунков',
  'Крутов Лемешев Глинкин Гайдуков Долинин',
  'Зеленский Сычёв Шатров Ушаков Янкин',
  'Климкин Бондаренко Старовойтов Свирин Сабуров',
  'Величко Шевцов Водянов Сенькин Ковалёвский',
  'Яблоков Силич Бабурин Патрушев Греков',
  'Медовиков Байков Плотников Артемьев Шевчук',
  'Скороходов Оленев Барышев Печников Светличный',
  'Чухров Лизунов Астахин Аникин Парфёнов',
  'Сойкин Сергеевский Литвинчук Ходаков Охотин',
  'Потапкин Карельский Васильков Крыловский Скобелев',
  'Яровский Городецкий Сатин Заречный Кулеш',
  'Тумарин Пятков Лучков Беляевский Бурмистров',
  'Сапожников Звонков Ковальчук Бобылёв Молчалин',
  'Володин Нарочин Ковригин Асмолов Быстровский',
  'Дудкин Мельницкий Кондрашин Чекрыгин Дергачёв',
  'Гришкин Болотин Гриднев Сальников Комиссаров',
  'Никушин Сапрыкин Семёновский Нелюбин Латышев',
  'Шелехов Чижиков Тюрин Волковский Кулаков',
  'Антипин Прохоров Приходько Палехов Трошин',
  'Горленко Шубников Кочетков Челноков Краев',
  'Троянов Алёшин Кузьминский Турбин Киреев',
  'Свиридов Митрофанов Черемисин Глазков Ямщиков',
  'Тумашов Скворцовский Озерский Алексеевский Шпаков',
  'Колосовский Урбанов Ланской Тишкин Лавриненко',
  'Кручинин Смольный Дроздецкий Капитонов Удальцов'
 ].join(' ').split(' ');
 const youthNames=('Островский Агатов Дымов Силин Белецкий Нагорный Никулин Чесноков Кочин Логинов '+
  'Ярцев Бирюков Меньшов Кольцов Филатов Барановский Туманов Полянский Вербин Высоцкий').split(' ');
 const pools=new Map();
 function pool(c){
  if(pools.has(c.id))return pools.get(c.id);
  const original=r.clubs.find(x=>x.id===c.id),map=new Map(original.byNo);
  const index=r.clubs.indexOf(original),used=new Set(original.cards.map(m=>m.name));
  const free=Array.from({length:98},(_,i)=>i+2).filter(n=>!map.has(n));
  // Пять запасных и вызов из молодёжки при исчерпании резерва.
  for(let i=0;i<20;i++){
   const youth=i>=5,base=original.cards[10+i%5],seed=(index+1)*131+i*37;
   const number=free.splice(seed%free.length,1)[0],names=youth?youthNames:reserveNames;
   let j=youth?(index*5+i)%names.length:index*5+i;
   while(used.has(names[j]))j=(j+1)%names.length;
   used.add(names[j]);
   const v=base.v.map((x,k)=>clamp(x-(youth?10:4)+(seed*17+13*k+i*k)%9-4,1,99));
   const traits=base.traits.map((x,k)=>clamp(x+(seed+k*7)%13-6,1,99));
   const card=r.profile(names[j],number,base.pos,3,65+seed%28,v,traits,seed%3===0?1:-1);
   card.reserve=true;card.youth=youth;map.set(number,card)
  }
  pools.set(c.id,map);return map
 }
 const fresh=c=>({numbers:c.numbers.slice(),goal:1,out:[]});
 const copy=a=>({numbers:a.numbers.slice(),goal:a.goal,out:a.out.map(({n,left})=>({n,left}))});
 const absent=(a,n)=>a.out.some(q=>q.n===n);
 function valid(c,a,match=false){
  if(!a||![1,30].includes(a.goal)||!Array.isArray(a.out)||a.out.length>(match?6:4)||
     !Array.isArray(a.numbers)||a.numbers.length!==15||new Set(a.numbers).size!==15)return false;
  const skater=n=>pool(c).get(n)?.pos<3;
  return a.out.every(q=>q&&skater(q.n)&&Number.isInteger(q.left)&&q.left>=(match?0:1)&&q.left<=2)&&
   new Set(a.out.map(q=>q.n)).size===a.out.length&&a.numbers.every(n=>skater(n)&&!absent(a,n))
 }
 function team(c,a){
  if(!a)return c;
  const original=r.clubs.find(x=>x.id===c.id);
  if(a.goal===1&&a.numbers.every((n,i)=>n===original.numbers[i]))return original;
  const map=pool(c),cards=a.numbers.map((n,i)=>({...map.get(n),line:Math.floor(i/5)}));
  cards.push(map.get(a.goal),map.get(a.goal===1?30:1));
  return r.rated({...original,numbers:a.numbers.slice()},cards)
 }
 function options(c,a,slot){
  const map=pool(c),position=map.get(a.numbers[slot]).pos;
  const free=[...map.values()].filter(m=>m.pos!==3&&!a.numbers.includes(m.number)&&!absent(a,m.number));
  const senior=free.filter(m=>!m.youth);
  const priority=m=>(m.pos===position?200:(m.pos<2&&position<2)?100:0)+m.grade;
  return (senior.length?senior:free).sort((a,b)=>priority(b)-priority(a))
 }
 function exchange(c,a,i,n){
  if(!Number.isInteger(i)||i<0||i>14||a.numbers[i]===n)return false;
  const j=a.numbers.indexOf(n);
  if(j<0&&!options(c,a,i).some(m=>m.number===n))return false;
  if(j>=0)a.numbers[j]=a.numbers[i];
  a.numbers[i]=n;return true
 }
 function replace(c,a,n,left,pick=null){
  const i=a.numbers.indexOf(n);
  if(i<0||absent(a,n))return;
  const list=options(c,a,i),sub=pick==null?list[0]:list.find(m=>m.number===pick);
  if(!sub)return;
  a.out.push({n,left});a.numbers[i]=sub.number;
  return sub.number
 }
 // После финальной сирены отсчитываются только пропуски, назначенные ДО этой игры.
 function next(a,log,autoClub){
  const plan=copy(a),back=[];
  plan.out=plan.out.filter(q=>{
   if(!log.some(e=>e.n===q.n))q.left--;
   if(q.left>0)return true;
   back.push(q.n);return false
  });
  // За клуб ИИ возвращаем восстановившегося основного, если его сменщик слабее.
  if(autoClub)for(const n of back){
   const map=pool(autoClub),m=map.get(n);
   if(m.reserve)continue;
   const slot=plan.numbers.map(x=>map.get(x)).filter(x=>x.reserve&&x.grade<m.grade&&x.pos===m.pos)
    .sort((a,b)=>a.grade-b.grade)[0];
   if(slot)exchange(autoClub,plan,plan.numbers.indexOf(slot.number),n)
  }
  return {plan,back}
 }
 function init(data){
  s.medical=null;
  if(!s.clubs||!s.rules)return;
  const plans=s.clubs.map((c,t)=>valid(c,data?.plans?.[t],true)?copy(data.plans[t]):fresh(c));
  s.medical={plans,log:data?.log?.map(e=>({...e}))||[],serial:data?.serial||0};
  s.clubs=s.clubs.map((c,t)=>team(c,plans[t]))
 }
 function snapshot(){
  const m=s.medical;
  return m?{plans:m.plans.map(copy),log:m.log.map(e=>({...e})),serial:m.serial,...(m.choice?{choice:{...m.choice}}:{})}:null
 }
 function validSave(ids,data){
  if(data==null)return true;
  if(!r.valid(ids)||!Array.isArray(data.plans)||data.plans.length!==2||
     !Number.isSafeInteger(data.serial)||data.serial<0||!Array.isArray(data.log)||data.log.length>4)return false;
  const clubs=r.pair(ids);
  if(data.choice!=null){
   const {n,left}=data.choice,a=data.plans[0];
   if(!valid(clubs[0],a,true)||!a.numbers.includes(n)||![0,1,2].includes(left)||
      data.log.filter(e=>e?.t===0).length>=2||!options(clubs[0],a,a.numbers.indexOf(n)).length)return false
  }
  return clubs.every((c,t)=>{
   const a=data.plans[t],log=data.log.filter(e=>e?.t===t);
   return valid(c,a,true)&&log.length<=2&&a.out.length-log.length<=4&&new Set(log.map(e=>e.n)).size===log.length&&
    a.out.every(q=>q.left||log.some(e=>e.n===q.n))
  })&&data.log.every(e=>e&&[0,1].includes(e.t)&&data.plans[e.t].out.some(q=>q.n===e.n&&q.left===e.left)&&
    pool(clubs[e.t]).get(e.sub)?.pos<3&&e.n!==e.sub)
 }
 function label(left){return left?'пропуск '+left+(left===1?' матча':' матчей'):'до конца игры'}
 function summary(c,e){
  const map=pool(c);
  return '№'+e.n+' '+map.get(e.n).name+' → №'+e.sub+' '+map.get(e.sub).name+' · '+label(e.left)
 }
 function report(){
  const log=s.medical?.log;
  if(!log?.length)return '';
  return '<div class="ruleCard injury"><b>Травмы и замены</b>'+log.map(e=>s.clubs[e.t].abbr+' · '+summary(s.clubs[e.t],e)).join('<br>')+'</div>'
 }
 // Одна проверка на контакт. Счётчик столкновений сохраняется вместе с матчем.
 function risk(force,energy,edge,rough){
  if(force<285)return 0;
  return clamp(.025+(force-285)*.00048+(1-energy/100)*.055+(edge?.055:0)+(rough?.04:0),0,.28)
 }
 function impact(target,force,rough=false){
  const med=s.medical;
  if(!med||s.phase!=='live'||s.penaltyShot||s.ruleDrill||s.contactLab||s.benchPractice||s.penaltyPractice||
     s.draw?.practice||s.lesson||!target?.card||target.keeper||!s.men.includes(target)||force<285||
     ((!s.ot||s.rules.stage==='cup')&&s.time<=s.clockStep)||s.rules.box.pending.some(q=>q.award))return;
  const {t,number:n}=target,a=med.plans[t];
  if(!a.numbers.includes(n)||med.log.filter(e=>e.t===t).length>=2)return;
  const atWall=Rink.boards.edge(target).gap<22;
  const p=risk(force,Rink.stamina.value(t,n),atWall,rough);
  const rand=Rink.cup.random(Math.imul(++med.serial,0x45d9f3b)+Math.imul(s.tick,31)+n*11);
  if(rand()>=p)return;
  const grade=rand()+Math.min(.18,(force-285)/1600);
  const left=s.rules.stage!=='cup'?0:grade>.94?2:grade>.4?1:0;
  stop(t,n,left)
 }
 function example(){
  if(s.benchPractice!=='injury'||!s.medical||s.medical.log.length||s.phase!=='ready')return;
  s.phase='live';s.draw.done=true;s.tick++;Rink.official.before();
  stop(0,s.men[0].number,0)
 }
 // Настройка игрока не связана с автосменой звеньев, профилем судьи или слотом Кубка.
 const key='led.injury.auto.0504a';
 let auto=false;
 try{auto=Rink.storage.getItem(key)==='on'}catch{}
 function setAuto(enabled){
  auto=!!enabled;
  try{Rink.storage.setItem(key,auto?'on':'off')}catch{}
 }
 function stop(t,n,left){
  const med=s.medical,c=s.clubs[t],a=med.plans[t],slot=a.numbers.indexOf(n);
  if(slot<0||!options(c,a,slot).length)return;
  let index=0,dist=Infinity;
  Rink.faceoff.spots.forEach((v,i)=>{const d=Rink.dist(v,s.p);if(d<dist){index=i;dist=d}});
  if(!Rink.official.blow('injury',t,index,'',n))return;
  if(!t&&!s.aiOnly&&!auto&&!Rink.main.autoPlay&&Rink.hooks.chooseReserve&&Rink.view.screen==='play'){
   med.choice={n,left};
   Rink.hooks.chooseReserve();
   return
  }
  commit(t,n,left)
 }
 function candidates(){
  const m=s.medical,a=m?.plans[0];
  return m?.choice?options(s.clubs[0],a,a.numbers.indexOf(m.choice.n)):[]
 }
 function choose(choice,number){
  if(!choice||choice!==s.medical?.choice||s.phase!=='whistle'||!Number.isInteger(number))return false;
  if(!commit(0,choice.n,choice.left,number))return false;
  delete s.medical.choice;
  Rink.official.restart();
  return true
 }
 function commit(t,n,left,pick=null){
  const med=s.medical,c=s.clubs[t],plan=copy(med.plans[t]),sub=replace(c,plan,n,left,pick);
  if(!sub)return false;
  const e={t,n,sub,left};
  med.plans[t]=plan;med.log.push(e);
  s.rules.last.injury=(s.rules.last.reason==='injury'?'':c.abbr+' · ')+summary(c,e);
  s.stageTime=Math.max(s.stageTime,s.benchPractice?4:2.6);
  record('injury',{team:t,number:n,sub,left});
  // В паузе свистка на льду ещё видны старые модели. Заявка меняется до следующего вбрасывания.
  med.pending=e;
  return true
 }
 function apply(){
  const med=s.medical,e=med?.pending;
  if(!e)return;
  const {t,n,sub}=e,a=med.plans[t],b=s.bench[t];
  s.clubs[t]=team(s.clubs[t],a);
  const renumber=number=>number===n?sub:number;
  b.order=b.order.map(renumber);if(b.fixed)b.fixed=b.fixed.map(renumber);
  if(b.extraNumber===n)b.extraNumber=sub;
  for(const q of s.rules.box.calls)if(q.t===t&&q.number===n)q.number=sub;
  delete s.stamina[t][n];Rink.stamina.admit(t,sub);
  if(!t){b.note='Замена по травме · №'+n+' → №'+sub;b.until=s.age+3}
  s.stats.changes[t]++;
  record('substitution',{team:t,out:n,number:sub,live:false,injury:true});
  med.pending=null
 }
 return {pool,pos,fresh,copy,valid,team,options,exchange,replace,next,init,snapshot,validSave,label,summary,report,risk,impact,example,apply,candidates,choose,setAuto,get auto(){return auto}}
})();
