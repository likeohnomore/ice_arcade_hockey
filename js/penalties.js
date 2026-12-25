// Штрафные часы в секундах табло. Объекты игроков сменяются при расстановке,
// поэтому в протоколе храним команду и номер на свитере.
'use strict';
Rink.penalties=(()=>{
 const {state:s,dir,dist,record,geo:{FT},M,B}=Rink;
 const names={fight:'Драка',trip:'Подножка',hook:'Зацеп',interference:'Блокировка',board:'Опасный толчок у борта',
  slash:'Удар по рукам',cross:'Толчок клюшкой',high:'Высоко поднятая клюшка',glass:'Выброс за стекло'};
 const numbers=[[91,17,88,44,72,19,36,64,23,11,45,77,12,24,52],[97,29,13,55,76,15,28,63,38,10,75,95,21,37,48]];
 const time=n=>Math.floor(Math.ceil(n-1e-8)/60)+':'+String(Math.ceil(n-1e-8)%60).padStart(2,'0');
 const init=()=>({calls:[],pending:[],count:[0,0],minutes:[0,0],pp:[0,0],shots:[0,0],serial:0,advanced:0});
 const box=()=>s.rules?.box;
 const serving=q=>!q.queued&&!q.offset;
 const active=t=>box().calls.filter(q=>q.t===t&&serving(q));
 function sizes(){
  const n=s.skaterCount,b=box();
  if(!b||!b.calls.length)return [n,n];
  const a=active(0).length,c=active(1).length;
  return n===3?[3+Math.max(0,c-a),3+Math.max(0,a-c)]:[5-a,5-c]
 }
 const roster=t=>s.clubs?.[t].numbers??numbers[t];
 function lineup(t){
  const n=sizes()[t],b=box();
  const available=s.bench?Rink.bench.lineup(t,n):roster(t).filter(k=>!b?.calls.some(q=>q.t===t&&q.number===k));
  // При длинной очереди берём свободный номер из резерва.
  for(let k=2;available.length<n&&k<100;k++){
   if(k!==30&&!roster(t).includes(k)&&!b.calls.some(q=>q.t===t&&q.number===k))available.push(k)
  }
  return available.slice(0,n)
 }
 function short(t){
  const b=box();if(!b?.calls.length)return false;
  // Снятый вратарь не отменяет право меньшинства на вынос.
  return active(t).length>active(1-t).length
 }
 function admit(t,number){
  const all=s.men.filter(m=>m.t===t);
  if(all.filter(m=>!m.extra).length>=5||all.some(m=>m.number===number))return;
  const i=[0,1,2,3,4].find(j=>!all.some(m=>m.i===j));
  const x=-B+12,y=M-dir(t)*43;
  const u=Rink.match.player(t,i,x,y);
  u.number=number;Rink.rosters?.bind(u);u.returnUntil=s.age+.70;u.face=u.course=u.glance=0;u.vx=85;u.lock=.11;
  s.men.push(u);Rink.skating.stickPos(u);
  record('return',{team:t,number});
  if(!s.aiOnly)Rink.accent((s.clubs?Rink.kits.label(t):t?'Синие':'Красные')+' · №'+number+' на льду',.95)
 }
 function startQueued(t){
  let slots=2-active(t).length;
  for(const q of box().calls)if(slots&&q.t===t&&q.queued){
   q.queued=false;slots--;record('penaltyStart',{team:t,id:q.id,number:q.number})
  }
 }
 function finish(q,goal,live){
  const b=box(),t=q.t;
  if(q.parts===2){
   q.parts=1;q.left=120;record('secondMinor',{team:t,id:q.id,goal});return
  }
  b.calls.splice(b.calls.indexOf(q),1);
  const queued=b.calls.some(a=>a.queued&&a.t===t);
  startQueued(t);
  record('penaltyEnd',{team:t,id:q.id,number:q.number,goal});
  // В тройках оставляем временные 4×4 или 5×5 до первого свистка.
  if(live&&s.phase==='live'&&!queued&&!q.offset){
   // Пока игрок отбывает встречный большой, по окончании малого выходит сменщик.
   const number=b.calls.some(a=>a.t===t&&a.number===q.number)?Rink.bench.reserve(t)[0]:q.number;
   if(number!==undefined)admit(t,number)
  }
 }
 function advance(seconds,live=true){
  const b=box();if(!b||!b.calls.length||seconds<=0)return;
  const before=s.men.length;
  while(seconds>1e-9){
   const running=b.calls.filter(q=>!q.queued&&!q.wait);
   if(!running.length)break;
   const step=Math.min(seconds,...running.map(q=>q.left));
   for(const q of running)q.left-=step;
   seconds-=step;
   for(const q of running)if(q.left<1e-8){
    if(q.offset){q.left=0;q.wait=true}
    else finish(q,false,live)
   }
  }
  if(s.men.length!==before)Rink.tactics.regroup()
 }
 function sync(f,live){
  const b=box();if(!b||s.penaltyShot)return;
  const used=Math.min(s.ot&&s.rules.stage!=='cup'?Infinity:s.time,s.clockStep*f);
  if(used>b.advanced)advance((used-b.advanced)*s.rules.clockScale,live);
  b.advanced=Math.max(b.advanced,used)
 }
 function assess(e,offset=false){
  const b=box(),{t,number,kind}=e;
  const q={t,number,kind,id:++b.serial,major:e.minutes===5,parts:e.minutes===4?2:1,
   left:e.minutes===5?300:120,offset,queued:!offset&&active(t).length>=2};
  b.calls.push(q);b.count[t]++;b.minutes[t]+=e.minutes;
  record('penalty',{team:t,number,kind,minutes:e.minutes,queued:q.queued,offset,id:q.id});
  return q
 }
 function fighting(d){
  // Экспериментальная пара больших не снимает ранее назначенный малый.
  if(!d||d!==s.contactLab?.duel||d.phase!=='offer'||!d.agreed||s.phase!=='whistle'||
     d.stop!==s.rules.last||s.rules.rulesetId!=='nhl'||s.skaterCount!==5||
     d.ids.some((number,t)=>!s.men.some(m=>m.t===t&&m.number===number)||
      box().calls.some(q=>q.t===t&&q.number===number&&q.kind==='fight')))return false;
  for(const [t,number] of d.ids.entries())assess({kind:'fight',t,number,minutes:5},true).paired=true;
  return true
 }
 function commit(){
  const b=box(),batch=b.pending.splice(0);
  // Единственная пара малых в полном составе лиги даёт 4×4.
  const equal=batch.length===2&&batch[0].t!==batch[1].t&&batch.every(e=>!e.award&&e.minutes===2);
  const offset=equal&&(s.rules.rulesetId==='simple'||b.calls.length>0);
  for(const e of batch)if(e.award)s.rules.award=e;else assess(e,offset).paired=equal
 }
 function stop(reason,team,index,detail,number){
  const b=box();sync(s.rules.fraction,false);
  b.calls=b.calls.filter(q=>!q.wait);
  if(!b.pending.length)return {reason,team,index,detail,number};
  const e=b.pending.find(q=>q.award)||b.pending[0],texts=b.pending.map(q=>b.pending.length>1?(s.clubs?Rink.kits.label(q.t):q.t?'Син.':'Кр.')+' №'+q.number+' · '+explain(q):explain(q));
  const both=b.pending.some(q=>q.t!==e.t);
  commit();
  if(reason==='period')return {reason,team,index,detail:texts.join(' · '),number};
  return {reason:e.award?'penaltyShot':'penalty',team:e.t,number:e.number,
   index:e.award?0:both?index:Rink.official.endSpot(e.t,e.side),detail:texts.join(' · '),kind:e.kind}
 }
 const explain=e=>names[e.kind]+' · '+(e.award?'штрафной бросок':e.minutes===4?'2 + 2 мин':e.minutes+' мин');
 function halt(){
  const e=box().pending[0];
  return Rink.official.blow('penalty',e.t,Rink.official.endSpot(e.t,e.side),'',e.number)
 }
 function controlled(m,kind){
  const b=box();
  if(b?.pending.length&&(kind==='control'||kind==='cover')&&b.pending.some(q=>q.t===m.t))return halt();
  return false
 }
 function goal(t){
  if(s.penaltyShot)return;
  sync(s.rules.fraction,false);
  const b=box(),against=1-t,shortHanded=active(against).length>active(t).length;
  b.calls=b.calls.filter(q=>!q.wait);
  const q=shortHanded&&active(against).filter(a=>!a.major&&!a.paired).sort((a,c)=>a.left-c.left||a.id-c.id)[0];
  Rink.hooks.goalStrength?.(shortHanded);
  if(shortHanded)b.pp[t]++;
  if(q)finish(q,true,false);
  // Проходит только одна отмена. Если снят действующий малый, новый остаётся.
  const i=b.pending.findIndex(e=>e.t===against&&(e.award||e.minutes!==5));
  if(i>=0&&(!q||b.pending[i].award)){
   const e=b.pending[i];
   if(e.minutes===4)e.minutes=2;else b.pending.splice(i,1);
   record('penaltyCancelled',{team:against,number:e.number,kind:e.kind})
  }
  commit()
 }
 function breakaway(m,h){
  if(!h||s.p.holder!==h||h.intent?.kind==='shot'||h.down||h.stun||s.pin)return false;
  const d=dir(h.t),r=dist(m,h);
  return (h.y-M)*d> -25*FT&&(Rink.opp(h.t)-h.y)*d>21&&h.vy*d>70&&
   (h.y-m.y)*d>r*.49&&!s.men.some(a=>a.t===m.t&&a!==m&&!a.down&&(a.y-h.y)*d>0)
 }
 function signal(m,kind,h=null,options={}){
  const b=box(),r=s.rules;
  if(!b||kind==='fight'||!Object.hasOwn(names,kind)||s.phase!=='live'||s.penaltyShot||s.ruleDrill||s.lesson||s.draw?.practice||
   !m||m.keeper||!s.men.includes(m)||b.pending.some(q=>q.t===m.t&&q.number===m.number)||
   ((!s.ot||r.stage==='cup')&&r.fraction*s.clockStep>=s.time-1e-10))return false;
  const minutes=r.rulesetId==='simple'?2:options.major?5:options.double?4:2;
  const award=(kind==='trip'||kind==='hook'||kind==='slash')&&options.lost&&breakaway(m,h);
  const e={t:m.t,number:m.number,kind,minutes,side:s.p.x>0?1:-1,award:!!award,
   victim:h?.number,when:s.age,x:m.x,y:m.y};
  b.pending.push(e);
  if(h)Rink.reactions.contact(m,h,kind);
  record('penaltySignal',{...e,team:m.t,control:s.p.holder?.t,profile:r.rulesetId,contact:options.contact});
  if(h&&options.lost&&s.p.holder===h){
   Rink.actions.release(h,h.vx*.72,h.vy*.72,.25);h.stun=.23;
   if(kind==='trip'){h.down=.34;h.fall={duration:h.down,angle:h.course}}
  }
  if(options.stop||award||s.p.holder?.t===m.t||s.p.frozen?.t===m.t||b.pending.some(a=>a.t!==e.t))halt();
  return true
 }
 function out(team){
  const r=s.rules,p=s.p,from=r?.source,m=p.last;
  if(!r?.hybrid||s.penaltyShot||p.deflected||!m||m.keeper||from?.team!==team||m.t!==team||
   from.number!==m.number||(from.y-M)*dir(team)>=-25*FT)return false;
  if(!signal(m,'glass',null,{stop:true}))return false;
  return s.phase==='whistle'
 }
 function message(){
  const b=box();if(!b||s.penaltyShot)return '';
  const bench=Rink.bench.message();if(bench&&!b.pending.length)return bench;
  if(b.pending.length){
   const q=b.pending[0];return 'Отложенный штраф · '+(s.clubs?Rink.kits.label(q.t):q.t?'синие':'красные')+' №'+q.number+' · '+names[q.kind]
  }
  const a=s.lines[0].all.length,c=s.lines[1].all.length;
  if(!b.calls.length&&a===c&&a===s.skaterCount)return '';
  const pair=b.calls.find(q=>q.kind==='fight');
  if(pair&&b.calls.every(q=>q.offset))return a+'×'+c+' · Обоюдный штраф · '+(pair.wait?'до свистка':time(pair.left));
  const next=t=>b.calls.filter(q=>q.t===t&&serving(q)).sort((i,j)=>i.left-j.left)[0];
  const red=next(0),blue=next(1),title=a>c?'Большинство':a<c?'Меньшинство':'Равные составы';
  return [a+'×'+c,title,red?(s.clubs?Rink.kits.label(0):'Кр.')+' '+time(red.left):'',blue?(s.clubs?Rink.kits.label(1):'Син.')+' '+time(blue.left):''].filter(Boolean).join(' · ')
 }
 function report(){
  const b=box();if(!b)return '';
  return b.calls.map(q=>(s.clubs?Rink.kits.label(q.t):q.t?'Синие':'Красные')+' №'+q.number+' · '+names[q.kind]+' · '+
   (q.queued?'в очереди':q.wait?'до свистка':time(q.left)+(q.parts===2?' + 2:00':''))+
   (q.offset?' · без изменения состава':'')).join('<br>')
 }
 return {init,names,numbers,roster,box,fighting,active,sizes,lineup,short,advance,sync,stop,goal,controlled,signal,out,message,report,explain,breakaway}
})();
