'use strict';
const $=id=>document.getElementById(id);
const {nodes,stops,edges,route,speed,evaluate}=City;
const g=$('map').getContext('2d'),plot=$('plot').getContext('2d');
let cfg,base,alt,path,active,t,playing=false,movie=false,local=false,previous=0;
let W,H,scale,X,Y;
const preset={from:97,to:385,start:480,gain:66,seed:3665};
const demo=[{from:170,to:97,t:-15}];
const pad=n=>String(n).padStart(2,'0');
function clock(minutes,seconds=false){
  const s=(Math.round(minutes*60)+86400)%86400;
  return pad(Math.floor(s/3600))+':'+pad(Math.floor(s/60)%60)+(seconds?':'+pad(s%60):'');
}
function duration(minutes){
  const s=Math.round(minutes*60);
  return Math.floor(s/60)+'′'+pad(s%60)+'″';
}
const label=i=>nodes[i].name;
function select(result,time){
  active=result;t=Math.min(time,result.duration);
  $('base').classList.toggle('active',result===base);
  $('alter').classList.toggle('active',result===alt);
  $('progress').max=result.duration;
  $('begin').textContent=clock(cfg.start-20);
  $('depart').textContent=clock(cfg.start)+' 出发';
  $('end').textContent=local?'抵达':clock(cfg.start+result.duration,true)+' 抵达';
}
function load(config,orders){
  cfg=config;path=route(cfg.from,cfg.to);
  base=evaluate(cfg);alt=evaluate(cfg,orders);
  playing=movie=false;select(alt,0);
}
function sense(){
  $('sense').textContent=local?'家门口路口':'导航报时';
  $('phase').hidden=local;
  select(active,t);
}
$('sense').onclick=()=>{local=!local;sense()};
$('movie').onclick=()=>{
  resize();load(preset,demo);local=false;sense();select(base,0);movie=playing=true;
};
$('play').onclick=()=>{
  if(t>=active.duration)t=active===base?0:Math.min(0,...alt.orders.map(o=>o.t))-1;
  playing=!playing;
};
$('progress').oninput=e=>{movie=playing=false;t=+e.target.value};
for(const id of ['base','alter'])$(id).onclick=()=>{
  movie=false;select(id==='base'?base:alt,t);
};
function options(selected,blank=false){
  return (blank?'<option value="">停用</option>':'')+stops.map(p=>
    '<option value="'+p.id+'" '+(p.id===selected?'selected':'')+'>'+p.name+'</option>').join('');
}
function editOrders(){
  const area=$('orders');
  while(area.children.length>+$('budget').value)area.lastChild.remove();
  while(area.children.length<+$('budget').value){
    const order=alt.orders[area.children.length]||{from:null,to:97,t:-15};
    const div=document.createElement('div');div.className='row';
    div.innerHTML='<select aria-label="打车起点">'+options(order.from,true)+'</select><select aria-label="打车终点">'+options(order.to)+'</select><input aria-label="打车时刻" type="time" required value="'+clock(cfg.start+order.t)+'">';
    area.append(div);
  }
}
$('setup').onclick=()=>{
  movie=playing=false;
  $('from').innerHTML=options(cfg.from);$('to').innerHTML=options(cfg.to);
  $('start').value=clock(cfg.start);$('gainValue').value=$('gain').value=cfg.gain;
  $('budget').value=Math.max(1,alt.orders.length);$('orders').replaceChildren();editOrders();
  $('info').textContent=local?'路口模式按出发时首段车速搜索。':'导航模式按全程用时搜索。';
  $('panel').showModal();
};
$('gain').oninput=e=>$('gainValue').value=e.target.value;
$('close').onclick=()=>$('panel').close();
$('budget').onchange=editOrders;
$('settings').onsubmit=e=>{
  e.preventDefault();
  const start=$('start').valueAsNumber/60000;
  const config={start,seed:3665+start-480,gain:+$('gain').value,from:+$('from').value,to:+$('to').value};
  if(config.from===config.to){$('info').textContent='请选两个不同的通勤节点。';return}
  let orders=[];
  if(e.submitter===$('auto')){
    orders=City.search(config,+$('budget').value,320,local).orders;
  }else{
    for(const div of $('orders').children){
      const [a,b,c]=div.children;
      if(a.value==='')continue;
      const delta=(start-c.valueAsNumber/60000+1440)%1440;
      if(delta<1||delta>20||a.value===b.value){
        $('info').textContent='请检查打车起终点和提前时间。';return;
      }
      orders.push({from:+a.value,to:+b.value,t:-delta});
    }
  }
  load(config,orders);$('panel').close();
  t=Math.max(-20,Math.min(0,...orders.map(o=>o.t))-.7);playing=true;
};
let zoom=1,pan;
$('map').onwheel=e=>{
  e.preventDefault();
  const next=Math.min(8,Math.max(1,zoom*Math.exp(-e.deltaY*.0016)));
  X=e.clientX+(X-e.clientX)*next/zoom;
  Y=e.clientY+(Y-e.clientY)*next/zoom;
  scale*=next/zoom;zoom=next;
  if(zoom===1)resize();
};
$('map').onpointerdown=e=>{
  e.target.setPointerCapture(e.pointerId);pan={x:e.clientX-X,y:e.clientY-Y};
};
$('map').onpointermove=e=>{if(pan){X=e.clientX-pan.x;Y=e.clientY-pan.y}};
$('map').onpointerup=$('map').onpointercancel=()=>pan=null;
$('map').ondblclick=()=>resize();
function resize(){
  zoom=1;
  W=innerWidth;H=innerHeight;
  const d=Math.min(2,devicePixelRatio);
  $('map').width=W*d;$('map').height=H*d;g.setTransform(d,0,0,d,0,0);
  scale=Math.min(W/4480,H/3290);
  X=W/2+96*scale;Y=H*.489-445*scale;
}
function circle(p,r,color,fill=true){
  g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);
  if(fill){g.fillStyle=color;g.fill()}else{g.strokeStyle=color;g.lineWidth=1.5/scale;g.stroke()}
}
const lanes=edges.map(e=>new Flow.Lane(e));
let flowTime,flowRun;
function simulate(){
  if(flowRun!==active||t<flowTime||t-flowTime>.2){
    flowRun=active;flowTime=t;
    for(const lane of lanes)lane.reset(active.rows[20+Math.floor(t)]);
  }
  while(t-flowTime>1e-9){
    const dt=Math.min(.1,(t-flowTime)*60);
    const row=active.rows[20+Math.floor(flowTime)];
    for(const lane of lanes)lane.step(row,dt);
    flowTime+=dt/60;
  }
}
function stroke(points,color,width){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();
  for(const [x,y] of points)g.lineTo(x,y);
  g.stroke();
}
function road(e,row,now){
  const v=speed(e,row),visible=!local||e.u===cfg.from||e.v===cfg.from;
  const color=!visible?'#cbd6dd':v<15?'#d9374d':v<25?'#ef7352':v<41?'#e59d22':v<55?'#6fb745':'#00a277';
  const mine=path.some(r=>r.id===e.id);
  const width=e.over?24:e.ramp?18:e.kind==='residential'?8:14;
  if(e.over){
    g.shadowColor='#28304490';g.shadowBlur=6;g.shadowOffsetY=5;
    stroke(e.points,'#fff',width+15);
    g.shadowBlur=0;g.shadowOffsetY=0;
  }
  if(mine){
    stroke(e.points,'#072e74',width+23);
    stroke(e.points,'#87ebff',width+12);
  }
  g.globalAlpha=.18+.07*Math.sin(now*(v<15?6:2)+e.line);
  stroke(e.points,color,width+9);
  g.globalAlpha=e.tunnel?.55:1;
  stroke(e.points,color,width);g.globalAlpha=1;
  if(!visible)return;
  for(const car of lanes[e.id].cars){
    const p=Flow.point(e,car.x/lanes[e.id].length);
    circle(p,width*.26,'#ffffffdc');
  }
}
function projection(index){
  plot.clearRect(0,0,300,158);
  for(const result of [base,alt]){
    const ink=result===base?'#7f8ea5':'#008579';
    plot.beginPath();let x,y;
    for(let i=0;i<=index;i++){
      const r=result.rows[i];
      const a=r[1]-r[2],b=r[7]-r[8],c=r[3]-r[4],angle=t*.13;
      const z=c*Math.cos(angle)-a*Math.sin(angle);
      x=150+43*(a*Math.cos(angle)+c*Math.sin(angle));y=79-25*b+12*z;plot.lineTo(x,y);
    }
    plot.strokeStyle=ink;plot.globalAlpha=.55;plot.lineWidth=2;plot.stroke();
    plot.globalAlpha=1;plot.fillStyle=ink;plot.beginPath();plot.arc(x,y,6,0,7);plot.fill();
  }
}

