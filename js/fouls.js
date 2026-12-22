// Первый контакт определяется одинаково для человека и ИИ.
'use strict';
Rink.fouls=(()=>{
 const {state:s,penalties,dist,speed,cos,sin,gap,skating}=Rink;
 function body(m,h,nx,ny,closing,force){
  if(!s.rules||!m||!h||s.penaltyShot||s.ruleDrill)return;
  const edge=Rink.boards.edge(h),out=nx*edge.x+ny*edge.y;
  const back=nx*cos(h.face)+ny*sin(h.face);
  const contact={x:h.x,y:h.y,at:s.age,start:m.checkAt,closing,force,gap:edge.gap,out,back,
   puck:dist(h,s.p),released:h.releasedAt,relative:speed(h)};
  if(edge.gap<21&&out>.61&&back>.26&&force>199&&closing>180){
   penalties.signal(m,'board',h,{major:force>340&&back>.63&&out>.82,contact});return
  }
  if(m.checkStick&&back>.48&&closing>168&&force>154&&dist(m.stick,h)<12)
   penalties.signal(m,'cross',h,{contact})
 }
 function away(m,h,closing,square){
  if(!s.rules||s.ruleDrill||h===s.p.holder||m===s.p.holder||s.pin)return;
  const late=s.age-(h.releasedAt??-10),run=s.age-(m.checkAt??s.age);
  if(late<.21&&run>=late||dist(s.p,h)<22&&s.p.target===h)return;
  if(closing<100||square<.54||m.closeTarget!==h&&m.checkCarrier!==h&&closing<203)return;
  penalties.signal(m,'interference',h,{contact:{start:m.checkAt,late,closing,square,
   puck:dist(s.p,h),targeted:m.closeTarget===h,avoidable:late>=.21||run<late}})
 }
 function sticks(){
  if(!s.rules||s.penaltyShot||s.ruleDrill||s.phase!=='live')return;
  const p=s.p,h=p.holder;
  for(const a of s.men){
   if(!a.poke||a.foulChecked||a.down||a.stun||a.follow||a===h)continue;
   const tip=a.stick,from={x:a.tipX??tip.x,y:a.tipY??tip.y};
   if(a.bladeZ>24){
    const victim=s.men.find(o=>o.t!==a.t&&!o.down&&gap(from,tip,o)<5.5);
    if(victim){
     a.foulChecked=true;a.poke=0;
     penalties.signal(a,'high',victim,{contact:{z:a.bladeZ,x:tip.x,y:tip.y}});return
    }
   }
   if(!h||a.t===h.t||dist(a,h)>34||h.down||h.stun||s.pin)continue;
   // Касание шайбы и попадание в крюк сами по себе разрешены.
   if(gap(from,tip,p)<6||dist(tip,h.stick)<5){a.foulChecked=true;continue}
   const rel=Math.hypot(a.vx-h.vx,a.vy-h.vy),r=dist(a,h)||1;
   const rear=((h.x-a.x)*cos(h.course)+(h.y-a.y)*sin(h.course))/r;
   const feet=Math.min(...[-1,1].map(i=>gap(from,tip,skating.blade(h,i))));
   const contact={x:tip.x,y:tip.y,z:a.bladeZ||0,feet,relative:rel,rear,puck:dist(p,tip)};
   let kind;
   if(feet<3.6&&(a.bladeZ||0)<4&&speed(h)>78&&rel>65&&dist(tip,p)>11)kind='trip';
   else{
    const hands={x:h.x+(h.stick.x-h.x)*.34,y:h.y+(h.stick.y-h.y)*.34};
    const near=dist(tip,hands)<5.2&&dist(tip,p)>9;
    if(near&&rear>.48&&speed(h)>87&&a.poke<.13&&speed(a)<speed(h)+40)kind='hook';
    else if(near&&rel>267&&Math.abs(rear)<.56&&dist(from,tip)>2.1)kind='slash'
   }
   if(!kind)continue;
   a.foulChecked=true;a.poke=0;
   penalties.signal(a,kind,h,{lost:true,contact});return
  }
 }
 return {body,away,sticks}
})();
