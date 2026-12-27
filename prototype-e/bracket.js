 // The link opens a saved cup or an unsaved draw, without touching the browser slot.
 function preview(){
  if(cup){
   bracket(cup,Math.min(cup.rounds.length,Math.log2(cup.field.length)-1),()=>hub());
   return
  }
  draft={user:cards.ids()[0],size:32,cfg:o.config({...Rink.rulePanel.selected,stage:'cup'}),difficulty:s.difficulty,seed:rnd()};
  const temp=C.create(32,draft.user,{...draft.cfg,difficulty:draft.difficulty},draft.seed);
  bracket(temp,0,draw)
 }
 // Read-only cup tree. The initial seed is a stable coordinate through every round.
 function bracket(c,k,done){
  const count=c.field.length,final=Math.log2(count)-1,played=c.rounds.length;
  const champion=C.champion(c),seed=c.field.indexOf(c.user),last=C.run(c).length;
  const mine=champion?last-1:played;
  const rounds=Array.from({length:final+1},(_,r)=>({
   title:stage(c,r),size:count>>(r+1),ids:r<=played?C.entrants(c,r):[]
  }));
  const number=(r,i)=>count-2*rounds[r].size+i+1;
  const clubAt=(r,i)=>rounds[r].ids.slice(2*i,2*i+2);
  const title=r=>r===final?'Финал':'1/'+rounds[r].size;
  const gameAt=(r,i)=>c.rounds[r]?.[i];
  const pos=(n,r)=>n>>(r+1);
  const source=$('panel');
  const opener=source._items?.findIndex(b=>/^(Вся сетка|Сетка Кубка)/.test(b.textContent.trim()))??-1;
  const backToCup=()=>{
   done();
   const b=source._items[opener]||source._items.find(el=>/^(Вся сетка|Сетка Кубка)/.test(el.textContent.trim()));
   if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'})}
  };
  const top=champion?'Обладатель Кубка':c.checkpoint?'Матч сохранён':'Твой клуб';
  const leader=club(champion||c.user);
  const hero=`<div class="leaderE${champion?' goldE':''}">${Rink.kitPanel.badge(leader,true)}<div><small>${top}</small><strong>${leader.name}</strong></div></div>`;
  const tabs=rounds.map((o,r)=>`<button type="button" data-stage="${r}" aria-label="${o.title}${r<played?', завершён':r===played?', текущий раунд':''}">
   <span class="longE">${o.title}</span><span class="shortE">${title(r)}</span>${r<played?'<i aria-hidden="true">✓</i>':r===played?'<i class="liveE" aria-hidden="true"></i>':''}</button>`).join('');
  show('Сетка плей-офф',`<section class="boardE" aria-label="Сетка Кубка">
   <nav class="stagesE" aria-label="Раунды Кубка">${tabs}</nav>
   <div class="columnsE" aria-hidden="true"></div>
   <div class="scrollE"><div class="treeE"></div><div class="trackE" aria-hidden="true"><div></div></div></div></section>`,[['Назад',backToCup,'full'],['Мой клуб',()=>jump(mine,seed),'full']],backToCup,'Кубок  /  '+nTeams(count));
  const board=source.querySelector('.boardE'),nav=board.querySelector('.stagesE'),tree=board.querySelector('.treeE');
  const footer=source.querySelector('.dockC'),backBtn=footer.querySelector('.backC'),myBtn=footer.querySelector('.nextC');
  const header=source.querySelector('.mastC');
  header.insertAdjacentHTML('beforeend',hero);
  if(champion)board.querySelector('.columnsE').insertAdjacentHTML('beforebegin',hero);
  const trophy=`/*TROPHY*/`;
  header.querySelector('.artC')?.remove();
  header.insertAdjacentHTML('beforeend',trophy.replaceAll('gold','bracketGold'));
  const allTabs=[...nav.children];
  let anchor=seed,first,deep,narrow;
  const compact=matchMedia('(max-width:739px), (max-height:510px)');
  const track=board.querySelector('.trackE'),thumb=track.firstChild;
  function syncScroll(){
   const range=tree.scrollHeight-tree.clientHeight;
   track.hidden=range<2;
   if(track.hidden)return;
   const h=Math.max(22,track.clientHeight*tree.clientHeight/tree.scrollHeight);
   thumb.style.height=h+'px';
   thumb.style.transform='translateY('+Math.round((track.clientHeight-h)*tree.scrollTop/range)+'px)'
  }
  tree.onscroll=syncScroll;
  function seek(e){
   const b=track.getBoundingClientRect(),height=thumb.offsetHeight;
   tree.scrollTop=(e.clientY-b.top-height/2)*(tree.scrollHeight-tree.clientHeight)/Math.max(1,b.height-height)
  }
  track.onpointerdown=e=>{track.setPointerCapture(e.pointerId);seek(e)};
  track.onpointermove=e=>{if(track.hasPointerCapture(e.pointerId))seek(e)};
  const get=(r,i)=>tree.querySelector('.matchE[data-round="'+r+'"][data-index="'+i+'"]');
  const selected=()=>get(k,pos(anchor,k));
  const focus=b=>{b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})};
  function card(r,i){
   const ids=clubAt(r,i),game=gameAt(r,i),own=ids.includes(c.user),num=number(r,i);
   const saved=!game&&own&&c.checkpoint,ot=game?.ot;
   const status=ot?(ot>1?ot+' ОТ':'ОТ'):saved?'Пауза':own&&!game?'Твой матч':r===final&&game?'Итог':'';
   const row=j=>{
    const id=ids[j],team=id&&club(id),win=game&&game.score[j]>game.score[1-j];
    const label=team?.name||'Победитель №'+number(r-1,2*i+j);
    const crest=team?Rink.kitPanel.badge(team,true):'<i class="unknownE" aria-hidden="true">?</i>';
    const victor=win&&r===final;
    const score=game?game.score[j]:saved?saved.score[Number(id!==c.user)]:'';
    return ` <span class="sideE${win?' wonE':''}${id===c.user?' userE':''}">${crest}<span class="nameE">${label}</span> ${victor?'<span class="crownE" aria-label="Чемпион">★</span> ':id===c.user?'<small>Ты</small> ':''}<b>${score}</b></span>`
   };
   const end=r===final,highlight=own?' ownE':end&&game?' goldE':'';
   return `<button type="button" class="matchE${highlight}${game?' doneE':''}${!ids.length?' pendingE':''}" data-round="${r}" data-index="${i}" data-num="${num}" style="grid-column:${r-first+1};grid-row:${(i%((1<<deep)>>(r-first)))*(1<<(r-first))+1} / span ${1<<(r-first)}">
    <span class="metaE"><span>№${num} <span class="roundE">· ${rounds[r].title}</span></span><strong>${status}</strong></span>
    ${row(0)}${row(1)}</button>`
  }
  function mark(r,i){
   // Keep the user's completed path and stop at elimination.
   const isOwn=clubAt(r,i).includes(c.user);
   if(pos(anchor,r)!==i)anchor=isOwn?seed:i<<(r+1);
   for(const node of tree.querySelectorAll('.matchE,.jointE')){
    const next=+node.dataset.round,index=+node.dataset.index;
    const onPath=isOwn?index===pos(seed,next)&&(!champion||next<=mine):index===pos(anchor,next)&&next>=r;
    node.classList.toggle('pathE',onPath);
    node.classList.toggle('feederE',next===r-1&&(index>>1)===i);
    if(node.classList.contains('jointE')){
     const linked=onPath&&(next>r||isOwn);
     node.classList.toggle('linkedE',linked);
     node.dataset.arm=linked?String(pos(isOwn?seed:anchor,next-1)%2):''
    }
   }
  }
  function drawTree(){
   narrow=compact.matches;
   deep=narrow?1:2;first=Math.max(0,Math.min(narrow?k:k-1,final-deep));
   const n=1<<deep,parts=[];
   for(let i=0;i<rounds[first].size;i+=n){
    const members=[];
    for(let d=0;d<=deep;d++){
     for(let j=0;j<(n>>d);j++){
      const index=(i>>d)+j,r=first+d;
      if(d)members.push(`<span class="jointE" aria-hidden="true" data-round="${r}" data-index="${index}" style="grid-column:${d+1};grid-row:${(j<<d)+1}/span ${1<<d}"><i></i><i></i></span>`);
      members.push(card(r,index))
     }
    }
    parts.push('<div class="laneE">'+members.join('')+'</div>')
   }
   board.querySelector('.columnsE').innerHTML=rounds.slice(first,first+deep+1).map((o,j)=>`<span class="${first+j===k?'activeE':''}">${o.title}</span>`).join('');
   tree.innerHTML=parts.join('');
   board.classList.toggle('lastE',k===final);
   tree.setAttribute('aria-label',rounds[k].title);
   allTabs.forEach((b,r)=>b.setAttribute('aria-pressed',String(r===k)));
   for(const b of tree.querySelectorAll('.matchE')){
    const r=+b.dataset.round,i=+b.dataset.index;
    const teams=[...b.querySelectorAll('.sideE')].map(e=>e.textContent.trim().replace('★','чемпион').replace(/\s+/g,' '));
    b.setAttribute('aria-label',rounds[r].title+' · №'+b.dataset.num+' · '+teams.join(' — ')+' '+b.querySelector('.metaE strong').textContent);
    b.onfocus=()=>mark(r,i);
    b.onclick=()=>{
     mark(r,i);
     if(r===k&&r<final)jump(r+1,anchor);
     else jump(r,anchor)
    }
   }
  }
  function jump(r,n,tab=false){
   k=r;anchor=n;
   drawTree();
   const hit=selected(),lane=hit.closest('.laneE');
   const target=lane.offsetHeight<=tree.clientHeight+1?lane:hit;
   let center=target.getBoundingClientRect().top+target.offsetHeight/2;
   if(!narrow&&target===hit&&r===first){
    const partner=get(r,pos(anchor,r)^1);
    if(partner&&hit.offsetHeight+partner.offsetHeight+18<tree.clientHeight){
     center=(center+partner.getBoundingClientRect().top+partner.offsetHeight/2)/2
    }
   }
   tree.scrollTop+=center-tree.getBoundingClientRect().top-tree.clientHeight/2;
   syncScroll();mark(r,pos(anchor,r));
   (tab?allTabs[k]:hit).focus({preventScroll:true})
  }
  allTabs.forEach((b,r)=>b.onclick=()=>jump(r,anchor,true));
  // Keyboard and controller share links by seed, independent of scrolling.
  board.step=(el,dx,dy)=>{
   if(nav.contains(el)){
    const r=+el.dataset.stage;
    return dx?allTabs[r+dx]||el:dy>0?selected():el
   }
   if(footer.contains(el))return dy<0?selected():dx>0?myBtn:dx<0?backBtn:el;
   if(!tree.contains(el))return selected();
   const r=+el.dataset.round,i=+el.dataset.index;
   if(dy){
    if(narrow&&matchMedia('(max-width:539px)').matches){
     const rows=[...tree.querySelectorAll('.matchE')];
     return rows[rows.indexOf(el)+dy]||(dy<0?allTabs[k]:myBtn)
    }
    return get(r,i+dy)||(dy<0?allTabs[k]:myBtn)
   }
   if(r+dx<0||r+dx>final)return el;
   const next=get(r+dx,pos(anchor,r+dx));
   if(next)return next;
   jump(r+dx,anchor);return selected()
  };
  board.resize=()=>{
   if(narrow===compact.matches){
    syncScroll();
    if(tree.contains(document.activeElement))focus(document.activeElement);
    return
   }
   const active=document.activeElement,r=tree.contains(active)?+active.dataset.round:k;
   jump(r,anchor,nav.contains(active));
   if(footer.contains(active))active.focus({preventScroll:true})
  };
  // Only this instance owns the key listener. It disappears with the body.
  const key=e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||!e.code.startsWith('Arrow'))return;
   e.preventDefault();e.stopPropagation();Rink.controls.device('keyboard');
   const dx=Number(e.code==='ArrowRight')-Number(e.code==='ArrowLeft');
   const dy=Number(e.code==='ArrowDown')-Number(e.code==='ArrowUp');
   const next=board.step(document.activeElement,dx,dy);
   if(next!==document.activeElement)focus(next)
  };
  board.onkeydown=footer.onkeydown=key;
  jump(k,seed)
 }
 addEventListener('resize',()=>{if(view.screen==='cup')$('panel').querySelector('.boardE')?.resize()});
