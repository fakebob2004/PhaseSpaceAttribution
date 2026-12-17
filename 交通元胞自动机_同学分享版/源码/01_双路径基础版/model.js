// 1 个元胞 6 m，步长 1 s。两支路各有 60 格、独立入口队列和出口。
const L=60, base={seed:1, demand:1980, strength:1, delay:60, adaptive:false};
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:0;
function spread(xs){
  const m=mean(xs);
  return Math.sqrt(mean(xs.map(x=>(x-m)**2)));
}
class Traffic{
  constructor(config={}){
    this.cfg={...base,...config};
    this.seed=this.cfg.seed;
    this.t=0;
    this.arrivals=0;
    this.trips=[];
    this.roads=[0,1].map(()=>({cars:[],queue:[],next:0}));
    this.logs=[];
    this.record();
  }
  random(){
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  record(){
    const n=this.roads.map(r=>r.cars.length+r.queue.length);
    const diff=n[0]-n[1];
    const window=this.logs.slice(-119).map(h=>h.diff);
    window.push(diff);
    this.logs.push({n,diff,sigma:spread(window)});
  }
  guidance(){
    const {strength,delay,adaptive}=this.cfg;
    const ref=this.t-delay;
    const past=this.logs[ref];
    // 仅使用已收到的信息。长时滞和大波动都会降低反馈增益。
    const gain=adaptive?strength/(1+delay/40*(0.7+(past?.sigma||0)/5)):strength;
    const prob=0.5-0.5*gain*Math.tanh((past?.diff||0)/6);
    return {ref,past,gain,prob};
  }
  step(){
    const t=this.t, {prob}=this.guidance();
    const incoming=this.random(),choice=this.random();
    if(incoming<this.cfg.demand/3600){
      const lane=choice<prob?0:1;
      this.roads[lane].queue.push({id:++this.arrivals,start:t,x:0,v:0});
    }
    const exited=[];
    for(const [a,r] of this.roads.entries()){
      // 各工况共享按时间、路段和位置抽取的减速噪声，避免选路改变随机序列。
      const slow=[];
      for(let i=0;i<L;i++)slow.push(this.random()<0.10);
      const cars=r.cars;
      if(r.queue.length&&(!cars.length||cars.at(-1).x>0)) cars.push(r.queue.shift());
      // 同步更新。用前车旧位置限速，出口最后三格限速 1 格/步。
      let front=t>=r.next?L+1:L;
      for(const c of cars){
        c.prev=c.x;
        const cap=c.x>=L-3?1:c.x>=L-6?2:3;
        const v=Math.min(c.v+1,cap,front-c.x-1);
        const oldSpeed=c.v;
        c.v=Math.max(0,v-(c.x<L-3&&slow[c.x]?1:0));
        c.brake=c.v<oldSpeed;
        front=c.x;
        c.x+=c.v;
      }
      if(cars.length&&cars[0].x===L){
        const c=cars.shift();
        exited.push({a,c});
        r.next=t+3;
        this.trips.push({id:c.id,start:c.start,end:t+1,time:t+1-c.start,lane:a});
      }
    }
    this.t++;
    this.record();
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
