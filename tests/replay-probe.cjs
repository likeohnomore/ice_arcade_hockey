'use strict';
// Крупные этапы измеряются в отдельном проходе. Таймер на каждом треугольнике
// исказил бы результат, поэтому для raster используем отдельный профиль CPU.
exports.mark=function(html){
 function insert(anchor,code){
  if(html.split(anchor).length!==2)throw Error('Проверь разметку измерителя: '+anchor);
  html=html.replace(anchor,()=>code)
 }
 const begin=['begin(Rink.view.optics,origin,zoom);','begin(zoom);','begin();'].find(anchor=>html.includes(anchor));
 insert(begin, 'const q=window.frameCosts,b0=performance.now();'+begin+'const b1=performance.now();q.begin+=b1-b0;');
 insert('finish(c,0,0)', 'q.build+=performance.now()-b1;finish(c,0,0)');
 insert('function finish(c,x,y){','function finish(c,x,y){ const q=window.frameCosts,t0=performance.now();');
 insert('ctx.putImageData(frame,0,0,lo-3,t-3,w+6,h+6);',
  'const t1=performance.now();ctx.putImageData(frame,0,0,lo-3,t-3,w+6,h+6);const t2=performance.now();');
 const copy='c.drawImage(canv,lo,t,w,h,x-76+lo/scale,y-91+t/scale,w/scale,h/scale)';
 insert(copy,copy+';q.copy+=performance.now()-t2;q.put+=t2-t1;q.outline+=t1-t0;q.pixels+=W*H;');
 return html
};

exports.trace=async function(cdp,save){
 await cdp.send('Profiler.enable');
 await cdp.send('Profiler.setSamplingInterval',{interval:500});
 await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,cc,benchmark,viz,disabled-by-default-devtools.timeline.frame',transferMode:'ReturnAsStream'});
 await cdp.send('Profiler.start');
 return async()=>{
  const {profile}=await cdp.send('Profiler.stop');
  const end=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
  await cdp.send('Tracing.end');
  const {stream}=await end;
  let trace='';
  for(;;){
   const {data,eof}=await cdp.send('IO.read',{handle:stream});
   trace+=data;if(eof)break
  }
  await cdp.send('IO.close',{handle:stream});
  save('slow.trace.json',trace);
  save('slow.cpuprofile',JSON.stringify(profile));
  const names=new Map(profile.nodes.map(n=>[n.id,n.callFrame.functionName||'(anonymous)']));
  const hits={},events={};
  for(const id of profile.samples)hits[names.get(id)]=(hits[names.get(id)]||0)+1;
  for(const e of JSON.parse(trace).traceEvents){
   if(['DrawFrame','DroppedFrame','FramePresented','FireAnimationFrame','RasterTask','Commit','MinorGC','MajorGC','CompositeLayers','BeginFrame'].includes(e.name))
    events[e.name]=(events[e.name]||0)+1
  }
  return {events,samples:profile.samples.length,top:Object.entries(hits).sort((a,b)=>b[1]-a[1]).slice(0,20)}
 }
};
