// Bake four example poses from the actual game into Blender-readable GLB.
// Clip-free local coordinates, no external assets, no change to the live renderer.
'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'models');
const read=f=>fs.readFileSync(path.join(root,'js',f+'.js'),'utf8');
function write(name,mesh){
 const vertices=[],colors=[],normals=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 function linear(byte){const x=byte/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}
 for(const [a,b,c,rgb] of mesh){
  const u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);
  const n=u.map((_,j)=>u[(j+1)%3]*v[(j+2)%3]-u[(j+2)%3]*v[(j+1)%3]);
  const len=Math.hypot(...n);if(len<1e-10)continue;
  for(const p of [a,b,c]){
   for(let j=0;j<3;j++){
    if(!Number.isFinite(p[j]))throw Error('Non-finite point');
    const x=Math.fround(p[j]);vertices.push(x);min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x);
    normals.push(n[j]/len)
   }
   for(const shift of [16,8,0])colors.push(linear((rgb>>shift)&255))
  }
 }
 const count=vertices.length/3,bytes=vertices.length*4;
 const spec={asset:{version:'2.0',generator:'OhNoMore / Лёд 08.01'},scene:0,scenes:[{nodes:[0]}],
 nodes:[{mesh:0,name}],meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},material:0}]}],
 materials:[{name:'Kit',doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:0.85}}],
 buffers:[{byteLength:bytes*3}],bufferViews:[0,1,2].map(i=>({buffer:0,byteOffset:i*bytes,byteLength:bytes,target:34962})),
 accessors:[0,1,2].map(i=>({bufferView:i,componentType:5126,count,type:'VEC3',...i?{}:{min,max}}))};
 const json=Buffer.from(JSON.stringify(spec)),size=(json.length+3)&~3;
 const b=Buffer.alloc(28+size+bytes*3,32);
 b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(size,12);b.write('JSON',16);json.copy(b,20);
 b.writeUInt32LE(3*bytes,20+size);b.writeUInt32LE(0x004e4942,24+size);
 for(const [i,list] of [vertices,normals,colors].entries())Buffer.from(new Float32Array(list).buffer).copy(b,28+size+i*bytes);
 fs.writeFileSync(path.join(dir,name+'.glb'),b);console.log(name,count/3,'triangles',b.length,'bytes');
}
(async()=>{
 fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--mute-audio']});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},locale:'ru-RU',offline:true});
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=801;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
  await p.goto(pathToFileURL(path.join(root,'index.html')).href);
  const assets=await p.evaluate(({players,show})=>{
   const g=Rink,s=g.state,v=g.view;v.muted=true;g.quality.set('120');g.profiles.preset(3);
   g.ui.startGame('match',false,5,null,{clubs:['bears','wolves'],periods:3,length:2,rulesetId:'standard'});
   for(let i=0;i<320;i++)g.match.tick();g.camera.updateCam(1);
   const ref=g.referee.onIce(v.optics,s),club=s.uniform.sets[0],cast=g.iceShow;
   cast.uniform=club;cast.palette=[club.trim,0xffcf53,0xfffae7,club.trim,club.paper,0xf5a534,0xffdf77,club.main];
   const performers=cast.set(16,false).men;
   const models={skater:s.men.find(m=>m.t===0),goalie:s.keepers.find(m=>m.t===0),referee:ref,performer:performers[2]};
   const meshes={};let list,scale,yaw,flatOnly;
   function pos([x,y,z]){
    return [(Math.cos(yaw)*x-Math.sin(yaw)*y)*scale,z*scale,-(Math.sin(yaw)*x+Math.cos(yaw)*y)*scale]
   }
   function flat(a,b,c,d,ink){list.push([pos(a),pos(b),pos(c),ink],[pos(a),pos(c),pos(d),ink])}
   function form(a,k,len,u,w,rows,n){
    if(flatOnly)return true;
    const rings=rows.map(([t,rx,ry,,seam])=>Array.from({length:n},(_,i)=>{
     const h=i*2*Math.PI/n;
     return pos(a.map((x,j)=>x+u[j]*rx*Math.cos(h)+w[j]*ry*Math.sin(h)+k[j]*(len*t+(seam?.[i]||0))))
    }));
    for(let j=1;j<rings.length;j++){
     const x=rings[j-1],y=rings[j],row=rows[j-1];
     for(let i=0;i<n;i++){
      const l=(i+1)%n,col=row[5]?.[i]??row[3];
      list.push([x[i],y[i],x[l],col],[x[l],y[i],y[l],col])
     }
    }
    const last=rings.at(-1);
    for(let i=2;i<n;i++){
     list.push([rings[0][0],rings[0][i-1],rings[0][i],rows[0][3]],[last[0],last[i],last[i-1],rows.at(-2)[3]])
    }
    return true
   }
   // The view-dependent front and back decals both belong on a turntable model.
   g.renderer={collecting:true,rig:{form},stats:{}};
   g.mesh.flat=flat;
   Function('Rink',players)(g);Function('Rink',show)(g);
   for(const [name,m] of Object.entries(models)){
    list=meshes[name]=[];scale=(m.keeper?1.91/69:1.85/68);
    const heading=m.keeper?m.body??g.dir(m.t)*Math.PI/2:m.face;
    yaw=-Math.PI/2-heading;
    const painter=name==='performer'?cast:g.players;
    for(const back of [false,true]){
     if(back&&name==='performer')break;
     flatOnly=back;
     Object.assign(v.optics,{Y:0,Z:1,cosY:Math.sin(heading)*(back?-1:1),sinY:Math.cos(heading)*(back?-1:1)});
     painter.draw(m,m,null,3)
    }
   }
   return meshes
  },{players:read('players'),show:read('ice-figures')});
  for(const [name,mesh] of Object.entries(assets))write(name,mesh)
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
