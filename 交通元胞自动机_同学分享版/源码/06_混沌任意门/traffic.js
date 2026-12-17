'use strict';
const trafficView=(()=>{
  const previews=new Map();
  let live,other,initial,step,preview=null;
  function create(p){
    const sim=new Traffic({demand:2700});
    sim.prob=p;
    // Six of every 20 arrivals are locals. Space them out on both roads.
    sim.guidance=function(){
      const i=this.arrivals%20;
      const prob=[0,7,14].includes(i)?1:[3,10,17].includes(i)?0:
        (this.prob-Portal.floor)/Portal.flexible;
      return {prob};
    };
    for(let i=0;i<88;i++)sim.step();
    return sim;
  }
  function copy(sim){
    const {guidance,...state}=sim;
    return Object.assign(new Traffic(),structuredClone(state),{guidance});
  }
  function reset(p){
    if(p!==null)live=create(p);
    initial=copy(live);step=0;other=null;preview=null;
  }
  function split(){other=copy(live)}
  function paint(id,sim,f){
    const g=document.getElementById(id).getContext('2d');
    g.clearRect(0,0,600,218);
    sim.roads.forEach((r,i)=>{
      const y=36+i*108;
      const v=mean(r.cars.map(c=>c.v))*5.4;
      const trips=sim.trips.filter(t=>t.route===i).slice(-10);
      g.fillStyle=v<17?'#702535':v<30?'#69411a':'#134a48';g.fillRect(10,y,575,60);
      g.fillStyle='#a4b6c6';
      for(let x=14;x<580;x+=22)g.fillRect(x,y+29,12,2);
      for(const c of r.cars){
        const x=18+564*(c.prev+c.v*f)/L,side=c.prevSide+(c.side-c.prevSide)*f;
        g.beginPath();g.arc(x,y+15+30*side,3.8,0,2*Math.PI);
        g.fillStyle=c.brake?'#ff6578':i?'#ffcd79':'#74ffdf';g.fill();
      }
      g.font='22px monospace';g.fillStyle=document.body.classList.contains('light')?'#183047':'#ddedff';
      g.fillText('AB'[i]+' '+Math.round((i?1-sim.prob:sim.prob)*100)+'%  '+(r.cars.length?Math.round(v):'—')+' km/h  排队 '+r.queue.length+'  '+(trips.length?Math.round(mean(trips.map(t=>t.time)))+' s':'—'),10,y-9);
    });
  }
  function animate(frame,base,twin,pulse){
    // A single clock drives both paths, including backward seeks and replays.
    const seconds=frame*12,phase=seconds-Math.floor(seconds);
    if(step>Math.floor(seconds)){
      live=copy(initial);other=twin?copy(initial):null;step=0;
    }
    function setShares(index){
      live.prob=Portal.share(base[index].z);
      if(other)other.prob=index?Portal.share(twin[index].z):live.prob+pulse;
    }
    while(step<Math.floor(seconds)){
      setShares(Math.floor(step/12));
      for(const sim of [live,other])if(sim){
        sim.step();
        if(sim.logs.length>240)sim.logs.splice(0,120);
        if(sim.trips.length>200)sim.trips.splice(0,100);
      }
      step++;
    }
    setShares(Math.floor(frame));
    document.getElementById('trafficTitle').textContent=preview?'悬停预览 · 固定分流样本':'当前车流 · 双路各两车道';
    paint('lanes',preview||live,preview?1:phase);
    document.getElementById('compare').hidden=!other||!!preview;
    if(other&&!preview)paint('twin',other,phase);
  }
  function hover(p){
    if(p===null){preview=null;return}
    const k=Math.round(p*100);
    if(!previews.has(k))previews.set(k,create(k/100));
    preview=previews.get(k);
  }
  return {reset,split,animate,hover};
})();
