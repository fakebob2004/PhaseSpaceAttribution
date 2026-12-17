'use strict';
const Targeting=(()=>{
  const model=typeof module==='undefined'?Micro:require('./micro.js');
  const feedback=typeof module==='undefined'?Feedback:require('./feedback.js');
  const {graph}=model;
  // Start at the actual decision node. Joining an exit queue at this tick
  // changes measured occupancy even when a car cannot merge immediately.
  function destination(group){
    const lane=group[0];
    let km=Infinity,to=null;
    for(const stop of graph.stops){
      if(stop.id===lane.from)continue;
      let path;
      try{path=graph.route(lane.from,stop.id)}catch{continue}
      if(path[0].id!==lane.edge.id)continue;
      const distance=path.reduce((s,e)=>s+e.length,0);
      if(distance<km){km=distance;to=stop.id}
    }
    return to;
  }
  function rank(world,horizon,local=false){
    const candidates=[];
    for(const fork of local?world.targets.slice(0,1):world.targets){
      const reverse=feedback.reverse(fork,world.gain);
      for(const group of [fork.a,fork.b]){
        const direction=group===fork.a?1:-1;
        const impact=.12*6/(group.length*group[0].length);
        const to=destination(group);
        if(to===null)continue;
        let best=null;
        for(const {time,value,scale} of reverse){
          if(-time>horizon)break;
          const delta=value*direction*impact*fork.sign;
          if(delta>=0)continue;
          const score=Math.log(-delta)+scale;
          if(!best||score>best.score){
            best={score,node:fork.node,time,edge:group[0].edge.id,order:{from:fork.node,to,lead:-time}};
          }
        }
        if(best)candidates.push(best);
      }
    }
    candidates.sort((a,b)=>b.score-a.score);
    // Retain the strongest accessible direction at each distinct junction.
    const seen=new Set(),orders=new Set();
    return candidates.filter(c=>{
      const key=JSON.stringify(c.order);
      if(seen.has(c.node)||orders.has(key))return false;
      seen.add(c.node);orders.add(key);return true;
    });
  }
  // Yield between short simulation chunks so a long horizon can be cancelled.
  function* advance(world,until,label){
    while(world.time<until&&world.ego.arrival===null){
      for(let i=0;i<100&&world.time<until&&world.ego.arrival===null;i++)world.step();
      yield label+' · '+Math.floor(world.time)+' 秒';
    }
  }
  function* search(cfg,local=false){
    const orders=[],plans=[];
    const reference=new model.World({...cfg,orders:[]});
    yield* advance(reference,0,'记录基准轨道');
    let current=reference;
    let options=rank(current,cfg.horizon,local);
    const deadline=local?0:Math.max(1800,reference.ego.path.reduce((t,e)=>t+e.length*1200,0));
    yield* advance(reference,deadline,'基准通勤');
    if(!local&&reference.ego.arrival===null)return {error:'基准车辆未在复核时域内抵达，无法比较。'};
    // The local objective observes the outgoing lane at the first fork only.
    const cost=w=>local?-w.targets[0].target.reduce((s,l)=>s+l.memory,0):w.ego.arrival;
    if(!reference.targets.length)return {error:'沿途没有可靶向的双出口，请调整路线。'};
    let best=cost(reference);
    for(let i=0;i<cfg.budget;i++){
      let winner=null;
      for(const [j,plan] of options.entries()){
        const trial=new model.World({...cfg,orders:[...orders,plan.order]});
        yield* advance(trial,local?0:best,'第 '+(i+1)+' 单 · 路口 '+(j+1)+' / '+options.length);
        const value=cost(trial);
        if(value!==null&&value<best){winner=plan;best=value}
      }
      if(!winner)break;
      orders.push(winner.order);plans.push(winner);
      if(i+1<cfg.budget){
        current=new model.World({...cfg,orders});
        yield* advance(current,0,'更新基准轨道');
        options=rank(current,cfg.horizon,local);
      }
    }
    return {orders,plans,baseline:cost(reference),best};
  }
  return {rank,search};
})();
if(typeof module!=='undefined')module.exports=Targeting;
