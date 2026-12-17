// Road geometry is static. Only the traffic samples and vehicle positions change.
const Streets=(()=>{
  const stops=[[0,172,26,60],[14,216,47,64],[25,248,144,55],[40,231,173,30],[55,0,160,114],[75,0,130,111]];
  function color(v,light){
    let i=1;
    while(i<stops.length-1&&v>stops[i][0])i++;
    const a=stops[i-1],b=stops[i],f=Math.min(1,(v-a[0])/(b[0]-a[0]));
    return 'rgb('+[1,2,3].map(k=>Math.round((a[k]*(1-f)+b[k]*f)*(1-light)+255*light)).join(',')+')';
  }
  const palettes=[.16,.42,.65].map(light=>Array.from({length:76},(_,i)=>color(i,light)));
  function prepare(e){
    const n=Math.max(1,Math.round(e.length*1000/15));
    const samples=Array.from({length:n+1},(_,i)=>Flow.point(e,i/n));
    const spans=[];
    let k=1;
    for(let i=1;i<=n;i++){
      const p=samples[i-1],q=samples[i],path=new Path2D();
      path.moveTo(p.x,p.y);
      while(k<e.points.length-1&&e.offsets[k]<e.offsets.at(-1)*i/n){
        path.lineTo(...e.points[k++]);
      }
      path.lineTo(q.x,q.y);
      spans.push({p,q,path});
    }
    const xs=e.points.map(p=>p[0]),ys=e.points.map(p=>p[1]);
    return {spans,samples,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)};
  }
  // Smooth the speed and headway within a small neighbourhood of each sample.
  // The corridor estimate supplies a weak prior where there are no cars.
  function speeds(lane,reverse,n,free){
    const result=new Float32Array(n+1),weights=new Float32Array(n+1);
    function accumulate(track,back){
      if(!track)return;
      for(const c of track.cars){
        const u=(back?1-c.x/track.length:c.x/track.length)*n;
        for(let i=Math.max(0,Math.floor(u)-1);i<=Math.min(n,Math.ceil(u)+1);i++){
          const w=Math.max(0,1-Math.abs(u-i)/1.55);
          weights[i]+=w;result[i]+=w*c.v*3.6;
        }
      }
    }
    const forward=lane.group||[lane],backward=reverse?.group||(reverse?[reverse]:[]);
    for(const track of forward)accumulate(track,false);
    for(const track of backward)accumulate(track,true);
    for(let i=0;i<=n;i++){
      const density=weights[i]/(forward.length+backward.length);
      result[i]=(result[i]+.25*free)/(.25+weights[i])/(1+.18*Math.max(0,density-1.3));
    }
    return result;
  }
  function paint(g,geometry,values,width,tone=0){
    const palette=palettes[tone];
    g.lineWidth=width;
    for(let i=0;i<geometry.spans.length;i++){
      const {p,q,path}=geometry.spans[i];
      const c=palette[Math.round(values[i])],d=palette[Math.round(values[i+1])];
      if(c===d)g.strokeStyle=c;
      else{
        const grad=g.createLinearGradient(p.x,p.y,q.x,q.y);
        grad.addColorStop(0,c);grad.addColorStop(1,d);g.strokeStyle=grad;
      }
      g.stroke(path);
    }
  }
  function cars(g,e,lane,back,width,scale){
    if(!lane)return;
    for(const track of lane.group)for(const c of track.cars){
      const u=back?1-c.x/track.length:c.x/track.length;
      const p=Flow.point(e,u),q=Flow.point(e,Math.min(1,u+1/lane.length));
      const angle=Math.atan2(q.y-p.y,q.x-p.x)+(back?Math.PI:0);
      const laneWidth=width/(track.group.length*(e.one?1:2));
      const shift=laneWidth*(track.index+.5)-(e.one?width/2:0);
      const x=p.x-shift*Math.sin(angle),y=p.y+shift*Math.cos(angle);
      // Keep the diameter below both the lane width and minimum following gap.
      const radius=Math.min(1.65,laneWidth*.34,6/scale);
      g.beginPath();g.arc(x,y,radius,0,Math.PI*2);
      g.fillStyle=c.brake?'#ff183e':back?'#224974':'#072a45';
      g.fill();
      if(scale>=.85){
        g.lineWidth=Math.min(.45,1.4/scale);
        g.strokeStyle='#fff';g.stroke();
      }
    }
  }
  return {prepare,speeds,paint,cars};
})();
if(typeof module!=='undefined')module.exports=Streets;