function render(now,elapsed){
  const index=20+Math.floor(t),row=active.rows[index];
  simulate();
  const seg=active.segments.find(s=>s.end>t)||active.segments.at(-1);
  const f=seg.start+(seg.finish-seg.start)*Math.max(0,t-seg.t)/(seg.end-seg.t);
  const car=Flow.point(seg.e,f);
  g.fillStyle='#f5f7f6';g.fillRect(0,0,W,H);
  g.save();g.translate(X,Y);g.scale(scale,scale);g.lineCap='round';g.lineJoin='round';
  for(const points of City.map.background)stroke(points,'#dae3e3',5);
  for(const over of [false,true])for(const e of edges)if(e.over===over)road(e,row,now);
  const unit=1/scale;
  g.font='bold '+12*unit+'px monospace';g.textAlign='center';
  for(const p of stops){
    const endpoint=p.id===cfg.from||p.id===cfg.to;
    const r=endpoint?7:3.6+.7*Math.sin(now*3+p.id);
    circle(p,(r+2)*unit,'white');circle(p,r*unit,endpoint?'#1647a2':'#344961');
    const text=(endpoint?(p.id===cfg.from?'起点 ':'终点 '):'')+p.name;
    const y=p.y-(endpoint?24:10)*unit;
    g.lineWidth=3*unit;g.strokeStyle='#fff';g.strokeText(text,p.x,y);g.fillStyle='#203655';g.fillText(text,p.x,y);
  }
  for(const order of active.orders){
    const age=t-order.t;
    if(age<0||age>2)continue;
    const p=nodes[order.from];
    g.globalAlpha=1-age/2;
    circle(p,(12+age*60)*unit,'#9e20c6',false);circle(p,10*unit,'#ab27d6');
    for(const e of route(order.from,order.to))stroke(e.points,'#ae2bcc',14);
    g.globalAlpha=1;
  }
  g.shadowBlur=14;g.shadowColor='#1a82ff';
  circle(car,(18+3*Math.sin(now*5))*unit,'#165fee',false);circle(car,13*unit,'#1248c1');
  g.shadowBlur=0;g.fillStyle='white';g.fillText('我',car.x,car.y+4*unit);
  g.restore();
  if(!local)projection(index);
  $('clock').textContent=clock(cfg.start+t,true);
  $('status').textContent=t<0?'出发前':t>=active.duration?'已抵达':'在途 '+duration(t);
  $('time').textContent=local&&t<active.duration?'—':duration(active.duration);
  $('speed').textContent=Math.round(local?speed(path[0],row):t<0||t>=active.duration?0:seg.v)+' km/h';
  $('caption').textContent=local?'抵达后结算':'预计全程';
  const orders=active.orders.map(o=>clock(cfg.start+o.t)+' '+label(o.from)+' → '+label(o.to)).join('　');
  const diff=base.duration-alt.duration;
  $('note').textContent=local?'起点首段实测速度 · 周边路况可见':active===base?'原始通勤　·　无额外订单':orders?orders+'　 ·　'+(diff>=0?'节省 ':'增加 ')+duration(Math.abs(diff)):'未投放额外订单';
  $('progress').value=t;
  $('play').textContent=playing?'暂停':t===active.duration?'重播':'播放';
}
function animate(ms){
  const elapsed=Math.min(.1,(ms-previous)/1000);previous=ms;
  if(playing){
    t=Math.min(active.duration,t+elapsed*($("pace").value==="1"?1/60:t<0?2.5:1.35));
    if(t>=active.duration){
      if(movie&&active===base)select(alt,-16);
      else playing=movie=false;
    }
  }
  render(ms/1000,elapsed);requestAnimationFrame(animate);
}
window.onresize=resize;resize();load(preset,demo);requestAnimationFrame(animate);
