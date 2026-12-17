// Classify the same initial-condition rectangle as scripts/route_choice.py.
(()=>{
  const canvas=document.getElementById('goldMap'), g=canvas.getContext('2d');
  const menu=document.getElementById('gains'), cache=new Map(), n=canvas.width;
  let job, selected=31;
  function higherPeriod(x,m,a){
    let z=Math.log(x/(1-x));
    for(let i=0;i<400;i++){
      m=.5*(m+1/(1+Math.exp(-z))-.4);
      z-=a*m;
    }
    const z0=z,m0=m;
    // Require two returns and exclude periods one and two.
    let period=0;
    for(let i=1;i<=32;i++){
      m=.5*(m+1/(1+Math.exp(-z))-.4);
      z-=a*m;
      const returns=Math.abs(z-z0)+Math.abs(m-m0)<1e-5;
      if(i<=2 && returns)return false;
      if(period && i===period*2)return returns;
      if(!period && [4,8,16].includes(i) && returns)period=i;
    }
    return false;
  }
  function paint(a){
    selected=a;
    cancelAnimationFrame(job);
    for(const b of menu.children)b.classList.toggle('active',+b.textContent===a);
    if(cache.has(a))return g.putImageData(cache.get(a),0,0);
    const image=g.createImageData(n,n);
    let row=0;
    g.clearRect(0,0,n,n);
    function strip(){
      const start=performance.now(), first=row;
      do{
        for(let i=0;i<n;i++){
          const on=higherPeriod((i+.5)/n,.6-(row+.5)/n,a);
          image.data.set(on?[255,250,176,255]:[2,2,6,255],4*(row*n+i));
        }
        row++;
      }while(row<n && performance.now()-start<12);
      g.putImageData(image,0,0,0,first,n,row-first);
      if(row<n)job=requestAnimationFrame(strip);
      else cache.set(a,image);
    }
    strip();
  }
  for(const a of [28,29.5,30.8,31,32,32.4]){
    const button=document.createElement('button');
    button.textContent=a;button.onclick=()=>paint(a);menu.append(button);
  }
  window.showBasin=()=>paint(selected);
})();
