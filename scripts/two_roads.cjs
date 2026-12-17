'use strict';
// Same fleet, car-following, parking, navigation and trip scheduler as 08.
// Interior nodes only resolve spatial speed and queues. Trips begin and end
// at the two terminals. Both roads carry independent traffic in each direction.
const Fleet=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/fleet.js');
function parallelNetwork(merge){
  const terminals=[0,1],nodes=[{id:0,x:0,y:0},{id:1,x:1400,y:0}],edges=[];
  for(const [line,km] of [1.4,1.6].entries()){
    let u=0;
    for(let i=1;i<=10;i++){
      const v=i===10?1:nodes.length;
      if(v!==1)nodes.push({id:v,x:140*i,y:line?Math.sqrt(800**2-700**2)*Math.min(i,10-i)/5:0});
      // A short lower-speed urban section in each corridor, fixed all day.
      const limit=i===(line?7:4)?30:60;
      edges.push({id:edges.length,u,v,length:km/10,kind:merge&&limit>30?'primary':'residential',one:false,line,limit});
      u=v;
    }
  }
  const adj=nodes.map(()=>[]);
  for(const e of edges){adj[e.u].push(e);adj[e.v].push(e)}
  return {nodes,edges,adj,terminals};
}
function twoRoads(options={},merge=false){
  return new Fleet({cars:160,...options,network:parallelNetwork(merge)});
}
module.exports={twoRoads};
