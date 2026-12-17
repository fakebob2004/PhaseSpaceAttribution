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
  return {point,Lane};
})();
if(typeof module!=='undefined')module.exports=Flow;
