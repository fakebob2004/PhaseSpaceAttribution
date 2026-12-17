// One repeatable 90 s traffic sample per split, using 01's entrance and exit queues.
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
    g.clearRect(0,0,600,174);
    sim.roads.forEach((r,i)=>{
      const y=42+i*82;
      const v=mean(r.cars.map(c=>c.v))*21.6;
      const times=sim.trips.filter(t=>t.lane===i).slice(-10);
      g.fillStyle='#24384a';g.fillRect(10,y,575,36);
      g.fillStyle='#e8f2ff';for(let x=12;x<580;x+=26)g.fillRect(x,y+17,13,2);
      g.fillStyle=i?'#ffb357':'#44ffcf';
      for(const c of r.cars)g.fillRect(14+9.4*(c.prev+c.v*phase),y+11,8,14);
      g.font='22px monospace';g.fillStyle=document.body.classList.contains('light')?'#183047':'#ddedff';
      g.fillText('AB'[i]+' '+Math.round((i?1-prob:prob)*100)+'%  '+(r.cars.length?Math.round(v):'—')+' km/h  排队 '+r.queue.length+'  '+(times.length?Math.round(mean(times.map(t=>t.time)))+' s':'—'),10,y-9);
    });
  }
  return {animate,set(p){if(p!==prob)sample(p)}};
})();
