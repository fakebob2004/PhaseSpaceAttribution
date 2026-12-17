'use strict';

const City=(()=>{
  const {map,nodes,adj,edges,bridges,stops,route,lines}=
    typeof module==='undefined'?RoadGraph:require('./graph.js');
  // A commuter group splits between adjacent parallel corridors. Loads are
  // aggregate route reservations, shared by both directions for one minute.
  const pairs=[[0,1],[1,2],[2,3],[3,4],[5,6],[6,7],[7,8],[8,9],[9,10],[10,11]];
  const capacity=Array(lines).fill(0);
  for(const [i,j] of pairs){capacity[i]+=.36;capacity[j]+=.64}
  // Different JS engines' exp implementations diverge after chaotic warmup.
  // Evaluate exp(-z) with the same operations: |r| <= ln(2)/2, 14 Taylor terms.
  function share(z) {
    const n = Math.round(-z / Math.LN2);
    const r = -z - n * Math.LN2;
    let value = 1;
    for (let k = 14; k >= 1; k--) value = 1 + r * value / k;
    return 1 / (1 + (2 ** n) * value);
  }
  // Fixed initial route log odds at the previous midnight (teaching scenario).
  const initial=[-.32,.16,-.08,-.49,-.58,.08,-.20,-.41,.28,-.04];
  let warm;
  function run(cfg,orders,lead,tape){
    const origin=(cfg.start??480)+1440;
    const begin=Math.min(-origin,-lead-15);
    const reuse=warm&&warm.begin===begin&&warm.gain===cfg.gain&&warm.lead===lead;
    const z=reuse?warm.z.slice():initial.slice(),m=reuse?warm.m.slice():z.map(()=>0);
    const queue=reuse?warm.queue.slice():new Float64Array(lines);
    const events=new Map();
    for(const order of orders){
      const list=events.get(order.t)||[];
      list.push(order);events.set(order.t,list);
    }
    const rows=[];
    for(let t=reuse?-lead:begin;t<90;t++){
      if(t===-lead&&!reuse)warm={begin,gain:cfg.gain,lead,z:z.slice(),m:m.slice(),queue:queue.slice()};
      const record=tape&&t>=-lead&&t<=0;
      const slope=record?[]:null,open=record?[]:null;
      const load=new Float64Array(lines);
      pairs.forEach(([i,j],k)=>{
        const x=share(z[k]);
        if(record)slope.push(x*(1-x));
        load[i]+=x;load[j]+=1-x;
      });
      for(const o of events.get(t)||[]){
        for(const e of route(o.from,o.to))load[e.line]+=(o.amount??1)*e.length/1000;
      }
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
        if(record)open.push(queue[i]>0&&queue[i]<1.4);
      }
      if(record)tape.push({slope,open});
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
  // Reverse-mode derivative of departure pressure, weighted by route distance.
  // At a queue clamp use the saturated branch (zero subgradient).
  function sensitivity(cfg,orders=[],local=false){
    const lead=Math.max(cfg.horizon||45,...orders.map(o=>-o.t)),tape=[];
    const rows=run(cfg,orders,lead,tape),path=route(cfg.from,cfg.to);
    const dq=new Float64Array(lines),dz=pairs.map(()=>0),dm=dz.slice();
    if(local)dq[path[0].line]=1;
    else{
      const km=path.reduce((a,e)=>a+e.length,0);
      for(const e of path)dq[e.line]+=e.length/km;
    }
    const cost=dq.reduce((a,w,i)=>a+w*rows[lead][i],0),gradients=[];
    let logScale=0;
    for(let t=0;t>=-lead;t--){
      const {slope,open}=tape[lead+t];
      const dl=dq.slice();
      if(t<0){
        for(let i=0;i<lines;i++){
          const v=open[i]?dq[i]:0;
          dl[i]=.96*v;dq[i]=.94*v;
        }
        pairs.forEach(([i,j],k)=>{
          const v=dm[k]-cfg.gain*dz[k];
          dm[k]=.5*v;dl[i]+=.25*v;dl[j]-=.25*v;
        });
      }
      const g=dl.map((v,i)=>v/capacity[i]);
      if(t<0)gradients.push({t,g,logScale});
      pairs.forEach(([i,j],k)=>{dz[k]+=slope[k]*(g[i]-g[j])});
      const norm=Math.max(...dz.map(Math.abs),...dm.map(Math.abs));
      if(norm>1e100){
        for(const a of [dz,dm,dq])for(let i=0;i<a.length;i++)a[i]/=norm;
        logScale+=Math.log(norm);
      }
    }
    return {cost,gradients};
  }
  let bookings;
  function bookingPaths(){
    if(bookings)return bookings;
    bookings=[];
    for(const {id:from} of stops)for(const {id:to} of stops){
      if(from===to)continue;
      const path=route(from,to),weight=new Float64Array(lines);
      for(const e of path)weight[e.line]+=e.length/1000;
      bookings.push({from,to,weight,bridge:path.some(e=>e.over||e.ramp)});
    }
    return bookings;
  }
  function search(cfg,budget,local=false,shortlist=[]){
    let best=evaluate(cfg);
    const cost=r=>local?-r.segments[0].v:r.duration;
    for(let n=0;n<budget;n++){
      const prefix=best.orders;
      const {gradients}=sensitivity(cfg,prefix,local);
      // Keep minute-wise extrema too: the biggest linear response can saturate
      // for a whole booking, especially at large lead times.
      const plans=[];
      for(const {t,g,logScale} of gradients){
        const ranked=[];
        for(const option of bookingPaths()){
          const delta=option.weight.reduce((sum,w,i)=>sum+w*g[i],0);
          if(delta<0)ranked.push({option,delta});
        }
        ranked.sort((a,b)=>a.delta-b.delta);
        const bridge=ranked.find(r=>r.option.bridge);
        const picks=ranked.slice(0,4);
        if(bridge&&!picks.includes(bridge))picks.push(bridge);
        for(const {option,delta} of picks){
          const {from,to,weight}=option;
          let line=0;
          for(let i=1;i<lines;i++)if(g[i]*weight[i]<g[line]*weight[line])line=i;
          plans.push({order:{from,to,t},line,logGain:Math.log(-delta)+logScale});
        }
      }
      plans.sort((a,b)=>b.logGain-a.logGain);
      for(const plan of plans){
        const result=evaluate(cfg,[...prefix,plan.order]);
        result.target=plan;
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
  return {sensitivity,trip,loadAt,map,nodes,edges,bridges,adj,stops,route,speed,evaluate,search};
})();
if(typeof module!=='undefined')module.exports=City;
