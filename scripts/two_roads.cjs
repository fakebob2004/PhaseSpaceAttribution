'use strict';
// Same fleet, car-following, parking, navigation and trip scheduler as 08.
// Interior nodes only resolve spatial speed and queues. Trips begin and end
// at the two terminals. Both roads carry independent traffic in each direction.
const Fleet=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/fleet.js');
function parallelNetwork(merge,bSection){
  const terminals=[0,1],nodes=[{id:0,x:0,y:0},{id:1,x:1400,y:0}],edges=[];
  for(const [line,km] of [1.4,1.6].entries()){
    let u=0;
    for(let i=1;i<=10;i++){
      const v=i===10?1:nodes.length;
      if(v!==1)nodes.push({id:v,x:140*i,y:line?Math.sqrt(800**2-700**2)*Math.min(i,10-i)/5:0});
      // A short lower-speed urban section in each corridor, fixed all day.
      const limit=i===(line?bSection:4)?30:60;
      edges.push({id:edges.length,u,v,length:km/10,kind:merge&&limit>30?'primary':'residential',one:false,line,limit});
      u=v;
    }
  }
  const adj=nodes.map(()=>[]);
  for(const e of edges){adj[e.u].push(e);adj[e.v].push(e)}
  return {nodes,edges,adj,terminals};
}
const feedback=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/feedback.js');

// One persistent recommendation per direction. Through traffic already on
// a road cannot switch corridors until it reaches the other terminal.
class HabitFleet extends Fleet{
  constructor({z0=-.85,m0=0,coupling=1,...options}){
    super(options);
    if(![z0,m0,coupling].every(Number.isFinite)||coupling<0)throw Error('无效的习惯导航参数');
    this.coupling=coupling;
    this.guides=[0,1].map(origin=>({
      z:z0,m:m0,x:feedback.share(z0),input:0,chosen:[0,0],
      lanes:this.net.all.filter(l=>!l.index&&l.back===Boolean(origin))
    }));
  }
  broadcast(){
    super.broadcast();
    if(this.tick%100)return;
    for(const state of this.guides){
      const seconds=[0,0];
      for(const lane of state.lanes){
        seconds[lane.edge.line]+=lane.costBest-lane.length/lane.free;
      }
      // x - 0.4 is the original expected cost gap. Add only excess
      // travel time relative to each road's own free flow, in 600 s units.
      state.input=this.coupling*(seconds[0]-seconds[1])/600;
      if(this.tick>0)feedback.advance(state,state.input,this.gain);
      state.x=feedback.share(state.z);
      state.chosen=[0,0];
    }
  }
  next(c,node){
    const state=this.guides[node];
    // Both branches reach the other terminal. The generic shortest-path
    // pruning would remove the slower one before the habit could act.
    if(state){
      c.line=c.quantile<state.x?0:1;
    }
    const road=this.outgoing[node].find(l=>l.edge.line===c.line&&l.to!==c.lane?.from);
    const space=q=>(q.cars.at(-1)?.x??q.length)-6*q.queue.length;
    return road.group.reduce((a,b)=>space(a)>=space(b)?a:b);
  }
  departures(){
    const due=this.parking.get(this.tick);
    super.departures();
    // Count bookings only after any single-car perturbation has been applied.
    if(due)for(const c of due){
      if(this.shiftTicks&&this.probe?.id===c.id&&this.probe.time===this.time)continue;
      this.guides[c.origin].chosen[c.line]++;
    }
  }
}
function twoRoads({habit=false,bSection=7,...options}={},merge=false){
  const World=habit?HabitFleet:Fleet;
  return new World({cars:160,...options,network:parallelNetwork(merge,bSection)});
}
module.exports={twoRoads};
