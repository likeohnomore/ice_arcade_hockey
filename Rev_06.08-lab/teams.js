const clubs=[["bears","Северные Медведи","МЕД"],["wolves","Стальные Волки","ВОЛ"],["falcons","Речные Соколы","СОК"],["lynx","Горные Рыси","РЫС"],["comets","Полярные Кометы","КОМ"],["citadel","Цитадель","ЦИТ"],["storm","Шторм","ШТР"],["pilots","Авиаторы","АВИ"],["aurora","Сияние","СИЯ"],["anvils","Молотобойцы","МОЛ"],["sharks","Портовые Акулы","АКУ"],["bastion","Бастион","БАС"],["arrows","Ледяные Стрелы","СТР"],["delta","Дельта","ДЕЛ"],["gale","Метель","МЕТ"],["orca","Косатки","КОС"],["granite","Гранит","ГРА"],["flares","Вспышка","ВСП"],["sails","Паруса","ПАР"],["lighthouse","Маяк","МАЯ"],["iron","Стальные Зубры","ЗУБ"],["otters","Выдры","ВЫД"],["gust","Порыв","ПОР"],["nord","Норд","НОР"],["horizon","Горизонт","ГОР"],["rampart","Крепость","КРЕ"],["embers","Искры","ИСК"],["tide","Прилив","ПРИ"],["hounds","Гончие","ГОН"],["sparrows","Воробьи","ВОР"],["forge","Кузница","КУЗ"],["brook","Ручей","РУЧ"]],Rink={};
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

