'use strict';
// Сравнение моделей на тех же тактах. Node + @napi-rs/canvas. Частоту экрана не измеряет.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{createCanvas,Path2D}=require('@napi-rs/canvas');
const replay=require('./replay-page.cjs'),source=require('./episodes.json');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8').replaceAll('\r\n','\n');
const sum=value=>createHash('sha256').update(value).digest('hex');
const digest=value=>sum(JSON.stringify(value));
const base=read('Led_Rev_05.06a.html'),sources=Array.from(base.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g),m=>m[1]);
const mesh=sources.find(s=>s.includes('Rink.mesh=(()=>'));
const players=sources.find(s=>s.includes('Rink.players=(()=>'));
assert.ok(mesh&&players);
const scripts=file=>Array.from(read(file).matchAll(/<script>\n([\s\S]*?)\n<\/script>/g),m=>m[1]);
const built=scripts('Led_Rev_05.06b.html');
// Для исторического теста 05.06b обе пары берём из зафиксированных сборок.
const variants={base:[mesh,players],candidate:[built.find(s=>s.includes('Rink.mesh=(()=>')),built.find(s=>s.includes('Rink.players=(()=>'))]};
assert.equal(built.length,sources.length);
const profiles={pc:[1920,1080,1,false],mobile:[390,844,2,true],p60:[375,690,2,true]};
function setup(profile,variant,mode,bundle,environment={}){
 const [w,h,dpr,mobile]=profiles[profile],pixels=createHash('sha256');
 const shapes=Object.fromEntries(Array.from(read('index.html').matchAll(/<path id="(letters|dots)"[^>]* d="([^"]+)"/g),m=>[m[1],m[2]]));
 const nodes=new Map(),storage=new Map(),canvas=createCanvas(1,1);
 const element=()=>({hidden:false,style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){}},
  getContext:()=>({}),getAttribute:()=>'',setAttribute(){},addEventListener(){},setPointerCapture(){},
  querySelector:()=>null,querySelectorAll:()=>[],lastChild:{append(){},remove(){}}});
 function el(id){
  if(!nodes.has(id)){
   const node=element();
   if(shapes[id])node.getAttribute=name=>name==='d'?shapes[id]:'';
   nodes.set(id,node)
  }
  return nodes.get(id)
 }
 nodes.set('rink',Object.assign(canvas,element(),{getContext:canvas.getContext.bind(canvas)}));
 const counts={models:0,goalies:0,forms:0,triangles:0,area:0,tested:0,inside:0,writes:0,contour:0,cleared:0,compared:0};
 let meshCanvas,active,buffer;
 function create(tag){
  if(tag!=='canvas')return element();
  const c=createCanvas(1,1);
  if(!meshCanvas){
   meshCanvas=c;
   const ctx=c.getContext('2d'),put=ctx.putImageData.bind(ctx);
   if(mode==='math'||mode==='count'||mode==='pair')ctx.putImageData=()=>{};
   if(mode==='pixels')ctx.putImageData=(image,...args)=>{
    const data=Buffer.from(image.data.buffer);
    if(active===0)buffer={data,args};
    else{
     assert.ok(buffer,'Лишний вывод второй модели');
     assert.deepEqual(args,buffer.args);
     assert.ok(data.equals(buffer.data),'Различаются пиксели модели');
     counts.compared++;
     buffer=null
    }
   };
   if(mode==='verify')ctx.putImageData=(image,...args)=>{
    pixels.update(JSON.stringify(args));
    pixels.update(image.data);
    put(image,...args)
   }
  }
  return c
 }
 const ctx=canvas.getContext('2d');
 if(['math','count','pair','pixels'].includes(mode))ctx.drawImage=()=>{};
 const doc={getElementById:el,body:el('body'),addEventListener(){},hasFocus:()=>true,
  querySelector:q=>q==='.revision'?{textContent:'lab'}:null,createElement:create};
 const win={addEventListener(){},requestAnimationFrame:()=>1};
 const args={innerWidth:w,innerHeight:h,devicePixelRatio:dpr,window:win,Path2D,document:doc,
  matchMedia:q=>({matches:mobile&&q.includes('coarse')}),navigator:{getGamepads:()=>[]},
  localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},counts,...environment};
 let [geometry,models]=variants[variant];
 if(mode==='count'){
  geometry=geometry.replace('const axis=sub(b,a),len=','counts.forms++;const axis=sub(b,a),len=')
   .replace('const x=a[0],y=a[1],u=', 'counts.triangles++;const x=a[0],y=a[1],u=')
   .replace('left=min(lx,left);','counts.area+=(rx-lx+1)*(by-ty+1);left=min(lx,left);')
   .replace('if(sa<-.0002','counts.tested++;if(sa<-.0002')
   .replace(/const z=(?:a\[2\]|za)\+sa\*dz/,'counts.inside++;$&')
   .replace(/(?:depth|db)\[index\]=z;/,'counts.writes++;$&')
   .replace('const w=hi-lo+1,h=b-t+1;','const w=hi-lo+1,h=b-t+1;counts.contour+=w*h;')
   .replace('depth.fill(-1000)','counts.cleared+=W*H;depth.fill(-1000)')
   .replace('pixel.fill(0,start,end)','counts.cleared+=end-start;pixel.fill(0,start,end)')
 }
 const body=(bundle?bundle:mode==='verify'&&variant==='candidate'?built:
  sources.map(s=>s===mesh?geometry:s===players?models:s)).join('\n;\n');
 const run=Function(...Object.keys(args),"'use strict';const Math=Object.create(globalThis.Math),addEventListener=window.addEventListener;"+
   "function requestAnimationFrame(f){return window.requestAnimationFrame(f)};("+replay.install+")("+source.seed+");\n"+
   body+"\n;return {g:Rink,play:("+replay.play+")}");
 const {g,play}=run(...Object.values(args));
 function extra(name){
  meshCanvas=null;
  const [mesh,players]=variants[name];
  const local=Object.create(g);
  Function('Rink','document',mesh+'\n;'+players)(local,doc);
  return local
 }
 return {g,play,ctx,win,doc,canvas,mobile,counts,pixels,extra,mark:i=>{active=i},pending:()=>buffer}
}
async function trial({variant='base',profile='pc',n=5,side=false,mode='math',scene='crease',stride=18,repeat=1,names=['base','candidate']}={}){
 const {g,play,ctx,canvas,mobile,counts,pixels,extra,mark,pending}=setup(profile,variant,mode);
 const pair=['pixels','pair','canvas'].includes(mode),methods=pair?names.map(name=>extra(name).players.draw):[];
 const tape=structuredClone(source),spec=tape.scenes[scene],pictures=new Set(spec.pictures);
 if(profile==='p60')Object.assign(tape.settings,{rulesetId:'nhl',clubs:['brook','wolves']});
 const s=g.state,render=g.camera.render,draw=g.players.draw,hud=g.ui.showHUD;
 const rows=[],frames=[];
 let total=0,prev=-1,ready=false,order=0,ms;
 g.players.draw=m=>{
  counts.models++;if(m.keeper)counts.goalies++;
  if(mode==='pixels'){
   mark(0);methods[0](m);mark(1);methods[1](m);assert.ok(!pending());return
  }
  if(mode==='pair'){
   const first=order++%methods.length;
   for(let j=0;j<methods.length;j++){
    const idx=(j+first)%methods.length;
    const a=performance.now();methods[idx](m);ms[idx]+=performance.now()-a
   }
   return
  }
  const start=performance.now();draw(m);total+=performance.now()-start
 };
 g.ui.showHUD=()=>{
  hud();
  if(!s.rules||s.aiOnly||s.tick===prev)return;
  if(!ready){
   ready=true;
   if(profile==='p60'){
    assert.ok(side);Object.assign(g.profiles.current(),{mode:-1,zoom:150,tilt:30,persp:62,diag:16});
    g.camera.updateCam(1)
   }
  }
  prev=s.tick;
  if(mode==='clock')return;
  if(!pictures.has(prev)&&(prev<1||prev%stride))return;
  for(let i=0;i<repeat;i++){
   const before=counts.models;
   total=0;ms=methods.map(()=>0);
   const start=performance.now();
   if(mode==='canvas'){
    const first=order++%methods.length;
    for(let j=0;j<methods.length;j++){
     const idx=(j+first)%methods.length;
     g.players.draw=m=>{if(!j)counts.models++;methods[idx](m)};
     const t=performance.now();
     render();
     ctx.getImageData(0,0,1,1);
     ms[idx]=performance.now()-t
    }
   }else if(pair||mode==='math'||mode==='count'){
    for(const m of [...s.men,...s.keepers])g.actors.draw(m)
   }else render();
   const wall=performance.now()-start;
   rows.push(pair?[prev,counts.models-before,...ms]:[prev,total,wall,counts.models-before]);
   if(mode==='verify'){
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    frames.push([prev,sum(data)]);
    if(process.env.LED_SHOTS&&pictures.has(prev))fs.writeFileSync(path.join(process.env.LED_SHOTS,[profile,n,side?'side':'end',scene,prev,variant].join('-')+'.png'),canvas.toBuffer('image/png'))
   }
  }
 };
 const result=JSON.parse(await play({mode:'check',hz:90,tape,scene,mobile,side,n}));
 assert.equal(result.final.tick,spec.ticks);
 if(n===5)assert.ok(result.accepted.every(a=>a.ok));
 const hash=digest([result.states,result.events,result.final]);
 const pixelsHash=pixels.digest('hex');
 if(mode!=='clock')assert.ok(rows.length&&counts.models);
 if(mode==='pixels')assert.ok(counts.compared>0);
 if(mode==='verify'){
  assert.notEqual(pixelsHash,sum(''));
  assert.ok(spec.pictures.every(t=>frames.some(f=>f[0]===t)));
 }
 return {profile,n,side,variant,mode,scene,hash,pixelsHash,counts,rows,frames}
}
module.exports={setup,trial,variants,source,scripts};
if(require.main===module){
 trial({mode:process.argv[2]||'count',variant:process.argv[3]||'base'}).then(x=>{
  console.log(x.counts,x.rows.length,x.hash,x.pixelsHash,x.rows.slice(-4))
 }).catch(e=>{console.error(e);process.exitCode=1})
}
