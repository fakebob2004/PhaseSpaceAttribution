'use strict';
const Drive=(()=>{
  const point=typeof module==='undefined'?Flow.point:require('./flow.js').point;
  function smooth(u){
    const v=Math.min(1,Math.max(0,u));
    return v*v*(3-2*v);
  }
  // t is in minutes, output is simulated seconds per wall-clock second.
  function rate(t,follow){
    if(t<0)return 1+179*smooth(-t/.55);
    return follow?1+15*smooth((60*t-4)/30):81;
  }

  // Walk along the directed route so short ramps do not reset the bearing.
  function sample(path,i,d){
    while(i>0&&d<0)d+=path[--i].offsets.at(-1);
    while(i<path.length-1&&d>path[i].offsets.at(-1)){
      d-=path[i++].offsets.at(-1);
    }
    const e=path[i];
    return point(e,Math.min(1,Math.max(0,d/e.offsets.at(-1))));
  }

  class Camera {
    constructor(){
      this.mix=0;
      this.heading=null;
      this.angle=0;
    }
    update({path,seg,f,car,dt,W,H,follow,X,Y,scale}){
      const before=smooth(this.mix);
      this.mix=Math.max(0,Math.min(1,this.mix+(follow?1:-1)*dt/.85));
      if(!this.mix){
        this.heading=null;
        this.angle=0;
        return {x:X,y:Y,angle:0,scale};
      }
      const i=path.findIndex(e=>e.id===seg.e.id&&e.from===seg.e.from);
      const d=f*seg.e.offsets.at(-1);
      const a=sample(path,i,d-10),b=sample(path,i,d+32);
      const bearing=-Math.PI/2-Math.atan2(b.y-a.y,b.x-a.x);
      if(this.heading===null)this.heading=Math.atan2(Math.sin(bearing),Math.cos(bearing));
      const delta=bearing-this.heading;
      this.heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt/.14));
      const k=smooth(this.mix);
      // Unwrap around the current view even when crossing ±π mid-transition.
      const target=follow?this.heading:0;
      const diff=target-this.angle;
      const weight=follow?k:1-k;
      const previous=follow?before:1-before;
      const amount=previous<1?(weight-previous)/(1-previous):1;
      this.angle+=Math.atan2(Math.sin(diff),Math.cos(diff))*amount;
      const angle=this.angle;
      const s=scale*(Math.min(W/295,H/242)/scale)**k;
      // Blend the screen anchor, then solve for translation around the car.
      const cos=Math.cos(angle),sin=Math.sin(angle);
      const x=(1-k)*(X+scale*car.x)+k*W*.5-s*(cos*car.x-sin*car.y);
      const y=(1-k)*(Y+scale*car.y)+k*H*.66-s*(sin*car.x+cos*car.y);
      return {x,y,angle,scale:s};
    }
  }
  return {Camera,rate};
})();
if(typeof module!=='undefined')module.exports=Drive;
