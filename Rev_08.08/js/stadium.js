// Площадка WebGL 2. Мир в футах, оси и перспектива совпадают с camera.js.
// У обычного матча есть запасной путь 08.04. Меню и режиссёрские камеры
// используют исходный Canvas 2D с собственными эффектами.
'use strict';
Rink.stadium=(()=>{
 const REV=8;
 const g=Rink,{state:s,view:v,scene,geo:{FT}}=g;
 const request=globalThis.location?.search||'';
 const chosen=request.match(/[?&]scene=(classic|arena|unified|effects)(?:&|$)/)?.[1];
 const levels=['classic','arena','unified','effects'];
 const max=Math.min(3,REV-4);
 let choice=chosen&&levels.indexOf(chosen)<=max?chosen:levels[max];
 let stage=null,current=null,problem='',surface=null;
 const stats={frames:0,builds:0,atlasUploads:0};
 function set(name){
  if(!levels.includes(name)||levels.indexOf(name)>max)return false;
  choice=name;g.main.clearFrameStats?.();v.redraw=true;return true
 }
 function hide(){current=null;if(surface&&surface.style.display!=='none')surface.style.display='none'}
 function fail(err){
  hide();problem=err.message||'scene';v.redraw=true;
  console.warn('Лёд · Canvas 2D',problem)
 }
 function open(f){
  if(choice==='classic'||problem||v.screen!=='play'||s.mode!=='match'||s.aiOnly||s.lesson||s.ruleDrill||
   f.iceShow||f.replay||f.Y<.08||g.main.deviceTest||g.main.comparing&&!g.main.compare?.sceneTest||
   !g.renderer.enabled||g.renderer.id!=='webgl2'||!v.can.parentNode){hide();return null}
  try{
   if(!surface){
    surface=document.createElement('canvas');surface.id='iceWorld';
    surface.style.cssText='pointer-events:none;display:none';surface.setAttribute('aria-hidden','true');
    v.can.parentNode.insertBefore(surface,v.can);
    surface.addEventListener('webglcontextlost',e=>{
     e.preventDefault();stage=null;fail(Error('context-lost'))
    });
    surface.addEventListener('webglcontextrestored',()=>{
     stage=null;problem='';v.redraw=true
    })
   }
   if(surface.width!==v.can.width)surface.width=v.can.width;
   if(surface.height!==v.can.height)surface.height=v.can.height;
   if(!stage)stage=create(surface);
   stage.begin(f,choice);current=stage;
   if(surface.style.display==='none')surface.style.display='block';
   return current
  }catch(err){fail(err);return null}
 }
 function create(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
  if(!gl)throw Error('no-webgl2');
  const U=new Float32Array(16),loop=scene.RINK_LOOP;
  const rgba=new Map();
  function color(hex){
   if(!hex)return [0,0,0,0];
   if(rgba.has(hex))return rgba.get(hex);
   let h=hex.slice(1);if(h.length===3)h=h.split('').map(x=>x+x).join('');
   const rgb=[0,2,4,6].map(i=>i<h.length?parseInt(h.slice(i,i+2),16)/255:1);
   rgba.set(hex,rgb);return rgb
  }
  let f,method,frameCalls=0,check=true;
  // xy центра, поворот, наклон, масштаб и обратное расстояние.
  const header=`#version 300 es
   precision highp float;precision highp int;
   uniform vec4 cam[4];
   vec2 size(){return cam[2].xy;}
   vec3 space(vec3 p){
    vec2 d=p.xy-cam[0].xy;
    float x=dot(d,vec2(cam[0].w,-cam[0].z)),y=dot(d,cam[0].zw);
    return vec3(x,y*cam[1].x-p.z*cam[1].y,y*cam[1].y+p.z*cam[1].x);
   }
   vec4 project(vec3 p){
    vec3 a=space(p);
    float w=1.-a.z*cam[1].w;
    vec2 xy=(a.xy*cam[1].z+cam[2].zw*w)/size();
    return vec4(xy*vec2(2.,-2.)+vec2(-w,w),.2,w);
   }
   vec2 screen(vec2 point){return point*vec2(2.,-2.)/size()+vec2(-1.,1.);}
   vec2 corner(){return vec2(gl_VertexID&1,gl_VertexID>>1);}
  `;
  const frag=`#version 300 es
   precision highp float;precision highp int;
   uniform vec4 cam[4];
   out vec4 paint;
   vec4 pm(vec4 col){return vec4(col.rgb*col.a,col.a);}
  `;
  function program(vert,fs){
   const p=gl.createProgram();
   for(const [type,src] of [[gl.VERTEX_SHADER,header+vert],[gl.FRAGMENT_SHADER,frag+fs]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh)||'shader');
    gl.attachShader(p,sh);gl.deleteShader(sh)
   }
   gl.linkProgram(p);
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'link');
   const loc=Object.create(null);
   for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(p,i).name.replace('[0]','');loc[name]=gl.getUniformLocation(p,name)
   }
   gl.useProgram(p);if(loc.pic)gl.uniform1i(loc.pic,4);
   return {p,loc}
  }
  function geometry(values,layout,instanced=false,dynamic=false){
   const vao=gl.createVertexArray(),buffer=gl.createBuffer();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,dynamic?values*4:new Float32Array(values),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
   const stride=layout.reduce((a,b)=>a+b,0);let offset=0;
   layout.forEach((n,j)=>{
    gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,n,gl.FLOAT,false,stride*4,offset*4);
    if(instanced)gl.vertexAttribDivisor(j,1);offset+=n
   });
   gl.bindVertexArray(null);
   return {vao,buffer,n:dynamic?0:values.length/stride}
  }
  function use(shader,geo){
   gl.useProgram(shader.p);gl.bindVertexArray(geo?.vao||null);
   if(shader.loc.cam)gl.uniform4fv(shader.loc.cam,U);
   return shader.loc
  }
  function quads(n=1){if(n){gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);frameCalls++}}
  function bind(tex){
   gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tex)
  }
  function texture(){
   const t=gl.createTexture();bind(t);
   for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   return t
  }
  function image(t,src,mip=false){
   bind(t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
   if(mip){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
  }
  const sky=program(`out float y;
   void main(){vec2 c=corner();y=c.y;gl_Position=vec4(c*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`,
   `in float y;
   void main(){
    vec3 a=vec3(6,15,29),b=vec3(10,26,46),c=vec3(5,14,28);
    paint=vec4((y<.55?mix(a,b,y/.55):mix(b,c,(y-.55)/.45))/255.,1.);
   }`);
  const rink=program(`layout(location=0) in vec2 point;
   out vec2 uv;
   void main(){
    gl_Position=project(vec3(point,0.));
    uv=vec2(.5+point.x*cam[3].z,point.y/200.);
   }`,`uniform sampler2D pic;in vec2 uv;
   void main(){
    float y=1.-gl_FragCoord.y/cam[3].y;
    bool low=cam[3].w>0.;
    vec3 a=low?vec3(202,221,233):vec3(216,235,246);
    vec3 b=low?vec3(223,234,241):vec3(243,251,255);
    vec3 c=low?vec3(210,226,237):vec3(226,241,250);
    vec3 base=(y<.45?mix(a,b,y/.45):mix(b,c,(y-.45)/.55))/255.;
    vec4 mark=texture(pic,uv,-.5);
    paint=vec4(mark.rgb+base*(1.-mark.a),1.);
   }`);
  const floor=geometry([0,100,...[...loop,loop[0]].flatMap(p=>[p.x,p.y])],[2]);
  const marks=texture(),fans=texture(),logo=texture(),atlas=texture(),outline=texture();
  let stamp='',canvasKey='',fanSource,fanGeo;
  const spectator=program(`
   layout(location=0) in vec4 ends;
   layout(location=1) in vec4 meta;
   layout(location=2) in vec4 row;
   uniform vec4 show;
   uniform vec4 view;
   out vec2 uv;out float opacity;
   vec2 pixel(vec3 p){return cam[2].zw+p.xy*cam[1].z/max(.16,1.-p.z*cam[1].w);}
   void main(){
    float facing=dot(meta.xy,cam[0].zw);
    bool inner=cam[1].w>0.?dot(meta.xy,view.xy-ends.xy)>0.:facing>-.02;
    float z=meta.z*clamp(1.+facing*1.7,0.,1.);
    vec3 a=space(vec3(ends.xy,z)),b=space(vec3(ends.zw,z));
    vec2 p=pixel(a),span=pixel(b)-p;
    float len=length(span);
    if((view.z<.5&&!inner)||(show.x<.5&&meta.w>=6.)||max(a.z,b.z)>view.w||len<1.){
     gl_Position=vec4(3.,3.,0.,1.);uv=vec2(0.);opacity=0.;return;
    }
    float high=cam[1].z*.5*(7.5*cam[1].y+5.25*cam[1].x)*(1./max(.16,1.-a.z*cam[1].w)+1./max(.16,1.-b.z*cam[1].w));
    vec2 c=corner(),xy=p+span*c.x*(1.+.65/len)+vec2(span.y,-span.x)*high*(1.-c.y)/len;
    gl_Position=vec4(screen(xy),0.,1.);
    float team=abs(row.y-show.w);
    float beat=floor(show.y*5.+row.z*.67+meta.w*.42);
    float pose=show.x<.5?0.:show.z==team?3.+mod(beat,3.):show.z<0.?mod(floor(beat/3.),3.):0.;
    float poses=row.w;
    uv=(vec2(row.x,team*poses+pose)+mix(vec2(.0035,.0065),vec2(.9965,.9935),c))/vec2(8.,poses*2.);
    opacity=(1.-meta.w*.043)*clamp(.84+facing*.58,.32,1.);
   }`,`in vec2 uv;in float opacity;uniform sampler2D pic;
   void main(){paint=texture(pic,uv)*opacity;}`);
  const seats=program(`layout(location=0) in vec3 point;layout(location=1) in vec2 normal;
   layout(location=2) in vec3 color;out vec3 rgb;
   void main(){rgb=color;bool face=cam[1].w>0.?dot(normal,(cam[0].xy+cam[0].zw*cam[1].y/cam[1].w)-point.xy)>0.:dot(normal,cam[0].zw)>-.02;
   gl_Position=face?project(point):vec4(3.,3.,0.,1.);}`,`in vec3 rgb;void main(){paint=vec4(rgb,1.);}`);
  const empty=[];
  for(const row of scene.standRings.slice().reverse())row.pts.forEach((a,i)=>{
   const b=row.pts[(i+1)%row.pts.length],tint=color(row.col).slice(0,3);
   for(const j of [0,1,2,1,3,2]){
    const p=j%2?b:a;empty.push(p.x,p.y,row.z-(j<2?2.5:0),a.nx,a.ny,...tint)
   }
  });
  const stands=geometry(empty,[3,2,3]);
  function base(id){
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);
   gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
   use(sky);quads();
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   if(f.Y<.025)return;
   if(id==='off'){
    use(seats,stands);gl.drawArrays(gl.TRIANGLES,0,stands.n);frameCalls++;return
   }
   const a=g.crowd.stadiumData(id);
   if(fanSource!==a.atlas){
    image(fans,a.atlas);fanSource=a.atlas;
    if(fanGeo){gl.deleteBuffer(fanGeo.buffer);gl.deleteVertexArray(fanGeo.vao)}
    fanGeo=geometry(a.layout.flatMap(t=>[t.x,t.y,t.b,t.d,t.nx,t.ny,t.z,t.row,t.variant,+t.away,t.index,a.atlasPoses]),[4,4,4],true)
   }
   const u=use(spectator,fanGeo);bind(fans);
   gl.uniform4f(u.show,+a.moving,a.time,a.team,a.host);
   gl.uniform4f(u.view,f.camX,f.camY,+(f.wide||f.Y>.8),f.D_clip);
   quads(fanGeo.n)
  }
  const wall=program(`
   layout(location=0) in vec3 point;layout(location=1) in vec4 meta;
   layout(location=2) in float band;
   out vec2 coord;flat out vec4 panel;
   void main(){
    gl_Position=project(point);coord=vec2(meta.x,point.z);
    panel=vec4(meta.yzw,band);
   }`,`in vec2 coord;flat in vec4 panel;
   uniform float farSide;uniform sampler2D pic;
   void main(){
    float u=coord.x,z=coord.y;
    float edge=min(u,1.-u)/max(.000001,fwidth(u)),dy=max(.00001,fwidth(z));
    bool farWall=farSide>.5;
    vec3 stripe=panel.z<100.?vec3(27,110,194):vec3(217,56,67);
    vec4 col;
    if(z>3.5){
     col=farWall?vec4(.745,.878,.965,.16):vec4(.784,.91,.98,.065);
     if(edge<.68||panel.x-z<1.1*dy)col=farWall?vec4(.81,.914,.99,.59):vec4(.77,.89,1.,.28);
    }else if(!farWall){
     col=(3.5-z)<1.2*dy?vec4(.85,.23,.27,.68):vec4(.055,.125,.204,.34);
    }else{
     vec3 tone=z<.65?vec3(244,191,68)*panel.y:z>3.25?stripe:vec3(238,244,249)*panel.y;
     if(panel.w>.5&&z>1.15&&z<2.75){
      tone=mix(tone,stripe,.85);
      if(fwidth(u)<.045){
       float t=dFdx(u)<0.?1.-u:u;
       float logo=texture(pic,vec2(t,(2.75-z)/1.6)).a;
       tone=mix(tone,vec3(255.),logo*.9);
      }
     }
     if(edge<.4)tone*=.88;
     col=vec4(tone/255.,1.);
    }
    paint=pm(col);
   }`);
  const vertices=[],segments=new Map(),seq=new Uint16Array(loop.length*6);
  loop.forEach((a,i)=>{
   segments.set(a,i);
   const b=loop[(i+1)%loop.length],y=(a.y+b.y)*.5,top=y<75||y>125?11.5:8.5;
   const shade=.84+.16*g.clamp(-a.nx*.35-a.ny*.45+.5,0,1);
   const ad=+(Math.abs(a.x)>42.1&&y>32&&y<168&&Math.floor(y/14)%2===0);
   for(const j of [0,1,2,3]){
    const p=j%2?b:a;vertices.push(p.x,p.y,j>1?top:0,j%2,top,shade,y,ad)
   }
  });
  const boards=geometry(vertices,[3,4,1]);
  const wallIndices=gl.createBuffer();gl.bindVertexArray(boards.vao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,wallIndices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,seq.byteLength,gl.DYNAMIC_DRAW);gl.bindVertexArray(null);
  function order(queue){
   let count=0;
   for(const item of queue)if(item.kind==='board'){
    const n=segments.get(item.a)*4;item.wallIndex=count;
    seq[count++]=n;seq[count++]=n+1;seq[count++]=n+2;
    seq[count++]=n+2;seq[count++]=n+1;seq[count++]=n+3
   }
   gl.bindVertexArray(boards.vao);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,wallIndices);
   gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,seq,0,count)
  }
  function board(q,j){
   const a=q[j];let i=j+1;
   while(i<q.length&&q[i].kind==='board'&&q[i].far===a.far)i++;
   const u=use(wall,boards);bind(logo);gl.uniform1f(u.farSide,+a.far);
   gl.drawElements(gl.TRIANGLES,(i-j)*6,gl.UNSIGNED_SHORT,2*a.wallIndex);frameCalls++;
   return i-1
  }
  const lines=program(`
   layout(location=0) in vec3 a;layout(location=1) in vec3 b;
   layout(location=2) in vec4 rgba;layout(location=3) in float thick;
   out vec4 tint;out float border;
   void main(){
    vec4 p=project(a),q=project(b);
    if(min(p.w,q.w)<.2){gl_Position=vec4(3.,3.,0.,1.);tint=vec4(0.);border=0.;return;}
    vec2 dir=(q.xy/q.w-p.xy/p.w)*size();
    vec2 norm=vec2(-dir.y,dir.x)/max(.0001,length(dir));
    vec2 c=corner();float w=thick<0.?-thick:max(1.,thick*cam[1].z/p.w);
    float side=c.y*2.-1.;border=side;
    gl_Position=vec4(mix(p.xy/p.w,q.xy/q.w,c.x)+norm*side*w/size(),0.,1.);
    tint=rgba;
   }`,`in vec4 tint;in float border;
   void main(){paint=pm(tint);}`);
  function wireSet(t,part){
   const sy=g.dir(t),y=g.own(t)/FT,d=g.geo.netDepth/FT,a=g.N/FT,h=g.flight.barZ/FT;
   const list=[];
   function line(x,b,z,x1,e,z1,col,w,alpha=1){
    const rgb=color(col);list.push(x,y+sy*b,z,x1,y+sy*e,z1,rgb[0],rgb[1],rgb[2],alpha,w)
   }
   if(part==='back'){
    for(let i=-8;i<=8;i++){
     const x=i/8;
     line(x*2.7,-d,0,x*2.8,-1.75,h-.3,'#627e92',.04,.65);
     line(x*2.8,-1.75,h-.3,x*a,0,h,'#7c96ab',.038,.7)
    }
    for(let i=0;i<=10;i++){
     const u=i*.1,r=2.7+.1*u,yy=-d+1.5*u,z=u*(h-.3);
     line(-r,yy,z,r,yy,z,'#56758f',.042,.58)
    }
    line(-2.7,-d,0,2.7,-d,0,'#a82f42',.15);line(-2.8,-1.75,h-.3,2.8,-1.75,h-.3,'#f8f8ff',.12)
   }else{
    const j=part.endsWith('L')?-1:1;
    if(part.startsWith('side')){
     for(let i=0;i<=10;i++){
      const u=i*.1;line(j*(2.7+.1*u),-d+u*1.5,u*(h-.3),j*a,0,u*h,'#738ba3',.045,.7)
     }
     line(j*a,0,0,j*2.7,-d,0,'#b33a48',.16);line(j*a,0,h,j*2.8,-1.75,h-.3,'#cf3446',.135)
    }else{
     for(const [w,col] of [[1/6,'#951428'],[.105,'#ed3845']]){
      line(j*a,0,0,j*a,0,h,col,w);line(j*a,0,h,0,0,h,col,w)
     }
    }
   }
   return geometry(list,[3,3,4,1],true)
  }
  const nets=new Map();
  function net(t,half){
   const y=g.own(t)/FT,p=scene.project(0,y,2);
   if(p.clipped||p.sx< -12*f.k*p.sp||p.sx>f.W+12*f.k*p.sp||p.sy< -12*f.k*p.sp||p.sy>f.H+12*f.k*p.sp)return;
   function part(name){
    const key=y+'/'+name;
    if(!nets.has(key))nets.set(key,wireSet(t,name));
    const a=nets.get(key);use(lines,a);quads(a.n)
   }
   const far=half==='far';
   if(f.sideCam){
    const j=far?'L':'R';if(far)part('back');part('side'+j);part('post'+j)
   }else if(far!==(f.cosY<0?t===1:t===0)){
    part('back');part('sideL');part('sideR')
   }else{part('postL');part('postR')}
  }
  const iceMarks=geometry(540*11,[3,3,4,1],true,true),history=new Float32Array(540*11);
  function scratches(){
   if(method==='effects')return iceFX().marks();
   if(g.quality.economy||scene.finish==='clean'||scene.finish==='scratches'||!s.marks.length)return;
   let i=0;
   for(const m of s.marks){
    history[i++]=m.x/FT;history[i++]=m.y/FT;history[i++]=0;
    history[i++]=(m.x-m.vx)/FT;history[i++]=(m.y-m.vy)/FT;history[i++]=0;
    history[i++]=38/255;history[i++]=70/255;history[i++]=103/255;
    const alpha=m.life*(m.cut?.069:.035);
    history[i++]=scene.finish==='fast'?Math.round(alpha*64)/64:alpha;
    history[i++]=m.cut?-2:-1
   }
   stats.tracks=i/11;stats.added=i/11;stats.trackBytes=i*4;
   use(lines,iceMarks);gl.bindBuffer(gl.ARRAY_BUFFER,iceMarks.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,history,0,i);quads(i/11)
  }
  const piece=program(`uniform vec4 box;uniform vec4 imageBox;out vec2 uv;
   void main(){vec2 c=corner();uv=imageBox.xy+imageBox.zw*c;gl_Position=vec4(screen(box.xy+box.zw*c),0.,1.);}`,
   `uniform sampler2D pic;uniform float opacity;in vec2 uv;
    void main(){paint=texture(pic,uv)*opacity;}`);
  let atlasWidth=0,atlasHeight=0;
  let sharedWidth=0,sharedHeight=0;
  function resizeModels(w,h){sharedWidth=w;sharedHeight=h}
  function upload(src){
   atlasWidth=src.width;atlasHeight=src.height;image(atlas,src);stats.atlasUploads++
  }
  function model(t,pt,zoom,alpha){
   const u=use(piece),shared=method!=='arena';bind(shared?outline:atlas);
   const scale=zoom/t.scale;
   gl.uniform4f(u.box,pt.sx-76*zoom+t.left*scale,pt.sy-91*zoom+t.top*scale,t.w*scale,t.h*scale);
   if(shared)gl.uniform4f(u.imageBox,t.x/sharedWidth,(t.y+t.h)/sharedHeight,t.w/sharedWidth,-t.h/sharedHeight);
   else gl.uniform4f(u.imageBox,t.x/atlasWidth,t.sy/atlasHeight,t.w/atlasWidth,t.h/atlasHeight);
   gl.uniform1f(u.opacity,alpha??1);quads()
  }
  const disc=program(`uniform vec4 box;uniform float pad;out vec2 dist;
   void main(){dist=(corner()*2.-1.)*(box.zw+pad);gl_Position=vec4(screen(box.xy+dist),0.,1.);}`,
   `uniform vec4 box;uniform float thickness;uniform vec4 ink;uniform vec4 fillColor;in vec2 dist;
    void main(){
     float d=(length(dist/box.zw)-1.)*min(box.z,box.w),aa=max(.35,fwidth(d)*.5);
     float mask=1.-smoothstep(-aa,aa,d),stroke=thickness>0.?1.-smoothstep(-aa,aa,abs(d)-thickness*.5):0.;
     paint=pm(ink)*stroke+pm(fillColor)*mask*(1.-ink.a*stroke);
    }`);
  function oval(x,y,rx,ry,ink,width,fill,alpha=1){
   if(rx<.01||ry<.01)return;
   const u=use(disc),a=color(ink),b=color(fill);
   gl.uniform4f(u.box,x,y,rx,ry);gl.uniform1f(u.pad,2+width);gl.uniform1f(u.thickness,ink?width:0);
   gl.uniform4f(u.ink,a[0],a[1],a[2],a[3]*alpha);gl.uniform4f(u.fillColor,b[0],b[1],b[2],b[3]*alpha);
   quads()
  }
  function ring(x,y,r,ink,width,fill,alpha){
   const p=scene.project(x,y);if(p.clipped)return;
   const rx=r*f.k*p.sp;oval(p.sx,p.sy,rx,rx*f.Y,ink,width,fill,alpha)
  }
  const puckGeo=[];
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
   const pos=(x,z)=>[Math.cos(x)*g.geo.puckR/FT,Math.sin(x)*g.geo.puckR/FT,z*g.geo.puckH/FT];
   for(const p of [pos(a,0),pos(b,0),pos(a,1),pos(b,0),pos(b,1),pos(a,1)])puckGeo.push(...p,0)
  }
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
   for(const p of [[0,0],[Math.cos(a),Math.sin(a)],[Math.cos(b),Math.sin(b)]])puckGeo.push(p[0]*g.geo.puckR/FT,p[1]*g.geo.puckR/FT,g.geo.puckH/FT,1)
  }
  const puckMesh=geometry(puckGeo,[3,1]),rubber=program(`layout(location=0) in vec3 local;layout(location=1) in float cap;
    uniform vec3 at;out float top;
    void main(){top=cap;gl_Position=project(local+at);}`,
    `in float top;void main(){paint=vec4(mix(vec3(8,17,29),vec3(23,35,53),top)/255.,1.);}`);
  function puck(pk){
   if(pk.z>.02){
    ring(pk.x,pk.y,.22,null,0,'#06142661');
    if(method==='effects'&&!pk.inHand)iceFX().height(pk)
   }
   const u=use(rubber,puckMesh);gl.uniform3f(u.at,pk.x,pk.y,pk.z);
   gl.drawArrays(gl.TRIANGLES,0,puckMesh.n);frameCalls++
  }
  let effects;
  function iceFX(){
   if(!effects){
    effects=g.createIceFX({gl,program,geometry,use,quads,lines,ring,oval,stats,optics:()=>f});
    check=true
   }
   return effects
  }
  const scale=Math.min(12,Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE)/200));
  function ice(){
   const lang=g.i18n.language==='ru'?'ru':'en';
   const key=lang+'/'+f.sideCam+'/'+g.quality.economy+'/'+scene.arenaMode+'/'+(scene.finish==='clean'||scene.finish==='tracks');
   if(stamp!==key){
    const src=scene.bakeLines(scale);image(marks,src,true);stamp=key;stats.builds++;check=true
   }
   use(rink,floor);bind(marks);gl.drawArrays(gl.TRIANGLE_FAN,0,floor.n);frameCalls++;
   for(let t=0;t<2;t++)ring(0,g.own(t)/FT-g.dir(t)*1.6,3.15,null,0,'#12396032');
   scratches()
  }
  function begin(optics,pass){
   f=optics;method=pass;frameCalls=0;
   stats.tracks=stats.added=stats.trackBytes=stats.dust=0;
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.BLEND);
   U.set([f.worldX,f.worldY,f.sinY,f.cosY,f.Y,f.Z,f.k,f.invD,f.W,f.H,f.cx,f.cy,canvas.width,canvas.height,scale/Math.ceil(85*scale),+g.quality.economy]);
   const key=g.i18n.t('ЛЁД');
   if(canvasKey!==key){
    const ad=document.createElement('canvas');ad.width=192;ad.height=64;
    const a=ad.getContext('2d');a.fillStyle='white';a.font='900 48px system-ui';a.textAlign='center';a.textBaseline='middle';
    a.fillText(key,96,32);image(logo,ad,true);canvasKey=key
   }
  }
  function end(){
   gl.bindVertexArray(null);gl.disable(gl.BLEND);
   if(check){const error=gl.getError();if(error)throw Error('arena GL '+error);check=false}
   stats.frames++;stats.calls=frameCalls;stats.mode=method;stats.buffer=[canvas.width,canvas.height]
  }
  return {gl,outline,resizeModels,begin,base,ice,board,net,order,upload,model,puck,ring,end,get method(){return method},
   get effects(){return method==='effects'},marker:pk=>iceFX().marker(pk),trail:(p,disc)=>iceFX().trail(p,disc),snow:()=>iceFX().snow()}
 }
 return {get active(){return current},get error(){return problem},get mode(){return choice},
  get label(){return problem?'GL → 2D':choice==='classic'?'2D':'GL · '+choice},
  open,fail,set,stats}
})();