'use strict';
// Клубные знаки на сетке 100 × 100. Внешний силуэт, светлая грань,
// акцент и тонкие детали. Первые три слоя сохраняются в малом размере.
Rink.crests=(()=>{
 const marks={
  bears:[
   'M12 37Q0 22 17 12Q26 7 36 17L50 13L64 17Q76 6 86 13Q99 22 88 37L94 63L82 57L79 74L62 88L50 93L38 88L21 74L18 57L6 63Z',
   'M13 25Q15 12 30 22L20 32ZM87 25Q85 12 70 22L80 32ZM18 38L42 47L36 53L27 50ZM82 38L58 47L64 53L73 50ZM28 69L42 52H58L72 69L63 79L52 73V69L61 62L59 59H41L39 62L48 69V73L37 79ZM42 80L50 77L58 80L50 85Z',
   'M50 4L54 20L69 25L54 28L50 43L46 28L31 25L46 20Z',
   'M17 51L30 58L24 63ZM83 51L70 58L76 63Z'],
  wolves:[
   'M8 16L35 25L56 5L54 26L70 32L74 43L96 55L86 74L62 70L47 94L38 77L15 86L22 61L4 65L21 40Z',
   'M18 25L47 37L75 58L88 58L82 65L57 62L46 81L42 57L26 69L39 47ZM41 28L51 16L48 31ZM54 40L68 41L64 47Z',
   'M10 56L30 40L32 46ZM24 76L36 60L35 70ZM61 49L78 55L71 57Z',
   'M40 43L58 54L50 55Z'],
  falcons:[
   'M3 9Q50 12 74 40L94 34L82 51L93 59L86 77L78 65L62 69L23 89L35 67L14 71L45 51L15 43L33 38L8 28L27 26Z',
   'M12 15Q52 19 70 46L57 42L30 34L44 31ZM32 45L61 48L78 56L69 61L62 57L30 76L47 59L31 63L55 52Z',
   'M9 85Q24 78 46 84T92 75Q79 97 49 92T9 91ZM75 53L89 58L85 67Z'],
  lynx:[
   'M9 3L33 27L50 8L67 27L91 3L86 43L96 59L82 56L87 75L68 68L58 88L50 96L42 88L32 68L13 75L18 56L4 59L14 43Z',
   'M14 15L30 33L21 40ZM86 15L70 33L79 40ZM13 48L38 55L45 70L30 62L20 66L25 56ZM87 48L62 55L55 70L70 62L80 66L75 56ZM41 77L50 73L59 77L50 85Z',
   'M29 39L50 16L71 39L54 32L49 39L44 31ZM22 42L44 47L42 53L32 50ZM78 42L56 47L58 53L68 50ZM43 63H57L50 70Z'],
  comets:[
   'M7 93L23 64L6 59L33 43L39 13L50 30L96 4L69 42L92 49L60 60L39 92L34 75Z',
   'M41 23L51 42L75 48L51 56L41 79L35 56L16 57L34 47Z',
   'M54 37L86 13L63 39ZM15 83L28 61L32 69Z','M43 40L48 51L38 55Z'],
  citadel:[
   'M11 12H30V24H41V12H59V24H70V12H89V37L82 44V72L50 94L18 72V44L11 37Z',
   'M20 20H24V31H47V20H53V31H76V20H80V38H20ZM26 44H36V63H60V44H70V63H75V76L66 82V71H26Z',
   'M42 61V52Q50 39 56 52V61ZM50 76L59 77L50 85L41 77Z'],
  storm:[
   'M4 51Q19 13 57 29L79 3L69 32Q89 39 96 62Q74 49 61 66L42 96L41 77Q22 86 5 69L18 68Z',
   'M14 47Q28 25 52 35L43 44Q31 40 14 47ZM70 39L87 55Q76 49 65 54ZM13 65Q26 70 40 60L36 72Q24 76 13 65Z',
   'M73 6L34 53L49 51L42 93L74 43L60 45Z'],
  pilots:[
   'M2 32H34L50 5L66 32H98L87 53L65 67L50 94L35 67L13 53Z',
   'M8 38H31L29 45H12ZM15 49H30L33 56H21ZM69 38H92L88 45H71ZM70 49H85L79 56H67ZM48 17Q60 28 53 43H47ZM43 52L46 58L28 64Q30 56 43 52ZM56 51Q72 53 73 64L53 58Z',
   'M50 39L60 49L50 59L40 49ZM43 69L50 73L57 69L50 85Z'],
  aurora:[
   'M10 13L30 38L44 5L55 37L82 8L76 43L93 31L85 72L50 94L15 72Z',
   'M16 28L34 50L43 20L44 58L27 66ZM63 57L89 39L80 66L71 63L77 54ZM21 73Q50 58 79 73L50 85Z',
   'M36 63L52 33L55 46L76 20L62 58L47 64L52 52Z'],
  anvils:[
   'M13 14L56 5L68 30L52 35L58 49H95Q92 65 69 70L77 87H22L31 69L6 49H42L37 38L22 42Z',
   'M21 19L52 12L57 24L27 33ZM15 55H86Q80 62 64 64H26ZM39 68H60L62 73H36Z',
   'M43 35L49 33L54 49H47ZM33 79H66L70 83H29ZM76 37L83 23L87 29ZM69 39L69 25L75 30Z'],
  sharks:[
   'M9 50A41 41 0 1 1 91 50A41 41 0 1 1 9 50Z',
   'M15 52A35 35 0 1 1 85 51Q71 5 15 52ZM13 65Q29 56 40 63L37 67Q27 64 13 71ZM39 73Q65 57 86 69L65 71L53 81Z',
   'M17 58Q31 26 65 22Q50 41 72 56Q49 56 45 63L43 57Q31 51 17 58Z',
   'M30 50L53 30L40 49Z'],
  bastion:[
   'M50 4L67 20L92 21L87 48L95 66L72 74L50 95L28 74L5 66L13 48L8 21L33 20Z',
   'M50 14L64 27L84 28L78 49L86 62L66 68L50 84L34 68L14 62L22 49L16 28L36 27ZM50 25L34 36L25 36L30 57L50 74L70 57L75 36L66 36Z',
   'M34 40L50 31L66 40L50 50ZM34 47L50 56L66 47L50 66Z'],
  arrows:[
   'M6 4L50 26L94 4L76 45L68 39L57 51L80 75L93 80L92 97L70 91L50 66L30 91L8 97L7 80L20 75L43 51L32 39L24 45Z',
   'M13 13L44 30L32 32L78 81L87 84L86 89L76 85L27 35L25 40ZM56 30L87 13L75 40L72 34L57 49L53 44L68 31ZM42 59L46 64L24 85L14 90L12 84L21 79Z',
   'M17 18L29 26L25 33ZM83 18L71 26L75 33Z'],
  delta:[
   'M50 4L98 87H2Z',
   'M50 16L88 81H12ZM50 30L25 74H75Z',
   'M49 32L55 51L51 61L67 75H57L47 64L39 75H29L43 57L34 48L38 42L47 52Z'],
  gale:[
   'M7 61L18 44L2 42Q22 6 54 12L60 3L67 17Q95 26 95 59L85 52Q84 86 40 96L47 84Q20 88 7 61Z',
   'M14 37Q39 5 65 29L61 18Q87 26 87 49Q77 32 61 37Q40 20 14 37ZM48 89Q77 69 67 52L78 54Q84 72 48 89ZM15 57L24 51Q27 73 52 74Q22 82 15 57Z',
   'M20 46Q39 30 57 43Q71 56 51 65Q58 54 47 50L41 58L35 47Z'],
  orca:[
   'M2 66L24 49Q39 27 44 5Q62 12 63 31Q92 34 98 57Q80 78 49 73L30 90L28 74L12 80Z',
   'M12 66Q30 47 51 42Q36 58 49 64L76 65Q64 72 43 68L34 78L32 66ZM63 46Q75 34 84 47Q70 58 63 46Z',
   'M9 55Q34 25 61 34Q31 40 9 60ZM46 11L54 29L45 28Z'],
  granite:[
   'M5 42L24 15L63 6L94 35L89 68L54 94L15 79Z',
   'M14 41L32 23L70 17L85 32L42 35L36 66L23 73ZM44 75L60 57L85 44L80 65L56 83Z',
   'M64 6L46 42L57 43L35 86L66 37L54 36Z'],
  flares:[
   'M50 2L62 25L84 13L77 38L99 50L77 62L84 87L62 75L50 98L38 75L16 87L23 62L1 50L23 38L16 13L38 25Z',
   'M50 10L58 34L75 24L67 41L89 50L67 58L75 76L57 66L50 90L43 66L25 76L33 58L11 50L33 41L25 24L42 34Z',
   'M36 50A14 14 0 1 1 64 50A14 14 0 1 1 36 50Z','M43 50A7 7 0 1 1 57 50A7 7 0 1 1 43 50Z'],
  sails:[
   'M4 61L49 7L55 7L57 22Q84 36 93 66L79 67L96 71L72 88L51 84L29 93L6 75L15 69Z',
   'M13 60L46 21L42 64ZM59 32L81 59L62 62ZM14 75L40 78L79 74L67 81L46 78L29 85Z',
   'M51 4L76 15L53 18L56 68L47 68Z'],
  lighthouse:[
   'M50 3L69 18V32L96 26V58L68 48L78 78L94 86L50 95L6 86L22 78L32 48L4 58V26L31 32V18Z',
   'M34 22H66V30H34ZM38 38H62L67 57H33ZM30 69H70L72 78H28ZM15 86L39 82L58 87L73 83L85 86L55 91Z',
   'M8 32L34 36L9 48ZM92 32L66 36L91 48ZM33 58H67L69 67H31ZM40 44H60V50H40Z'],
  iron:[
   'M6 4Q13 23 32 25L41 17L50 22L59 17L68 25Q87 23 94 4Q101 41 80 46L90 55L73 58L69 80L50 94L31 80L27 58L10 55L20 46Q-1 41 6 4Z',
   'M9 19L31 31L24 41Q14 39 9 19ZM91 19L69 31L76 41Q86 39 91 19ZM24 47L42 52L42 58L34 57ZM76 47L58 52L58 58L66 57ZM34 73L42 63H58L66 73L57 80H43Z',
   'M31 38L42 27L50 33L58 27L69 38L53 45L50 59L47 45Z','M38 71L46 69L43 75ZM62 71L54 69L57 75Z'],
  otters:[
   'M11 45Q0 24 24 25Q51 2 76 25Q100 24 89 45L92 62L72 80L50 91L28 80L8 62Z',
   'M18 45Q28 21 51 24Q74 22 82 45L69 38L60 45L50 41L40 45L31 38ZM19 54L39 47L48 55L44 65H32ZM81 54L61 47L52 55L56 65H68Z',
   'M1 47L33 52V55L1 53ZM99 47L67 52V55L99 53ZM4 68L33 57V61L9 72ZM96 68L67 57V61L91 72ZM30 75Q50 63 70 75V84Q50 95 30 84Z',
   'M38 76Q50 71 62 76Q50 81 38 76Z'],
  gust:[
   'M2 32H41C43 5 83 4 88 26Q108 44 87 62Q97 89 60 93L34 68H7L17 54H2L11 43Z',
   'M9 36H58Q73 35 64 25L53 30Q53 12 70 20Q86 36 64 44H16ZM16 49H77Q89 46 83 35Q100 47 79 56H10ZM18 61H70Q92 67 76 82Q59 93 51 74L64 78Q76 73 66 69H27Z',
   'M17 49H42L34 56H11ZM29 62H48L43 69H23Z'],
  nord:[
   'M50 1L62 27L82 18L75 38L98 50L75 61L83 82L61 74L50 99L39 74L17 82L25 61L2 50L25 38L18 18L38 27Z',
   'M50 10L58 41L89 50L58 58L50 90L42 58L11 50L42 41ZM50 39L39 50L50 61L61 50Z',
   'M50 2L62 44L50 37L38 44ZM45 50L50 45L55 50L50 55Z'],
  horizon:[
   'M4 66L9 44L24 28L50 11L76 28L91 44L96 66L70 82H30Z',
   'M12 56A38 38 0 0 1 88 56ZM16 63H84L77 68H23ZM31 74H69L61 78H39Z',
   'M23 56A27 27 0 0 1 77 56Z','M28 47H72L75 51H25Z'],
  rampart:[
   'M4 12H15V21H23V12H36V42L50 31L64 42V12H77V21H85V12H96L91 82L50 96L9 82Z',
   'M12 30H29V39H12ZM71 30H88V39H71ZM15 47H26V76L17 73ZM85 47H74V76L83 73ZM33 78V55L50 43L67 55V78H60V60L50 53L40 60V78Z',
   'M46 63L50 58L54 63V83L50 87L46 83Z'],
  embers:[
   'M4 51L35 12L46 30L67 1L76 32L94 25L88 67L61 94L48 79L34 96Z',
   'M13 51L34 25L44 49L29 75ZM53 45L66 13L73 43L62 61ZM46 69L85 39L81 64L61 84Z',
   'M21 47L33 33L37 48L30 61ZM55 69L76 53L72 66L62 75ZM62 41L65 26L68 42L63 50Z'],
  tide:[
   'M3 63L22 55Q48 1 81 20L98 49Q57 30 54 62Q57 73 80 61L96 66L66 89L33 85Z',
   'M13 63Q35 55 42 39Q68 6 88 40Q61 27 46 53Q42 74 68 75L52 82ZM58 57Q71 49 84 57V65Q71 73 58 65Z',
   'M8 66Q37 68 44 40Q58 22 71 26Q38 44 42 62L34 77ZM62 58Q71 55 80 58L71 61Z'],
  hounds:[
   'M3 29L28 46L53 39L67 18L85 22L98 35L93 44L78 43L65 62L94 70L92 81L54 70L41 60L26 68L5 89L2 74L14 56Z',
   'M13 43L27 51L57 45L67 29L57 26L77 24L89 35H76L60 56L41 53L26 61L11 76L21 55ZM54 61L84 71L61 66Z',
   'M31 42L43 31L62 24L51 38ZM64 42L73 47L68 53L59 48Z'],
  sparrows:[
   'M5 7L51 33L66 19L84 24L97 40L80 45L69 68L49 78L6 94L23 67L5 54L24 50Z',
   'M12 16L57 43L65 36L81 33L71 44L65 58L52 68L25 78L35 63L21 54L46 55L23 38L47 48ZM63 28L71 27L69 31Z',
   'M26 29L57 46L62 55L46 49ZM73 37L95 39L76 45Z'],
  forge:[
   'M13 83L8 50L25 60L22 16L43 33L55 3L61 37L86 13L78 48L93 42L83 75L64 94L45 80L31 95Z',
   'M24 33L42 49L41 60L77 26L72 48L53 62L73 80L63 87L40 66L31 84L24 75Z',
   'M14 58L29 67L22 75ZM51 14L56 40L44 48ZM66 65L88 50L78 73Z'],
  brook:[
   'M5 45L26 15L47 23L68 9L86 27L96 56L74 84L48 92L19 79Z',
   'M13 43L30 24L44 34L27 51ZM63 56L82 41L88 54L75 71L56 75Z',
   'M70 11L40 49Q22 63 51 62L63 59L28 88L46 91L76 65Q86 48 62 50L45 54L80 21Z']
 };
 function symbol(k,small=false,mono=false){
  const [base,face,flash,fine]=marks[k.id],{hex}=Rink.kits;
  const dark=hex(k.ink),paper=hex(k.paper),tone=hex(k.trim);
  const path=(d,c,edge='',w=0)=>'<path d="'+d+'" fill="'+c+'" fill-rule="evenodd"'+(edge?' stroke="'+edge+'" stroke-width="'+w+'" paint-order="stroke" stroke-linejoin="round"':'')+'/>';
  if(mono)return path([base,face,flash,small?'':fine].join(' '),'currentColor');
  return path(base,dark,paper,small?8:6)+path(face,paper)+path(flash,tone,small?'':dark,2)+(fine&&!small?path(fine,dark):'')
 }
 function badge(k,small=false,mono=false){
  return '<svg class="crest" viewBox="-4 -4 108 108" aria-hidden="true" focusable="false">'+symbol(k,small,mono)+'</svg>'
 }
 // Растеризуем малую эмблему один раз на клуб. Соседние пиксели одного
 // цвета образуют полоску, которую меш проецирует вместе с грудью.
 const stamps=new Map();
 function stamp(k){
  if(stamps.has(k.id))return stamps.get(k.id);
  const size=16,canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.scale(size/108,size/108);c.translate(4,4);
  const rows=[];
  for(const [i,d] of marks[k.id].slice(0,3).entries()){
   const p=new Path2D(d);
   if(!i){c.strokeStyle=Rink.kits.hex(k.paper);c.lineJoin='round';c.lineWidth=9;c.stroke(p)}
   c.fillStyle=Rink.kits.hex([k.ink,k.paper,k.trim][i]);c.fill(p,'evenodd')
  }
  const pixels=c.getImageData(0,0,size,size).data;
  for(let y=0;y<size;y++){
   let last=null;
   for(let x=0;x<size;x++){
    const i=4*(y*size+x);
    if(pixels[i+3]<114){last=null;continue}
    const rgb=pixels[i]<<16|pixels[i+1]<<8|pixels[i+2];
    const color=[k.ink,k.paper,k.trim].reduce((a,b)=>distance(a,rgb)<distance(b,rgb)?a:b);
    if(last&&last[3]===color)last[1]=x+1;
    else{last=[x,x+1,y,color];rows.push(last)}
   }
  }
  stamps.set(k.id,rows);return rows
 }
 function distance(a,b){
  return ((a>>16)-(b>>16))**2+((a>>8&255)-(b>>8&255))**2+((a&255)-(b&255))**2
 }
 // Крупные планы в эфире используют те же контуры, что меню клуба.
 const paths=new Map();
 function draw(c,k,x,y,size){
  if(!paths.has(k.id))paths.set(k.id,marks[k.id].map(d=>new Path2D(d)));
  c.save();c.translate(x-size/2,y-size/2);c.scale(size/100,size/100);c.lineJoin='round';
  paths.get(k.id).forEach((p,i)=>{
   c.fillStyle=Rink.kits.hex([k.ink,k.paper,k.trim,k.ink][i]);
   if(i===0){c.strokeStyle=Rink.kits.hex(k.paper);c.lineWidth=7;c.stroke(p)}
   c.fill(p,'evenodd')
  });c.restore()
 }
 return {symbol,badge,stamp,draw}
})();
