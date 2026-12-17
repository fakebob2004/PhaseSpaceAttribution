// 玉古路南向。西溪路口为入口，求是路口在第 227 格，浙大路口为出界断面。
const L=534,Q=227,C=466,GAP=4,T=1800,base={seed:1,peak:2100,green:49,offset:0,stop:34,change:true,advice:false};
const drivers=[
  {name:'谨慎',color:'#50d8be',max:8,acc:1,head:1.7,slow:.14,will:.34,rest:13},
  {name:'常规',color:'#f3f5fa',max:10,acc:2,head:1.35,slow:.085,will:.66,rest:9},
  {name:'积极',color:'#ffbd39',max:11,acc:2,head:1.05,slow:.045,will:.94,rest:6}
];
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:0;
function spread(xs){
  const m=mean(xs);
  return Math.sqrt(mean(xs.map(x=>(x-m)**2)));
}
// 车辆、秒数、用途确定随机数，策略切换不改变来车或驾驶员的随机扰动。
function noise(seed,t,id,k){
  let n=Math.imul(id+1,0x9e3779b1)^Math.imul(t+1,0x85ebca6b)^Math.imul(seed,0x27d4eb2d)^k;
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
// 如果每秒最多降 3 格/秒，braking[v] 为从下个时步开始制动到停车所需的格数。
const braking=Array.from({length:12},(_,v)=>Math.max(0,v-3)+Math.max(0,v-6)+Math.max(0,v-9));
function occupies(c,lane){return c.lane===lane||!!c.move}
function nearby(cars,x,lane,ignore){
  let ahead=null,behind=null;
  for(const c of cars)if(c!==ignore&&occupies(c,lane)){
    if(c.x>x)ahead=c;
    else {behind=c;break}
  }
  return {ahead,behind,front:ahead?ahead.x-x-GAP:Infinity,rear:behind?x-behind.x-GAP:Infinity};
}

function signals(t,cfg){
  const phase=(t+900-cfg.offset)%90;
  return {entry:t%90<62,main:phase<cfg.green,side:phase>=cfg.green+3&&phase<87,
    curb:(t+37)%150<cfg.stop,exit:(t+900-63)%90<48};
}
function rate(t,peak){
  if(t<300||t>=1500)return 840;
  if(t<540)return 840+(peak-840)*(t-300)/240;
  if(t<1260)return peak;
  return peak-(peak-840)*(t-1260)/240;
}
class Corridor{
 constructor(cfg={},live=false){
  this.cfg={...base,...cfg};this.live=live;this.t=0;
  this.r={cars:[],queue:[]};this.transit=[];this.cross=[];this.sideWait=[];
  this.changes=0;this.defer=new Map();this.advised=0;this.logs=[];this.frames=[];
  this.n=0;this.m=0;this.maxQ=0;this.maxExt=0;
 }
  enter(r){
    // 入口统一排队，左右道各最多接收一辆。空间相近时偏好右道。
    const room=[L,L];
    for(const c of r.cars)for(let j=0;j<2;j++)if(occupies(c,j))room[j]=c.x;
    for(let i=0;i<2&&r.queue.length&&Math.max(...room)>=GAP;i++){
      const c=r.queue.shift(),bias=[14,7,2][c.type];
      const lane=room[1]<GAP||room[0]>room[1]+bias?0:1;
      c.lane=c.side=lane;
      room[lane]=0;
      r.cars.push(c);
    }
  }
  plan(cars){
    // 前车先预留车道，后车再判断。跨线两秒内同时占用两道。
    for(const c of cars){
      if(c.move||c.x<16||c.x>=L-40||Math.abs(c.x-Q)<32||c.v<2||c.ready>this.t)continue;
      const d=drivers[c.type],own=nearby(cars,c.x,c.lane,c);
      const target=1-c.lane,other=nearby(cars,c.x,target);
      const desire=Math.min(c.v+d.acc,d.max);
      const back=other.behind?.v||0;
      const frontNeed=Math.ceil(Math.max(4,desire*d.head,desire+(desire-(other.ahead?.v??desire)),braking[c.v]-braking[other.ahead?.v||0]));
      const rearNeed=Math.ceil(Math.max(3,back*1.2,back+(back-c.v),braking[back]-braking[c.v]));
      if(other.front<frontNeed||other.rear<rearNeed||own.front<3)continue;
      if(own.ahead&&own.front+braking[own.ahead.v]<braking[c.v]+2)continue;
      const held=own.ahead&&own.ahead.v<d.max&&own.front<desire*d.head+7;
      const better=held&&other.front>own.front+5&&
        (!other.ahead||other.ahead.v>own.ahead.v||other.front>2*frontNeed);
      const keepRight=target===1&&!held&&other.front>3*d.max&&other.rear>rearNeed+6;
      if(!better&&!keepRight)continue;
      if(noise(this.cfg.seed,this.t,c.id,13)>(better?d.will:.18))continue;
      c.move={at:this.t,from:c.lane,to:target};
      this.changes++;
    }
  }

 step(){
  const {cfg,r,t}=this,seed=cfg.seed,s=signals(t,cfg);
  const entering=this.defer.get(t)||[];
  this.defer.delete(t);
  if(t<T&&noise(seed,t,0,1)<rate(t,cfg.peak)/3600){
    const p=noise(seed,t,0,3);
    const car={id:++this.n,start:t,type:p<.25?0:p<.75?1:2,x:0,v:0,move:null,ready:0};
    if(cfg.advice!==false&&this.logs[t-1-cfg.advice]?.park>=22&&noise(seed,t,0,7)<.5){
      this.defer.set(t+120,[car]);this.advised++;
    }else entering.push(car);
  }
  r.queue.push(...entering);
  if(t<T&&noise(seed,t,0,5)<620/3600){this.cross.push(t);this.m++}
  if(s.side&&(t+180-cfg.offset-cfg.green-3)%2===0&&this.cross.length)this.sideWait.push(t-this.cross.shift());
  if(s.entry)this.enter(r);
  if(cfg.change)this.plan(r.cars);
  const lead=[null,null];
  let park=0,near=0,far=0;
  for(const c of r.cars){
    const d=drivers[c.type],old=c.v;
    c.prev=c.x;c.prevSide=c.side;
    let v=Math.min(d.max,old+d.acc,L-c.x);
    for(let j=0;j<2;j++)if(occupies(c,j)){
      const front=lead[j];
      if(front){
        const gap=front.x-c.x-GAP;
        const follow=Math.max(1,Math.floor((gap+.55*front.v)/d.head));
        v=Math.min(v,Math.max(old-3,follow),gap+Math.max(0,front.v-3));
        while(v+braking[v]>gap+braking[front.v])v--;
        if(c.move?.at===t)v=Math.min(v,gap+Math.max(0,front.v-3)-1);
      }
      lead[j]={x:c.x,v:old};
    }
    // 信号与临时占道都按禁止越过的断面处理。变灯时以停车线约束为准。
    let stop=s.exit?L+100:L;
    if(s.curb&&c.x<C&&occupies(c,1))stop=C;
    if(!s.main&&c.x<Q)stop=Q;
    if(stop<=L)while(v+braking[v]>=stop-c.x)v--;
    if(v>Math.max(old-3,1)&&noise(seed,t,c.id,4)<d.slow)v--;
    c.v=v;c.brake=v<old;c.x+=v;
    if(c.move){
      c.side=(c.side+c.move.to)/2;
      if(t===c.move.at+1){c.lane=c.side=c.move.to;c.move=null;c.ready=t+1+d.rest}
    }
    if(c.v===0){
      park++;if(c.x<Q)near++;else far++;

    }
  }

  r.cars.sort((a,b)=>b.x-a.x||a.id-b.id);
  while(r.cars[0]?.x===L){
    const c=r.cars.shift();
    this.transit.push({id:c.id,time:t+1-c.start});
  }
  const ext=r.queue.length,waiting=this.n-this.transit.length-r.cars.length-ext;
  this.maxQ=Math.max(this.maxQ,park);this.maxExt=Math.max(this.maxExt,ext);
  this.logs.push({park,near,far,ext,waiting,other:this.cross.length,out:this.transit.length});
  if(this.live&&t<T)this.frames.push(r.cars.map(({id,x,v,type,side,prev,prevSide,brake})=>({id,x,v,type,side,prev,prevSide,brake})));
  this.t++;
 }
}
function run(config,live=false,check=null){
 const sim=new Corridor(config,live);
 while(sim.t<T||sim.n!==sim.transit.length||sim.cross.length){
  sim.step();if(check)check(sim);
  if(sim.t>7200)throw Error('未排空');
 }
 const main=sim.transit.map(c=>c.time),side=sim.sideWait;
 const stats={time:mean(main),other:mean(side),peak:sim.maxQ,
   ext:sim.maxExt,out:sim.logs[T-1].out,unfinished:sim.n-sim.logs[T-1].out,clear:sim.t-T,
   changes:sim.changes,advised:sim.advised,n:sim.n,m:sim.m,
   total:(main.reduce((a,b)=>a+b,0)+side.reduce((a,b)=>a+b,0))/60};
 return {stats,logs:sim.logs,frames:sim.frames,cfg:sim.cfg};
}
const cases=[
 ['需求上升','低峰值 1,100 辆/时','高峰值 2,100 辆/时',{peak:1100},{}],
 ['车辆换道','保持原车道','允许自主换道',{change:false},{}],
 ['路侧干扰','右道间歇受阻','右道保持畅通',{},{stop:0}],
 ['主路增绿','南向绿灯 49 秒','南向绿灯 61 秒',{},{green:61}],
 ['信号协调','两口同时启绿','求是路口晚启 30 秒',{},{offset:30}],
 ['导航时滞','路况滞后 60 秒','即时路况',{advice:60},{advice:0}],
 ['组合验证','晚高峰基准','消除干扰 ＋ 错开绿灯',{},{stop:0,offset:30}]
];
const seeds=20;
