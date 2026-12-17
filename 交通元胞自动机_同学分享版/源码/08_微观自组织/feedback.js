'use strict';
// Two competing exits at a junction. z is the log odds for A and m the
// remembered excess demand. Observations come exclusively from actual lanes.
const Feedback=(()=>{
  function share(z){
    // Fixed operation order across browsers, as in the two-road experiment.
    const n=Math.round(-z/Math.LN2),r=-z-n*Math.LN2;
    let value=1;
    for(let k=14;k>=1;k--)value=1+r*value/k;
    return 1/(1+2**n*value);
  }
  function pressure(group){
    let sum=0;
    for(const lane of group){
      sum+=1-lane.memory/lane.free+6*(lane.cars.length+lane.queue.length)/lane.length;
    }
    return sum/group.length;
  }
  function advance(state,input,gain){
    const x=share(state.z);
    state.m=.5*state.m+.5*(x-.4+input);
    state.z-=gain*state.m;
    return x*(1-x);
  }
  // Reverse the conditional map with measured traffic held fixed. The
  // derivative is for the terminal route share, not a discontinuous arrival.
  function reverse(fork,gain){
    const x=share(fork.z);
    let dz=x*(1-x),dm=0,scale=0;
    const result=[];
    for(let i=fork.tape.length-1;i>=0;i--){
      const {time,slope}=fork.tape[i];
      const v=.5*(dm-gain*dz);
      result.push({time,value:v,scale});
      dz+=v*slope;dm=v;
      const norm=Math.max(Math.abs(dz),Math.abs(dm));
      if(norm>1e100){dz/=norm;dm/=norm;scale+=Math.log(norm)}
    }
    return result;
  }
  class Fork{
    constructor(a,b){
      this.a=a;this.b=b;this.z=0;this.m=0;this.tape=[];
      this.x=.5;this.logGrowth=0;this.u=1;this.v=0;this.steps=0;
    }
    update(time,gain){
      const input=.12*(pressure(this.a)-pressure(this.b));
      const slope=advance(this,input,gain);
      this.x=share(this.z);
      if(time<0&&this.record)this.tape.push({time,slope,input});
      if(!this.record)return;
      // Normalized tangent along this specific observed trajectory.
      const v=.5*(this.v+slope*this.u),u=this.u-gain*v;
      const norm=Math.hypot(u,v);
      this.logGrowth+=Math.log(norm);this.steps++;
      this.u=u/norm;this.v=v/norm;
    }
  }
  return {share,pressure,advance,reverse,Fork};
})();
if(typeof module!=='undefined')module.exports=Feedback;
