'use strict';
const {twoRoads}=require('./two_roads.cjs');
const {vehicle}=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/micro.js');

function create(cars,gain,bSection){
  return twoRoads({habit:true,z0:-2,cars,gain,bSection,delay:20},true);
}
function inject(w,id,line){
  const lane=w.outgoing[0].find(l=>l.edge.line===line);
  const car=vehicle(id,0,0,w.guides[0].lanes.filter(l=>l.edge.line===line));
  car.line=line;
  lane.queue.push(car);
  w.queued++;w.created++;
  return car;
}


// The extra vehicle and the commuter make one trip each. Like ordinary
// drivers, they wait for entry space and compete at the lane drop.
const feedback=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/feedback.js');
function run(depart,extra,{cars=240,bSection=7,release=600,recordFrames=true}={}){
  const w=create(cars,66,bSection);
  const tape=[];
  const targetTick=Math.floor((depart-60)/5)*100;
  let z;
  const lanes=w.net.all.filter(l=>!l.back&&l.edge.line===1);
  const frames=[];
  function record(ego){
    const cars=[];
    for(const l of lanes)for(const c of l.cars){
      if(c!==ego)cars.push([c.index*160+c.x,l.index,c.v]);
    }
    const x=ego.arrival?1600:ego.index*160+ego.x;
    frames.push({cars,x,lane:ego.lane?.index??0,v:ego.v,waiting:!ego.lane&&!ego.arrival});
  }
  let ego,ghost,slow=0;
  while(!ego?.arrival){
    if(w.time===release&&extra)ghost=inject(w,-2,0);
    if(w.time===depart)ego=inject(w,-1,1);
    if(ego){
      if(ego.v<5)slow++;
      if(recordFrames)record(ego);
    }
    if(w.tick%100===0&&w.time>0&&w.tick<=targetTick){
      const {x}=w.guides[0];
      tape.push({time:w.time,slope:x*(1-x)});
    }
    w.step();
    if(w.tick===targetTick+1)z=w.guides[0].z;
    if(w.time>depart+900)throw Error('未在演示时段抵达');
  }
  if(recordFrames)record(ego);
  return {frames,tape,z,seconds:w.time-depart,slow:slow/20,ghostArrival:ghost?.arrival};
}


// Conditional adjoint of the habit map. A car on A can increase the
// reported A-B delay at the next delayed broadcast. Target a larger
// share on A one minute before the commuter joins B.
function* search(depart,cars=260,bSection=4){
  if(!Number.isInteger(depart)||depart<480)throw RangeError('出发需在 08:08:00 之后或当时');
  const cfg={cars,bSection,recordFrames:false};
  const base=run(depart,false,cfg);
  const candidates=feedback.reverse({tape:base.tape,z:base.z},66)
    .filter(r=>r.value>0&&r.time>=320&&r.time<=depart-160)
    .map(r=>({release:r.time-21,score:Math.log(r.value)+r.scale}))
    .sort((a,b)=>b.score-a.score);
  const trials=[];
  let best=base,release=null;
  for(const c of candidates){
    if(trials.some(t=>Math.abs(t.release-c.release)<30))continue;
    const trip=run(depart,true,{...cfg,release:c.release});
    trials.push({...c,seconds:trip.seconds,arrival:trip.ghostArrival});
    if(trip.ghostArrival<depart&&trip.seconds<best.seconds){
      release=c.release;best=trip;
    }
    yield trials.length;
    if(trials.length===10)break;
  }
  return {depart,cars,bSection,release,baseline:base.seconds,seconds:best.seconds,slow:best.slow,trials};
}
function target(depart,cars,bSection){
  const steps=search(depart,cars,bSection);
  let step;
  do{step=steps.next()}while(!step.done);
  return step.value;
}
module.exports={run,target,search};
