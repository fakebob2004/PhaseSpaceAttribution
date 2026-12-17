// 1.5 m/格，1 s/步，每车占 3 格，静止时最少留 1 格。0 左道，1 右道。
const L=240, GAP=4, base={seed:1,demand:2250,strength:1,delay:60,adaptive:false,mix:0,change:true};
const drivers=[
  {name:'谨慎',color:'#50d8be',max:8,acc:1,head:1.7,slow:.14,will:.34,rest:13},
  {name:'常规',color:'#f3f5fa',max:10,acc:2,head:1.35,slow:.085,will:.66,rest:9},
  {name:'积极',color:'#ffbd39',max:11,acc:2,head:1.05,slow:.045,will:.94,rest:6}
];
const mixes=[[25,50,25],[70,20,10],[10,20,70],[0,100,0]];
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
class Traffic{
  constructor(config={},live=false){
    this.cfg={...base,...config};
    this.live=live;
    this.t=0;
    this.arrivals=0;
    this.trips=[];
    this.roads=[0,1].map(()=>({cars:[],queue:[],next:[0,0]}));
    this.logs=[];
    this.changes=[];
    this.frames=[];
    this.record();
  }
  record(){
    const n=this.roads.map(r=>r.cars.length+r.queue.length);
    const diff=n[0]-n[1];
    const window=this.logs.slice(-119).map(h=>h.diff);
    window.push(diff);
    this.logs.push({n,diff,sigma:spread(window)});
    if(this.live){
      this.frames.push(this.roads.map(r=>r.cars.map(c=>({...c}))));
      if(this.frames.length>127)this.frames.shift();
      while(this.changes.length&&this.changes[0].at<this.t-122)this.changes.shift();
    }
  }
  guidance(){
    const {strength,delay,adaptive}=this.cfg;
    const ref=this.t-delay;
    const past=this.logs[ref];
    const gain=adaptive?strength/(1+delay/40*(0.7+(past?.sigma||0)/5)):strength;
    const prob=0.5-0.5*gain*Math.tanh((past?.diff||0)/6);
    return {ref,past,gain,prob};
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
  plan(cars,a){
    // 前车先预留车道，后车再判断。跨线两秒内同时占用两道。
    for(const c of cars){
      if(c.move||c.x<16||c.x>=L-40||c.v<2||c.ready>this.t)continue;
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
      if(this.live)this.changes.push({...c.move,a,id:c.id,x:c.x,type:c.type,front:other.front,rear:other.rear,
        frontNeed,rearNeed,reason:better?'前车较慢，邻道空间更大':'右道畅通，返回右道'});
    }
  }
  step(){
    const t=this.t,{prob}=this.guidance(),{seed,demand,mix}=this.cfg;
    if(noise(seed,t,0,1)<demand/3600){
      const a=noise(seed,t,0,2)<prob?0:1;
      const p=noise(seed,t,0,3)*100,[care,normal]=mixes[mix];
      const type=p<care?0:p<care+normal?1:2;
      this.roads[a].queue.push({id:++this.arrivals,start:t,x:0,v:0,type,ready:0,move:null});
    }
    const exited=[];
    for(const [a,r] of this.roads.entries()){
      this.enter(r);
      if(this.cfg.change)this.plan(r.cars,a);
      // 每道保存前车本步移动前的位置和速度。两道约束同时生效，不允许穿越。
      const lead=[null,null];
      for(const c of r.cars){
        const d=drivers[c.type],old=c.v;
        c.prev=c.x;c.prevSide=c.side;
        const cap=c.x>=L-8?2:c.x>=L-20?5:c.x>=L-32?8:d.max;
        let v=Math.min(cap,d.max,old+d.acc);
        for(let j=0;j<2;j++)if(occupies(c,j)){
          const front=lead[j];
          if(front){
            const gap=front.x-c.x-GAP;
            const follow=Math.max(1,Math.floor((gap+.55*front.v)/d.head));
            v=Math.min(v,Math.max(old-3,follow),gap+Math.max(0,front.v-3));
            while(v+braking[v]>gap+braking[front.v])v--;
            if(c.move?.at===t)v=Math.min(v,gap+Math.max(0,front.v-3)-1);
          }else v=Math.min(v,L-c.x-(t<r.next[j]?1:0));
          lead[j]={x:c.x,v:old};
        }
        if(c.x<L-12&&v>Math.max(1,old-3)&&noise(seed,t,c.id,4)<d.slow)v--;
        c.v=v;c.brake=v<old;c.x+=v;
        if(c.move){
          c.side=(c.side+c.move.to)/2;
          if(t===c.move.at+1){
            c.lane=c.side=c.move.to;c.move=null;c.ready=t+1+d.rest;
          }
        }
      }
      r.cars.sort((a,b)=>b.x-a.x||a.id-b.id);
      while(r.cars[0]?.x===L){
        const c=r.cars.shift();
        exited.push({a,c});r.next[c.lane]=t+6;
        this.trips.push({id:c.id,start:c.start,end:t+1,time:t+1-c.start,route:a,lane:c.lane,type:c.type});
      }
    }
    this.t++;this.record();
    return exited;
  }
}
function compare(cfg,seed){
  const sim=new Traffic({...cfg,seed});
  for(let i=0;i<1800;i++)sim.step();
  const sigma=spread(sim.logs.slice(300,1800).map(h=>h.diff));
  sim.cfg.demand=0;
  while(sim.trips.length<sim.arrivals)sim.step();
  const sample=sim.trips.filter(c=>c.start>=300);
  return {time:mean(sample.map(c=>c.time)),sigma,n:sample.length};
}
function variants(cfg){
  return [
    {name:'自由选路',strength:0,delay:0,adaptive:false},
    {name:'实时导航',strength:1,delay:0,adaptive:false},
    {name:'延迟导航',strength:1,delay:cfg.delay,adaptive:false},
    {name:'协同分流',strength:1,delay:cfg.delay,adaptive:true}
  ];
}
