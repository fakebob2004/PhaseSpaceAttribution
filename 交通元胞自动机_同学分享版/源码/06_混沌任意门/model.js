'use strict';
const Portal = (() => {
  const count = 4000, last = 14;
  function next(s,a,u=0) {
    const x = TwoRoute.share(s.z);
    const m = .5*(s.m + Math.max(0,Math.min(1,x+u)) - TwoRoute.B);
    return {z:s.z-a*m,m};
  }
  function start(a) {
    // Fixed exhibition phase selected for a broad spread in rounds 9–14.
    if (a===66) return TwoRoute.initial(1,5452);
    let s={z:-2,m:0};
    for(let i=0;i<4000;i++) s=next(s,a);
    return s;
  }
  function path(s,a,u,n=last) {
    const points=[s];
    for(let i=0;i<n;i++) points.push(next(points[i],a,i===0?u:0));
    return points;
  }
  function cloud(a,budget) {
    const s=start(a), x=TwoRoute.share(s.z);
    const lo=Math.max(-budget,-x), hi=Math.min(budget,1-x);
    const rows=Array.from({length:last+1},()=>[]);
    for(let i=0;i<count;i++){
      const u=lo+(hi-lo)*i/(count-1);
      path(s,a,u).forEach((p,k)=>rows[k].push({...p,u}));
    }
    return {rows,a,s,base:path(s,a,0),spacing:(hi-lo)/(count-1)};
  }
  function target(data,distance) {
    let best={error:Infinity};
    function consider(p,k) {
      const error=distance(p);
      if(error<best.error) best={error,k,u:p.u};
    }
    for(let k=1;k<=last;k++) for(const p of data.rows[k]) consider(p,k);
    // Refine only the winning branch, always evaluating the nonlinear map.
    const {rows,a,s}=data, k=best.k;
    let delta=data.spacing;
    for(let j=0;j<9;j++){
      const mid=best.u;
      for(let i=-4;i<=4;i++){
        const u=mid+i*delta/4;
        if(u>=rows[k][0].u && u<=rows[k][count-1].u)
          consider({...path(s,a,u,k)[k],u},k);
      }
      delta/=4;
    }
    return {...best,points:path(s,a,best.u)};
  }
  return {next,start,path,cloud,target,last};
})();
if(typeof module!=='undefined') module.exports=Portal;
