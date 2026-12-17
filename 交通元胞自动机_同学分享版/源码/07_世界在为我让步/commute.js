'use strict';
// Resolve car-following along the chosen route after the cheap candidate search.
// Include connecting streets so drivers can leave the route at junctions.
const Commute=(()=>{
  const city=typeof module==='undefined'?City:require('./model.js');
  const flow=typeof module==='undefined'?Flow:require('./flow.js');
  class Corridor{
    constructor(path,result){
      const junctions=new Set(path.flatMap(e=>[e.u,e.v]));
      const edges=city.edges.filter(e=>junctions.has(e.u)||junctions.has(e.v));
      this.index=new Map(edges.map((e,i)=>[e.id,i]));
      this.net=new flow.Network({edges:edges.map((e,id)=>({...e,id})),speed:city.speed});
      this.result=result;
      this.reset();
    }
    reset(){
      this.tick=-400;
      this.row=city.loadAt(this.result,this.tick/20);
      this.net.reset(this.row);
    }
    advance(seconds){
      const target=Math.floor(seconds*20);
      if(target<this.tick)this.reset();
      while(this.tick<target){
        this.net.step(this.row,.05);this.tick++;
        if(this.tick%20===0){this.row=city.loadAt(this.result,this.tick/20);this.net.speeds(this.row)}
      }
    }
    lane(e,back){
      const i=this.index.get(e.id);
      return back?this.net.reverse[i]:this.net.lanes[i];
    }
    velocity(edge,x){
      const lane=this.lane(edge,edge.from!==edge.u);
      let best=0;
      for(const track of lane.group){
        let v=track.free;
        for(const car of track.cars){
          const gap=car.x-x;
          if(gap>0&&gap<35)v=Math.min(v,car.v+Math.max(0,gap-5)/2);
        }
        best=Math.max(best,v);
      }
      return .7*lane.free+.3*best;
    }
  }
  function resolve(path,result,recording){
    const sim=new Corridor(path,result),segments=[];
    let second=0,km=0;
    for(const e of path){
      let distance=0;
      const length=e.length*1000;
      while(distance<length-1e-7){
        if(!recording)sim.advance(second);
        // A creeping probe may pass a stopped queue using the remaining lane width.
        const speed=recording?recording[segments.length]:Math.max(1.2,sim.velocity(e,distance));
        const dt=Math.min(1,(length-distance)/speed);
        const next=distance+speed*dt;
        km+=speed*dt/1000;
        segments.push({kmEnd:km,e,t:second/60,end:(second+dt)/60,start:distance/length,finish:next/length,v:speed*3.6});
        distance=next;second+=dt;
      }
    }
    sim.reset();
    return {...result,segments,duration:second/60,corridor:sim};
  }
  return {resolve,Corridor};
})();
if(typeof module!=='undefined')module.exports=Commute;
