// Adapted from the original route-sequence classroom widget.

(()=>{
const root=document.getElementById("route-sequence"),q=s=>root.querySelector(s),all=s=>root.querySelectorAll(s);
const field=q(".rs-map canvas"),wave=q(".rs-wave"),ctx=field.getContext("2d"),W=field.width,H=field.height,cache=new Map();
let point=[.4,.35,.25],memory=50,frame=0;
function orbit(a,b,c,rho,track) {
 let x=Math.log(a/c),y=Math.log(b/c),m=0,h=0,prev=-1,run=0;
 for(let t=0;t<240;t++) {
  let u=Math.exp(x),v=Math.exp(y),z=1/(1+u+v);
  a=u*z;b=v*z;c=z;
  const winner=a>b?(a>c?0:2):(b>c?1:2);
  const gap=winner===0?a-Math.max(b,c):winner===1?b-Math.max(a,c):c-Math.max(a,b);
  const current=gap>.01?winner:-1;
  if(current===prev||prev<0||current<0)run=0;
  else if((current-prev+3)%3===1)run=Math.max(run,0)+1;
  else run=Math.min(run,0)-1;
  prev=current;
  if(track&&t>=231)track.push([a,b,c,current]);
  m=rho*m+(1-rho)*.5*(a-c);h=rho*h+(1-rho)*.5*(b-c);
  x-=48*m;y-=48*h;
 }
 return run;
}
function col(css){
 const el=document.createElement("span");el.style.color="var("+css+")";root.append(el);
 const c=getComputedStyle(el).color;el.remove();return c;
}
function paint(){
 cancelAnimationFrame(frame);
 const p=col("--p"),q=col("--q"),gray=col("--other"),key=[memory,p,q,gray].join();
 if(cache.has(key)){ctx.putImageData(cache.get(key),0,0);return}
 const pixel=document.createElement("canvas").getContext("2d");
 const colors=[gray,p,q].map(color=>{pixel.clearRect(0,0,1,1);pixel.fillStyle=color;pixel.fillRect(0,0,1,1);return pixel.getImageData(0,0,1,1).data});
 const im=ctx.createImageData(W,H),rho=memory/100;
 let j=0;ctx.clearRect(0,0,W,H);
 function draw(){
  const start=performance.now(),from=j;
  do{
   const a=1-(j+.5)/H;
   for(let i=Math.floor(W*a*.5);i<W*(1-a*.5);i++){
    const b=(i+.5)/W-a/2,c=1-a-b;
    if(b<=0||c<=0)continue;
    const v=orbit(a,b,c,rho),k=v>=17?1:v<=-17?2:0;
    im.data.set(colors[k],4*(j*W+i))
   }
   j++;
  }while(j<H&&performance.now()-start<15);
  ctx.putImageData(im,0,0,0,from,W,j-from);
  if(j<H)frame=requestAnimationFrame(draw);else cache.set(key,im);
 }
 draw()
}
function select(){
 const [a,b,c]=point,t=[],run=orbit(a,b,c,memory/100,t),rows=t.slice(-6);
 const sel=q(".rs-pin");sel.style.left=(100*(b+.5*a))+"%";sel.style.top=(100*(1-a))+"%";
 q("#rs-ratio").innerHTML=point.map((x,i)=>"<span>"+"ABC"[i]+" "+(100*x).toFixed(1)+"%</span>").join("");
 const list=q(".rs-seq");list.innerHTML=rows.map(x=>"<span>"+(x[3]<0?"≈":"ABC"[x[3]])+"</span>").join("");
 list.style.color=run>=17?"var(--p)":run<=-17?"var(--q)":"var(--foreground)";
 const w=wave.clientWidth,h=wave.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
 wave.width=Math.round(w*d);wave.height=Math.round(h*d);
 const g=wave.getContext("2d");g.scale(d,d);
 g.font="11px system-ui";g.textAlign="center";g.textBaseline="middle";
 const inks=["--viz-series-1","--viz-series-2","--viz-series-3"].map(col);
 const fg=col("--foreground");
 rows.forEach((r,i)=>{
  let top=4;
  for(let k=0;k<3;k++){
   const tall=(h-8)*r[k];g.fillStyle=inks[k];g.globalAlpha=.38;
   g.fillRect((i+.13)*w/6,top,w*.74/6,Math.max(0,tall-.5));
   if(tall>15){g.globalAlpha=1;g.fillStyle=fg;g.fillText("ABC"[k],(i+.5)*w/6,top+tall/2)}
   top+=tall;
  }
 });
 all("[data-split]").forEach(btn=>btn.setAttribute("aria-pressed",String(a===+btn.dataset.split/1000&&c===.25)));
 all("[data-r]").forEach(btn=>btn.setAttribute("aria-pressed",String(+btn.dataset.r===memory)));
}
field.addEventListener("click",e=>{
 const rect=field.getBoundingClientRect(),a=1-(e.clientY-rect.top)/rect.height,b=(e.clientX-rect.left)/rect.width-a/2,c=1-a-b;
 if(Math.min(a,b,c)<=0)return;
 point=[a,b,c];select()
});
all("[data-split]").forEach(btn=>btn.onclick=()=>{const m=+btn.dataset.split;point=[m/1000,(750-m)/1000,.25];select()});
all("[data-r]").forEach(btn=>btn.onclick=()=>{memory=+btn.dataset.r;select();paint()});
new ResizeObserver(select).observe(wave);
let painted=false;
window.showTriangle=()=>{
 if(!painted){paint();painted=true}
 select();
};
})();
