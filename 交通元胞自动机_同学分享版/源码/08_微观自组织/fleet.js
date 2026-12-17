'use strict';
// Closed fleet. Every trip connects two real junctions. Its next
// departure depends on its own arrival, so no external demand wave is needed.
const Fleet=(()=>{
  const model=typeof module==='undefined'?Micro:require('./micro.js');
  const {graph,dt}=model;
  // Directed shortest paths. A report is shared by all cars, but only
  // destinations actually requested need a live travel-time tree.
  function tree(incoming,id,metric){
    const d=new Float64Array(incoming.length).fill(Infinity);
    const pending=new Uint8Array(d.length),todo=[id];
    d[id]=0;d.next=new Int32Array(d.length);d.edge=[];
    for(let i=0;i<todo.length;i++){
      const node=todo[i];pending[node]=0;
      for(const l of incoming[node]){
        const cost=d[node]+l[metric];
        if(cost>=d[l.from])continue;
        d[l.from]=cost;d.next[l.from]=node;d.edge[l.from]=l;
        if(!pending[l.from]){pending[l.from]=1;todo.push(l.from)}
      }
    }
    return d;
  }
  function stride(n){
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    let step=Math.ceil(n*.618);
    while(gcd(n,step)!==1)step++;
    return step;
  }
  function pairs(incoming,terminals){
    const direct=incoming.map((_,id)=>tree(incoming,id,'length'));
    const options=incoming.map((_,from)=>terminals.filter(to=>
      from!==to&&Number.isFinite(direct[to][from])));
    // Remove dead ends transitively. A legal one-way trip need not have a
    // reverse trip, only a feasible onward destination.
    let changed;
    do{
      changed=false;
      for(const [i,list] of options.entries()){
        const viable=list.filter(id=>options[id].length);
        if(viable.length!==list.length){options[i]=viable;changed=true}
      }
    }while(changed);
    const origins=terminals.filter(id=>options[id].length);
    const steps=options.map(list=>stride(list.length));
    return {direct,options,origins,steps};
  }
  return class Fleet extends model.World{
    constructor({network=graph,cars=550,gain=66,delay=40,shift=0}={}){
      super({network,city:true,lead:0,gain});
      if(!Number.isInteger(cars)||cars<1||!Number.isInteger(delay)||delay<0||
         !Number.isFinite(gain)||gain<0||!Number.isFinite(shift)||shift<0)throw RangeError('无效的单城参数');
      this.incoming=network.nodes.map(()=>[]);
      this.outgoing=network.nodes.map(()=>[]);
      this.parking=new Map();
      this.parked=0;
      this.distances=new Map();
      for(const l of this.net.all){
        if(l.index)continue;
        this.incoming[l.to].push(l);
        this.outgoing[l.from].push(l);
      }
      this.delay=delay;
      this.shiftTicks=Math.round(shift/dt);

      this.history=[];
      this.signals=[];
      for(const [node,incoming] of this.incoming.entries()){
        // Polyline breakpoints carry two independent directions. Only
        // approaches with competing movements share a junction release.
        const neighbours=new Set(incoming.map(l=>l.from));
        for(const road of this.outgoing[node])neighbours.add(road.to);
        if(neighbours.size<3){
          for(const l of incoming)for(const q of l.group)q.clearance=0;
          continue;
        }
        if(incoming.length<2)continue;
        // Separate east-west and north-south approaches at busy junctions.
        for(const l of incoming){
          const a=network.nodes[l.from],b=network.nodes[l.to];
          const phase=Math.abs(a.x-b.x)>Math.abs(a.y-b.y)?0:1;
          for(const q of l.group)q.phase=phase;
        }
        if(incoming.every(l=>l.phase===incoming[0].phase)){
          for(const q of incoming[0].group)q.phase=1-incoming[1].phase;
        }
        this.signals.push({incoming,phase:0,since:0});
      }
      this.od=pairs(this.incoming,network.terminals??network.nodes.map(p=>p.id));
      this.cursor=Int32Array.from(this.od.options,(list,id)=>list.length?id*this.od.steps[id]%list.length:0);
      const {origins}=this.od,n=origins.length,spacing=stride(n);
      for(let i=0;i<cars;i++){
        const c=model.vehicle(++this.created,0,0);
        const origin=i%n,round=Math.floor(i/n);
        c.origin=origins[origin*spacing%n];
        c.destination=this.destination(c.origin);
        // Fixed driver quantiles implement logit choice without drawing lots.
        c.quantile=((round+origin)%20+.5)/20;
        // Stable driver headways and cruising speeds, independent of route choice.
        c.headway=1.05+.65*(i%7)/6;
        c.desired=.85+.15*(i%5)/4;
        c.metres=0;
        c.visited=new Set();
        this.schedule(c,Math.floor(i*60/dt/cars));
      }
    }
    destination(origin){
      // Arrival order at this junction selects the next pair. A coprime
      // stride covers every destination once before reusing any of them.
      const list=this.od.options[origin],index=this.cursor[origin];
      this.cursor[origin]=(index+this.od.steps[origin])%list.length;
      return list[index];
    }
    schedule(c,tick){
      if(!this.parking.has(tick))this.parking.set(tick,[]);
      this.parking.get(tick).push(c);this.parked++;
    }
    park(c){
      c.origin=c.destination;
      c.destination=this.destination(c.origin);
      c.visited.clear();c.metres=0;
      c.x=0;c.index=0;c.brake=false;c.exit=null;
      this.schedule(c,this.tick+1+Math.round(30/dt));
    }
    // The centre publishes only old measurements. At startup the last
    // available report is the vacant network at time zero.
    broadcast(){
      const observed=this.net.all.map(l=>{
        // A tail queue need not cover the full length of a long arterial.
        // Charge the measured slow traversal only on occupied road space.
        const occupied=Math.min(l.length,10*l.cars.length);
        return (l.length-occupied)/l.free+occupied/Math.max(1,l.memory)+1.8*l.queue.length;
      });
      this.history.push(observed);
      if(this.history.length>this.delay+1)this.history.shift();
      if(this.tick%100)return;
      const report=this.history[0];
      for(const roads of this.incoming)for(const l of roads){
        l.costBest=Math.min(...l.group.map(q=>report[q.key]));
      }
      this.distances.clear();
    }
    next(c,node){
      if(!this.distances.has(c.destination)){
        this.distances.set(c.destination,tree(this.incoming,c.destination,'costBest'));
      }
      const d=this.distances.get(c.destination);
      // Use the delayed shortest-path tree, rejecting any detour that
      // would re-enter a junction already passed during this trip.
      c.visited.add(node);
      const choices=this.outgoing[node].filter(l=>{
        if(d[l.to]>=d[node])return false;
        let next=l.to;
        while(next!==c.destination){
          if(c.visited.has(next))return false;
          next=d.next[next];
        }
        return true;
      });
      if(!choices.length){
        // Retain the previous valid suffix if the new bulletin forces a loop.
        if(node===c.origin){
          const direct=this.od.direct[c.destination];
          c.route=new Map();
          for(let u=node;u!==c.destination;u=direct.next[u])c.route.set(u,direct.edge[u]);
        }
        return c.route.get(node);
      }
      const minimum=Math.min(...choices.map(l=>l.costBest+d[l.to]));
      // Logit weights use the same delayed bulletin for everyone. No coordinated
      // quota, no estimate of trips that the recommendation itself will add.
      const weights=choices.map(l=>Math.exp(-this.gain/600*(l.costBest+d[l.to]-minimum)));
      let threshold=c.quantile*weights.reduce((s,v)=>s+v,0);
      let road=choices.at(-1);
      for(let i=0;i<choices.length;i++){
        threshold-=weights[i];
        if(threshold<=0){road=choices[i];break}
      }
      c.route=new Map();
      for(let u=road.to;u!==c.destination;u=d.next[u]){
        c.route.set(u,d.edge[u]);
      }
      const space=q=>(q.cars.at(-1)?.x??q.length)-6*q.queue.length;
      const lane=road.group.reduce((a,b)=>space(a)>=space(b)?a:b);
      c.route.set(node,lane);
      return lane;
    }
    pick(c,l){return this.next(c,l.to)}
    step(){
      if(this.tick%20===0)this.broadcast();
      this.updateSignals();
      this.departures();
      super.step();
    }
    updateSignals(){
      // Demand-responsive green phases are driven by the detectors at the
      // integration step, not snapped to a shared one-second clock.
      for(const signal of this.signals){
        const demand=[0,0];
        for(const l of signal.incoming)for(const q of l.group){
          for(const c of q.cars){
            if(q.length-c.x>55)break;
            const tail=c.exit?.cars.at(-1);
            if(tail&&tail.x<6)continue;
            demand[q.phase]+=1+(55-q.length+c.x)/55;
          }
        }
        const elapsed=this.time-signal.since;
        const green=signal.phase,red=1-green;
        if(elapsed>=7&&demand[red]&&(elapsed>=25||demand[red]>=demand[green])){
          signal.phase=red;signal.since=this.time;
        }
        for(const l of signal.incoming)for(const q of l.group)q.red=q.phase!==signal.phase;
      }
    }
    departures(){
      const due=this.parking.get(this.tick);
      if(due){
        for(const c of due){
          const lane=this.next(c,c.origin);
          // Predeclared probe: the first ordinary departure into moving
          // traffic after warmup with room to enter immediately.
          const tail=lane.cars.at(-1);
          if(this.tick>=600/dt&&!this.probe&&!lane.queue.length&&tail&&tail.x>6&&tail.x<25){
            this.probe={id:c.id,time:this.time,origin:c.origin,headwayMetres:tail.x};
            if(this.shiftTicks){this.parked--;this.schedule(c,this.tick+this.shiftTicks);continue}
          }
          lane.queue.push(c);this.parked--;this.queued++;
        }
        this.parking.delete(this.tick);
      }
    }
  };
})();
if(typeof module!=='undefined')module.exports=Fleet;
