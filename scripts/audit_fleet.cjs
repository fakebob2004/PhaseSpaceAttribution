'use strict';
// node scripts/audit_fleet.cjs [--model city|dual|merge|habit] [--minutes 30] [--cars N] [--delay S] [--gain A]
// Operational diagnostics for one run. No fitted parameter search or seed sweep.
const Fleet=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/fleet.js');
const {twoRoads}=require('./two_roads.cjs');
const {parseArgs}=require('node:util');
const {values}=parseArgs({options:Object.fromEntries(['minutes','cars','delay','gain','model','z0','coupling'].map(k=>[k,{type:'string'}]))});
const duration=Number(values.minutes??30)*60;
if(!Number.isInteger(duration)||duration<1800||duration>3600)throw Error('minutes 必须在 30–60 之间');
const cfg={};
for(const k of ['cars','delay','gain'])if(k in values){
  cfg[k]=Number(values[k]);
  if(!Number.isFinite(cfg[k])||cfg[k]<0||k==='cars'&&(!Number.isInteger(cfg[k])||!cfg[k]))throw Error(k);
}
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const warmup=duration-1200;
function roads(w){
  const groups=new Map();
  for(const l of w.net.all){
    const key=l.from+'>'+l.to;
    if(!groups.has(key))groups.set(key,{lanes:[],line:l.edge.line,free:l.free*3.6,length:l.length});
    groups.get(key).lanes.push(l);
  }
  return [...groups.values()];
}
function observe(w,network){
  const jam=new Set(),speed=[],sum=Array(12).fill(0),length=Array(12).fill(0);
  let count=0,queued=0;
  for(const road of network){
    let slow=0,n=0,total=0;
    for(const lane of road.lanes){
      queued+=lane.queue.length;
      for(const c of lane.cars){
        const v=c.v*3.6;
        if(v<15)slow++;
        total+=v;n++;
      }
    }
    count+=n;
    if(slow>=3)jam.add(speed.length);
    const v=n?total/n:road.free;
    speed.push(v);
    sum[road.line]+=v*road.length;length[road.line]+=road.length;
  }
  if(count+w.parked+queued!==w.created||queued!==w.queued)throw Error('车辆守恒检查失败 '+w.time);
  return {jam,speed,lines:sum.map((s,i)=>s/length[i])};
}
function jac(a,b){
  let common=0;
  for(const i of a)if(b.has(i))common++;
  return a.size+b.size?common/(a.size+b.size-common):1;
}
// Mean-subtracted Hann periodogram on all 1200 one-second measurements.
function spectrum(x,line){
  const n=x.length,m=mean(x),y=x.map(v=>v-m),e=y.reduce((s,v)=>s+v*v,0);
  if(!Number.isFinite(e)||e<1e-10)return {line,pass:false,reason:'无有效波动'};
  const windowed=y.map((v,i)=>v*(1-Math.cos(2*Math.PI*i/(n-1)))/2);
  const power=[];
  for(let k=1;k<=n/2;k++){
    let re=0,im=0;
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i*k/n;
      re+=windowed[i]*Math.cos(a);im+=windowed[i]*Math.sin(a);
    }
    power.push(re*re+im*im);
  }
  const total=power.reduce((s,v)=>s+v,0),peak=Math.max(...power)/total;
  const entropy=-power.reduce((s,v)=>s+(v?v/total*Math.log(v/total):0),0)/Math.log(power.length);
  let decay=null,rebound=0;
  for(let lag=1;lag<=300;lag++){
    let corr=0;
    for(let i=lag;i<n;i++)corr+=y[i]*y[i-lag];
    corr=Math.abs(corr/e);
    if(decay===null&&corr<1/Math.E)decay=lag;
    if(lag>=60)rebound=Math.max(rebound,corr);
  }
  return {line,peak,entropy,decay,rebound,pass:peak<.1&&entropy>.55&&decay!==null&&decay<=30&&rebound<.35};
}
// Fixed 60 s windows, stride 10 s. Require distributed growth well before
// saturation. A discrete event can give a large endpoint ratio on its own.
function growth(d,from,plateau){
  const y=d.slice(from,from+61).map(Math.log);
  if(!y.every(Number.isFinite))return null;
  const m=mean(y),slope=y.reduce((s,v,i)=>s+(i-30)*v,0)/18910;
  const variance=y.reduce((s,v)=>s+(v-m)**2,0);
  const r2=variance?slope*slope*18910/variance:0;
  const rise=y[60]-y[0];
  const jump=Math.max(...y.slice(1).map((v,i)=>v-y[i]));
  if(rise<Math.log(4)||slope<=0||jump>.4*rise||r2<.85||d[from+60]>.8*plateau)return null;
  return {from,to:from+60,ratePerSecond:slope,r2,factor:Math.exp(rise),maxJumpFraction:jump/rise};
}
const model=values.model??'city';
if(!['city','dual','merge','habit'].includes(model))throw Error('model: city | dual | merge | habit');
if(model==='habit'){
  cfg.habit=true;
  cfg.z0=Number(values.z0??-2);
  cfg.coupling=Number(values.coupling??1);
}else if('z0' in values||'coupling' in values)throw Error('z0 和 coupling 仅用于 habit');
const create=options=>model==='city'?new Fleet(options):twoRoads(options,model!=='dual');
const a=create({...cfg,shift:0}),b=create({...cfg,shift:.1});
const events={signal:null,route:null};
let completed=0;
function decisions(world){
  const log=new Map(),next=world.next.bind(world);
  world.next=(car,node)=>{
    const lane=next(car,node);
    if(world.time>=600&&world.outgoing[node].length>1){
      log.set(car.id,{node,to:lane.to,origin:car.origin,destination:car.destination});
    }
    return lane;
  };
  return log;
}
const left=decisions(a),right=decisions(b);
function compare(){
  if(!events.signal){
    const i=a.signals.findIndex((s,j)=>s.phase!==b.signals[j].phase);
    if(i>=0)events.signal={time:a.time,node:a.signals[i].incoming[0].to};
  }
  if(!events.route)for(const [id,x] of left){
    const y=right.get(id);
    if(y&&x.node===y.node&&x.origin===y.origin&&x.destination===y.destination&&x.to!==y.to){
      events.route={time:a.time,id,...x,other:y.to};break;
    }
  }
  left.clear();right.clear();
}
const ra=roads(a),rb=roads(b),d=[],queue=[],jams=[],overlap=[],lines=Array.from({length:12},()=>[]);
let persistent;
for(let t=0;t<=duration;t++){
  if(t)for(let i=0;i<20;i++){
    a.step();b.step();
    if(t>600)compare();
  }
  if(t===warmup)completed=a.exited;
  const p=observe(a,ra),q=observe(b,rb);
  if(t<=600&&p.speed.some((v,i)=>v!==q.speed[i]))throw Error('投放前轨迹不同');
  d.push(Math.sqrt(mean(p.speed.map((v,i)=>(v-q.speed[i])**2))));
  queue.push(a.queued);
  overlap.push(jac(p.jam,q.jam));
  if(t<warmup)continue;
  jams.push(p.jam);
  if(!persistent)persistent=new Set(p.jam);
  for(const i of persistent)if(!p.jam.has(i))persistent.delete(i);
  if(t>warmup)p.lines.forEach((v,i)=>lines[i].push(v));
}
if(a.probe?.id!==b.probe?.id||a.probe?.time!==b.probe?.time){
  throw Error('未能对同一辆车施加出发微扰');
}
const begin=mean(queue.slice(warmup,warmup+300)),end=mean(queue.slice(-300));
const boundary={conserved:true,peak:Math.max(...queue),begin,end,pass:end-begin<=.05*a.created&&end<.5*a.created};
const lags={};
for(let lag=300;lag<=600;lag+=60){
  const pairs=jams.slice(lag).map((jam,i)=>jac(jam,jams[i]));
  lags[lag]={mean:mean(pairs),max:Math.max(...pairs)};
}
const fraction=persistent.size/(jams.at(-1).size||1);
const migration={constant:persistent.size,final:jams.at(-1).size,fraction,lags,
  pass:jams.at(-1).size>0&&fraction<.1&&Object.values(lags).every(x=>x.max<.35)};
