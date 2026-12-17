'use strict';
if(typeof module!=="undefined")global.TwoRoute=require("../04_双路混沌控制/model.js");
const City=(()=>{
  const {map,nodes,adj,edges,bridges,stops,route,lines}=
    typeof module==='undefined'?RoadGraph:require('./graph.js');
  // A commuter group splits between adjacent parallel corridors. Loads are
  // aggregate route reservations, shared by both directions for one minute.
  const pairs=[[0,1],[1,2],[2,3],[3,4],[5,6],[6,7],[7,8],[8,9],[9,10],[10,11]];
  const capacity=Array(lines).fill(0);
  for(const [i,j] of pairs){capacity[i]+=.36;capacity[j]+=.64}
  function run(cfg,orders,lead){
    const z=pairs.map((_,i)=>Math.round(2e8*Math.sin(i*13+cfg.seed))/1e8),m=z.map(()=>0);
    const events=new Map();
    for(const order of orders){
      const list=events.get(order.t)||[];
      list.push(route(order.from,order.to));events.set(order.t,list);
    }
    const rows=[],queue=new Float64Array(lines);
    for(let t=-Math.max(60,lead+15);t<90;t++){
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
      // Residual overload dissipates gradually after demand leaves.
      for(let i=0;i<lines;i++){
        const excess=load[i]-1;
        load[i]+=queue[i];
        queue[i]=Math.min(1.4,Math.max(0,.94*queue[i]+.96*excess));
      }
      if(t>=-lead)rows.push(load);
    }
    return rows;
  }
  function speed(e,row){
    return 8+(e.limit-8)/(1+Math.exp(11*(row[e.line]-.98)));
  }
  function trip(path,rows,lead){
    let t=0;
    const segments=[];
    for(const e of path){
      let distance=0;
      while(distance<e.length-1e-9){
        const row=rows[lead+Math.floor(t)];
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
    const lead=Math.max(cfg.horizon||45,...orders.map(o=>-o.t));
    const rows=run(cfg,orders,lead);
    return {rows,orders,lead,...trip(route(cfg.from,cfg.to),rows,lead)};
  }
  // Deterministic sampled search, retaining the unchanged plan if none improves it.
  function search(cfg,budget,limit=320,local=false,shortlist=[]){
    const horizon=cfg.horizon||45;
    let best=evaluate(cfg),state=123;
    const cost=r=>local?-r.segments[0].v:r.duration;
    function pick(){state=(Math.imul(state,1664525)+1013904223)>>>0;return stops[(state>>>16)%stops.length].id}
    for(let n=0;n<budget;n++){
      const prefix=best.orders;
      for(let i=0;i<limit;i++){
        const from=pick(),to=pick();
        if(from===to)continue;
        // Successive passes range from the nearest minute to the requested horizon.
        const steps=Math.min(limit,horizon);
        const lead=1+Math.round((i%steps)*(horizon-1)/Math.max(1,steps-1));
        const result=evaluate(cfg,[...prefix,{from,to,t:-lead}]);
        if(shortlist.length<3||cost(result)<cost(shortlist.at(-1))){
          shortlist.push(result);
          shortlist.sort((x,y)=>cost(x)-cost(y));
          if(shortlist.length>3)shortlist.pop();
        }
        if(cost(result)<cost(best))best=result;
      }
      if(prefix===best.orders)break;
    }
    return best;
  }
  function loadAt(result,seconds){
    const elapsed=Math.max(0,result.lead+seconds/60);
    const i=Math.min(result.rows.length-1,Math.floor(elapsed));
    const row=result.rows[i],prev=result.rows[Math.max(0,i-1)];
    const f=Math.min(1,(elapsed-i)*5);
    return row.map((v,k)=>prev[k]+(v-prev[k])*f);
  }
  return {loadAt,map,nodes,edges,bridges,adj,stops,route,speed,evaluate,search};
})();
if(typeof module!=='undefined')module.exports=City;
