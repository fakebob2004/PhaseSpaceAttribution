'use strict';
const Portal=(()=>{
  const count=4000, floor=.15, flexible=1-2*floor;
  const share=z=>floor+flexible*TwoRoute.share(z);
  function next(s,a,u=0){
    // m is measured relative to the navigation-responsive group.
    const y=Math.max(floor,Math.min(1-floor,share(s.z)+u));
    const m=.5*(s.m+(y-floor)/flexible-TwoRoute.B);
    return {z:s.z-a*m,m};
  }
  function start(a){
    let s={z:-2,m:0};
    for(let i=0;i<4000;i++)s=next(s,a);
    return s;
  }
  function path(s,a,u,n){
    const pts=[s];
    for(let i=0;i<n;i++)pts.push(next(pts[i],a,i?0:u));
    return pts;
  }
  function cloud(a,budget,s=start(a)){
    const x=share(s.z),lo=Math.max(-budget,floor-x),hi=Math.min(budget,1-floor-x);
    const pulses=Array.from({length:count},(_,i)=>lo+(hi-lo)*i/(count-1));
    let row=pulses.map(u=>({...s,u})),index=0;
    return {lo,hi,pulses,at(k){
      if(k<index){index=0;row=pulses.map(u=>({...s,u}))}
      while(index<k){
        row=row.map(p=>({...next(p,a,index?0:p.u),u:p.u}));
        index++;
      }
      return row;
    }};
  }
  // One row per iteration, with no terminal round or retained history.
  function* search(s,a,budget,distance,tolerance){
    const samples=cloud(a,budget,s);
    for(let k=1;;k++){
      let best={error:Infinity};
      for(const p of samples.at(k)){
        const error=distance(p);
        if(error<best.error)best={k,error,u:p.u};
      }
      if(best.error<=tolerance){
        let step=(samples.hi-samples.lo)/(count-1);
        for(let j=0;j<10;j++){
          for(const u of [best.u-step,best.u+step]){
            if(u<samples.lo||u>samples.hi)continue;
            const error=distance(path(s,a,u,k)[k]);
            if(error<best.error)best={k,u,error};
          }
          step*=.5;
        }
        return best;
      }
      yield best;
    }
  }
  return {share,next,path,start,cloud,search,floor,flexible};
})();
if(typeof module!=='undefined')module.exports=Portal;
