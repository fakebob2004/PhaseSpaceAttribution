'use strict';
const $=id=>document.getElementById(id);
const {nodes,stops,edges,route,speed,evaluate}=City;
const g=$('map').getContext('2d'),plot=$('plot').getContext('2d');
let cfg,base,alt,path,active,t,playing=false,movie=false,local=false,previous=0;
let W,H,scale,X,Y;
let savedDemo;
const {preset,demo}=recordedTrip;
const pad=n=>String(n).padStart(2,'0');
function clock(minutes,seconds=false){
  const s=(Math.round(minutes*60)%86400+86400)%86400;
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
  $('progress').min=-result.lead;
  $('progress').max=result.duration;
  $('begin').textContent=clock(cfg.start-result.lead);
  $('depart').textContent=clock(cfg.start)+' 出发';
  $('end').textContent=local?'抵达':clock(cfg.start+result.duration,true)+' 抵达';
}
function load(config,orders,checked){
  cfg=config;path=route(cfg.from,cfg.to);
  if(checked){[base,alt]=checked}
  else if(config===preset&&savedDemo){
    [base,alt]=savedDemo;
  }else{
    cfg={...config,horizon:Math.max(config.horizon||45,...orders.map(o=>1-o.t))};
    const cache=config===preset?recordedTrip.traces:[];
    base=Commute.resolve(path,evaluate(cfg),cache[0]);
    alt=orders.length?Commute.resolve(path,evaluate(cfg,orders),cache[1]):{...base,orders:[]};
    if(config===preset){alt.target=recordedTrip.target;savedDemo=[base,alt]}
  }
  flowRun=null;
  playing=movie=false;select(alt,0);
}
function sense(){
  $('plot').height=local?158:392;
  $('sense').textContent=local?'家门口路口':'导航报时';
  $('phase').querySelector('small').textContent=local?'起点路口 · '+label(cfg.from):'全城负载 × 前方车速';
  select(active,t);
}
$('sense').onclick=()=>{local=!local;sense()};
$('movie').onclick=()=>{
  switchView(true);resize();load(preset,demo);local=false;sense();select(base,0);movie=playing=true;
};
$('play').onclick=()=>{
  if(t>=active.duration)t=active===base?0:Math.max(-active.lead,Math.min(0,...alt.orders.map(o=>o.t))-1);
  playing=!playing;
};
$('skip').onclick=()=>{t=0;flowRun=null;switchView(true)};
$('progress').oninput=e=>{movie=playing=false;flowRun=null;t=+e.target.value};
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
    const lead=document.createElement('input');
    lead.type='number';lead.min=1;lead.step=1;lead.required=true;lead.value=-order.t;
    lead.setAttribute('aria-label','提前分钟');div.append(lead);
    const time=div.children[2],start=()=>$('start').valueAsNumber/60000;
    lead.oninput=()=>{if(lead.value)time.value=clock(start()-lead.valueAsNumber)};
    time.oninput=()=>{lead.value=(start()-time.valueAsNumber/60000+1440)%1440||1440};
    area.append(div);
  }
}
$('setup').onclick=()=>{
  movie=playing=false;
  $('from').innerHTML=options(cfg.from);$('to').innerHTML=options(cfg.to);
  $('start').value=clock(cfg.start);$('gainValue').value=$('gain').value=cfg.gain;
  $('horizon').value=cfg.horizon||45;
  $('budget').value=Math.max(1,alt.orders.length);$('orders').replaceChildren();editOrders();
  $('info').textContent=local?'路口模式按出发时首段车速搜索。':'导航模式按全程用时搜索。';
  if(alt.target){
    const {line,order,logGain}=alt.target;
    $('info').textContent+=' 上次靶向选中提前 '+(-order.t)+' 分钟，主要贡献来自走廊 '+(line+1)+'，整条订单的负载方向导数为 −'+Math.exp(logGain).toExponential(2)+'。';
  }
  $('panel').showModal();
};
$('start').oninput=()=>{
  for(const div of $('orders').children)div.children[3].oninput();
};
$('gain').oninput=e=>$('gainValue').value=e.target.value;
$('close').onclick=()=>$('panel').close();
$('budget').onchange=editOrders;
$('settings').onsubmit=async e=>{
  e.preventDefault();
  const start=$('start').valueAsNumber/60000;
  const config={start,horizon:$('horizon').valueAsNumber,gain:+$('gain').value,from:+$('from').value,to:+$('to').value};
  if(config.from===config.to){$('info').textContent='请选两个不同的通勤节点。';return}
  let orders=[],checked;
  if(!Number.isSafeInteger(config.horizon)||config.horizon<1)return;
  if(e.submitter===$('auto')){
    const candidates=[],budget=+$('budget').value;
    const itinerary=route(config.from,config.to);
    const pause=async text=>{
      $('info').textContent=text;
      await new Promise(resolve=>setTimeout(resolve,40));
    };
    const controls=$('settings').querySelectorAll('button:not(#close),input,select');
    controls.forEach(c=>c.disabled=true);
    try{
      await pause('正在反传出发负载，筛选提前  '+config.horizon+' 分钟内的订单…');
      if(!$('panel').open)return;
      City.search(config,budget,local,candidates);
      await pause('复算原始通勤…');
      if(!$('panel').open)return;
      const unchanged=Commute.resolve(itinerary,evaluate(config));
      let winner=unchanged;
      const score=r=>local?-r.segments[0].v:r.duration;
      for(const [i,candidate] of candidates.entries()){
        await pause('逐车复核候选 '+(i+1)+' / '+candidates.length);
        if(!$('panel').open)return;
        const trip=Commute.resolve(itinerary,candidate);
        if(score(trip)<score(winner))winner=trip;
      }
      checked=[unchanged,winner===unchanged?{...unchanged}:winner];
      orders=winner.orders;
    }finally{controls.forEach(c=>c.disabled=false)}
  }else{
    for(const div of $('orders').children){
      const [a,b,,minutes]=div.children;
      if(a.value==='')continue;
      const delta=minutes.valueAsNumber;
      if(!Number.isSafeInteger(delta)||delta<1||a.value===b.value){
        $('info').textContent='请检查打车起终点和提前时间。';return;
      }
      orders.push({from:+a.value,to:+b.value,t:-delta});
    }
  }
  load(config,orders,checked);
  select(alt,0);switchView(true);sense();$('panel').close();
  t=Math.max(-active.lead,Math.min(0,...alt.orders.map(o=>o.t))-.7);playing=true;
};
let zoom=1,pan;
$('map').onwheel=e=>{
  e.preventDefault();
  if(follow)return;
  const next=Math.min(8,Math.max(1,zoom*Math.exp(-e.deltaY*.0016)));
  X=e.clientX+(X-e.clientX)*next/zoom;
  Y=e.clientY+(Y-e.clientY)*next/zoom;
  scale*=next/zoom;zoom=next;
  if(zoom===1)resize();
};
$('map').onpointerdown=e=>{
  if(follow)return;
  e.target.setPointerCapture(e.pointerId);pan={x:e.clientX-X,y:e.clientY-Y};
};
$('map').onpointermove=e=>{if(pan){X=e.clientX-pan.x;Y=e.clientY-pan.y}};
$('map').onpointerup=$('map').onpointercancel=()=>pan=null;
$('map').ondblclick=()=>{switchView(false);resize()};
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
  if(fill){g.fillStyle=color;g.fill()}else{g.strokeStyle=color;g.lineWidth=1.5/viewScale;g.stroke()}
}
const network=new Flow.Network(City);
const streets=edges.map(Streets.prepare);
const camera=new Drive.Camera();
let flowTime,flowRun,flowSecond,flowRow,follow=false,view,viewScale;
function switchView(value){
  follow=value;
  $('follow').classList.toggle('active',follow);
  $('overview').classList.toggle('active',!follow);
  document.body.classList.toggle('following',follow);
}
$('follow').onclick=()=>switchView(true);
$('overview').onclick=()=>{resize();switchView(false)};
function simulate(){
  if(flowRun!==active||t<flowTime){
    flowRun=active;flowTime=t;
    network.reset(City.loadAt(active,t*60));flowSecond=null;
  }
  while(t-flowTime>1e-9){
    const dt=Math.min(.05,(t-flowTime)*60);
    const sec=Math.floor(60*flowTime);
    if(sec!==flowSecond){flowRow=City.loadAt(active,sec);flowSecond=sec}
    network.step(flowRow,dt);
    flowTime+=dt/60;
  }
}
function stroke(points,color,width){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();
  for(const [x,y] of points)g.lineTo(x,y);
  g.stroke();
}
function visibleLanes(e){
  const sim=active.corridor;
  if(t>=-1/3&&sim.index.has(e.id))return [sim.lane(e,false),sim.lane(e,true)];
  return [network.lanes[e.id],network.reverse[e.id]];
}
function road(e,row,now,bounds){
  const geo=streets[e.id];
  if(geo.minX>bounds.right||geo.maxX<bounds.left||geo.minY>bounds.bottom||geo.maxY<bounds.top)return;
  const v=speed(e,row);
  const mine=path.some(r=>r.id===e.id);
  const [lane,reverse]=visibleLanes(e);
  const count=lane.group.length*(e.one?1:2);
  const width=Math.max(count*3.8,(e.over?7:e.ramp?4:e.kind==='residential'?2.5:5)/viewScale);
  if(e.over){
    g.shadowColor='#28304490';g.shadowBlur=6;g.shadowOffsetY=5;
    stroke(e.points,'#fff',width+6/viewScale);
    g.shadowBlur=0;g.shadowOffsetY=0;
  }
  if(mine){
    stroke(e.points,'#072e74',width+10/viewScale);
    stroke(e.points,'#87ebff',width+5/viewScale);
  }
  g.globalAlpha=.18+.07*Math.sin(now*(v<15?6:2)+e.line);
  stroke(e.points,'#69869d',width+3/viewScale);
  g.globalAlpha=1;
  const speeds=Streets.speeds(lane,reverse,geo.spans.length,v);
  Streets.paint(g,geo,speeds,width,e.tunnel?2:viewScale>1?1:0);
  g.globalAlpha=1;
  if(viewScale>1.2&&count>1){
    g.save();g.lineWidth=.2;g.strokeStyle='#ffffffde';
    for(let i=1;i<count;i++){
      g.setLineDash(!e.one&&i===count/2?[]:[3,4]);
      const offset=width*(i/count-.5);
      g.beginPath();
      for(let k=0;k<e.points.length;k++){
        const [x,y]=e.points[k],a=e.points[Math.max(0,k-1)],b=e.points[Math.min(e.points.length-1,k+1)];
        const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
        g.lineTo(x-offset*Math.sin(angle),y+offset*Math.cos(angle));
      }
      g.stroke();
    }
    g.restore();
  }
  Streets.cars(g,e,lane,false,width,viewScale);
  Streets.cars(g,e,reverse,true,width,viewScale);
}
function junction(row){
  const home=nodes[cfg.from];
  plot.fillStyle='#eff5fa';plot.fillRect(0,0,300,158);
  plot.save();plot.translate(150,79);plot.scale(1.4,1.4);plot.translate(-home.x,-home.y);
  for(const e of edges){
    if(e.u!==cfg.from&&e.v!==cfg.from)continue;
    const [lane,reverse]=visibleLanes(e),geo=streets[e.id];
    Streets.paint(plot,geo,Streets.speeds(lane,reverse,geo.spans.length,speed(e,row)),10);
    Streets.cars(plot,e,lane,false,10,1.4);
    Streets.cars(plot,e,reverse,true,10,1.4);
  }
  plot.restore();
}
// Compare the same physical intervals, sampled at each driver's arrival there.
function projection(seg,f){
  bands(seg,f);
  plot.save();
  plot.translate(0,158);
  plot.clearRect(0,0,300,234);
  const project=(x,y,v)=>[22+158*x+94*y,204-42*y-2.14*v];
  plot.fillStyle='#dbf7eb';plot.beginPath();
  for(const corner of [[0,0,55],[1,0,55],[1,1,55],[1,1,70],[0,1,70],[0,0,70]]){
    plot.lineTo(...project(...corner));
  }
  plot.fill();
  plot.font='bold 15px system-ui';plot.fillStyle='#087456';
  plot.fillText('畅通 ≥ 55 km/h',10,19);
  plot.strokeStyle='#aec4cc';plot.lineWidth=1;
  for(const v of [0,55,70]){
    plot.beginPath();
    for(const [x,y] of [[0,0],[1,0],[1,1],[0,1],[0,0]])plot.lineTo(...project(x,y,v));
    plot.stroke();
  }
  for(const x of [0,1])for(const y of [0,1]){
    plot.beginPath();plot.moveTo(...project(x,y,0));plot.lineTo(...project(x,y,70));plot.stroke();
  }
  plot.fillStyle='#465e70';plot.fillText('横向负载 →',22,225);plot.fillText('纵向 ↗',224,198);
  const split=Math.min(Infinity,...alt.orders.map(o=>o.t));
  for(const r of [base,alt]){
    if(r===alt&&t<split)continue;
    const ink=r===base?'#ce4259':'#009d9c';
    function point(time){
      const row=City.loadAt(r,time*60);
      const rms=(a,b)=>Math.sqrt(row.slice(a,b).reduce((s,x)=>s+x*x,0)/(b-a));
      const scale=x=>.5+.5*Math.tanh(1.65*(x-1.65));
      const v=time<0?speed(path[0],row):time>=r.duration?speed(path.at(-1),row):
        r.segments.find(s=>s.end>time).v;
      return {xy:project(scale(rms(0,5)),scale(rms(5,12)),v),v};
    }
    const history=Math.max(-r.lead,t-6,r===alt?split:-Infinity);
    plot.strokeStyle=ink;plot.lineJoin='round';
    let prev=point(history).xy;
    for(let i=1;i<=72;i++){
      const next=point(history+(t-history)*i/72).xy;
      plot.globalAlpha=.08+.86*(i/72)**3;plot.lineWidth=1+3*i/72;
      plot.beginPath();plot.moveTo(...prev);plot.lineTo(...next);plot.stroke();
      prev=next;
    }
    const {xy,v}=point(t);
    plot.globalAlpha=1;plot.fillStyle=ink;plot.strokeStyle='white';plot.lineWidth=2;
    if(v>=55){
      plot.fillStyle='#43e59e';plot.beginPath();plot.arc(...xy,11,0,Math.PI*2);plot.fill();
      plot.fillStyle=ink;
    }
    plot.shadowColor=v>=55?'#00c57e':ink;plot.shadowBlur=10;
    plot.beginPath();plot.arc(...xy,r===base?8:6,0,Math.PI*2);plot.fill();plot.stroke();
    plot.shadowBlur=0;
    plot.fillText((r===base?'原 ':'投 ')+Math.round(v),r===base?160:231,19);
  }
  plot.restore();
}
function bands(seg,f){
  plot.clearRect(0,0,300,328);
  const here=path.indexOf(seg.e);
  const distance=path.slice(0,here).reduce((sum,e)=>sum+e.length,0)+seg.e.length*f;
  plot.font='bold 19px system-ui';
  for(const [r,y,name] of [[base,13,'原始'],[alt,87,'放车后']]){
    const routeSamples=r.segments;
    let i=0;
    plot.fillStyle='#293b56';plot.fillText(name,4,y+18);
    for(let j=0;j<30;j++){
      const x=distance+j*.01;
      while(i<routeSamples.length&&routeSamples[i].kmEnd<x-1e-8)i++;
      if(i===routeSamples.length)break;
      const v=routeSamples[i].v;
      if(!j)plot.fillText(Math.round(v)+' km/h',180,y+18);
      plot.fillStyle=v<15?'#d73d56':v<40?'#e79f2b':'#009772';
      plot.fillRect(4+j*9.7,y+28,9.8,21);
    }
    if(r===active){plot.strokeStyle='#112c4f';plot.lineWidth=2;plot.strokeRect(3,y+26,294,25)}
  }
}
function render(now,elapsed){
  const row=City.loadAt(active,t*60);
  if(t>=-1/3)active.corridor.advance(t*60);
  simulate();
  const seg=active.segments.find(s=>s.end>t)||active.segments.at(-1);
  const f=seg.start+(seg.finish-seg.start)*Math.max(0,t-seg.t)/(seg.end-seg.t);
  const car=Flow.point(seg.e,f);
  g.fillStyle='#f5f7f6';g.fillRect(0,0,W,H);
  view=camera.update({path,seg,f,car,dt:elapsed,W,H,follow,X,Y,scale});
  viewScale=view.scale;
  const radius=Math.hypot(W,H)/viewScale;
  const bounds={left:car.x-radius,right:car.x+radius,top:car.y-radius,bottom:car.y+radius};
  if(camera.mix<1)Object.assign(bounds,{left:-Infinity,right:Infinity,top:-Infinity,bottom:Infinity});
  g.save();g.translate(view.x,view.y);g.rotate(view.angle);g.scale(viewScale,viewScale);g.lineCap='round';g.lineJoin='round';
  if(camera.mix>0){
    // Faint distance marks on the actual road geometry.
    g.globalAlpha=camera.mix*.42;
    for(const e of edges)stroke(e.points,'#cfd9df',13);
    g.globalAlpha=1;
  }
  for(const points of City.map.background){
    const first=points[0],last=points.at(-1);
    stroke(points,'#d8e1e4',Math.min(4,1.4/viewScale));
    if(points.length>3&&first[0]===last[0]&&first[1]===last[1]){
      g.fillStyle='#e7edee';g.fill();
    }
  }
  for(const over of [false,true])for(const e of edges)if(e.over===over)road(e,row,now,bounds);
  const unit=1/viewScale;
  g.font='bold '+12*unit+'px monospace';g.textAlign='center';
  for(const p of stops){
    const endpoint=p.id===cfg.from||p.id===cfg.to;
    const r=endpoint?7:3.6+.7*Math.sin(now*3+p.id);
    circle(p,(r+2)*unit,'white');circle(p,r*unit,endpoint?'#1647a2':'#344961');
    const text=(endpoint?(p.id===cfg.from?'起点 ':'终点 '):'')+p.name;
    g.save();g.translate(p.x,p.y);g.rotate(-view.angle);
    const y=-(endpoint?24:10)*unit;
    g.lineWidth=3*unit;g.strokeStyle='#fff';g.strokeText(text,0,y);g.fillStyle='#203655';g.fillText(text,0,y);g.restore();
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
  g.translate(car.x,car.y);g.rotate(-view.angle);
  g.shadowBlur=14;g.shadowColor='#1a82ff';
  circle({x:0,y:0},(18+3*Math.sin(now*5))*unit,'#165fee',false);circle({x:0,y:0},13*unit,'#1248c1');
  g.shadowBlur=0;g.fillStyle='white';if(camera.mix>.5){
    g.beginPath();g.moveTo(0,-10*unit);g.lineTo(8*unit,8*unit);
    g.lineTo(0,4*unit);g.lineTo(-8*unit,8*unit);g.fill();
  }else g.fillText('我',0,4*unit);
  g.restore();
  if(local)junction(row);else projection(seg,f);
  $('clock').textContent=clock(cfg.start+t,true);
  $('status').textContent=t<0?'出发前 '+duration(-t):t>=active.duration?'已抵达':'在途 '+duration(t);
  $('time').textContent=local&&t<active.duration?'—':duration(active.duration);
  $('speed').textContent=Math.round(t<0||t>=active.duration?0:seg.v)+' km/h';
  $('caption').textContent=local?'抵达后结算':active===base?'原始通勤':'投放方案';
  const orders=active.orders.map(o=>clock(cfg.start+o.t)+'（提前 '+(-o.t)+' 分） '+label(o.from)+' → '+label(o.to)).join('　');
  const diff=base.duration-alt.duration;
  $('note').textContent=local?'起点首段 '+Math.round(speed(path[0],row))+' km/h · 路口观测':active===base?'原始通勤　·　无额外订单':orders?orders+'　 ·　'+(diff>=0?'节省 ':'增加 ')+duration(Math.abs(diff)):'未投放额外订单';
  $('skip').hidden=t>=0;
  $('progress').value=t;
  $('play').textContent=playing?'暂停':t===active.duration?'重播':'播放';
}
function animate(ms){
  const elapsed=Math.min(.1,(ms-previous)/1000);previous=ms;
  if(playing){
    const next=Drive.advance(t,elapsed,+$('pace').value,active.duration);
    if(t<0&&next>=0&&movie)switchView(true);
    t=next;
    if(t>=active.duration){
      if(movie&&active===base){switchView(false);select(alt,demo[0].t-2)}
      else playing=movie=false;
    }
  }
  render(ms/1000,elapsed);requestAnimationFrame(animate);
}
window.onresize=resize;resize();switchView(true);camera.mix=1;load(preset,demo);requestAnimationFrame(animate);
