'use strict';
const RoadGraph=(()=>{
  const map=typeof module!=='undefined'?require('./network.json'):JSON.parse(document.getElementById('network').textContent);
  const nodes=map.nodes.map(([x,y],id)=>({x,y,id,name:'M'+String(id).padStart(3,'0')}));
  const adj=nodes.map(()=>[]),lines=12;
  const edges=map.roads.map((road,id)=>{
    const {u,v,points,kind,over}=road;
    const p=nodes[u],q=nodes[v];
    const horizontal=Math.abs(q.x-p.x)>Math.abs(q.y-p.y);
    const line=horizontal?Math.min(4,Math.max(0,Math.floor((p.y+540)/395))):
      5+Math.min(6,Math.max(0,Math.floor((p.x+2110)/580)));
    const ramp=kind.endsWith('_link');
    const limit=over?70:kind==='primary'?65:55;
    const offsets=[0];
    for(let k=1;k<points.length;k++){
      const [x,y]=points[k],last=points[k-1];
      offsets.push(offsets[k-1]+Math.hypot(x-last[0],y-last[1]));
    }
    const edge={...road,id,line,limit,ramp,offsets};
    adj[u].push({...edge,to:v});
    if(!road.one)adj[v].push({...edge,to:u});
    return edge;
  });
  const bridges=edges.filter(e=>e.over);
  // Space the selectable junctions apart; keep all minor nodes for routing.
  const stops=[];
  for(const p of [...bridges.map(e=>nodes[e.u]),...nodes]){
    if(stops.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>310))stops.push(p);
  }
  const paths=new Map();
  function route(from,to){
    const key=from*nodes.length+to;
    if(paths.has(key))return paths.get(key);
    const dist=nodes.map(()=>Infinity),prev=[],seen=[];
    dist[from]=0;
    while(!seen[to]){
      let u=-1;
      for(const p of nodes)if(!seen[p.id]&&dist[p.id]<(dist[u]??Infinity))u=p.id;
      if(u<0)throw Error('无有效路径');
      seen[u]=true;
      for(const edge of adj[u]){
        const cost=dist[u]+edge.length/edge.limit;
        if(cost<dist[edge.to]){dist[edge.to]=cost;prev[edge.to]={...edge,from:u}}
      }
    }
    const result=[];
    for(let v=to;v!==from;v=prev[v].from)result.unshift(prev[v]);
    paths.set(key,result);return result;
  }
  return {map,nodes,adj,edges,bridges,stops,route,lines};
})();
if(typeof module!=='undefined')module.exports=RoadGraph;
