'use strict';
const {twoRoads}=require('./two_roads.cjs');
const {vehicle}=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/micro.js');

function create(cars,gain,coupling=1){
  return twoRoads({habit:true,z0:-2,cars,gain,coupling,delay:20},true);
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
function run(depart,extra){
  const w=create(240,66);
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
    if(w.time===600&&extra)ghost=inject(w,-2,0);
    if(w.time===depart)ego=inject(w,-1,1);
    if(ego){
      if(ego.v<5)slow++;
      record(ego);
    }
    w.step();
    if(w.time>depart+900)throw Error('未在演示时段抵达');
  }
  record(ego);
  return {frames,seconds:w.time-depart,slow:slow/20,ghostArrival:ghost?.arrival};
}
module.exports={run};
