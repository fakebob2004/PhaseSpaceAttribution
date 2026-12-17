'use strict';
// Closed fleet. Every trip connects two real junctions. Its next
// departure depends on its own arrival, so no external demand wave is needed.
const Fleet=(()=>{
  const model=typeof module==='undefined'?Micro:require('./micro.js');
  const {graph,dt}=model;
  let destinations;
  function pairs(){
    if(destinations)return destinations;
    const km=graph.stops.map(a=>graph.stops.map(b=>a===b?0:
      graph.route(a.id,b.id).reduce((s,e)=>s+e.length,0)));
    destinations=km.map((row,i)=>graph.stops.filter((_,j)=>
      row[j]>=1.2&&row[j]<=3&&km[j][i]>=1.2&&km[j][i]<=3));
    return destinations;
  }
  return class Fleet extends model.World{
    constructor({cars=550,gain=66,delay=40,shift=0}={}){
      super({city:true,lead:0,gain});
      if(!Number.isInteger(cars)||cars<1||!Number.isInteger(delay)||delay<0||
         !Number.isFinite(gain)||gain<0||!Number.isFinite(shift)||shift<0)throw RangeError('无效的单城参数');
      this.incoming=graph.nodes.map(()=>[]);
      this.outgoing=graph.nodes.map(()=>[]);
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
      this.hubs=new Map(graph.stops.map((s,i)=>[s.id,i]));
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
          const a=graph.nodes[l.from],b=graph.nodes[l.to];
          const phase=Math.abs(a.x-b.x)>Math.abs(a.y-b.y)?0:1;
          for(const q of l.group)q.phase=phase;
        }
        if(incoming.every(l=>l.phase===incoming[0].phase)){
          for(const q of incoming[0].group)q.phase=1-incoming[1].phase;
        }
        this.signals.push({incoming,phase:0,since:0});
      }
      const choices=pairs(),n=choices.length;
      for(let i=0;i<cars;i++){
        const c=model.vehicle(++this.created,0,0);
        const origin=i%n,round=Math.floor(i/n),options=choices[origin];
        c.origin=graph.stops[origin].id;
        c.destination=options[(round+origin)%options.length].id;
        // Fixed driver quantiles implement logit choice without drawing lots.
        c.quantile=((round+origin)%20+.5)/20;
        // Stable driver headways and cruising speeds, independent of route choice.
        c.headway=1.05+.65*(i%7)/6;
        c.desired=.85+.15*(i%5)/4;
        c.trip=0;
        c.metres=0;
        c.visited=new Set();
        this.schedule(c,Math.floor(i*60/dt/cars));
      }
    }
    schedule(c,tick){
      if(!this.parking.has(tick))this.parking.set(tick,[]);
      this.parking.get(tick).push(c);this.parked++;
    }
    park(c){
      c.origin=c.destination;
      const destinations=pairs()[this.hubs.get(c.origin)];
      c.destination=destinations[(c.id+(++c.trip))%destinations.length].id;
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
      const pending=new Uint8Array(graph.nodes.length);
      for(const {id} of graph.stops){
        const d=new Float64Array(graph.nodes.length).fill(Infinity);
        d[id]=0;d.next=new Int32Array(d.length);d.edge=[];
        const todo=[id];
        for(let i=0;i<todo.length;i++){
          const node=todo[i];pending[node]=0;
          for(const l of this.incoming[node]){
            const seconds=d[node]+l.costBest;
            if(seconds>=d[l.from])continue;
            d[l.from]=seconds;d.next[l.from]=node;d.edge[l.from]=l;
            if(!pending[l.from]){pending[l.from]=1;todo.push(l.from)}
          }
        }
        this.distances.set(id,d);
      }
    }
    next(c,node){
      const d=this.distances.get(c.destination);
      // Use the delayed shortest-path tree, rejecting any detour that
      // would re-enter a junction already passed during this trip.
      c.visited.add(node);
      const budget=3000-c.metres-(c.lane?.length??0);
      const choices=this.outgoing[node].filter(l=>{
        if(d[l.to]>=d[node])return false;
        let next=l.to,metres=l.length;
        while(next!==c.destination){
          if(c.visited.has(next))return false;
          metres+=d.edge[next].length;next=d.next[next];
        }
        return budget-metres>=-.001&&budget-metres<=1800.001;
      });
      if(!choices.length){
        // Retain the last feasible suffix if a new broadcast would force
        // a loop or break the trip distance bound.
        if(node===c.origin){
          c.route=new Map(graph.route(node,c.destination).map(e=>[e.from,this.group(e)[0]]));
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
