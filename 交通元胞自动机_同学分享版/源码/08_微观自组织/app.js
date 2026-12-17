'use strict';
const $=id=>document.getElementById(id);
const g=$('map').getContext('2d'),graph=Micro.graph;
const geometry=graph.edges.map(Streets.prepare);
const camera=new Drive.Camera();
const preset={from:364,to:138,start:480,seed:19,demand:1,lead:45,order:{from:138,to:364,lead:30}};
let config=preset;
let worlds,path,pathIds,km,running=false,selected=1,follow=false,movie=false,previous=0,carry=0;
let W,H,X,Y,scale,pan;
const pad=n=>String(n).padStart(2,'0');
function clock(s){
  s=(Math.floor(s)%86400+86400)%86400;
  return pad(Math.floor(s/3600))+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60);
}
function choose(i){
  selected=i;
  $('extra').classList.toggle('active',!!i);
  $('original').classList.toggle('active',!i);
}
function focusCar(on){
  follow=on;
  document.body.classList.toggle('following',on);
  $('follow').classList.toggle('active',on);
  $('overview').classList.toggle('active',!on);
}
function init(play=false){
  if(config===preset)$('pace').value='0';
  worlds=[new Micro.World({...config,order:null}),new Micro.World(config)];
  path=worlds[0].ego.path;pathIds=new Set(path.map(e=>e.id));
  km=path.reduce((s,e)=>s+e.length,0);
  running=movie=play;carry=0;choose(1);focusCar(false);resize();
}
$('movie').onclick=()=>{$('pace').value='0';init(true)};
$('play').onclick=()=>{
  if(worlds.every(w=>w.ego.arrival!==null))init(true);
  else running=!running;
};
$('reset').onclick=()=>init();
$('original').onclick=()=>choose(0);$('extra').onclick=()=>choose(1);
$('overview').onclick=()=>{focusCar(false);resize();movie=false};
$('follow').onclick=()=>{focusCar(true);movie=false};
function resize(){
  W=innerWidth;H=innerHeight;
  const d=Math.min(2,devicePixelRatio);
  g.canvas.width=W*d;g.canvas.height=H*d;g.setTransform(d,0,0,d,0,0);
  scale=Math.min(W/4620,H/3300);X=W*.48+96*scale;Y=H*.49-445*scale;
}
window.onresize=resize;
g.canvas.onwheel=e=>{
  e.preventDefault();if(follow)return;
  const next=Math.max(.06,Math.min(6,scale*Math.exp(-e.deltaY*.0015)));
  X=e.clientX+(X-e.clientX)*next/scale;Y=e.clientY+(Y-e.clientY)*next/scale;scale=next;
};
g.canvas.onpointerdown=e=>{if(!follow){g.canvas.setPointerCapture(e.pointerId);pan=[e.clientX-X,e.clientY-Y]}};
g.canvas.onpointermove=e=>{if(pan){X=e.clientX-pan[0];Y=e.clientY-pan[1]}};
g.canvas.onpointerup=g.canvas.onpointercancel=()=>pan=null;
g.canvas.ondblclick=resize;
$('setup').onclick=()=>{
  running=false;
  for(const [id,val] of Object.entries({from:config.from,to:config.to,src:config.order.from,dst:config.order.to})){
    $(id).replaceChildren(...graph.stops.map(p=>new Option(p.name,p.id,false,p.id===val)));
  }
  $('seed').value=config.seed;$('lead').value=config.order.lead;
  $('start').value=clock(config.start*60).slice(0,5);
  $('demand').value=Math.round(config.demand*100);$('demand').oninput();
  $('error').textContent='';$('panel').showModal();
};
$('demand').oninput=()=>$('volume').value=$('demand').value+'%';
$('close').onclick=()=>$('panel').close();
function settings(){
  const from=+$('from').value,to=+$('to').value;
  const order={from:+$('src').value,to:+$('dst').value,lead:+$('lead').value};
  if(from===to||order.from===order.to){$('error').textContent='每辆车的起终点需要不同。';return}
  return {from,to,order,seed:+$('seed').value,start:$('start').valueAsNumber/60000,
    demand:+$('demand').value/100,lead:Math.max(45,order.lead+5)};
}
$('settings').onsubmit=e=>{
  e.preventDefault();
  const next=settings();
  if(next){config=next;$('panel').close();init(true)}
};
for(const [id,seed] of [['better',19],['worse',17]]){
  $(id).onclick=()=>{
    config={...preset,seed};$('pace').value='0';$('panel').close();init(true);
  };
}
let scanId=0;
$('panel').onclose=()=>{scanId++};
$('scan').onclick=async()=>{
  if(!$('settings').reportValidity())return;
  const trial=settings();
  if(!trial)return;
  const job=++scanId;
  const controls=$('settings').querySelectorAll('input,select,button:not(#close)');
  controls.forEach(c=>c.disabled=true);
  const offsets=[...new Set([1,.75,.5,.25].map(f=>Math.max(1,Math.round(trial.order.lead*f))))];
  let reference=Infinity,best=Infinity,winner=0;
  try{
    for(const [index,lead] of [0,...offsets].entries()){
      const w=new Micro.World({...trial,order:lead?{...trial.order,lead}:null});
      while(w.ego.arrival===null&&w.time<best){
        if(job!==scanId)return;
        $('error').textContent=(lead?'候选 '+index+' / '+offsets.length:'原始通勤')+'　模拟至 '+Math.round(w.time)+' 秒，关闭可取消';
        for(let i=0;i<160&&w.ego.arrival===null&&w.time<best;i++)w.step();
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(job!==scanId)return;
      if(!lead)reference=best=w.ego.arrival;
      else if(w.ego.arrival!==null&&w.ego.arrival<best){best=w.ego.arrival;winner=lead}
    }
    $('error').textContent=winner?'实测提前 '+winner+' 秒最快，节省 '+(reference-best).toFixed(2)+' 秒。正在重播。':'这组候选均未缩短通勤。';
    if(winner){
      config={...trial,order:{...trial.order,lead:winner}};
      $('panel').close();init(true);
    }
  }finally{controls.forEach(c=>c.disabled=false)}
};
function stroke(points,color,width){
  g.beginPath();g.strokeStyle=color;g.lineWidth=width;
  for(const p of points)g.lineTo(...p);
  g.stroke();
}
function circle(p,r,color){
  g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);g.fillStyle=color;g.fill();
}
function position(c){
  const e=c.path[c.index],f=c.arrival!==null?1:c.lane?c.x/c.lane.length:0;
  return {e,f,p:Flow.point(e,f)};
}
function draw(dt){
  const w=worlds[selected],{e,f,p}=position(w.ego);
  const view=camera.update({path,seg:{e},f,car:p,dt,W,H,follow,X,Y,scale});
  const unit=1/view.scale,radius=Math.hypot(W,H)*unit;
  g.fillStyle='#f5f8fa';g.fillRect(0,0,W,H);
  g.save();g.translate(view.x,view.y);g.rotate(view.angle);g.scale(view.scale,view.scale);
  g.lineJoin='round';g.lineCap='round';
  for(const pts of graph.map.background)stroke(pts,'#dfe6eb',1.6*unit);
  for(const over of [false,true])for(const edge of graph.edges){
    if(edge.over!==over)continue;
    const geo=geometry[edge.id];
    if(camera.mix===1&&(geo.minX>p.x+radius||geo.maxX<p.x-radius||geo.minY>p.y+radius||geo.maxY<p.y-radius))continue;
    const lane=w.net.lanes[edge.id],reverse=w.net.reverse[edge.id];
    const count=lane.group.length*(reverse?2:1);
    const width=Math.max(count*3.8,(edge.over?7:edge.kind==='residential'?3:5)*unit);
    if(edge.over){
      g.shadowOffsetY=4;g.shadowBlur=6;g.shadowColor='#243a5e99';
      stroke(edge.points,'white',width+5*unit);g.shadowBlur=g.shadowOffsetY=0;
    }
    if(pathIds.has(edge.id)){
      stroke(edge.points,'#073586',width+9*unit);
      stroke(edge.points,'#91eeff',width+5*unit);
    }
    Streets.paint(g,geo,Streets.speeds(lane,reverse,geo.spans.length,edge.limit),width,view.scale>1?1:0);
    if(view.scale>1.3&&count>1)stroke(edge.points,'#ffffffcc',.22);
    Streets.cars(g,edge,lane,false,width,view.scale);
    Streets.cars(g,edge,reverse,true,width,view.scale);
  }
  for(const n of graph.stops){
    const main=n.id===config.from||n.id===config.to;
    circle(n,(main?7:3)*unit,main?'#134ac1':'#486381');
    g.save();g.translate(n.x,n.y);g.rotate(-view.angle);
    g.font='bold '+12*unit+'px monospace';g.textAlign='center';
    g.lineWidth=3*unit;g.strokeStyle='white';g.fillStyle='#16314c';
    g.strokeText(n.name,0,-12*unit);g.fillText(n.name,0,-12*unit);g.restore();
  }
  if(w.ghost&&w.time>=-config.order.lead&&w.ghost.arrival===null){
    const q=position(w.ghost).p;
    circle(q,(9+4*Math.sin(w.time*4))*unit,'#8426d747');circle(q,6*unit,'#9425ce');
  }
  g.translate(p.x,p.y);g.rotate(-view.angle);
  circle({x:0,y:0},17*unit,'#ffffffd9');circle({x:0,y:0},13*unit,'#1046cb');
  g.fillStyle='white';g.textAlign='center';g.font='bold '+13*unit+'px system-ui';g.fillText(follow?'▲':'我',0,4*unit);g.restore();
  $('clock').textContent=clock(config.start*60+w.time);
  $('status').textContent=w.time<0?'出发前':w.ego.arrival!==null?'已抵达':w.ego.lane?'在途':'等候进入';
  $('speed').textContent=(w.ego.v*3.6).toFixed(1)+' km/h';
  $('note').textContent=graph.nodes[config.from].name+' → '+graph.nodes[config.to].name+'　'+km.toFixed(2)+' km　·　'+(selected?'提前 '+config.order.lead+' 秒增加一辆车':'未增加车辆');
  $('counts').textContent='路上 '+(w.created-w.queued-w.exited)+' 辆　·　入口等待 '+w.queued+' 辆';
  $('play').textContent=running?'暂停':'播放';
  for(const [i,world] of worlds.entries()){
    const c=world.ego,loc=position(c);
    const done=path.slice(0,c.index).reduce((s,a)=>s+a.length,0)+loc.e.length*loc.f;
    $('bar'+i).value=done/km;
    $('time'+i).textContent=c.arrival!==null?c.arrival.toFixed(2)+' 秒':w.time<0?'等待出发':Math.round(done*1000)+' 米';
  }
  const a=worlds[0].ego.arrival,b=worlds[1].ego.arrival;
  $('result').textContent=a===null||b===null?'两辆通勤车都抵达后结算':a===b?'两次用时相同':(a>b?'加车后快了 ':'加车后慢了 ')+Math.abs(a-b).toFixed(2)+' 秒';
}
function animate(ms){
  const dt=Math.min(.1,(ms-previous)/1000);previous=ms;
  if(running){
    const rate=+$('pace').value||(worlds[0].time<0?12:worlds[0].time<5?1:8);
    carry+=dt*rate;
    while(carry>=Micro.dt){
      for(const w of worlds)w.step();
      carry-=Micro.dt;
      if(movie&&worlds[0].tick===0){focusCar(true);carry=0;break}
      if(worlds.every(w=>w.ego.arrival!==null)){running=false;break}
    }
  }
  draw(dt);requestAnimationFrame(animate);
}
init();requestAnimationFrame(animate);
