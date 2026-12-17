'use strict';
const $=id=>document.getElementById(id);
const bg=$('sky').getContext('2d'), ctx=$('live').getContext('2d');
let a=66,view=2,budget=5,data,hit,goal,playing=false,frame=14,stop=14,stamp;
let w,h,dpr,cx,cy,sx,sy,zoom=1,dx=0,dy=0,drag;
const cyan='#54ffe7',gold='#ffd37a',white='#ecf5ff';
const xOf=p=>view===2?project(p).x:cx+dx+sx*p.z;
const yOf=p=>view===2?project(p).y:cy+dy-sy*(view?p.m:Portal.next(p,a).z);
const orbit=Portal.path(Portal.start(66),66,0,24000);
let yaw=.6,pitch=.38,spin=true,prevTime=0;
function delay(p){
  if(!p.xyz)p.xyz=[p.z+a*p.m,p.z,Portal.next(p,a).z];
  return p.xyz;
}
function project(p){
  const [x,y,z]=delay(p);
  const u=x*Math.cos(yaw)+z*Math.sin(yaw),v=z*Math.cos(yaw)-x*Math.sin(yaw);
  const depth=y*Math.sin(pitch)+v*Math.cos(pitch);
  const size=zoom*Math.min(w/48,h/49)*72/(72-depth);
  return {x:cx+dx+u*size,y:cy+dy-(y*Math.cos(pitch)-v*Math.sin(pitch))*size,depth};
}
function spinning(on){spin=on;$('spin').textContent=on?'暂停环绕':'自动环绕'}
$('spin').onclick=()=>spinning(!spin);
$('theme').onclick=()=>{
  $('theme').textContent=document.body.classList.toggle('light')?'深色':'浅色';
};
function update(ms){
  const dt=Math.min(ms-prevTime,75);prevTime=ms;
  if(a>0&&view===2&&spin&&!drag){
    yaw+=dt*.00011;backdrop();draw();
  }
  trafficView.animate(dt);
  requestAnimationFrame(update);
}
function resize(){
  w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio,2);
  for(const g of [bg,ctx]){
    g.canvas.width=w*dpr;g.canvas.height=h*dpr;g.scale(dpr,dpr);
  }
  cx=w*.5;cy=h*.47;backdrop();draw();
}
function backdrop(){

  sx=w*.0305*zoom;sy=h*(view?1.24:.023)*zoom;
  const grad=bg.createRadialGradient(cx,cy,0,cx,cy,w*.65);
  grad.addColorStop(0,'#0d1d37');grad.addColorStop(1,'#020611');
  bg.fillStyle=grad;bg.fillRect(0,0,w,h);
  bg.fillStyle='#6089ae44';
  for(let i=cx%32;i<w;i+=32)for(let j=cy%32;j<h;j+=32)bg.fillRect(i,j,1,1);
  if(a<=0)return;
  const points=a===66?orbit:Portal.path(data.s,a,0,3);
  if(view===2){
    if(a===31){
      for(const p of points)dot(bg,xOf(p),yOf(p),8,'#cbafff');
      return;
    }
    bg.save();
    const buckets=[[],[],[],[],[],[]];
    for(const p of points){
      const q=project(p);
      buckets[Math.max(0,Math.min(5,Math.floor(3+q.depth/6)))].push(q);
    }
    buckets.forEach((group,i)=>{
      bg.fillStyle=['#534c91','#7064be','#8582ff','#a993ff','#7cdfff','#bbffff'][i];
      bg.globalAlpha=.38+.11*i;
      bg.beginPath();
      for(const q of group)bg.rect(q.x,q.y,1+i*.19,1+i*.19);
      bg.fill();
    });
    bg.restore();return;
  }
  const layer=document.createElement('canvas');
  layer.width=bg.canvas.width;layer.height=bg.canvas.height;
  const g=layer.getContext('2d');g.scale(dpr,dpr);
  const color=g.createLinearGradient(.16*w,h*.7,w*.84,h*.25);
  color.addColorStop(0,'#49e6ff');color.addColorStop(.47,'#7193ff');color.addColorStop(1,'#fa86ff');
  g.fillStyle=color;g.globalCompositeOperation='lighter';g.globalAlpha=.17;
  for(const p of points)g.fillRect(xOf(p),yOf(p),1.1,1.1);
  bg.save();
  for(const radius of [18,4,0]){
    bg.filter=radius?'blur('+radius+'px)':'none';
    bg.globalAlpha=radius?.52:.86;bg.drawImage(layer,0,0,w,h);
  }
  bg.restore();
  if(a===31) for(const p of points)dot(bg,xOf(p),yOf(p),6,'#cbafff');
}
function dot(g,x,y,r,color){
  g.save();g.fillStyle=color;g.shadowColor=color;g.shadowBlur=16;
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.restore();
}
function tween(p,q,f){return {z:p.z+(q.z-p.z)*f,m:p.m+(q.m-p.m)*f}}
function draw(){
  ctx.clearRect(0,0,w,h);
  if(a<=0)return;
  const k=Math.floor(frame),f=frame-k,n=Math.min(14,k+1);
  const row=data.rows[k],after=data.rows[n];
  const at=path=>tween(path[k],path[n],f);
  if(!hit){
    ctx.save();ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#18ffd978';ctx.strokeStyle='#46ffdf75';ctx.lineWidth=1.4;
    ctx.beginPath();
    let prev;
    for(let i=0;i<row.length;i++){
      const p=tween(row[i],after[i],f),x=xOf(p),y=yOf(p);
      if(prev && Math.hypot(x-prev.x,y-prev.y)<12)ctx.lineTo(x,y);
      else ctx.moveTo(x,y);
      ctx.fillRect(x,y,2,2);prev={x,y};
    }
    ctx.stroke();ctx.restore();
    const center=at(data.base);
    dot(ctx,xOf(center),yOf(center),5,white);
    $('msg').textContent=a===66?'点击光带上的任意位置，寻找一次微扰。':'同样的微扰，光团仍停留在周期轨道附近。';
  }else{
    const x=xOf(goal),y=yOf(goal);
    ctx.strokeStyle=gold;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<4;i++){
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI*i/2);ctx.fillStyle=gold;ctx.fillRect(9,-1,11,2);ctx.restore();
    }
    for(const [path,color,r] of [[data.base,white,7],[hit.points,cyan,4]]){
      const p=at(path);
      ctx.save();ctx.strokeStyle=color;ctx.globalAlpha=.68;ctx.lineWidth=1.6;
      if(path===data.base)ctx.setLineDash([5,6]);
      ctx.beginPath();
      for(let i=0;i<=k;i++)ctx.lineTo(xOf(path[i]),yOf(path[i]));
      ctx.lineTo(xOf(p),yOf(p));ctx.stroke();ctx.restore();
      for(let i=0;i<=k;i++)dot(ctx,xOf(path[i]),yOf(path[i]),2,color);
      dot(ctx,xOf(p),yOf(p),r,color);
    }
    const p=hit.points[hit.k],err=Math.hypot(xOf(p)-x,yOf(p)-y);
    $('msg').textContent='u₀ = '+(hit.u>0?'+':'')+(100*hit.u).toFixed(9)+'%　·　第 '+hit.k+' 轮'+(err<=12?'命中':'最近点未命中')+'　'+err.toFixed(2)+' px';
  }
  const share=TwoRoute.share((hit?hit.points:data.base)[k].z)+(hit&&k===0?hit.u:0);
  trafficView.set(share);
  $('time').value=Math.round(frame);
  $('round').textContent='演化轮数　'+k+' / '+stop;
  $('play').textContent=playing?'Ⅱ　暂停':frame<stop&&frame>0?'▶　继续':hit?'▶　回放靶向':'▶　播放拉伸';
}
function tick(now){
  if(!playing)return;
  frame=Math.min(stop,frame+(now-stamp)/650);
  stamp=now;playing=frame<stop;draw();
  if(playing)requestAnimationFrame(tick);
}
function play(){
  if(playing){playing=false;draw();return}
  if(frame>=stop)frame=0;
  playing=true;stamp=performance.now();requestAnimationFrame(tick);
}
function clearGoal(){
  playing=false;goal=hit=null;
  frame=stop=14;$('time').max=stop;$('clear').hidden=$('key').hidden=true;
}
function change(){
  clearGoal();
  spinning(true);
  for(const id of ['view','dock','line','eta'])$(id).hidden=a<=0;
  $('route-sequence').hidden=!!a;
  document.querySelector('footer').hidden=a<=0;
  document.querySelector('aside').hidden=a<=0;
  $('basins').hidden=a!==-1;
  if(a===0)window.showTriangle();
  if(a===-1)window.showBasin();
  if(a>0)data=Portal.cloud(a,budget/1000);
  for(const [id,value] of Object.entries({mode:a,view,budget}))
    for(const btn of $(id).children)btn.classList.toggle('active',+btn.dataset.v===value);
  if(w)reset();else resize();
}
function reset(){yaw=.6;pitch=.38;zoom=1;dx=dy=0;backdrop();draw()}
$('mode').onclick=e=>{if(e.target.dataset.v){a=+e.target.dataset.v;change()}};
$('view').onclick=e=>{if(e.target.dataset.v){view=+e.target.dataset.v;clearGoal();reset()}};
$('budget').onclick=e=>{if(e.target.dataset.v){budget=+e.target.dataset.v;change()}};
$('reset').onclick=reset;
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
$('play').onclick=play;
$('clear').onclick=()=>{clearGoal();draw()};
$('time').oninput=e=>{playing=false;frame=+e.target.value;draw()};
window.onkeydown=e=>{if(a>0&&e.code==='Space'&&e.target.tagName!=='SUMMARY'){e.preventDefault();play()}};
$('live').onwheel=e=>{
  e.preventDefault();
  const next=Math.min(32,Math.max(.6,zoom*Math.exp(-e.deltaY*.0015)));
  dx+=(e.clientX-cx-dx)*(1-next/zoom);dy+=(e.clientY-cy-dy)*(1-next/zoom);
  zoom=next;backdrop();draw();
};
$('live').onpointerdown=e=>{
  e.target.setPointerCapture(e.pointerId);
  drag={yaw,pitch,x:e.clientX,y:e.clientY,dx,dy};
};
$('live').onpointermove=e=>{
  if(!drag)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(Math.hypot(x,y)>4)drag.moved=true;
  if(drag.moved){
    if(view===2){spinning(false);yaw=drag.yaw+x*.008;pitch=drag.pitch+y*.008}
    else{dx=drag.dx+x;dy=drag.dy+y}
    backdrop();draw();
  }
};
$('live').onpointercancel=()=>drag=null;
$('live').onpointerup=e=>{
  const moved=!drag||drag.moved;drag=null;
  if(a<=0||moved)return;
  const x=e.clientX,y=e.clientY,z=(x-cx-dx)/sx,v=(cy+dy-y)/sy;
  if(view===2){
    spinning(false);
    const samples=a===66?orbit:data.base;
    const dist=p=>Math.hypot(xOf(p)-x,yOf(p)-y);
    const candidate=samples.reduce((best,p)=>dist(p)<dist(best)?p:best);
    if(dist(candidate)>24){$('msg').textContent='请点在发光轨道上。';return}
    goal=candidate;
    const q=delay(goal);
    hit=Portal.target(data,p=>{
      const r=delay(p);
      return Math.hypot(r[0]-q[0],r[1]-q[1],r[2]-q[2]);
    });
  }else{
  goal={z,m:view?v:2*(z-v)/a-TwoRoute.share(z)+.4};
  hit=Portal.target(data,p=>Math.hypot(xOf(p)-x,yOf(p)-y));
  }
  frame=stop=hit.k;$('time').max=stop;playing=false;
  $('clear').hidden=$('key').hidden=false;draw();
};
window.onresize=resize;
change();
requestAnimationFrame(update);
