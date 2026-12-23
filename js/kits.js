'use strict';
// Цвета из редакции 52 заданы для корпуса свитера. Сторона управления остаётся неизменной.
Rink.kits=(()=>{
 const design={
  bears: [0x981D38,0xFFF3DD,0xEFB94C,'double','Вишнёвый','Молочный'],
  wolves: [0x174595,0xE4EBF3,0x8FDCFF,'teeth','Кобальтовый','Серебристый'],
  falcons: [0x006265,0xFCFFFD,0xFF8A39,'wave','Бирюзовый','Белый'],
  lynx: [0xF3BB43,0x242332,0xFFFFFF,'dash','Янтарный','Графитовый'],
  comets: [0x202653,0xD8F4FF,0x27DED3,'comet','Чернильный','Ледяной голубой'],
  citadel: [0x681D32,0xFFF0CE,0xD2A352,'battlement','Бордовый','Пергаментный'],
  storm: [0x173651,0xEAF3FF,0xFFDC40,'bolt','Грозовой синий','Жемчужный'],
  pilots: [0xBDE6FF,0x102D58,0xEB3845,'wings','Светло-голубой','Глубокий синий'],
  aurora: [0x4B237D,0xD3FFEC,0x21DEA3,'ribbons','Фиолетовый','Мятный'],
  anvils: [0x26272C,0xFFE9C0,0xD28851,'cuff','Угольный','Песочный'],
  sharks: [0x005150,0xFCFFFF,0xFF7557,'fang','Морская зелень','Белый'],
  bastion: [0x134532,0xFFFAE3,0xF8C757,'chevron','Тёмно-зелёный','Слоновая кость'],
  arrows: [0xF5FAFF,0x273A9B,0x44BDED,'arrow','Белый','Ультрамарин'],
  delta: [0x57244D,0xF3E3FF,0x60F0CB,'delta','Сливовый','Светло-сиреневый'],
  gale: [0xE1EAF1,0x304558,0x3B94FF,'swirl','Серебристый','Сине-серый'],
  orca: [0x131B27,0xFFFFFF,0x0FE8D0,'oval','Чёрный','Белый'],
  granite: [0x3E4652,0xE7E8E9,0xFF4E45,'facets','Графитовый','Светло-серый'],
  flares: [0xAD123B,0xFFF6BD,0xFF8C2B,'ray','Карминовый','Светло-жёлтый'],
  sails: [0xFFF4D8,0x184174,0x19DACC,'sails','Кремовый','Морской синий'],
  lighthouse: [0xB82020,0xFFF4E4,0x162F4F,'bands','Красный','Молочный'],
  iron: [0x374559,0xE4EEF8,0xDF8653,'horn','Стальной','Ледяной серый'],
  otters: [0x663021,0xFFE7C7,0x25DFC7,'bib','Каштановый','Песочный'],
  gust: [0x006045,0xD7F8AB,0x122838,'gust','Изумрудный','Салатовый'],
  nord: [0x152044,0xF2FCFF,0xFF4166,'star','Ночной синий','Снежный'],
  horizon: [0xFFD6A0,0x42264E,0xF57E31,'belt','Абрикосовый','Баклажановый'],
  rampart: [0x203D3B,0xF4E9CC,0xC59B5A,'spire','Хвойный','Светло-бежевый'],
  embers: [0xA13C0A,0xFFF3D1,0xF8BD23,'diamonds','Тёмно-оранжевый','Ванильный'],
  tide: [0x035E89,0xEFFDFB,0x42EACC,'tide','Лазурный','Пенный белый'],
  hounds: [0x751D49,0xFFEFDB,0xBFE93C,'speed','Сливово-красный','Кремовый'],
  sparrows: [0xF5D388,0x422D27,0x9A2742,'feather','Пшеничный','Кофейный'],
  forge: [0x242B35,0xF0ECE8,0xFF621E,'fire','Чугунный','Светло-серый'],
  brook: [0xBCEFEA,0x075061,0xFFD639,'river','Аквамариновый','Сине-зелёный']
 };
 const hex=n=>'#'+n.toString(16).padStart(6,'0');
 function mix(a,b,t){
  let col=0;
  for(const shift of [16,8,0])col|=Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)<<shift;
  return col
 }
 function luminance(n){
  const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
  return [16,8,0].reduce((v,k,i)=>v+[.2126,.7152,.0722][i]*linear(((n>>k)&255)/255),0)
 }
 const ratio=(a,b)=>(Math.max(a.y,b.y)+.05)/(Math.min(a.y,b.y)+.05);
 // Высоты швов заданы в единицах модели. Профиль замыкается вокруг свитера.
 const profile=(n,f)=>Array.from({length:n},(_,i)=>f(Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)));
 function cut(pattern,second,trim,ink){
  const has=(...names)=>names.includes(pattern);
  const seam=profile(12,(x,y)=>{
   if(has('wave','ribbons','comet','gust','speed','sails','feather'))return x*1.25;
   if(has('teeth','battlement','bolt','diamonds','fire'))return Math.cos(6*Math.acos(x))*.88;
   if(has('chevron','fang','delta','arrow','facets','spire'))return Math.abs(x)*2.1-.85;
   if(has('tide','swirl','river'))return x*y*2.7;
   if(has('horn','oval','ray','wings'))return 1.65*y*y-.6;
   return 0
  });
  const shoulder=profile(12,(x,y)=>has('teeth','facets','feather','star')?Math.cos(6*Math.acos(x))*.64:has('wave','comet','speed')?x:has('horn','oval','bib','ray')?-1.35*y*y:0);
  const sleeve=profile(9,(x,y)=>has('chevron','arrow','teeth','fang','wings','fire','delta')?Math.abs(y)*2.5:has('double','belt','cuff','bands')?0:x*1.6);
  const yoke=has('dash','bib','ray')?ink:has('teeth','horn','oval','wave','wings','feather','facets','star')?second:undefined;
  const band=has('belt','bands','bib')?second:undefined;
  const stripe=has('cuff','fire','diamonds','ribbons','speed','star')?trim:has('double','bands','arrow','comet','wings')?second:undefined;
  return {seam,shoulder,sleeve,yoke,band,stripe}
 }
 const catalog=new Map();
 for(const [id,d] of Object.entries(design)){
  const [a,b,trim,pattern]=d,ink=luminance(a)<luminance(b)?a:b,paper=ink===a?b:a;
  const kits=[a,b].map((main,index)=>{
   const pale=main===paper,second=pale?ink:paper;
   const pants=mix(ink,0x071226,.43);
   return Object.freeze({...cut(pattern,second,trim,ink),id,index,pattern,main,y:luminance(main),pale,trim,second,pants,ink,paper,
    color:d[4+index],label:index?'Выездная':'Домашняя',
    dark:mix(main,ink,pale ? .22 : .1),light:mix(main,0xffffff,pale ? .15 : .19),
    helmet:pale?mix(main,0xffffff,.12):mix(main,0x0c1421,.08),
    number:pale?mix(ink,0x05101c,.5):0xffffff})
  });
  catalog.set(id,kits)
 }
 const get=(club,index=0)=>catalog.get(club.id)[index];
 // Пробуем сохранить домашнюю форму хозяев. Если оба комплекта гостей
 // сливаются с ней, пробуем выездную у хозяев. Последний резерв — максимальный контраст.
 const order=[[0,1],[0,0],[1,1],[1,0]];
 function resolve(clubs,host=0,saved=null){
  if(!clubs)return null;
  const guest=1-host;
  let best=null;
  for(const [h,g] of order){
   const a=get(clubs[host],h),b=get(clubs[guest],g),contrast=ratio(a,b);
   const sets=host?[b,a]:[a,b];
   const pick={host,sets,contrast,switched:h!==0||g!==1};
   if(!best||(best.contrast<4.5&&contrast>best.contrast))best=pick;
   if(contrast<4.5)continue;
   if(!saved||saved.host!==host||sets.every((k,i)=>saved.ids?.[i]===k.id&&saved.sets?.[i]===k.index))return pick
  }
  return best
 }
 function snapshot(pair){
  return pair&&{host:pair.host,ids:pair.sets.map(k=>k.id),sets:pair.sets.map(k=>k.index)}
 }
 const venue=(pair,t)=>t===pair.host?'Дома':'В гостях';
 function label(t){
  const {clubs,uniform}=Rink.state;
  if(!clubs||!uniform)return t?'Синие':'Красные';
  return clubs[t].abbr+(clubs[0].id===clubs[1].id?' · '+venue(uniform,t).toLowerCase():'')
 }
 return {get,resolve,ratio,hex,mix,snapshot,venue,label}
})();
