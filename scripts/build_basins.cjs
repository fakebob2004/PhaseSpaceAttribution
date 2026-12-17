// Pack a gain sweep into one bit per pixel for offline scrub/playback.
const fs=require('node:fs');
const n=192, frames=[];
for(let k=0;k<=110;k++){
  const gain=28+k*.04,mask=Buffer.alloc(n*n/8);
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)/n;
    let z=Math.log(x/(1-x)),m=.6-(Math.floor(i/n)+.5)/n;
    for(let j=0;j<400;j++){
      m=.5*(m+1/(1+Math.exp(-z))-.4);
      z-=gain*m;
    }
    const z0=z,m0=m;
    let match=true;
    for(let j=1;j<=12;j++){
      m=.5*(m+1/(1+Math.exp(-z))-.4);
      z-=gain*m;
      const near=Math.abs(z-z0)+Math.abs(m-m0)<1e-6;
      if(near!==(j%3===0)){match=false;break}
    }
    if(match)mask[i>>3]|=1<<(i%8);
  }
  frames.push(mask.toString('base64'));
}
fs.writeFileSync(__dirname+'/../交通元胞自动机_同学分享版/源码/06_混沌任意门/frames.js','const basinFrames='+JSON.stringify(frames)+';\n');
