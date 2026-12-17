'use strict';
// Independent check on the window discovered by the road-speed audit.
// Compare the same drivers using odometer distance, not road membership.
const {twoRoads}=require('./two_roads.cjs');
function run(shift){
  const world=twoRoads({cars:240,delay:20,gain:66,shift},true);
  const cars=[...world.parking.values()].flat().sort((a,b)=>a.id-b.id);
  const finished=new Float64Array(world.created+1);
  const park=world.park.bind(world);
  world.park=c=>{finished[c.id]+=c.metres;park(c)};
  const rows=[];
  while(world.time<770){
    world.step();
    if(world.time>=710&&world.tick%20===0){
      rows.push(cars.map(c=>finished[c.id]+c.metres+c.x));
    }
  }
  return {rows,probe:world.probe};
}
const reference=run(0);
for(const shift of [.05,.1,.2]){
  const {rows,probe}=run(shift);
  if(probe.id!==reference.probe.id||probe.time!==reference.probe.time)throw Error('不同车辆');
  const distances=rows.map((row,t)=>Math.sqrt(row.reduce((sum,x,i)=>
    sum+(x-reference.rows[t][i])**2,0)/row.length));
  const logs=distances.map(Math.log),mean=logs.reduce((a,b)=>a+b,0)/logs.length;
  const slope=logs.reduce((s,x,i)=>s+(i-30)*x,0)/18910;
  const r2=slope*slope*18910/logs.reduce((s,x)=>s+(x-mean)**2,0);
  console.log(JSON.stringify({shift,probe,slope,r2,metresEvery10s:distances.filter((_,i)=>i%10===0)}));
}
