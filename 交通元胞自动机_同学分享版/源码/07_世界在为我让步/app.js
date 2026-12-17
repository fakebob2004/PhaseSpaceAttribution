'use strict';
const $=id=>document.getElementById(id);
const {nodes,stops,edges,route,speed,evaluate}=City;
const g=$('map').getContext('2d'),plot=$('plot').getContext('2d');
let cfg,base,alt,path,active,t,playing=false,movie=false,local=false,previous=0;
let W,H,scale,X,Y;
const preset={from:7,to:27,start:480,gain:66,seed:4921};
const demo=[{from:23,to:34,t:-12}];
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
  load(preset,demo);local=false;sense();select(base,0);movie=playing=true;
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
    const order=alt.orders[area.children.length]||{from:null,to:14,t:-12};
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
  const config={start,seed:4921+start-480,gain:+$('gain').value,from:+$('from').value,to:+$('to').value};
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
function resize(){
  W=innerWidth;H=innerHeight;
  const d=Math.min(2,devicePixelRatio);
  $('map').width=W*d;$('map').height=H*d;g.setTransform(d,0,0,d,0,0);
  scale=Math.min(W/1160,H/825);
  X=W/2-485*scale;Y=H*.505-200*scale;
}
function line(p,q,color,width){
  g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function circle(p,r,color,fill=true){
  g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);
  if(fill){g.fillStyle=color;g.fill()}else{g.strokeStyle=color;g.lineWidth=1.5;g.stroke()}
}
function point(p,q,f){return {x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f}}
const colors=['#ff394f','#ff6941','#ffb858','#b0ec95','#20e6ad','#2affd7'];
function road(e,row,now){
  const p=nodes[e.u],q=nodes[e.v],v=speed(e,row);
  const visible=!local||e.u===cfg.from||e.v===cfg.from;
  const color=visible?colors[Math.min(5,Math.floor(v/11))]:'#20344a';
  const pulse=Math.sin(now*(v<25?5:2)+e.line);
  const mine=path.some(r=>r.id===e.id);
  if(e.over){
    line(p,q,'#010711',29);
    line(p,q,'#72849d',20);
  }
  if(mine)line(p,q,'#ffedaa',16);
  line(p,q,'#06101d',mine?13:11);
  g.globalAlpha=.15+.06*pulse;line(p,q,color,18);g.globalAlpha=1;
  line(p,q,color,(e.ramp?4:6)+pulse*.6);
  if(!visible)return;
  const count=Math.floor(3+row[e.line]*5);
  for(let i=0;i<count;i++){
    const f=(travel[e.id]+i/count)%1;
    const a=point(p,q,f),b=point(p,q,Math.min(1,f+.014));
    line(a,b,'#ffffffba',2);
    const c=point(q,p,f);c.y+=2;circle(c,1.1,'#051220');
  }
}
function projection(index){
  plot.clearRect(0,0,300,158);
  for(const result of [base,alt]){
    const ink=result===base?'#b0bfdb':'#54fdd2';
    plot.beginPath();let x,y;
    for(let i=0;i<=index;i++){
      const r=result.rows[i];
      x=150+60*(r[1]-r[2]);y=79+31*(r[7]-r[8]);plot.lineTo(x,y);
    }
    plot.strokeStyle=ink;plot.globalAlpha=.55;plot.lineWidth=2;plot.stroke();
    plot.globalAlpha=1;plot.fillStyle=ink;plot.beginPath();plot.arc(x,y,6,0,7);plot.fill();
  }
}
const travel=edges.map(()=>0);
function render(now,elapsed){
  const index=20+Math.floor(t),row=active.rows[index];
  for(const e of edges)travel[e.id]+=elapsed*speed(e,row)*.002/e.length;
  const seg=active.segments.find(s=>s.end>t)||active.segments.at(-1);
  const f=seg.start+(seg.finish-seg.start)*Math.max(0,t-seg.t)/(seg.end-seg.t);
  const car=point(nodes[seg.e.from],nodes[seg.e.to],f);
  g.fillStyle='#030914';g.fillRect(0,0,W,H);
  g.save();g.translate(X,Y);g.scale(scale,scale);g.lineCap='round';
  const glow=g.createRadialGradient(car.x,car.y,1,car.x,car.y,450);
  glow.addColorStop(0,'#133451');glow.addColorStop(1,'#050d1b');
  g.fillStyle=glow;g.fillRect(-X/scale,-Y/scale,W/scale,H/scale);
  for(let j=-8;j<22;j++)for(let i=-14;i<39;i++){
    g.fillStyle=(i*j)%3?'#213c542f':'#38607b22';
    g.fillRect(i*34+j*4,j*26-i*1.5,27,17);
  }
  for(const over of [false,true])for(const e of edges)if(e.over===over)road(e,row,now);
  g.font='bold 13px monospace';g.textAlign='center';
  for(const p of stops){
    const endpoint=p.id===cfg.from||p.id===cfg.to;
    circle(p,endpoint?10:6,'#061322');circle(p,endpoint?7:3,endpoint?'#ffdf82':'#abd7ed');
    g.fillStyle=endpoint?'#ffebac':'#b7cdde';
    g.fillText((endpoint?(p.id===cfg.from?'起点 ':'终点 '):'')+p.name,p.x,p.y-(endpoint?28:16));
  }
  for(const order of active.orders){
    const age=t-order.t;
    if(age<0||age>2)continue;
    const p=nodes[order.from];
    g.globalAlpha=1-age/2;
    circle(p,12+age*60,'#e086ff',false);circle(p,10,'#db6fff');
    for(const e of route(order.from,order.to))line(nodes[e.from],nodes[e.to],'#ed96ff',4);
    g.globalAlpha=1;
  }
  g.shadowBlur=20;g.shadowColor='#fff9cf';
  circle(car,19+3*Math.sin(now*5),'#ffea91',false);circle(car,12,'white');
  g.shadowBlur=0;g.fillStyle='#051221';g.fillText('我',car.x,car.y+4);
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
    t=Math.min(active.duration,t+elapsed*(t<0?2.5:1.35));
    if(t>=active.duration){
      if(movie&&active===base)select(alt,-13);
      else playing=movie=false;
    }
  }
  render(ms/1000,elapsed);requestAnimationFrame(animate);
}
window.onresize=resize;resize();load(preset,demo);requestAnimationFrame(animate);
