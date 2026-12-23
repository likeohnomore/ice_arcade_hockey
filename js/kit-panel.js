'use strict';
// Общий предпросмотр в «Составах», Кубке и примерочной. SVG встроен в автономный HTML.
Rink.kitPanel=(()=>{
 const {state:s,view:{$},kits:K}=Rink,{hex}=K;
 const badge=(club,small=false)=>Rink.crests.badge(K.get(club),small);
 const path=(d,c)=>'<path fill="'+c+'" d="'+d+'"/>';
 const mirror=art=>art+'<g transform="translate(200 0) scale(-1 1)">'+art+'</g>';
 function shirt(k,back=null){
  const base=hex(k.main),contrast=hex(k.second),trim=hex(k.trim),edge=hex(k.pants),ink=hex(k.number);
  const has=(...names)=>names.includes(k.pattern);
  const sleeve=has('wings','arrow','feather')?'M11 96L44 107L43 113L28 114L41 120L40 126L24 127L39 133L38 141L7 132Z':
   has('dash','speed','gust')?'M12 95L45 80L44 88L12 104ZM10 112L42 97L41 106L9 121ZM8 130L39 115L38 124L7 139Z':
   has('teeth','fang','chevron','delta','diamonds')?'M11 95L26 112L44 97L42 113L25 129L9 111ZM9 117L25 135L41 120L40 131L24 147L7 128Z':
   has('wave','river','swirl','tide')?'M10 106Q27 92 44 108L42 119Q24 103 9 119ZM9 125Q23 111 42 125L40 135Q22 122 8 135Z':
   has('cuff','belt','bands')?'M11 99L44 105L38 146L5 140Z':
   'M11 99L44 105L42 120L9 114ZM8 126L41 132L39 144L6 138Z';
  const hem=({
   battlement:'M44 145H59V157H74V145H91V157H109V145H126V157H141V145H156V170H44Z',
   bolt:'M44 151L109 135L98 150L156 141V154L80 168L91 151L44 164Z',
   ribbons:'M44 151L156 134V141L44 158ZM44 162L156 145V152L44 169ZM44 173L156 156V163L44 180Z',
   belt:'M46 81H154V124H46Z',bands:'M45 131H155V144H45ZM44 154H156V167H44Z',
   diamonds:'M45 155L59 141L73 155L59 169ZM73 155L86 141L100 155L86 169ZM100 155L114 141L128 155L114 169ZM128 155L141 141L155 155L141 169Z',
   fire:'M44 174V133L61 157L70 127L85 154L98 135L106 155L126 130L133 152L156 126V174Z',
   chevron:'M45 131L100 155L155 131V141L100 166L45 141ZM44 147L100 171L156 147V155L100 179L44 155Z',
   river:'M45 142Q73 130 102 145T155 145V161Q127 175 98 160T45 160Z',
   tide:'M45 143Q70 130 99 143T155 143V152Q128 165 99 152T45 152ZM45 158Q70 145 99 158T155 158V166Q128 180 99 166T45 166Z'
  })[k.pattern]||(has('sails','wave','comet','gust','speed')?'M45 154L154 131L155 148L45 170Z':'M45 148H155V164H45Z');
  const shoulders=has('teeth')?'M27 33L76 15L86 34L67 65L63 47L49 73L48 52L22 75Z':
   has('oval','horn')?'M30 33L76 17Q85 54 48 59Q16 62 30 33Z':
   has('bib','ray')?'M27 34L75 14L100 41V74L56 52L26 57Z':
   has('wave','facets','feather')?'M29 33L74 17L81 35L47 77L20 72Z':
   'M27 33L75 17L80 32L47 46L24 63Z';
  const shape='M74 14Q100 30 126 14L166 28Q178 32 180 50L196 151L162 159L149 91L156 181Q100 192 44 181L51 91L38 159L4 151L20 50Q22 32 34 28Z';
  const details=has('sails','fang','delta','comet','spire','facets')?
   mirror(path('M52 85L69 142L62 145L48 130Z',trim)+path('M52 112L64 155L46 160Z',contrast)):
   has('star')?mirror(path('M49 32L52 38L59 39L54 44L55 52L49 48L42 52L44 44L38 39L46 38Z',trim)):'';
  const stripes=path(sleeve,has('cuff')?trim:contrast)+path('M10 116L43 122L42 130L9 124Z',trim);
  const art=path(shape,base)+mirror(path(shoulders,hex(k.yoke??k.dark))+
    path('M76 22L37 36L24 60L28 44L35 33L74 18Z',trim)+path('M4 145L38 152L37 159L5 151Z',edge))+
    (has('gust')?stripes:mirror(stripes))+details+path(hem,contrast)+path('M45 168H155V174H45Z',trim);
  const mark=back?'<text x="100" y="126" font-family="Arial Black,Arial,sans-serif" font-weight="1000" font-size="68" letter-spacing="-3" text-anchor="middle" fill="'+ink+'" stroke="'+base+'" stroke-width="4" paint-order="stroke">'+back+'</text>':
   '<g transform="translate(63 59) scale(.74)">'+Rink.crests.symbol(k)+'</g>';
  return '<svg class="jersey" viewBox="0 9 200 184" aria-hidden="true" focusable="false">'+
   '<path d="'+shape+'" fill="'+base+'" stroke="#e8f4ff" stroke-opacity=".52" stroke-linejoin="round" stroke-width="3"/>'+art+
   mirror(path('M50 53L54 99L44 181L51 90L38 159L29 155Z','#05102044')+
    path('M27 43L12 137L23 120L31 61L46 46Z','#ffffff21')+
    path('M45 181L62 134L58 179L70 169L64 184Z','#09132322')+
    '<path d="M37 33Q66 54 51 92M6 144L38 151M45 178L100 183" fill="none" stroke="#0a112549" stroke-width="1.3" stroke-dasharray="3 2"/>')+
   path('M70 16Q100 32 130 16L121 34L100 53L79 34Z',trim)+path('M74 14Q100 28 126 14L118 32L100 48L82 32Z',edge)+
   path('M80 21Q100 31 120 21L100 36Z',base)+path('M92 37H108V40H92ZM95 42H105V44H95Z','#feffff')+mark+'</svg>'
 }
 function notice(pair){
  if(!pair.switched)return '';
  const altered=pair.sets[pair.host].index===1?'Хозяева в выездной форме':'Гости в домашней форме';
  return '<div class="kitNotice">'+altered+' · для контраста</div>'
 }
 const role=t=>t?'Соперник':'Твой клуб';
 function preview(clubs,pair,active){
  return '<div class="kitPreview">'+clubs.map((c,t)=>{
   const k=pair.sets[t];
   return '<div class="'+(t===active?'featured':'')+'" style="--cloth:'+hex(k.main)+'">'+shirt(k)+
    '<div><small>'+role(t)+' · '+K.venue(pair,t)+'</small><b>'+badge(c,true)+c.name+'</b><span>'+k.label+'</span><span class="attributes">'+Rink.interface.lines(c)+'</span></div></div>'
  }).join('')+'</div>'+notice(pair)
 }
 function summary(){
  if(!s.clubs||!s.uniform)return '';
  return '<div class="kitSummary">'+s.clubs.map((c,t)=>'<div style="--cloth:'+hex(s.uniform.sets[t].main)+'">'+badge(c,true)+'<span>'+c.abbr+'<small>'+K.venue(s.uniform,t)+'</small></span></div>').join('<b>×</b>')+'</div>'
 }
 let shown;
 function hud(pair){
  if(shown===pair)return;
  shown=pair;
  for(let t=0;t<2;t++){
   const k=pair?.sets[t],side=$(t?'awayScore':'homeScore'),mark=$('mark'+t);
   mark.innerHTML=k?Rink.crests.badge(k,true):'';
   side.classList.toggle('dressed',!!k);
   if(k){
    side.style.setProperty('--cloth',hex(k.main));side.style.setProperty('--num',hex(k.number));
    side.style.setProperty('--stripe',hex(k.trim));
    side.setAttribute('aria-label',role(t)+' · '+(s.clubs?.[t]??Rink.rosters.clubs.find(c=>c.id===k.id)).name+' · '+K.venue(pair,t)+' · '+k.label+' форма');
    mark.dataset.side=pair.sets[0].id===pair.sets[1].id?(pair.host===t?'Д':'Г'):''
   }else{side.removeAttribute?.('aria-label');mark.dataset.side=''}
  }
 }
 return {shirt,badge,preview,notice,hud,summary,role}
})();
