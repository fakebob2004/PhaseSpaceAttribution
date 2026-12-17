'use strict';
const CityView=(()=>{
  const graph=Micro.graph;
  const roads=[...graph.edges].sort((a,b)=>Number(!!a.over)-Number(!!b.over));
  const shapes=graph.edges.map(Streets.prepare);
  const blocks=new Path2D();
  for(const pts of graph.map.background){
    blocks.moveTo(...pts[0]);
    for(let i=1;i<pts.length;i++)blocks.lineTo(...pts[i]);
  }
  let frame,resize;
  function stop(){
    cancelAnimationFrame(frame);
    if(resize)window.removeEventListener('resize',resize);
    document.getElementById('city').replaceChildren();
  }
  function start(){
    stop();
    const root=document.getElementById('city');
    root.innerHTML=`
      <canvas aria-label="摩纳哥逐车路网"></canvas>
      <div class="city-head">
        <div><small>08　/　MONACO　·　单城演化</small><h1>拥堵往哪里走？</h1></div>
        <div class="city-clock"><small>演化时间</small><time></time></div>
      </div>
      <div class="city-key"><i></i>畅通<i></i>缓行<i></i>拥堵 <button id="city-home">全城复位</button><button id="city-junction">放大 M141</button></div>
      <div class="city-tools">
        <button id="city-run">暂停</button>
        <select aria-label="播放倍速"><option value="1">1×</option><option value="5">5×</option><option selected value="20">20×</option><option value="40">40×</option></select>
        <label>车辆 <input id="city-cars" type="number" min="1" max="5000" value="550" required></label>
        <label>滞后 <input id="city-delay" type="number" min="20" max="60" value="40" required>秒</label>
        <label>导航反馈 <input type="range" min="0" max="80" value="66"><output>66</output></label>
        <button id="city-reset">应用并重启</button>
      </div>
      <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a>`;
    const find=s=>root.querySelector(s);
    const canvas=find('canvas'),ctx=canvas.getContext('2d');
    const gain=find('input[type=range]'),rate=find('select'),clock=find('time');
    const cars=find('#city-cars'),delay=find('#city-delay');
    const create=()=>new Fleet({cars:+cars.value,delay:+delay.value,gain:+gain.value});
    let world=create(),running=true,carry=0,last=performance.now();
    let w,h,ratio,scale,x,y,base,drag;
    resize=()=>{
      ratio=Math.min(2,devicePixelRatio||1);
      w=root.clientWidth;h=root.clientHeight;
      canvas.width=w*ratio;canvas.height=h*ratio;
      base=scale=Math.max(.01,Math.min(w/4360,Math.max(140,h-198)/2160));
      x=w/2+96*scale;y=h/2-445*scale;
    };
    resize();
    window.addEventListener('resize',resize);
    canvas.onwheel=e=>{
      e.preventDefault();
      const next=Math.max(base*.75,Math.min(8,scale*Math.exp(-.0016*e.deltaY)));
      x=e.clientX+(x-e.clientX)*next/scale;
      y=e.clientY+(y-e.clientY)*next/scale;
      scale=next;
    };
    canvas.onpointerdown=e=>{
      canvas.setPointerCapture(e.pointerId);
      drag=[e.clientX-x,e.clientY-y];
    };
    canvas.onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1]}};
    canvas.onlostpointercapture=()=>drag=null;
    canvas.ondblclick=find('#city-home').onclick=resize;
    find('#city-junction').onclick=()=>{
      const point=graph.nodes[141];
      scale=Math.min(8,w/78,h/84);
      x=w*.4-point.x*scale;y=h*.52-point.y*scale;
    };
    find('#city-run').onclick=e=>{
      running=!running;e.target.textContent=running?'暂停':'继续';
    };
    find('#city-reset').onclick=()=>{
      if(!cars.reportValidity()||!delay.reportValidity())return;
      world=create();carry=0;last=performance.now();
      running=true;find('#city-run').textContent='暂停';
    };
    gain.oninput=()=>{find('output').value=gain.value};
    function render(){
      ctx.setTransform(ratio,0,0,ratio,0,0);
      ctx.fillStyle='#f5f8fa';ctx.fillRect(0,0,w,h);
      ctx.translate(x,y);ctx.scale(scale,scale);
      ctx.lineCap=ctx.lineJoin='round';
      ctx.strokeStyle='#d8e3e9';ctx.lineWidth=1.2/scale;ctx.stroke(blocks);
      const points=[];
      for(const edge of roads){
        const geo=shapes[edge.id];
        if(geo.maxX*scale+x<-12||geo.maxY*scale+y<-12||geo.minX*scale+x>w+12||geo.minY*scale+y>h+12)continue;
        const a=world.net.lanes[edge.id],b=world.net.reverse[edge.id];
        const wide=a.group.length>1;
        const width=Math.max(3.8*a.group.length*(b?2:1),(wide?5.4:3.4)/scale);
        if(edge.over){
          ctx.strokeStyle='white';ctx.lineWidth=width+4/scale;
          ctx.beginPath();for(const p of edge.points)ctx.lineTo(...p);ctx.stroke();
        }
        const speeds=Streets.speeds(a,b,geo.spans.length,edge.limit);
        Streets.paint(ctx,geo,speeds,width,0);
        for(const lane of [a,b]){
          if(!lane)continue;
          if(scale>=.85){Streets.cars(ctx,edge,lane,lane===b,width,scale);continue}
          // Keep individual vehicles visible when a car is smaller than one pixel.
          for(const track of lane.group)for(const c of track.cars){
            const u=c.x/track.length;
            const p=Flow.point(edge,lane===b?1-u:u);
            points.push([p,c.v*3.6<15]);
          }
        }
      }
      for(const slow of [false,true]){
        ctx.beginPath();
        const r=(slow?1.85:1.12)/scale;
        for(const [p,queued] of points)if(slow===queued){
          ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,2*Math.PI);
        }
        ctx.fillStyle=slow?'#cb1142':'#113860';ctx.fill();
      }
      if(scale>=1.5){
        // Signal heads use the live approach state. They never drive the model.
        for(const {incoming} of world.signals)for(const l of incoming){
          const p=Flow.point(l.edge,l.back ? .18 : .82);
          const u=Flow.point(l.edge,l.back ? .16 : .84);
          const angle=Math.atan2(u.y-p.y,u.x-p.x);
          const offset=2+l.group.length*3.8;
          ctx.beginPath();ctx.arc(p.x-offset*Math.sin(angle),p.y+offset*Math.cos(angle),4/scale,0,Math.PI*2);
          ctx.fillStyle=l.red?'#e82448':'#00b980';ctx.fill();
          ctx.lineWidth=1.6/scale;ctx.strokeStyle='#142b4c';ctx.stroke();
        }
        ctx.font='bold '+13/scale+'px monospace';ctx.lineWidth=4/scale;
        ctx.strokeStyle='white';ctx.fillStyle='#142b4c';
        for(const id of [143,141,142]){
          const p=graph.nodes[id],dx=(id===143?8:-43)/scale;
          ctx.strokeText(p.name,p.x+dx,p.y-10/scale);
          ctx.fillText(p.name,p.x+dx,p.y-10/scale);
        }
      }
      const t=Math.floor(world.time);
      clock.textContent=[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':');
    }
    function animate(ms){
      if(running){
        carry+=Math.min(.15,Math.max(0,(ms-last)/1000))*Number(rate.value);
        while(carry>=Micro.dt){world.step();carry-=Micro.dt}
      }
      last=ms;render();frame=requestAnimationFrame(animate);
    }
    frame=requestAnimationFrame(animate);
  }
  return {start,stop};
})();
