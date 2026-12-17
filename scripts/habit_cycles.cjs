'use strict';
const {twoRoads}=require('./two_roads.cjs');
const feedback=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/feedback.js');

// Same last-64, tolerance and minimum lag as scripts/route_choice.py.
// For the coupled run require every component within each observable to match.
function period(rows){
  if(rows.length<80)throw Error('至少需要 80 轮');
  for(let p=1;p<=16;p++){
    if(rows.slice(-64).every((row,i)=>row.every((v,j)=>
      Math.abs(v-rows[rows.length-64+i-p][j])<1e-7)))return p;
  }
  return null;
}
function reference(gain,z0=-.85){
  const state={z:z0,m:0},rows=[];
  let u=1,v=0,sum=0;
  for(let i=-4000;i<40000;i++){
    if(i>=39920)rows.push([state.z,state.m]);
    const slope=feedback.advance(state,0,gain);
    v=.5*(v+slope*u);u-=gain*v;
    const norm=Math.hypot(u,v);
    if(i>=0)sum+=Math.log(norm);
    u/=norm;v/=norm;
  }
  const p=period(rows);
  return {gain,z0,period:p,exponent:sum/40000,shares:rows.slice(-(p||8)).map(([z])=>feedback.share(z))};
}
function simulate({rounds=720,merge=true,...cfg}){
  const w=twoRoads({...cfg,habit:true},merge);
  // The number below x uniquely identifies which fixed quantiles would take A.
  const preferences=[...new Set([...w.parking.values()].flat().map(c=>c.quantile))];
  const series=w.guides.map(()=>[]);
  for(let i=0;i<rounds;i++){
    for(let j=0;j<100;j++)w.step();
    for(const [origin,g] of w.guides.entries()){
      const speeds=g.lanes.map(l=>{
        let n=0,s=0;
        for(const lane of l.group)for(const c of lane.cars){n++;s+=c.v}
        return (n?s/n:l.free)*3.6;
      });
      const policy=preferences.filter(q=>q<g.x).length;
      series[origin].push({policy,z:g.z,m:g.m,x:g.x,input:g.input,chosen:g.chosen,speeds});
    }
  }
  return series;
}
function summary(rows){
  const tail=rows.slice(-64);
  const residual=Math.max(...tail.map((r,i)=>Math.abs(r.x-rows[rows.length-67+i].x)));
  return {state:period(rows.map(r=>[r.z,r.m])),
    policy:period(rows.map(r=>[r.policy])),bookings:period(rows.map(r=>r.chosen)),speed:period(rows.map(r=>r.speeds)),
    lag3MaxShareError:residual,shares:rows.slice(-6).map(r=>r.x)};
}
if(require.main===module){
  const referenceRuns=[20,28,31,32,66].map(a=>reference(a));
  referenceRuns.push(reference(31,-2));
  const runs=[];
  for(const [gain,z0] of [[31,-2],[31,-.85],[20,-.85],[28,-.85],[32,-.85],[66,-.85]]){
    for(const coupling of (z0===-2?[0,.01,.1,1]:[0,1])){
      const cfg={gain,z0,coupling,cars:240,delay:20};
      const directions=simulate(cfg).map(summary);
      runs.push({...cfg,directions});
    }
  }
  console.log(JSON.stringify({referenceRuns,runs},null,2));
}
module.exports={period,reference,simulate,summary};