const corridors=lines.map(spectrum).filter(c=>ra.some(r=>r.line===c.line));
const broadband={corridors,pass:corridors.every(c=>c.pass)};
const plateau=mean(d.slice(-300)),windows=[];
for(let i=600;i+60<=duration-300;i+=10){
  const fit=growth(d,i,plateau);
  if(fit)windows.push(fit);
}
const finalOverlap=mean(overlap.slice(-300));
const sensitivity=!a.probe?{pass:false,reason:"未找到满足入口条件的微扰车辆",windows:[],plateau:null,finalOverlap:null,final:null,trace:[]}:{windows,plateau,finalOverlap,final:overlap.at(-1),
  trace:d.flatMap((v,t)=>t%(t<=1200?10:60)===0?[[t,v]]:[]),
  pass:windows.length>0&&finalOverlap<.35&&overlap.at(-1)<.35};
console.log(JSON.stringify({
  events,completedLast20:a.exited-completed,
  config:{model,z0:cfg.z0,coupling:cfg.coupling,cars:a.created,gain:a.gain,delay:a.delay,seconds:duration,warmup,shiftSeconds:.1,departure:a.probe??null},
  rules:[
    '每秒核对两城车辆守恒。末20分钟首尾各5分钟平均排队增幅不超过车队5%，末段排队低于半数。',
    '同方向至少3辆车低于15 km/h。末20分钟每秒都堵的路段除以末秒拥堵路段须低于10%。5至10分钟各整分钟时差所有配对 Jaccard 均低于0.35。两集合皆空按1计。',
    '按长度加权的走廊速度，空路按限速。末20分钟各有路段的走廊最大频点占比<0.1，归一谱熵>0.55，绝对自相关30秒内降到1/e以下，60到300秒回升峰值<0.35。',
    '全网方向路速均方根差 km/h。第600秒后首辆入口无排队且前车在6至25米范围的普通车出发推迟0.1秒。自600秒至末5分钟前每10秒检查60秒对数线性窗，增长至少4倍，单步贡献不超过40%，R²≥0.85，末值不超过末5分钟均距80%。末5分钟平均及末秒跨城 Jaccard 均<0.35。该增长率为有限扰动诊断，不是严格 Lyapunov 证明。'
  ],boundary,migration,broadband,sensitivity,
  pass:[boundary,migration,broadband,sensitivity].every(g=>g.pass)
},(_,v)=>typeof v==='number'?Number(v.toPrecision(6)):v,2));
