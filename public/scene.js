// Background for the playing song: public/video/<mood>.mp4 if present, else an animation.
window.createScene=function(){
  const el=document.getElementById('scene'),v=el.querySelector('video'),c=el.querySelector('canvas'),g=c.getContext('2d');
  let mood='',raf=0,playing=false,t=0;
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dots=Array.from({length:140},()=>[Math.random(),Math.random(),Math.random()]);
  v.onloadeddata=()=>{v.hidden=false;if(playing&&!still&&!el.hidden)v.play().catch(()=>{})};
  v.onerror=()=>{v.hidden=true};
  function draw(){
    const w=c.width=c.clientWidth,h=c.height=c.clientHeight,rain=mood==='rain';
    if(playing&&!still)t+=.004;
    g.fillStyle=g.strokeStyle='#7FFFD4';
    for(const [x,y,s] of dots){
      g.globalAlpha=.1+s*.3;
      if(rain){const Y=(y+t*(2+s*3))%1*h;g.beginPath();g.moveTo(x*w,Y);g.lineTo(x*w-4,Y+10+s*18);g.stroke()}
      else{const Y=((y-t*s*.3)%1+1)%1*h;g.beginPath();g.arc((x+Math.sin(t+y*9)*.05)*w,Y,1+s*(mood==='meditation'?14:5),0,7);g.fill()}
    }
    if(!el.hidden)raf=requestAnimationFrame(draw);
  }
  document.getElementById('sceneClose').onclick=()=>{el.hidden=true;v.pause();cancelAnimationFrame(raf)};
  return {
    open(){if(!el.hidden)return;el.hidden=false;draw();if(playing&&!still&&!v.hidden)v.play().catch(()=>{})},
    update(track,isPlaying){
      playing=isPlaying;if(!track)return;
      if(track.mood!==mood){mood=track.mood;v.hidden=true;v.src='video/'+mood+'.mp4'}
      document.getElementById('sceneTitle').textContent=track.title+' by '+track.artist;
      playing&&!still&&!el.hidden?v.play().catch(()=>{}):v.pause();
    }
  };
};
