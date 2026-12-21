// Растровые версии фирменного знака. Для повторной генерации требуется @napi-rs/canvas.
const {createCanvas,loadImage}=require('@napi-rs/canvas'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..');
(async()=>{
 const svg=fs.readFileSync(path.join(root,'Led_Logo.svg'),'utf8');
 const paths=Object.fromEntries([...svg.matchAll(/<path id="(\w+)" ([^>]+)\/>/g)].map(([,id,d])=>[id,d]));
 const flat=svg.replace(/<use href="#(\w+)"/g,(_,id)=>'<path '+paths[id])
   .replace('width="362" height="172"','width="1448" height="688"');
 const logo=await loadImage(Buffer.from(flat));
 fs.mkdirSync(path.join(root,'icons'),{recursive:true});
 for(const [name,size,scale]of [['ice-192',192,.89],['ice-512',512,.89],['ice-maskable',512,.712],['apple-touch-icon',180,.85]]){
  const c=createCanvas(size,size),g=c.getContext('2d');
  g.scale(size/512,size/512);
  const bg=g.createLinearGradient(64,0,350,512);
  bg.addColorStop(0,'#1b5286');bg.addColorStop(.52,'#0b2b50');bg.addColorStop(1,'#04132b');
  g.fillStyle=bg;g.fillRect(0,0,512,512);
  g.lineWidth=7;g.strokeStyle='#5396c535';
  g.beginPath();g.arc(256,256,191,0,2*Math.PI);g.stroke();
  g.fillStyle='#4599ca30';g.fillRect(0,251,512,10);
  g.save();g.translate(256,256);g.rotate(-.083);
  const w=512*scale,h=w*logo.height/logo.width;
  g.drawImage(logo,-w/2,-h/2,w,h);
  g.restore();
  fs.writeFileSync(path.join(root,'icons',name+'.png'),c.toBuffer('image/png'))
 }
})();
