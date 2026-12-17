'use strict';
// Vehicle-only experiment. The graph and lane topology are shared with 07.
// No time series of target speeds, prescribed congestion or preferred ego motion.
const Micro=(()=>{
  const graph=typeof module==='undefined'?RoadGraph:require('../07_世界在为我让步/graph.js');
  const topology=typeof module==='undefined'?Flow:require('../07_世界在为我让步/flow.js');
  const dt=.05;
  const feedback=typeof module==='undefined'?Feedback:require('./feedback.js');
  function room(lane){
    return lane.cars.at(-1)?.x??Infinity;
  }
  function vehicle(id,x,v,path=null){
    return {id,x,v,desired:1,headway:1.4,brake:false,
      left:440,path,index:0,lane:null,exit:null,arrival:null};
  }
  const preset={from:364,to:138,start:480,gain:66,demand:1,lead:60,order:{from:216,to:138,lead:41},horizon:55,budget:1};
  class World{
    constructor({network=graph,city=false,start=480,gain=66,demand=1,from=364,to=138,lead=60,order=null,orders=order?[order]:[]}={}){
      this.demand=demand;this.gain=gain;
      this.net=new topology.Network(network);
      this.tick=-Math.round(Math.max(lead,...orders.map(o=>o.lead))/dt);
      this.begin=this.tick;
      this.ego=city?null:vehicle(-1,0,0,graph.route(from,to));
      this.ghosts=orders.map((o,i)=>({tick:-Math.round(o.lead/dt),car:vehicle(-2-i,0,0,graph.route(o.from,o.to))}));
      this.release=new Int32Array(network.nodes.length).fill(this.tick);
      this.created=0;this.exited=0;this.queued=0;
      let serial=1;
      this.forks=[];
      const outgoing=network.nodes.map(()=>[]);
      for(const [i,l] of this.net.all.entries()){
        l.key=i;l.free=l.edge.limit/3.6;l.memory=l.free;
        l.queue=[];l.source=!city&&l.length>75;
        if(!l.index)outgoing[l.from].push(l.group);
        // Periodic inflow at a fixed wall clock, phased by free traversal time.
        l.period=Math.round((l.group.length===2?16:21)/demand/dt);
        const offset=Math.round((l.length/l.free+4*l.index)/dt);
        const clock=start*1200+this.tick;
        l.due=this.tick+(offset-clock%l.period+l.period)%l.period;
        if(city)continue;
        const gap=(10+1.1*l.free)/demand;
        for(let x=l.length-5-l.index*gap/2;x>=3;x-=gap){
          const c=vehicle(serial++,x,Math.min(l.free,gap/2));
          c.lane=l;l.cars.push(c);this.created++;
        }
      }
      if(city)return;
      // Each approach excludes U-turns. Only genuine two-way decisions
      // receive a binary recommendation. Other junctions retain local routing.
      for(const l of this.net.all){
        if(l.index)continue;
        const options=outgoing[l.to].filter(group=>group[0].to!==l.from);
        if(options.length!==2)continue;
        const fork=new feedback.Fork(...options);
        fork.node=l.to;
        for(const track of l.group)track.fork=fork;
        this.forks.push(fork);
      }
      this.targets=[];
      for(const [i,e] of this.ego.path.entries()){
        const fork=this.group(e)[0].fork,next=this.ego.path[i+1];
        if(!fork||!next)continue;
        fork.record=true;
        fork.sign=fork.a===this.group(next)?1:-1;
        fork.target=this.group(next);
        this.targets.push(fork);
      }
    }
    get time(){return this.tick*dt}
    group(e){return (e.from===e.u?this.net.lanes:this.net.reverse)[e.id].group}
    pick(c,l){
      const choices=c.path?this.group(c.path[c.index+1]):l.exits;
      let best=-Infinity,exit=null;
      for(const q of choices){
        const utility=q.memory/(1+6*q.cars.length/q.length);
        const advice=!c.path&&l.fork?(q.group===l.fork.a?l.fork.x:1-l.fork.x):.5;
        const score=(.45+1.1*advice)*utility+Math.min(room(q),24)*.13;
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
      if(this.ego&&this.tick===0)this.enqueue(this.ego);
      for(const ghost of this.ghosts)if(this.tick===ghost.tick)this.enqueue(ghost.car);
      if(this.tick%20===0)for(const fork of this.forks)fork.update(this.time,this.gain);
      for(const l of this.net.all){
        if(l.source&&this.tick===l.due){
          const key=100000+this.net.all.length*(this.tick-this.begin)+l.key;
          l.queue.push(vehicle(key,0,0));
          this.created++;this.queued++;
          l.due+=l.period;
        }
        if(l.queue.length&&room(l)>6){
          const c=l.queue.shift();this.queued--;c.lane=l;l.cars.push(c);
        }
        let front=Infinity,velocity=0;
        const first=l.cars[0];
        if(first){
          const remaining=l.length-first.x;
          const through=first.destination!==undefined?first.destination!==l.to:first.path?first.index+1<first.path.length:first.left>remaining;
          if(through&&remaining<65){
            if(!first.exit||this.tick%40===0)first.exit=this.pick(first,l);
            if(first.exit){
              const tail=first.exit.cars.at(-1);
              if(tail){front=l.length+tail.x;velocity=tail.v}
              if(this.release[l.to]>this.tick||l.red){front=l.length+4.5;velocity=0}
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
        if(q&&(l.red||this.release[l.to]>this.tick||room(q)<5+c.x-l.length)){
          c.v=0;c.brake=true;c.x=l.length-.001;continue;
        }
        l.cars.shift();
        if(c.destination!==undefined)c.metres+=l.length;
        if(q){
          c.x-=l.length;c.lane=q;c.exit=null;c.index++;q.cars.push(c);
          this.release[l.to]=this.tick+(l.clearance??(l.phase!==undefined?12:this.net.city.adj[l.to].length>=3?23:6));
        }else{
          c.arrival=(this.tick+1)*dt;c.lane=null;c.v=0;this.exited++;
          if(c.destination!==undefined)this.park(c);
        }
      }
      this.tick++;
    }
  }
  function firstOccupancyDifference(a,b){
    for(const lane of a.net.all){
      if(lane.cars.length!==b.net.all[lane.key].cars.length){
        return {time:a.time,from:lane.from,to:lane.to};
      }
    }
    return null;
  }
  return {World,vehicle,dt,graph,preset,firstOccupancyDifference};
})();
if(typeof module!=='undefined')module.exports=Micro;
