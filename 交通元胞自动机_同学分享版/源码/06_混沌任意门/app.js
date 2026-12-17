'use strict';
const $=id=>document.getElementById(id);
const bg=$('sky').getContext('2d'), ctx=$('live').getContext('2d');
let a=40,view=2,budget=5,playing=true,frame=0;
let weaving=0,orbit,basePath,twinPath,cloud,goal,request,hit,pending,hover,origin;
let w,h,dpr,cx,cy,sx,sy,zoom=1,dx=0,dy=0,drag;
const cyan='#54ffe7',gold='#ffd37a',white='#ecf5ff';
const xOf=p=>view===2?project(p).x:cx+dx+sx*p.z;
const yOf=p=>view===2?project(p).y:cy+dy-sy*(view?p.m:Portal.next(p,a).z);

let yaw=.6,pitch=.38,spin=true,prevTime=0;
function delay(p){
  if(!p.xyz)p.xyz=[p.z+a*p.m,p.z,Portal.next(p,a).z];
  return p.xyz;
}
function project(p){
  const [x,y,z]=delay(p);
  const u=x*Math.cos(yaw)+z*Math.sin(yaw),v=z*Math.cos(yaw)-x*Math.sin(yaw);
  const depth=y*Math.sin(pitch)+v*Math.cos(pitch);
  const size=(a===40?1.95:a===31?2.2:1)*zoom*Math.min(w/49,h/49)*72/(72-depth);
  return {x:cx+dx+u*size,y:cy+dy-(y*Math.cos(pitch)-v*Math.sin(pitch))*size,depth};
}
function spinning(on){spin=on;$('spin').textContent=on?'暂停环绕':'自动环绕'}
$('spin').onclick=()=>spinning(!spin);
$('theme').onclick=()=>{
  $('theme').textContent=document.body.classList.toggle('light')?'深色':'浅色';
};
function update(ms){
  const dt=Math.min(ms-prevTime,75);prevTime=ms;
  if(a>0){
    if(weaving){
      weaving=Math.min(orbit.length, weaving+Math.ceil(dt*3));
      if(weaving===orbit.length)weaving=0;
      backdrop();
    }else if(view===2&&spin&&!drag&&!hover&&!request){yaw+=dt*.00011;backdrop()}
    if(request){
      const result=request.next();
      if(result.done){request=null;hit=result.value;launch(hit.u)}
      else $('msg').textContent='逐轮检索中 · 第 '+result.value.k+' 轮　可按返回实时取消';
    }else if(playing&&!weaving){
      const old=Math.floor(frame);
      frame+=dt/770;
      if(pending&&Math.floor(frame)>old){
        extend(old+1);
        trafficView.animate(old+1,basePath,twinPath,cloud?.pulse||0);
        const action=pending;
        start(basePath[old+1],false);action();
      }
      if(hit&&frame>=hit.k){frame=hit.k;playing=false}
    }
    draw();
  }
  requestAnimationFrame(update);
}
function resize(){
  w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio,2);
  for(const g of [bg,ctx]){
    g.canvas.width=w*dpr;g.canvas.height=h*dpr;g.scale(dpr,dpr);
  }
  cx=w*.305;cy=h*.48;backdrop();draw();
}
function backdrop(){

  sx=w*(a===40?.027:.018)*zoom;sy=h*(view===1?1.1:.02)*zoom;
  const grad=bg.createRadialGradient(cx,cy,0,cx,cy,w*.65);
  grad.addColorStop(0,'#0d1d37');grad.addColorStop(1,'#020611');
  bg.fillStyle=grad;bg.fillRect(0,0,w,h);
  bg.fillStyle='#6089ae44';
  for(let i=cx%32;i<w;i+=32)for(let j=cy%32;j<h;j+=32)bg.fillRect(i,j,1,1);
  if(a<=0)return;
  const points=weaving?orbit.slice(0,weaving):orbit;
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

let cloudPair;
function extend(n){
  while(basePath.length<=n)basePath.push(Portal.next(basePath.at(-1),a));
  if(twinPath)while(twinPath.length<=n)twinPath.push(Portal.next(twinPath.at(-1),a));
}
function start(s,resetTraffic=true){
  origin=s;basePath=[s];frame=0;playing=true;
  goal=request=hit=pending=hover=cloud=twinPath=cloudPair=null;
  trafficView.reset(resetTraffic?Portal.share(s.z):null);
  trafficView.hover(null);
  $('clear').hidden=$('key').hidden=true;
  $('time').max=30;
}
function launch(u){
  cloud=Portal.cloud(a,budget/1000,origin);
  cloud.pulse=u;
  twinPath=[origin,Portal.next(origin,a,u)];
  cloudPair=null;
  trafficView.split();
  $('clear').hidden=$('key').hidden=false;
  playing=true;
}
function schedule(action){
  if(weaving){weaving=0;backdrop()}
  trafficView.hover(null);hover=null;
  if(playing&&!request){pending=action;return}
  start(basePath[Math.floor(frame)],false);action();
}
function draw(){
  ctx.clearRect(0,0,w,h);
  if(a<=0)return;
  if(weaving){
    const head=orbit[weaving-1];
    dot(ctx,xOf(head),yOf(head),7,white);
    $('msg').textContent='轨道留痕 · '+weaving.toLocaleString()+' 次迭代';
    $('round').textContent='预热中';$('play').textContent='跳过预热';
    trafficView.hover(Portal.share(head.z));
    trafficView.animate(0,basePath,null,0);
    trafficView.hover(null);
    return;
  }
  const k=Math.floor(frame),f=frame-k;
  extend(k+1);
  if(cloud){
    if(cloudPair?.k!==k)cloudPair={k,row:cloud.at(k)};
    const {row}=cloudPair;
    ctx.fillStyle='#18ffd996';
    for(let i=0;i<row.length;i++){
      const p=row[i];
      ctx.fillRect(xOf(p),yOf(p),2.4,2.4);
    }
  }
  for(const path of [basePath,twinPath])if(path){
    const color=path===basePath?white:cyan;
    const p=path[k];
    ctx.save();
    ctx.fillStyle=color;
    for(let i=Math.max(0,k-4000);i<k;i++){
      const q=path[i];
      ctx.globalAlpha=.25+.6*Math.exp((i-k)/28);
      ctx.fillRect(xOf(q)-1.5,yOf(q)-1.5,3,3);
    }
    if(k&&f<.32){
      const prev=path[k-1];
      ctx.globalAlpha=.35*(1-f/.32);ctx.strokeStyle=color;
      ctx.beginPath();ctx.moveTo(xOf(prev),yOf(prev));ctx.lineTo(xOf(p),yOf(p));ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha=1;dot(ctx,xOf(p),yOf(p),path===basePath?8:5,color);
  }
  for(const p of [goal,hover])if(p){
    ctx.strokeStyle=gold;ctx.lineWidth=2;ctx.beginPath();ctx.arc(xOf(p),yOf(p),12,0,Math.PI*2);ctx.stroke();
  }
  trafficView.animate(frame,basePath,twinPath,cloud?.pulse||0);
  if(!request)$('msg').textContent=hit?'最早采样命中 · 第 '+hit.k+' 轮　u₀ = '+(100*hit.u).toFixed(9)+'%':
    pending?'下一次迭代时分裂':cloud?'一次微扰 · 两条轨迹共享放车前的车流':a===31?'有序状态 · 观察光团能否离开周期轨道':'悬停预览路况，点击轨道选定目标。';
  $('time').max=Math.max(+$('time').max,k+10,hit?.k||0);
  $('time').value=k;$('round').textContent='第 '+k+' 轮　·　拖动可向后延伸';
  $('play').textContent=hit&&frame>=hit.k?'回放':playing?'暂停':'继续';
}
function play(){
  if(weaving){weaving=0;backdrop();return}
  if(request)return;
  if(hit&&frame>=hit.k){
    frame=0;playing=true;return;
  }
  playing=!playing;
}
function change(){
  spinning(true);
  for(const id of ['view','dock','line','eta'])$(id).hidden=a<=0;
  $('route-sequence').hidden=!!a;
  document.querySelector('footer').hidden=a<=0;
  document.querySelector('aside').hidden=a<=0;
  $('basins').hidden=a!==-1;
  if(a===0)window.showTriangle();
  if(a===-1)window.showBasin();
  if(a>0){
    orbit=Portal.path(Portal.start(a),a,0,a===31?2:12000);
    start(orbit.at(-1));
    weaving=a===31?0:1;
  }
  for(const [id,value] of Object.entries({mode:a,view,budget}))
    for(const btn of $(id).children)btn.classList.toggle('active',+btn.dataset.v===value);
  resize();
}
function reset(){yaw=.6;pitch=.38;zoom=1;dx=dy=0;backdrop();draw()}
$('mode').onclick=e=>{if(e.target.dataset.v){a=+e.target.dataset.v;change()}};
$('view').onclick=e=>{if(e.target.dataset.v){view=+e.target.dataset.v;reset()}};
$('budget').onclick=e=>{
  if(!e.target.dataset.v)return;
  budget=+e.target.dataset.v;
  for(const b of $('budget').children)b.classList.toggle('active',+b.dataset.v===budget);
  if(cloud||request)start(basePath[Math.floor(frame)],false);
};
$('ghost').onclick=()=>schedule(()=>{
  const x=Portal.share(origin.z);
  launch((x>.5?-1:1)*budget/1000);
});
$('reset').onclick=reset;
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
$('play').onclick=play;
$('clear').onclick=()=>start(basePath[Math.floor(frame)],false);
$('time').oninput=e=>{
  if(request)return;
  weaving=0;playing=false;pending=null;frame=+e.target.value;
  if(hit)frame=Math.min(frame,hit.k);
  draw();
};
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
function pick(x,y){
  let best=null,d=24**2;
  for(const p of orbit){
    const error=(xOf(p)-x)**2+(yOf(p)-y)**2;
    if(error<d){best=p;d=error}
  }
  return best;
}
$('live').onpointerleave=()=>{hover=null;trafficView.hover(null)};
$('live').onpointermove=e=>{
  if(a<=0)return;
  if(!drag){
    if(weaving&&pick(e.clientX,e.clientY)){weaving=0;backdrop()}
    hover=pick(e.clientX,e.clientY);
    trafficView.hover(hover?Portal.share(hover.z):null);return;
  }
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
  const target=pick(e.clientX,e.clientY);
  if(!target)return;
  spinning(false);
  schedule(()=>{
    goal=target;
    $('clear').hidden=false;
    const xyz=delay(goal);
    request=Portal.search(origin,a,budget/1000,p=>{
      const r=delay(p);
      const spatial=Math.hypot(r[0]-xyz[0],r[1]-xyz[1],r[2]-xyz[2]);
      return Math.max(spatial*24,Math.hypot(xOf(p)-xOf(goal),yOf(p)-yOf(goal)));
    },12);
  });
};
window.onresize=resize;
change();
requestAnimationFrame(update);
const toolLayout=new ResizeObserver(()=>{
  for(const [selector,key] of [['header','header'],['aside','tools']]){
    const y=document.querySelector(selector).getBoundingClientRect().bottom;
    document.body.style.setProperty('--'+key+'-bottom',y+'px');
  }
});
toolLayout.observe(document.querySelector('header'));
toolLayout.observe(document.querySelector('aside'));
