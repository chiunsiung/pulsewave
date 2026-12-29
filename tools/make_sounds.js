// Synthesizes simple royalty-free placeholder loops: node tools/make_sounds.js
const fs=require('fs'),path=require('path'),R=22050,SEC=60,out=path.join(__dirname,'../public/audio');
fs.mkdirSync(out,{recursive:true});
const hz=n=>440*2**((n-69)/12),sin=(f,t)=>Math.sin(2*Math.PI*f*t);
function save(name,fn){
  const n=R*SEC,b=Buffer.alloc(44+n*2);
  b.write('RIFF');b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(R,24);b.writeUInt32LE(R*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  for(let i=0;i<n;i++){const t=i/R,fade=Math.min(1,t/2,(SEC-t)/2);b.writeInt16LE(Math.max(-1,Math.min(1,fn(t)*fade))*32000|0,44+i*2)}
  fs.writeFileSync(path.join(out,name+'.wav'),b);
}
const chords=[[62,65,69,72],[67,71,74,77],[60,64,67,71],[57,61,64,67]];
save('jazz',t=>{const c=chords[(t/2|0)%4],beat=t%.5,walk=c[(t*2|0)%4]-24;
  return c.reduce((s,n)=>s+sin(hz(n),t),0)*.07*Math.exp(-(t%1)*2)+sin(hz(walk),t)*.3*Math.exp(-beat*5)});
save('meditation',t=>(sin(136.1,t)+sin(136.6,t)+.5*sin(204.2,t))*.15*(.7+.3*sin(.08,t)));
save('relax',t=>[60,67,71,76].reduce((s,n,i)=>s+sin(hz(n),t)*(.6+.4*sin(.05*(i+1),t)),0)*.09);
let low=0;save('rain',()=>{const w=Math.random()*2-1;low+=.15*(w-low);return low*.5+(Math.random()<.001?w*.4:0)});
