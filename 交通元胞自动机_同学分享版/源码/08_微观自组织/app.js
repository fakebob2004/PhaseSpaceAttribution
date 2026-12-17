'use strict';
const $=id=>document.getElementById(id);
const g=$('map').getContext('2d'),graph=Micro.graph;
const geometry=graph.edges.map(Streets.prepare);
const camera=new Drive.Camera();
const preset=Micro.preset;
let split=null,probe=false,local=false,preparing=false,runId=0;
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
function stepPair(){
  for(const w of worlds){w.step();Phase.record(w)}
  if(probe&&!split)split=Micro.firstOccupancyDifference(...worlds);
}
function observe(){
  const node=probe?preset.order.from:worlds[1].ghosts[0]?.car.path[0].from;
  for(const w of worlds){
    w.watch=local&&!probe?w.targets[0]:w.targets.find(f=>f.node===node)||w.targets[0];
    w.trace=[];Phase.record(w);
  }
}
$('sense').onclick=()=>{
  local=!local;observe();
  $('sense').textContent=local?'选路相图':'路口监控';
};
async function depart(play){
  const id=++runId;
  running=false;preparing=true;
  for(const key of ['prelude','play','setup'])$(key).disabled=true;
  $('status').textContent='正在推演至出发';
  draw(0);
  while(worlds[0].tick<0){
    for(let i=0;i<100&&worlds[0].tick<0;i++)stepPair();
    await new Promise(resolve=>setTimeout(resolve,0));
    if(id!==runId)return;
  }
  preparing=false;running=play;carry=0;previous=performance.now();
}
$('probe').onclick=()=>{
  probe=!probe;local=false;$('sense').textContent='路口监控';
  init(true,probe);
};
function init(play=false,prelude=false){
  runId++;preparing=false;split=null;
  const scenario=probe?{...preset,orders:[]}:config;
  worlds=[new Micro.World({...scenario,orders:[]}),new Micro.World(scenario)];
  observe();
  if(probe)worlds[1].watch.z+=1e-8;
  $('probe').textContent=probe?'返回投放':'微扰验证';
  $('variant').textContent=probe?'微扰':'加车';
  $('extra').textContent=probe?'初值 +10⁻⁸':'多一辆车';
  $('setup').hidden=probe;
  path=worlds[0].ego.path;pathIds=new Set(path.map(e=>e.id));
  km=path.reduce((s,e)=>s+e.length,0);
  running=movie=play;carry=0;choose(1);focusCar(!prelude);camera.mix=prelude?0:1;resize();
  if(!prelude)depart(play);
  else for(const key of ['prelude','play','setup'])$(key).disabled=false;
}
$('prelude').onclick=()=>{
  if(worlds[0].time<0){focusCar(true);depart(true)}else init(true,true);
};
$('movie').onclick=()=>{init(true)};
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
function editOrders(){
  const area=$('orders');
  while(area.children.length>+$('budget').value)area.lastChild.remove();
  const nodes=[...graph.stops,...graph.nodes.filter(p=>!graph.stops.includes(p)&&graph.adj[p.id].length)];
  while(area.children.length<+$('budget').value){
    const order=(config.orders||[config.order])[area.children.length];
    const row=document.createElement('div');
    row.className='row';
    row.innerHTML='<select aria-label="打车起点"></select><select aria-label="打车终点"></select><input type="time" step="1" required aria-label="打车时刻"><input type="number" min="1" required aria-label="提前秒数">';
    const [src,dst,time,lead]=row.children;
    src.add(new Option('停用',''));
    for(const p of nodes)src.add(new Option(p.name,p.id,false,p.id===order?.from));
    for(const p of graph.stops)dst.add(new Option(p.name,p.id,false,p.id===order?.to));
    const start=()=>$('start').valueAsNumber/1000;
    lead.value=order?.lead??30;
    lead.oninput=()=>{if(lead.value)time.value=clock(start()-lead.valueAsNumber)};
    time.oninput=()=>{lead.value=(start()-time.valueAsNumber/1000+86400)%86400||86400};
    lead.oninput();area.append(row);
  }
}
$('budget').onchange=editOrders;
$('start').oninput=()=>{for(const row of $('orders').children)row.lastChild.oninput()};
$('setup').onclick=()=>{
  running=false;
  for(const id of ['from','to']){
    $(id).replaceChildren(...graph.stops.map(p=>new Option(p.name,p.id,false,p.id===config[id])));
  }
  $('start').value=clock(config.start*60).slice(0,5);
  $('budget').value=config.budget;$('horizon').value=config.horizon;
  $('orders').replaceChildren();editOrders();
  $('gain').value=config.gain;$('gain').oninput();
  $('demand').value=Math.round(config.demand*100);$('demand').oninput();
  $('error').textContent=local?'仅用首个双出口的实测速度复核。':'用真实抵达时间复核。';
  $('panel').showModal();
};
$('demand').oninput=()=>$('volume').value=$('demand').value+'%';
$('gain').oninput=()=>$('strength').value=$('gain').value;
$('close').onclick=()=>$('panel').close();
$('demo').onclick=()=>{config=preset;$('panel').close();init(true)};
function settings(manual){
  const from=+$('from').value,to=+$('to').value,orders=[];
  if(from===to){$('error').textContent='通勤起终点需要不同。';return}
  if(manual)for(const row of $('orders').children){
    const [src,dst,,lead]=row.children;
    if(!src.value)continue;
    if(src.value===dst.value){$('error').textContent='订单起终点需要不同。';return}
    try{graph.route(+src.value,+dst.value)}catch{$('error').textContent='该方向无法通行。';return}
    orders.push({from:+src.value,to:+dst.value,lead:lead.valueAsNumber});
  }
  const horizon=$('horizon').valueAsNumber;
  if(![horizon,...orders.map(o=>o.lead)].every(Number.isSafeInteger))return;
  return {from,to,orders,horizon,budget:+$('budget').value,gain:+$('gain').value,
    start:$('start').valueAsNumber/60000,demand:+$('demand').value/100,
    lead:Math.max(60,horizon+5,...orders.map(o=>o.lead+5))};
}
$('settings').onsubmit=e=>{
  e.preventDefault();
  const next=settings(true);
  if(next){config=next;$('panel').close();init(true)}
};
let scanId=0;
$('panel').onclose=()=>{scanId++};
$('scan').onclick=async()=>{
  if(!$('settings').reportValidity())return;
  const trial=settings(false);
  if(!trial)return;
  const job=++scanId;
  const controls=$('settings').querySelectorAll('input,select,button:not(#close)');
  controls.forEach(c=>c.disabled=true);
  try{
    const search=Targeting.search(trial,local);
    let state;
    do{
      if(job!==scanId)return;
      state=search.next();
      if(state.done)break;
      $('error').textContent=state.value+'　关闭可取消';
      await new Promise(resolve=>setTimeout(resolve,0));
    }while(true);
    const result=state.value;
    if(result.error){$('error').textContent=result.error;return}
    if(!result.orders.length){$('error').textContent='沿途候选未改善当前目标，建议不投放。';return}
    config={...trial,orders:result.orders};
    $('panel').close();init(true);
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
  const scenario=probe?preset:config;
  const view=camera.update({path,seg:{e},f,car:p,dt,W,H,follow,X,Y,scale});
  const unit=1/view.scale,radius=Math.hypot(W,H)*unit;
  g.fillStyle='#f5f8fa';g.fillRect(0,0,W,H);
  g.save();g.translate(view.x,view.y);g.rotate(view.angle);g.scale(view.scale,view.scale);
  g.lineJoin='round';g.lineCap='round';
  for(const pts of graph.map.background){
    const a=pts[0],b=pts.at(-1);
    if(camera.mix===1&&(Math.abs(a[0]-p.x)>radius+500||Math.abs(a[1]-p.y)>radius+500))continue;
    stroke(pts,'#d2dfe5',1.6*unit);
    if(pts.length>3&&a[0]===b[0]&&a[1]===b[1]){g.fillStyle='#e6edf0';g.fill()}
  }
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
  if(w.watch){
    const target=graph.nodes[w.watch.node];
    circle(target,12*unit,'#ffb83cab');circle(target,5*unit,'#813add');
    g.save();g.translate(target.x,target.y);g.rotate(-view.angle);
    g.font='bold '+13*unit+'px system-ui';g.fillStyle='#5421ab';g.fillText(target.name,14*unit,-10*unit);g.restore();
  }
  for(const n of graph.stops){
    const main=n.id===scenario.from||n.id===scenario.to;
    circle(n,(main?7:3)*unit,main?'#134ac1':'#486381');
    g.save();g.translate(n.x,n.y);g.rotate(-view.angle);
    g.font='bold '+12*unit+'px monospace';g.textAlign='center';
    g.lineWidth=3*unit;g.strokeStyle='white';g.fillStyle='#16314c';
    g.strokeText(n.name,0,-12*unit);g.fillText(n.name,0,-12*unit);g.restore();
  }
  for(const {tick,car} of w.ghosts){
    if(w.tick<tick||car.arrival!==null)continue;
    const q=position(car).p;
    const age=(w.tick-tick)*Micro.dt;
    if(age<3)circle(q,(12+age*20)*unit,'#9425ce35');
    circle(q,(9+4*Math.sin(w.time*4))*unit,'#8426d747');circle(q,6*unit,'#9425ce');
  }
  g.translate(p.x,p.y);g.rotate(-view.angle);
  circle({x:0,y:0},17*unit,'#ffffffd9');circle({x:0,y:0},13*unit,'#1046cb');
  g.fillStyle='white';g.textAlign='center';g.font='bold '+13*unit+'px system-ui';g.fillText(follow?'▲':'我',0,4*unit);g.restore();
  Phase.draw(worlds,selected,local,geometry);
  $('prelude').textContent=w.time<0?'跳到出发':'回看投放';
  for(const id of ['prelude','play','setup'])$(id).disabled=preparing;
  $('clock').textContent=clock(scenario.start*60+w.time);
  $('status').textContent=preparing?'正在推演至出发':w.time<0?'出发前':w.ego.arrival!==null?'已抵达':w.ego.lane?'在途':'等候进入';
  $('speed').textContent=(w.ego.v*3.6).toFixed(1)+' km/h';
  $('note').textContent=graph.nodes[scenario.from].name+' → '+graph.nodes[scenario.to].name+'　'+km.toFixed(2)+' km　·　'+(w.ghosts.length?w.ghosts.map(({car,tick})=>clock(scenario.start*60+tick*Micro.dt)+' '+graph.nodes[car.path[0].from].name+' → '+graph.nodes[car.path.at(-1).to].name).join('　'):'未增加车辆');
  if(probe){
    const [a,b]=worlds.map(v=>v.watch);
    $('note').textContent='M216 · 初始 Δz = 10⁻⁸　当前 |Δz| = '+Math.abs(a.z-b.z).toExponential(2)+'　推荐差 '+(100*Math.abs(a.x-b.x)).toFixed(1)+' 个百分点';
  }
  $('event').hidden=!probe;
  if(probe)$('event').textContent=split?
    clock(scenario.start*60+split.time)+(split.time-Math.floor(split.time)).toFixed(2).slice(1)+' · '+graph.nodes[split.from].name+' → '+graph.nodes[split.to].name+' 首次出现车数差异':'两组各车道车数仍相同';
  $('counts').textContent='路上 '+(w.created-w.queued-w.exited)+' 辆　·　入口等待 '+w.queued+' 辆';
  $('play').textContent=running?'暂停':'播放';
  for(const [i,world] of worlds.entries()){
    const c=world.ego,loc=position(c);
    const done=path.slice(0,c.index).reduce((s,a)=>s+a.length,0)+loc.e.length*loc.f;
    $('bar'+i).value=done/km;
    $('time'+i).textContent=c.arrival!==null?c.arrival.toFixed(2)+' 秒':w.time<0?'等待出发':Math.floor(w.time)+' 秒 · '+Math.round(done*1000)+' 米';
  }
  const a=worlds[0].ego.arrival,b=worlds[1].ego.arrival;
  $('result').textContent=a===null||b===null?'两辆通勤车都抵达后结算':a===b?'两次用时相同':((probe?'微扰':'加车')+(a>b?'后快了 ':'后慢了 '))+Math.abs(a-b).toFixed(2)+' 秒';
}
function animate(ms){
  const dt=Math.min(.1,(ms-previous)/1000);previous=ms;
  if(running&&!preparing){
    const rate=+$('pace').value;
    carry+=dt*rate;
    while(carry>=Micro.dt){
      stepPair();
      carry-=Micro.dt;
      if(movie&&worlds[0].tick===0){focusCar(true)}
      if(worlds.every(w=>w.ego.arrival!==null)){running=false;break}
    }
  }
  if(!preparing)draw(dt);
  requestAnimationFrame(animate);
}
init();requestAnimationFrame(animate);
