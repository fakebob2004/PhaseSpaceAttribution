'use strict';
// Vehicle-only experiment. The graph and lane topology are shared with 07.
// No time series of target speeds, prescribed congestion or preferred ego motion.
const Micro=(()=>{
  const graph=typeof module==='undefined'?RoadGraph:require('../07_世界在为我让步/graph.js');
  const topology=typeof module==='undefined'?Flow:require('../07_世界在为我让步/flow.js');
  const dt=.05;
  function random(key,seed){
    let n=Math.imul(key,0x9e3779b1)^Math.imul(seed,0x85ebca6b);
    n=Math.imul(n^(n>>>16),0x7feb352d);
    n=Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  function room(lane){
    return lane.cars.at(-1)?.x??Infinity;
  }
  function vehicle(id,x,v,seed,path=null){
    const style=random(id,seed);
    return {id,x,v,desired:.84+.25*style,headway:1.8-.8*style,brake:false,
      left:180+500*random(id,seed+1),path,index:0,lane:null,exit:null,arrival:null};
  }
  class World{
    constructor({seed=17,demand=1,from=364,to=138,lead=45,order=null}={}){
      this.seed=seed;this.demand=demand;
      this.net=new topology.Network(graph);
      this.tick=-Math.round(lead/dt);
      this.ego=vehicle(-1,0,0,seed,graph.route(from,to));
      this.ghost=order?vehicle(-2,0,0,seed,graph.route(order.from,order.to)):null;
      this.orderTick=order?-Math.round(order.lead/dt):null;
      this.release=new Int32Array(graph.nodes.length).fill(this.tick);
      this.created=0;this.exited=0;this.queued=0;
      let serial=1;
      for(const [i,l] of this.net.all.entries()){
        l.key=i;l.free=l.edge.limit/3.6;l.memory=l.free;
        l.queue=[];l.due=0;
        // Independent phases prevent simultaneous injections at all entrances.
        l.source=l.length>75;
        l.due=this.tick+1+Math.floor(160*random(i,seed));
        const gap=(22+12*random(i,seed+2))/demand;
        for(let x=l.length-4-random(i,seed+3)*gap;x>=3;x-=gap){
          const c=vehicle(serial++,x,Math.min(l.free,gap/2),seed);
          c.lane=l;l.cars.push(c);this.created++;
        }
      }
    }
    get time(){return this.tick*dt}
    group(e){return (e.from===e.u?this.net.lanes:this.net.reverse)[e.id].group}
    pick(c,l){
      const choices=c.path?this.group(c.path[c.index+1]):l.exits;
      let best=-Infinity,exit=null;
      for(const q of choices){
        const utility=q.memory/(1+6*q.cars.length/q.length);
        const score=(.72+.56*random(c.id,q.key))*utility+Math.min(room(q),24)*.13;
        if(score>best){best=score;exit=q}
      }
      return exit;
    }
    enqueue(c){
      const group=this.group(c.path[0]);
      const l=group.reduce((a,b)=>room(a)>room(b)?a:b);
      l.queue.push(c);this.created++;this.queued++;
    }
    step(){
      if(this.tick===0)this.enqueue(this.ego);
      if(this.tick===this.orderTick)this.enqueue(this.ghost);
      for(const l of this.net.all){
        if(l.source&&this.tick===l.due){
          const key=100000+this.net.all.length*(this.tick+1000000)+l.key;
          l.queue.push(vehicle(key,0,0,this.seed));
          this.created++;this.queued++;
          l.due+=Math.max(1,Math.round((8+20*random(key,this.seed+5))/this.demand/dt));
        }
        if(l.queue.length&&room(l)>6){
          const c=l.queue.shift();this.queued--;c.lane=l;l.cars.push(c);
        }
        let front=Infinity,velocity=0;
        const first=l.cars[0];
        if(first){
          const remaining=l.length-first.x;
          const through=first.path?first.index+1<first.path.length:first.left>remaining;
          if(through&&remaining<65){
            if(!first.exit||this.tick%40===0)first.exit=this.pick(first,l);
            if(first.exit){
              const tail=first.exit.cars.at(-1);
              if(tail){front=l.length+tail.x;velocity=tail.v}
              if(this.release[l.to]>this.tick){front=l.length+4.5;velocity=0}
            }
          }
        }
        let sum=0;
        for(const c of l.cars){
          const gap=Math.max(.01,front-c.x-4);
          const safe=1.6+Math.max(0,c.v*(c.headway+(c.v-velocity)/4));
          const ratio=c.v/(l.free*c.desired);
          const accel=1.8*(1-ratio*ratio*ratio*ratio-(safe/gap)**2);
          const old=c.v;
          c.v=Math.min(Math.max(0,gap-.8)/dt,Math.max(0,old+dt*Math.max(-5,accel)));
          c.brake=c.v<old-.35*dt||c.v<.3;
          c.x+=c.v*dt;c.left-=c.v*dt;
          front=c.x;velocity=c.v;sum+=c.v;
        }
        const observed=l.cars.length?sum/l.cars.length:l.free;
        l.memory+=(observed-l.memory)*dt/8;
      }
      // Resolve contested junctions once after every lane has moved.
      for(const l of this.net.all){
        const c=l.cars[0];
        if(!c||c.x<l.length)continue;
        const q=c.exit;
        if(q&&(this.release[l.to]>this.tick||room(q)<5+c.x-l.length)){
          c.v=0;c.brake=true;c.x=l.length-.001;continue;
        }
        l.cars.shift();
        if(q){
          c.x-=l.length;c.lane=q;c.exit=null;c.index++;q.cars.push(c);
          this.release[l.to]=this.tick+(graph.adj[l.to].length>=3?23:6);
        }else{
          c.arrival=(this.tick+1)*dt;c.lane=null;c.v=0;this.exited++;
        }
      }
      this.tick++;
    }
  }
  return {World,dt,graph};
})();
if(typeof module!=='undefined')module.exports=Micro;
