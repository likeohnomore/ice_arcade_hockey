// Старая игра и проба интерфейса остаются доступными по прежним адресам.
// В 08.11 только читаем их слоты. Последующие записи идут в отдельную область.
'use strict';
Rink.storage=(()=>{
 // Нейтральная диагностическая сессия не читает и не перезаписывает матчи игрока.
 if(/[?&]compare=1(?:&|$)/.test(globalThis.location?.search||'')&&!globalThis.location.hash){
  Rink.main.comparing=true;
  return {getItem:()=>null,setItem(){},offer:()=>false,close(){},recover:()=>null,updateRecovery:()=>true}
 }
 // Прогон с виртуальными командами не открывает игровые слоты и настройки.
 if(/[?&]autotest=run(?:&|$)/.test(globalThis.location?.search||'')&&!globalThis.location.hash){
  Rink.main.autoPlay=true;
  const temp=new Map();
  return {getItem:k=>temp.get(k)??null,setItem:(k,v)=>temp.set(k,v),offer:()=>false,close(){},recover:()=>null,updateRecovery:()=>false}
 }
 const prefix='led.0811.', stable='led.release.1.', source810='led.0810.', source809='led.0809.', source808='led.0808.', source807='led.0807.', source806='led.0806.', source805='led.0805.', source804='led.0804.', source803='led.0803.', source802='led.0802.', source801='led.0801.', source703a5='led.0703a5.', source703a4='led.0703a4.', source703a3='led.0703a3.', source703a2='led.0703a2.', source703a1='led.0703a1.', source703a='led.0703a.', source703='led.0703.', source702g1='led.0702g1.', source702g='led.0702g.', source702e='led.0702e.', source702d2='led.0702d2.', source702d1='led.0702d1.', source702d='led.0702d.', source702c='led.0702c.', source702='led.0702.', source701='led.0701.', source10='led.0610.', source09='led.0609.', source08d='led.0608d.', source08c='led.0608c.', source08b='led.0608b.', source08a='led.0608a.', source08='led.0608.', source07c='led.0607c.', source07b='led.0607b.', source07a='led.0607a.', source07='led.0607.', source06='led.0606.', prev='led.0605.', latest='led.0604a.', last='led.0604.', earlier='led.0602.', study='led.0601e.', previous=prefix+'backup', accepted=prefix+'chosen';
 const match='led.match.save.0501',cup='led.cup.0502';
 const legacy=['0405','0404','0403','0402'].map(n=>'led.match.save.'+n);
 const groups=[
  ['Матч',[match]],['Кубок',[cup]],
  ['Управление',['led.input.v3','led.input.v2','led.input.v1']],
  ['Тренировки',['led.school.v1','led.ruleSchool.v1','led.dekes.v1']],
  ['Параметры',['led.clubs.0501','led.view.v36','led.match.rules.v1','led.difficulty.v1',
   'led.graphics.v1','led.iceDetail.v1','led.crowd.v1','led.replay.v1','led.broadcast.v1','led.showLights.v1','led.dance.v1','led.scenes.v2','led.sound.v1','led.drawcap.v1','led.pace.v1','led.team.red.v1','led.special.power',
   'led.special.kill','led.injury.auto.0504a','led.lines.auto.0503']]
 ];
 const keys=groups.flatMap(([,list])=>list);
 const read=k=>localStorage.getItem(k);
 const parse=v=>{try{return JSON.parse(v)}catch{return null}};
 function raw(source,key){
  const value=read(source+key);
  if(value!==null||key!==match)return value;
  for(const old of legacy){
   const item=read(source+old);if(item!==null)return item
  }
  return null
 }
 function getItem(key){
  const current=read(prefix+key);
  if(current!==null||read(accepted))return current;
  const released=read(stable+key);
  if(released!==null||read(stable+'chosen'))return released;
  const base810=read(source810+key);
  if(base810!==null||read(source810+'chosen'))return base810;
  const base809=read(source809+key);
  if(base809!==null||read(source809+'chosen'))return base809;
  const base808=read(source808+key);
  if(base808!==null||read(source808+'chosen'))return base808;
  const base807=read(source807+key);
  if(base807!==null||read(source807+'chosen'))return base807;
  const base806=read(source806+key);
  if(base806!==null||read(source806+'chosen'))return base806;
  const base805=read(source805+key);
  if(base805!==null||read(source805+'chosen'))return base805;
  const base804=read(source804+key);
  if(base804!==null||read(source804+'chosen'))return base804;
  const base803=read(source803+key);
  if(base803!==null||read(source803+'chosen'))return base803;
  const base802=read(source802+key);
  if(base802!==null||read(source802+'chosen'))return base802;
  const base801=read(source801+key);
  if(base801!==null||read(source801+'chosen'))return base801;
  const base703a5=read(source703a5+key);
  if(base703a5!==null||read(source703a5+'chosen'))return base703a5;
  const base703a4=read(source703a4+key);
  if(base703a4!==null||read(source703a4+'chosen'))return base703a4;
  const base703a3=read(source703a3+key);
  if(base703a3!==null||read(source703a3+'chosen'))return base703a3;
  const base703a2=read(source703a2+key);
  if(base703a2!==null||read(source703a2+'chosen'))return base703a2;
  const base703a1=read(source703a1+key);
  if(base703a1!==null||read(source703a1+'chosen'))return base703a1;
  const base703a=read(source703a+key);
  if(base703a!==null||read(source703a+'chosen'))return base703a;
  const base703=read(source703+key);
  if(base703!==null||read(source703+'chosen'))return base703;
  const base702g1=read(source702g1+key);
  if(base702g1!==null||read(source702g1+'chosen'))return base702g1;
  const base702g=read(source702g+key);
  if(base702g!==null||read(source702g+'chosen'))return base702g;
  const base702e=read(source702e+key);
  if(base702e!==null||read(source702e+'chosen'))return base702e;
  const base702d2=read(source702d2+key);
  if(base702d2!==null||read(source702d2+'chosen'))return base702d2;
  const base702d1=read(source702d1+key);
  if(base702d1!==null||read(source702d1+'chosen'))return base702d1;
  const base702d=read(source702d+key);
  if(base702d!==null||read(source702d+'chosen'))return base702d;
  const base702c=read(source702c+key);
  if(base702c!==null||read(source702c+'chosen'))return base702c;
  const base702=read(source702+key);
  if(base702!==null||read(source702+'chosen'))return base702;
  const base701=read(source701+key);
  if(base701!==null||read(source701+'chosen'))return base701;
  const base10=read(source10+key);
  if(base10!==null||read(source10+'chosen'))return base10;
  const base09=read(source09+key);
  if(base09!==null||read(source09+'chosen'))return base09;
  const base08d=read(source08d+key);
  if(base08d!==null||read(source08d+'chosen'))return base08d;
  const base08c=read(source08c+key);
  if(base08c!==null||read(source08c+'chosen'))return base08c;
  const base08b=read(source08b+key);
  if(base08b!==null||read(source08b+'chosen'))return base08b;
  const base08a=read(source08a+key);
  if(base08a!==null||read(source08a+'chosen'))return base08a;
  const base08=read(source08+key);
  if(base08!==null||read(source08+'chosen'))return base08;
  const base07c=read(source07c+key);
  if(base07c!==null||read(source07c+'chosen'))return base07c;
  const base07b=read(source07b+key);
  if(base07b!==null||read(source07b+'chosen'))return base07b;
  const base07a=read(source07a+key);
  if(base07a!==null||read(source07a+'chosen'))return base07a;
  const base07=read(source07+key);
  if(base07!==null||read(source07+'chosen'))return base07;
  const base06=read(source06+key);
  if(base06!==null||read(source06+'chosen'))return base06;
  const prior=read(prev+key);
  if(prior!==null||read(prev+'chosen'))return prior;
  const recent=read(latest+key);
  if(read(latest+'chosen')||recent!==null)return recent;
  if(read(last+'chosen'))return read(last+key);
  return read(last+key)??read(earlier+key)??(read(earlier+'chosen')?null:raw('',key)??raw(study,key))
 }
 function setItem(key,value){localStorage.setItem(prefix+key,value)}
 const pick=(fn,list=keys)=>Object.fromEntries(list.map(k=>[k,fn(k)]).filter(([,v])=>typeof v==='string'));
 function describe(index,items){
  const c=Rink.cup;
  if(index===0){
   const v=Rink.checkpoint.decode(parse(items[match]));
   if(!v||v.cfg.stage==='cup')return;
   const teams=v.clubs?Rink.rosters.pair(v.clubs).map(q=>q.abbr).join(' – '):v.n+'×'+v.n;
   return teams+' · '+v.score.join(' : ')+' · '+(v.ot?'ОТ':v.period+' пер.')
  }
  if(index===1){
   const v=parse(items[cup]);
   if(!c.valid(v))return;
   const end=c.champion(v),stage=end?(end===v.user?'Чемпион':'Итоги'):c.title(v.field.length/2**v.rounds.length);
   const score=Rink.checkpoint.decode(v.checkpoint)?.score;
   return c.club(v.user).abbr+' · '+v.field.length+' · '+stage+(score?' · '+score.join(' : '):'')
  }
  if(index===2){
   const input=parse(items['led.input.v3'])||parse(items['led.input.v2'])||parse(items['led.input.v1']);
   if(!input||typeof input!=='object')return;
   if(input.schemes){
    const title=name=>name==='standard'?'Стандарт':name==='casual'?'Казуал':'Моя схема';
    return 'ПК · '+title(input.schemes.pc)+' / Геймпад · '+title(input.schemes.pad)
   }
   return ({casual:'Казуал',standard:'Стандарт',legacy:'Моя схема'})[input.scheme]||'Моя схема'
  }
  if(index===3)return 'Разделов с прогрессом · '+Object.keys(items).length;
  const ids=parse(items['led.clubs.0501']);
  const pair=Rink.rosters.valid(ids)?Rink.rosters.pair(ids).map(c=>c.abbr).join(' – '):'Настройки';
  return pair+({slow:' · Разминка',regular:' · Классика',turbo:' · Турбо'}[items['led.pace.v1']]||'')
 }
 function snapshot(){
  const local=pick(k=>read(prefix+k)),base=pick(k=>raw('',k)),demo=pick(k=>raw(study,k));
  const backup=parse(read(previous))||{};
  return {local,base,demo,backup,released:pick(k=>read(stable+k)),stableDone:read(stable+'chosen'),rev810:pick(k=>read(source810+k)),done810:read(source810+'chosen'),rev809:pick(k=>read(source809+k)),done809:read(source809+'chosen'),rev808:pick(k=>read(source808+k)),done808:read(source808+'chosen'),rev807:pick(k=>read(source807+k)),done807:read(source807+'chosen'),rev806:pick(k=>read(source806+k)),done806:read(source806+'chosen'),rev805:pick(k=>read(source805+k)),done805:read(source805+'chosen'),rev804:pick(k=>read(source804+k)),done804:read(source804+'chosen'),rev803:pick(k=>read(source803+k)),done803:read(source803+'chosen'),rev802:pick(k=>read(source802+k)),done802:read(source802+'chosen'),rev801:pick(k=>read(source801+k)),done801:read(source801+'chosen'),rev703a5:pick(k=>read(source703a5+k)),done703a5:read(source703a5+'chosen'),rev703a4:pick(k=>read(source703a4+k)),done703a4:read(source703a4+'chosen'),rev703a3:pick(k=>read(source703a3+k)),done703a3:read(source703a3+'chosen'),rev703a2:pick(k=>read(source703a2+k)),done703a2:read(source703a2+'chosen'),rev703a1:pick(k=>read(source703a1+k)),done703a1:read(source703a1+'chosen'),rev703a:pick(k=>read(source703a+k)),done703a:read(source703a+'chosen'),rev703:pick(k=>read(source703+k)),done703:read(source703+'chosen'),rev702g1:pick(k=>read(source702g1+k)),done702g1:read(source702g1+'chosen'),rev702g:pick(k=>read(source702g+k)),done702g:read(source702g+'chosen'),rev702e:pick(k=>read(source702e+k)),done702e:read(source702e+'chosen'),rev702d2:pick(k=>read(source702d2+k)),done702d2:read(source702d2+'chosen'),rev702d1:pick(k=>read(source702d1+k)),done702d1:read(source702d1+'chosen'),rev702d:pick(k=>read(source702d+k)),done702d:read(source702d+'chosen'),rev702c:pick(k=>read(source702c+k)),done702c:read(source702c+'chosen'),rev702:pick(k=>read(source702+k)),done702:read(source702+'chosen'),rev701:pick(k=>read(source701+k)),done701:read(source701+'chosen'),rev10:pick(k=>read(source10+k)),done10:read(source10+'chosen'),rev09:pick(k=>read(source09+k)),done09:read(source09+'chosen'),rev08d:pick(k=>read(source08d+k)),done08d:read(source08d+'chosen'),rev08c:pick(k=>read(source08c+k)),done08c:read(source08c+'chosen'),rev08b:pick(k=>read(source08b+k)),done08b:read(source08b+'chosen'),rev08a:pick(k=>read(source08a+k)),done08a:read(source08a+'chosen'),rev08:pick(k=>read(source08+k)),done08:read(source08+'chosen'),rev07c:pick(k=>read(source07c+k)),done07c:read(source07c+'chosen'),rev07b:pick(k=>read(source07b+k)),done07b:read(source07b+'chosen'),rev07a:pick(k=>read(source07a+k)),done07a:read(source07a+'chosen'),rev07:pick(k=>read(source07+k)),done07:read(source07+'chosen'),rev06:pick(k=>read(source06+k)),done06:read(source06+'chosen'),prev:pick(k=>read(prev+k)),copied:read(prev+'chosen'),recent:pick(k=>read(latest+k)),migrated:read(latest+'chosen'),prior:pick(k=>read(last+k)),older:pick(k=>read(earlier+k)),imported:read(last+'chosen'),combined:read(earlier+'chosen'),chosen:read(accepted)}
 }
 function choices(data){
  return groups.map(([title,list],i)=>{
   const variants=[];
   function add(label,values){
    const value=pick(k=>values[k],list);
    if(!Object.keys(value).length||variants.some(v=>JSON.stringify(v.value)===JSON.stringify(value)))return;
    let desc;
    try{desc=describe(i,value)}catch{return}
    if(desc)variants.push({label,value,desc})
   }
   if(list.some(k=>k in data.local))add('Текущая',pick(getItem,list));
   add('1.0',data.released);
   if(!data.stableDone||data.chosen){
   add('08.10',data.rev810);
   if(!data.done810||data.chosen){
   add('08.09',data.rev809);
   if(!data.done809||data.chosen){
   add('08.08',data.rev808);
   if(!data.done808||data.chosen){
   add('08.07',data.rev807);
   if(!data.done807||data.chosen){
   add('08.06',data.rev806);
   if(!data.done806||data.chosen){
   add('08.05',data.rev805);
   if(!data.done805||data.chosen){
   add('08.04',data.rev804);
   if(!data.done804||data.chosen){
   add('08.03',data.rev803);
   if(!data.done803||data.chosen){
   add('08.02',data.rev802);
   if(!data.done802||data.chosen){
   add('08.01',data.rev801);
   if(!data.done801||data.chosen){
   add('07.03a.5',data.rev703a5);
   if(!data.done703a5||data.chosen){
   add('07.03a.4',data.rev703a4);
   if(!data.done703a4||data.chosen)add('07.03a.3',data.rev703a3);
   if(!data.done703a4&&!data.done703a3||data.chosen)add('07.03a.2',data.rev703a2);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2||data.chosen)add('07.03a.1',data.rev703a1);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1||data.chosen)add('07.03a',data.rev703a);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a||data.chosen)add('07.03',data.rev703);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703||data.chosen)add('07.02g.1',data.rev702g1);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1||data.chosen)add('07.02g',data.rev702g);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g||data.chosen)add('07.02e',data.rev702e);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e||data.chosen)add('07.02d.2',data.rev702d2);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2||data.chosen)add('07.02d.1',data.rev702d1);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1||data.chosen)add('07.02d',data.rev702d);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d||data.chosen)add('07.02c',data.rev702c);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c||data.chosen)add('07.02',data.rev702);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702||data.chosen)add('07.01',data.rev701);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701||data.chosen)add('06.10',data.rev10);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10||data.chosen)add('06.09',data.rev09);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09||data.chosen)add('06.08d',data.rev08d);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d||data.chosen)add('06.08c',data.rev08c);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c||data.chosen)add('06.08b',data.rev08b);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b||data.chosen)add('06.08a',data.rev08a);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a||data.chosen)add('06.08',data.rev08);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08||data.chosen)add('06.07c',data.rev07c);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c||data.chosen)add('06.07b',data.rev07b);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c&&!data.done07b||data.chosen)add('06.07a',data.rev07a);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c&&!data.done07b&&!data.done07a||data.chosen)add('06.07',data.rev07);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c&&!data.done07b&&!data.done07a&&!data.done07||data.chosen)add('06.06',data.rev06);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c&&!data.done07b&&!data.done07a&&!data.done07&&!data.done06||data.chosen)add('06.05',data.prev);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c&&!data.done07b&&!data.done07a&&!data.done07&&!data.done06&&!data.copied||data.chosen)add('06.04a',data.recent);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c&&!data.done07b&&!data.done07a&&!data.done07&&!data.done06&&!data.copied&&!data.migrated||data.chosen)add('06.04',data.prior);
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c&&!data.done07b&&!data.done07a&&!data.done07&&!data.done06&&!data.copied&&!data.migrated&&!data.imported||data.chosen)add('06.02',data.older);
   // Если в предыдущей игре уже сделан выбор, не возвращаем завершённые матчи из архивов.
   if(!data.done703a4&&!data.done703a3&&!data.done703a2&&!data.done703a1&&!data.done703a&&!data.done703&&!data.done702g1&&!data.done702g&&!data.done702e&&!data.done702d2&&!data.done702d1&&!data.done702d&&!data.done702c&&!data.done702&&!data.done701&&!data.done10&&!data.done09&&!data.done08d&&!data.done08c&&!data.done08b&&!data.done08a&&!data.done08&&!data.done07c&&!data.done07b&&!data.done07a&&!data.done07&&!data.done06&&!data.copied&&!data.migrated&&!data.imported&&!data.combined||data.chosen){
    add('05.06f – 05.07a',data.base);
    add('06.01e',data.demo)
   }
   }
   }
   }
   }
   }
   }
   }
   }
   }
   }
   }
   }
   add('Копия',data.backup);
   const needsImport=variants.length===1&&Object.entries(variants[0].value).some(([k,v])=>v!==getItem(k));
   return {title,variants,at:0,needsImport}
  }).filter(row=>row.variants.length)
 }
 function close(){
  Rink.ui.lobby();
  const b=Rink.view.$('transfer');if(b.offsetHeight)b.focus?.()
 }
 // До изменения проверяем все источники и место для резервной копии.
 // В случае отказа хранилища возвращаем только что записанные поля.
 function apply(data,rows){
  if(JSON.stringify(data)!==JSON.stringify(snapshot()))return 'Сохранения изменились в другой вкладке. Открой выбор заново.';
  const before=pick(getItem),after={...before};
  for(const row of rows){
   const next=row.variants[row.at].value;
   if(!next['led.input.v3']&&(next['led.input.v1']||next['led.input.v2']))delete after['led.input.v3'];
   if(next['led.input.v1']&&!next['led.input.v2'])delete after['led.input.v2'];
   Object.assign(after,next)
  }
  const changes=[];
  if(JSON.stringify(after)!==JSON.stringify(before)||!data.chosen&&rows.some(r=>r.variants.length>1))changes.push([previous,JSON.stringify(before)]);
  for(const [k,v]of Object.entries(after))if(data.local[k]!==v)changes.push([prefix+k,v]);
  if(data.local['led.input.v3']&&!after['led.input.v3'])changes.push([prefix+'led.input.v3',null]);
  if(data.local['led.input.v2']&&!after['led.input.v2'])changes.push([prefix+'led.input.v2',null]);
  changes.push([accepted,'1']);
  const undo=[];
  try{
   for(const [key,value]of changes){
    const was=read(key);
    if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);
    undo.push([key,was])
   }
  }catch{
   for(const [key,was]of undo.reverse()){
    try{if(was===null)localStorage.removeItem(key);else localStorage.setItem(key,was)}catch{}
   }
   return 'Не удалось сохранить выбор. Проверь доступ к памяти браузера. Исходные версии сохранены.'
  }
 }
 function open(data,rows){
  const {ui,view}=Rink,{$}=view;
  view.screen='transfer';$('home').hidden=true;
  const choose=(row,j)=>{
   const {label,desc}=row.variants[row.at];
   return [row.title+' · '+label,()=>{
    if(row.variants.length===1)return;
    row.at=(row.at+1)%row.variants.length;
    render(j)
   },'sourceChoice',desc+(row.variants.length>1?' · '+(row.at+1)+' из '+row.variants.length:' · к переносу')]
  };
  const different=rows.filter(row=>row.variants.length>1||row.needsImport);
  function render(focus=0,error=''){
   const note=different.length?(different.some(r=>r.variants.length>1)?'Нажимай на раздел, чтобы выбрать версию. ':'Доступна копия из другой версии. ')+'После применения игра перезапустится. Старые сохранения останутся доступны.':
    'Доступные сохранения уже подключены. Новые результаты записываются отдельно от старых версий.';
   const fixed=rows.filter(r=>!different.includes(r)).map(r=>'<p>'+r.title+' · '+r.variants[0].label+' · '+r.variants[0].desc+'</p>').join('');
   ui.panels('Данные и перенос',(rows.length?note:'Здесь появятся настройки, сохранённый матч и Кубок на этом устройстве.')+(error?'<p class="transferWarn" role="alert">'+error+'</p>':'')+fixed,[
    ...different.map(choose),
    ...(different.length?[['Применить',()=>{
     let error;
     try{error=apply(data,rows)}catch{error='Нет доступа к памяти браузера. Изменения не применены.'}
     if(error){render(0,error);return}
     location.reload()
    },'hot']]:[]),
    ['Назад',close,'muted']
   ],'Лёд  /  Перенос прогресса');
   $('panel')._items?.[focus]?.focus?.({preventScroll:true})
  }
  render()
 }
 function offer(){
  const b=Rink.view.$('transfer');
  b.onclick=()=>{
   try{const source=snapshot();open(source,choices(source))}
   catch{b.textContent='Память недоступна'}
  };
  // Переносим автокопию отдельно от ручного слота. После сброса не поднимаем её снова.
  try{
   const marker=prefix+'recoveryChecked';
   if(read(marker)===null){
    // Остановиться на первой посещённой версии, даже если автокопия уже удалена.
    const source=[stable,source810,source809,source808,source807,source806,source805,source804,source803,source802,source801,source703a5,source703a4,source703a3,source703a2,source703a1,source703a,source703,source702g1,source702g,source702e].find(k=>read(k+'recoveryChecked')||read(k+'interrupted'));
    const old=source&&read(source+'interrupted');
    if(old&&read(recovery)===null){
     localStorage.setItem(recovery,old);
     Rink.interface.resume()
    }
    localStorage.setItem(marker,'1')
   }
  }catch{} // При нехватке места исходный слот остаётся в исходной версии.
  let data,rows;
  try{
   data=snapshot();
   rows=choices(data)
  }catch{return false}
  if(!rows.length||data.chosen||Object.keys(data.local).length)return false;
  b.hidden=false;
  if(!data.chosen){
   if(rows.some(r=>r.variants.length>1||r.needsImport)){
    open(data,rows);return true
   }
   // Единственный источник копируем один раз. Не показываем выбор при каждом обновлении счёта.
   let failure;
   try{failure=apply(data,rows)}catch{failure=true}
   if(failure)b.textContent='Не сохранено'
  }
  return false
 }
 // Автокопия принадлежит этой версии. В общий перенос она не входит.
 const recovery=prefix+'interrupted';
 function recover(){return read(recovery)??null}
 function updateRecovery(expected,raw){
  if(recover()!==expected)return false;
  if(expected===raw)return true;
  if(raw===null)localStorage.removeItem(recovery);
  else localStorage.setItem(recovery,raw);
  return true
 }
 return {getItem,setItem,offer,close,recover,updateRecovery}
})();
