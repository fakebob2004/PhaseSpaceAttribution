'use strict';
if(typeof module!=="undefined")global.TwoRoute=require("../04_双路混沌控制/model.js");
const City=(()=>{
  const nodes=[],edges=[],bridges=[9,19,24],adj=[],lines=12;
  for(let i=0;i<35;i++){
    const col=i%7,row=Math.floor(i/7);
    nodes.push({id:i,x:col*150+row*17+12*Math.sin(3*i),y:row*106-col*4+9*Math.cos(i),name:'ABCDE'[row]+(col+1)});
    adj.push([]);
  }
  const stops=nodes.filter(n=>!bridges.includes(n.id));
  function connect(u,v,line,over=false,ramp=false){
    const p=nodes[u],q=nodes[v],id=edges.length;
    const length=over?1.93:Math.min(2,Math.max(.82,Math.hypot(p.x-q.x,p.y-q.y)/103));
    const edge={u,v,line,id,length,over,ramp,limit:over?75:58+(id*7)%15};
    edges.push(edge);
    adj[u].push({...edge,to:v});adj[v].push({...edge,to:u});
  }
  for(const {id:i} of stops){
    for(const step of [1,7]){
      if(step===1?i%7===6:i>=28)continue;
      const skip=bridges.includes(i+step);
      connect(i,i+step*(skip?2:1),step===1?Math.floor(i/7):5+i%7,skip&&step===1);
    }
  }
  for(const i of bridges){
    connect(i-1,i-7,5+i%7,false,true);
    connect(i+1,i+7,Math.floor(i/7),false,true);
  }
  const paths=new Map();
  function route(from,to){
    const key=from*35+to;
    if(paths.has(key))return paths.get(key);
    const dist=nodes.map(()=>Infinity),prev=[],seen=[];
    dist[from]=0;
    while(!seen[to]){
      let u=-1;
      for(const p of stops)if(!seen[p.id]&&dist[p.id]<(dist[u]??Infinity))u=p.id;
      if(u<0)throw Error('无有效路径');
      seen[u]=true;
      for(const edge of adj[u]){
        const cost=dist[u]+edge.length/edge.limit;
        if(cost<dist[edge.to]){dist[edge.to]=cost;prev[edge.to]={...edge,from:u}}
      }
    }
    const result=[];
    for(let v=to;v!==from;v=prev[v].from)result.unshift(prev[v]);
    paths.set(key,result);return result;
  }
  // A commuter group splits between adjacent parallel corridors. Loads are
  // aggregate route reservations, shared by both directions for one minute.
  const pairs=[[0,1],[1,2],[2,3],[3,4],[5,6],[6,7],[7,8],[8,9],[9,10],[10,11]];
  const capacity=Array(lines).fill(0);
  for(const [i,j] of pairs){capacity[i]+=.36;capacity[j]+=.64}
  function run(cfg,orders=[]){
    const z=pairs.map((_,i)=>Math.round(2e8*Math.sin(i*13+cfg.seed))/1e8),m=z.map(()=>0);
    const events=new Map();
    for(const order of orders){
      const list=events.get(order.t)||[];
      list.push(route(order.from,order.to));events.set(order.t,list);
    }
    const rows=[];
    for(let t=-60;t<90;t++){
      const load=new Float64Array(lines);
      pairs.forEach(([i,j],k)=>{
        const x=TwoRoute.share(z[k]);
        load[i]+=x;load[j]+=1-x;
      });
      // One booking adds a reservation proportional to distance in each corridor.
      for(const path of events.get(t)||[])for(const e of path)load[e.line]+=e.length/1000;
      for(let i=0;i<lines;i++)load[i]/=capacity[i];
      pairs.forEach(([i,j],k)=>{
        m[k]=.5*m[k]+.25*(load[i]-load[j]);
        z[k]-=cfg.gain*m[k];
      });
      if(t>=-20)rows.push(load);
    }
    return rows;
  }
  function speed(e,row){
    return 8+(e.limit-8)/(1+Math.exp(11*(row[e.line]-.98)));
  }
  function trip(path,rows){
    let t=0;
    const segments=[];
    for(const e of path){
      let distance=0;
      while(distance<e.length-1e-9){
        const row=rows[20+Math.floor(t)];
        if(!row)throw Error('行程超界');
        const v=speed(e,row),end=Math.min(Math.floor(t)+1,t+(e.length-distance)*60/v);
        const next=distance+(end-t)*v/60;
        segments.push({e,t,end,v,start:distance/e.length,finish:next/e.length});
        distance=next;t=end;
      }
    }
    return {duration:t,segments};
  }
  function evaluate(cfg,orders=[]){
    const rows=run(cfg,orders);
    return {rows,orders,...trip(route(cfg.from,cfg.to),rows)};
  }
  // Deterministic sampled search, retaining the unchanged plan if none improves it.
  function search(cfg,budget,limit=320,local=false){
    let best=evaluate(cfg),state=123;
    const cost=r=>local?-r.segments[0].v:r.duration;
    function pick(){state=(Math.imul(state,1664525)+1013904223)>>>0;return stops[(state>>>16)%stops.length].id}
    for(let n=0;n<budget;n++){
      const prefix=best.orders;
      for(let i=0;i<limit;i++){
        const from=pick(),to=pick();
        if(from===to)continue;
        const result=evaluate(cfg,[...prefix,{from,to,t:-5-i%16}]);
        if(cost(result)<cost(best))best=result;
      }
      if(prefix===best.orders)break;
    }
    return best;
  }
  return {nodes,edges,bridges,adj,stops,route,speed,evaluate,search};
})();
if(typeof module!=='undefined')module.exports=City;
