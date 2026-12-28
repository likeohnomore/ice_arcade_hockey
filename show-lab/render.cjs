'use strict';
// node show-lab/render.cjs · Chrome, Playwright, FFmpeg с libx264
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),{once}=require('node:events');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const p=await browser.newPage();
  await p.route('http://rink.local/**',route=>{
   const name=new URL(route.request().url()).pathname.slice(1);
   if(!['index.html','teams.js','dance.js','player.js','lab.css','cheerArena.webp','cheerHeads.webp'].includes(name))return route.abort();
   return route.fulfill({path:path.join(__dirname,name)})
  });
  await p.goto('http://rink.local/index.html?render');
  await p.evaluate(async()=>{
   await window.ready;
   const cv=document.createElement('canvas');cv.width=1280;cv.height=720;
   const kit=Rink.kits.get({id:'bears'});
   window.renderFrame=t=>{Dance.paint(cv,t,kit);return cv.toDataURL('image/jpeg',.965).split(',')[1]}
  });
  const fps=30,n=await p.evaluate(fps=>Math.round(Dance.duration*fps),fps);
  const target=path.resolve(__dirname,'intermission.mp4');
  const enc=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',String(fps),'-i','pipe:0','-an','-vcodec','libx264','-preset','slow','-crf','23','-maxrate','2200k','-bufsize','2700k','-pix_fmt','yuv420p','-movflags','+faststart',target],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const done=once(enc,'close');
  for(let i=0;i<n;i++){
   const file=await p.evaluate(t=>renderFrame(t),i/fps);
   if(!enc.stdin.write(Buffer.from(file,'base64')))await once(enc.stdin,'drain');
   if(i%48===0)console.log(i,n)
  }
  enc.stdin.end();const [status]=await done;
  if(status)throw Error('ffmpeg '+status);
  console.log(target,require('node:fs').statSync(target).size,'bytes')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
