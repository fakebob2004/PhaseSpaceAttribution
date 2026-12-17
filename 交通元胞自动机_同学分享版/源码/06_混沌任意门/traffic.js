// One repeatable 90 s traffic sample per split, using 02's two-lane car-following and lane changes.
const trafficView=(()=>{
  const canvas=document.getElementById('lanes'),g=canvas.getContext('2d');
  let prob=.5,sim,phase=0;
  function sample(p){
    prob=p;
    sim=new Traffic();
    sim.guidance=()=>({prob});
    for(let i=0;i<60;i++)sim.step();
    phase=0;
  }
  sample(prob);
  function animate(ms){
    if(document.getElementById('eta').hidden)return;
    phase+=ms*.005;
    while(phase>=1){
      sim.step();phase--;
      if(sim.t>=90)sample(prob);
    }
    g.clearRect(0,0,600,218);
    sim.roads.forEach((r,i)=>{
      const y=36+i*108;
      const v=mean(r.cars.map(c=>c.v))*5.4;
      const times=sim.trips.filter(t=>t.route===i).slice(-10);
      g.fillStyle='#24384a';g.fillRect(10,y,575,60);
      g.fillStyle='#8396a6';
      for(let x=14;x<580;x+=22)g.fillRect(x,y+29,12,2);
      for(const c of r.cars){
        const x=18+564*(c.prev+c.v*phase)/L;
        const side=c.prevSide+(c.side-c.prevSide)*phase;
        g.beginPath();g.arc(x,y+15+30*side,3.8,0,2*Math.PI);
        g.fillStyle=c.brake?'#ff5469':i?'#ffbd5d':'#52ffe1';
        g.fill();
      }
      g.font='22px monospace';g.fillStyle=document.body.classList.contains('light')?'#183047':'#ddedff';
      g.fillText('AB'[i]+' '+Math.round((i?1-prob:prob)*100)+'%  '+(r.cars.length?Math.round(v):'—')+' km/h  排队 '+r.queue.length+'  '+(times.length?Math.round(mean(times.map(t=>t.time)))+' s':'—'),10,y-9);
    });
  }
  return {animate,set(p){if(p!==prob)sample(p)}};
})();
