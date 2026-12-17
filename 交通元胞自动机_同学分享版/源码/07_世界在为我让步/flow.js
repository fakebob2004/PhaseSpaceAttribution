// Continuous position along a polyline. Distances in metres, time in seconds.
const Flow=(()=>{
  function point(edge,fraction){
    const {points,offsets}=edge;
    const d=(edge.from!==undefined&&edge.from!==edge.u?1-fraction:fraction)*offsets.at(-1);
    let i=1;
    while(i<points.length-1&&offsets[i]<d)i++;
    const [x,y]=points[i-1],[u,v]=points[i];
    const t=(d-offsets[i-1])/(offsets[i]-offsets[i-1]||1);
    return {x:x+(u-x)*t,y:y+(v-y)*t};
  }
  class Lane {
    constructor(edge){
      this.edge=edge;
      this.length=edge.length*1000;
      this.cars=[];
    }
    reset(row){
      const v=City.speed(this.edge,row)/3.6;
      this.cars=[];
      for(let x=this.length*.92;x>=0;x-=12+2.1*v)this.cars.push({x,v});
    }
    step(row,dt){
      const free=City.speed(this.edge,row)/3.6;
      let leader=null;
      for(const c of this.cars){
        const gap=leader?Math.max(.01,leader.x-c.x-4):Infinity;
        const safe=2+Math.max(0,c.v*1.25+c.v*(c.v-(leader?.v??c.v))/4);
        const accel=1.8*(1-(c.v/free)**4-(safe/gap)**2);
        c.v=Math.min(Math.max(0,gap-1)/dt,Math.max(0,c.v+dt*Math.max(-5,accel)));
        c.x+=dt*c.v;
        leader=c;
      }
      if(this.cars[0]?.x>=this.length)this.cars.shift();
      if((this.cars.at(-1)?.x??Infinity)>12+2*free)this.cars.push({x:0,v:free*.65});
    }
  }
  // Each directed lane keeps vehicles in downstream-first order. The aggregate
  // navigation model supplies desired speeds, not positions or queue lengths.
  class Network {
    constructor(city){
      this.city=city;
      this.lanes=city.edges.map(e=>new Lane(e));
      this.reverse=city.edges.map(e=>e.one?null:new Lane(e));
      this.all=this.lanes.concat(this.reverse.filter(Boolean));
      // The historical extract rarely includes lane counts. Model two lanes
      // per direction on arterials, one on ramps and neighbourhood streets.
      for(const lane of [...this.all]){
        lane.back=lane===this.reverse[lane.edge.id];
        lane.index=0;
        lane.group=[lane];
        if(['primary','secondary','tertiary'].includes(lane.edge.kind)){
          const extra=new Lane(lane.edge);
          extra.index=1;extra.back=lane.back;
          extra.group=lane.group;lane.group.push(extra);
          this.all.push(extra);
        }
      }
      const outgoing=new Map();
      for(const lane of this.all){
        const e=lane.edge,reverse=lane.back;
        lane.from=reverse?e.v:e.u;
        lane.to=reverse?e.u:e.v;
        if(!outgoing.has(lane.from))outgoing.set(lane.from,[]);
        outgoing.get(lane.from).push(lane);
      }
      for(const lane of this.all){
        lane.exits=(outgoing.get(lane.to)||[]).filter(next=>next.to!==lane.from);
      }
    }
    car(x,v){
      const id=++this.serial;
      return {id,x,v,brake:false,next:null,remaining:500+id*373%1300};
    }
    speeds(row){
      // Within one forecast minute the model reuses its immutable load row.
      for(const lane of this.all)lane.free=this.city.speed(lane.edge,row)/3.6;
      this.row=row;
    }
    reset(row){
      this.serial=0;
      this.speeds(row);
      for(const lane of this.all){
        lane.cars.length=0;
        const spacing=9+2*lane.free;
        for(let x=lane.length-3-lane.index*spacing*.48;x>=3;x-=spacing)lane.cars.push(this.car(x,lane.free));
      }
    }
    choose(lane,c){
      // Stable driver preferences, with faster, less crowded exits preferred.
      let best=-1;
      for(const next of lane.exits){
        const preference=((Math.imul(c.id,2654435761)^Math.imul(next.edge.id*2+next.index+1,1597334677))>>>0)/4294967296;
        const score=(.25+preference)*next.free/(1+8*next.cars.length/next.length);
        if(score>best){best=score;c.next=next}
      }
    }
    step(row,dt){
      if(!(dt>0&&dt<=.05))throw new RangeError('逐车步长须在 (0, 0.05] 秒内');
      if(row!==this.row)this.speeds(row);
      for(const lane of this.all){
        let front=Infinity,frontSpeed=0;
        const first=lane.cars[0];
        if(first&&first.remaining>lane.length-first.x&&lane.exits.length){
          if(!first.next)this.choose(lane,first);
          const target=first.next.cars;
          const tail=target[target.length-1];
          if(tail){front=lane.length+tail.x;frontSpeed=tail.v}
        }
        for(const c of lane.cars){
          const gap=Math.max(.01,front-c.x-4);
          const safe=2+Math.max(0,c.v*(1.25+(c.v-frontSpeed)/4));
          const ratio=c.v/lane.free;
          const accel=1.8*(1-ratio*ratio*ratio*ratio-(safe/gap)**2);
          const old=c.v;
          c.v=Math.min(Math.max(0,gap-1)/dt,Math.max(0,old+dt*Math.max(-5,accel)));
          c.brake=c.v<old-.35*dt||c.v<.3;
          c.x+=c.v*dt;c.remaining-=c.v*dt;
          front=c.x;frontSpeed=c.v;
        }
      }
      // Transfer after all updates so one vehicle cannot advance twice. The
      // second merge check prevents simultaneous arrivals sharing a position.
      for(const lane of this.all){
        const c=lane.cars[0];
        if(c&&c.x>=lane.length){
          const next=c.next,overshoot=c.x-lane.length;
          const tail=next&&next.cars[next.cars.length-1];
          if(tail&&tail.x-overshoot<5){
            c.x=lane.length-.001;c.v=0;c.brake=true;
          }else{
            lane.cars.shift();
            if(next){
              c.x=overshoot;c.next=null;
              next.cars.push(c);
            }
          }
        }
        // Local origins replenish demand at sufficiently large openings.
        const last=lane.cars[lane.cars.length-1];
        if(lane.length>18&&(last?last.x:lane.length)>20+3.2*lane.free){
          lane.cars.push(this.car(0,lane.free*.65));
        }
      }
    }
  }
  return {point,Lane,Network};
})();
if(typeof module!=='undefined')module.exports=Flow;
