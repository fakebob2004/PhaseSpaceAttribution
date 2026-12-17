'use strict';
// Store only measured states. Every point comes from one of the paired worlds.
const Phase=(()=>{
  const plot=document.getElementById('phase08').getContext('2d');
  const colors=['#d34d5e','#008c88'];
  function record(w){
    const fork=w.watch;
    if(!fork||w.tick%4)return;
    const v=fork.target.reduce((s,l)=>s+l.memory,0)*3.6/fork.target.length;
    w.trace.push({z:fork.z,m:fork.m,v});
    if(w.trace.length>150)w.trace.shift();
  }
  function project(z,m,v){
    return [140+82*Math.tanh(z/16)+41*Math.tanh(m/.3),
      127-19*Math.tanh(m/.3)-1.42*v];
  }
  function plotState(worlds){
    plot.clearRect(0,0,280,170);
    plot.font='bold 12px system-ui';
    plot.fillStyle='#e0f7ed';plot.fillRect(0,0,280,48);
    plot.fillStyle='#087565';plot.fillText('畅通 ≥ 55 km/h',8,14);
    plot.strokeStyle='#b4cdd6';plot.lineWidth=1;
    for(const v of [0,55]){
      plot.beginPath();
      for(const [z,m] of [[-80,-2],[80,-2],[80,2],[-80,2],[-80,-2]])plot.lineTo(...project(z,m,v));
      plot.stroke();
    }
    for(const z of [-80,80])for(const m of [-2,2]){
      plot.beginPath();plot.moveTo(...project(z,m,0));plot.lineTo(...project(z,m,55));plot.stroke();
    }
    plot.fillStyle='#4b657c';plot.fillText('推荐 z →',18,163);plot.fillText('记忆 m ↗',204,144);
    worlds.forEach((w,i)=>{
      const r=w.trace;
      if(!r.length)return;
      plot.strokeStyle=plot.fillStyle=colors[i];plot.lineWidth=2;
      let previous;
      for(const [j,p] of r.entries()){
        const xy=project(p.z,p.m,p.v);
        if(previous){
          plot.globalAlpha=.05+.86*(j/r.length)**3;
          plot.beginPath();plot.moveTo(...previous);plot.lineTo(...xy);plot.stroke();
        }
        previous=xy;
      }
      plot.globalAlpha=1;
      plot.fillText((i?'青 ':'原 ')+Math.round(r.at(-1).v),144+66*i,14);
      plot.shadowColor=r.at(-1).v>=55?'#03e89f':colors[i];plot.shadowBlur=12;
      plot.beginPath();plot.arc(...previous,i?4:7,0,Math.PI*2);plot.fill();
      plot.strokeStyle='white';plot.lineWidth=1;plot.stroke();plot.shadowBlur=0;
    });
  }
  function draw(worlds,selected,local,geometry){
    const w=worlds[selected],fork=w.watch;
    const node=Micro.graph.nodes[fork?.node??w.ego.path[0].from];
    plot.save();plot.scale(2,2);
    if(local||!fork){
      plot.fillStyle='#edf3f5';plot.fillRect(0,0,280,170);
      plot.translate(140,85);plot.scale(1.6,1.6);plot.translate(-node.x,-node.y);
      for(const e of Micro.graph.edges){
        if(e.u!==node.id&&e.v!==node.id)continue;
        const a=w.net.lanes[e.id],b=w.net.reverse[e.id],geo=geometry[e.id];
        Streets.paint(plot,geo,Streets.speeds(a,b,geo.spans.length,e.limit),10);
        Streets.cars(plot,e,a,false,10,1.6);Streets.cars(plot,e,b,true,10,1.6);
      }
    }else plotState(worlds);
    plot.restore();
    document.getElementById('axis').textContent=node.name+(local||!fork?'　路口实况':'　相图 · 出口速度');
    document.getElementById('stretch').textContent=fork?.steps?
      '条件切向增长 '+(fork.logGrowth/fork.steps).toFixed(3)+' / 秒　·　'+fork.steps+' 步':'沿途无双出口或等待观测';
  }
  return {draw,record};
})();
