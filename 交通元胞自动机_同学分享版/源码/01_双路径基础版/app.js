const $=id=>document.getElementById(id);
const icons={
 zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15L21 21M7 10H13M10 7V13',
 play:'M6 4L20 12 6 20Z',pause:'M8 5V19M16 5V19',step:'M5 5L15 12 5 19ZM19 5V19',
 reset:'M4 4V10H10M4 10a8.5 8.5 0 1 1 1 7',full:'M3 9V4H9M15 4H21V9M3 15V20H9M15 20H21V15',
 bars:'M4 20V12M12 20V4M20 20V9',info:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11V16M12 7.5v.2',
 rewind:'M12 5L3 12 12 19ZM21 5L12 12 21 19Z',close:'M5 5L19 19M19 5L5 19',
 timer:'M12 21a8 8 0 1 1 0-16 8 8 0 1 1 0 16M12 8V13L15 15M10 2H14',
 pin:'M12 22C10 20 4 13 4 9a8 8 0 1 1 16 0c0 4-6 11-8 13ZM12 12a3 3 0 1 0 0-6 3 3 0 1 0 0 6',
 split:'M12 21V16Q12 11 6 9L3 8M3 13V8L8 6M12 16Q12 11 18 9L21 8M21 13V8L16 6',
 adjust:'M3 7H6M12 7H21M3 17H12M18 17H21M9 10a3 3 0 1 0 0-6 3 3 0 1 0 0 6M15 20a3 3 0 1 0 0-6 3 3 0 1 0 0 6'
};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[n]+'"/></svg>';
for(const b of document.querySelectorAll('[data-ico]')) b.insertAdjacentHTML('afterbegin',icon(b.dataset.ico));
const colors=['#1663cb','#d75415'];
let sim,playing=false,speed=4,progress=1,last=0,exits=[],marks=[],detail=false;
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const ctx=$('city').getContext('2d'),bg=document.createElement('canvas');
const W=1140,H=480;
function box(g,x,y,w,h,r,c){
  g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
}
function line(g,points,c,w,dash=[]){
  g.beginPath();for(const p of points)g.lineTo(...p);
  g.setLineDash(dash);g.strokeStyle=c;g.lineWidth=w;g.stroke();g.setLineDash([]);
}
function disk(g,x,y,r,c){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=c;g.fill();
}
function write(g,s,x,y,size,c,weight=600,align='center'){
  g.fillStyle=c;g.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
  g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y);
}
// 对曲线按弧长重新采样，保持弯道与直道每格等长。
const paths=[-1,1].map(sign=>{
  const raw=[],dist=[0],result=[];
  for(let x=68;x<=1072;x++){
    const u=Math.min(1,(x-68)/230,(1072-x)/230);
    const y=240+sign*(23+109*u*u*(3-2*u));
    if(raw.length)dist.push(dist.at(-1)+Math.hypot(1,y-raw.at(-1)[1]));
    raw.push([x,y]);
  }
  let j=1;
  for(let k=0;k<=L*10;k++){
    const s=dist.at(-1)*k/(L*10);
    while(j<dist.length-1&&s>dist[j])j++;
    const f=(s-dist[j-1])/(dist[j]-dist[j-1]);
    result.push([raw[j-1][0]+f,raw[j-1][1]+(raw[j][1]-raw[j-1][1])*f]);
  }
  return result;
});
function position(g,a,x){
  const p=paths[a],k=Math.min(p.length-2,Math.floor(x*10)),f=x*10-k;
  const [u,v]=p[k],dx=p[k+1][0]-u,dy=p[k+1][1]-v;
  g.translate(u+dx*f,v+dy*f);g.rotate(Math.atan2(dy,dx));
}
function landscape(){
  const g=bg.getContext('2d');
  g.setTransform(bg.width/W,0,0,bg.height/H,0,0);
  let seed=312;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const rect=(...args)=>box(g,...args);
  const tree=(x,y,r)=>{
    const hue=['#629c67','#6ca273','#579678','#89ad60','#82ae75'][Math.floor(rand()*5)];
    disk(g,x+3,y+4,r,'#274f4c33');disk(g,x,y,r,'#497d60');
    disk(g,x-1,y-1,r*.92,hue);disk(g,x-r*.28,y-r*.3,r*.52,'#d8ec943b');
  };
  function roof(x,y,w,h,t,c){
    rect(x+6,y+8,w+3,h+t,2,'#46616030');
    rect(x+2,y+3,w+2,h+t,2,'#4a626b38');
    rect(x,y,w,h+t,1,'#839297');rect(x,y+h,w,t,0,'#adb6b1');
    for(let i=4;i<w-5;i+=9)rect(x+i,y+h+2,5,t-3,0,'#667e8c');
    rect(x-1,y-1,w+2,h+1,2,'#fbf8ef');rect(x+1,y+1,w-2,h-3,1,c);
    if(t<=8){
      rect(x+2,y+h/2,w-4,h/2-2,0,'#68463938');rect(x+3,y+h/2,w-6,1,0,'#fff7c9');
      rect(x+w-11,y+4,6,5,1,'#9c8276');
    }else{
      rect(x+4,y+4,w-8,h-10,1,'#e5e6dc');
      rect(x+8,y+7,13,9,1,'#a5b5bb');rect(x+7,y+6,12,8,1,'#fffcf3');
      for(let j=0;j<2;j++)rect(x+w-24,y+7+j*10,16,8,0,'#7897ab');
    }
  }
  rect(0,0,W,H,0,'#b5d2a3');
  for(let i=0;i<3800;i++)disk(g,rand()*W,rand()*H,rand()*3,'#e2eebe30');
  // 城区街巷与滨河步道
  for(const y of [45,432]){
    rect(0,y-10,W,20,0,'#edeae0');rect(0,y-6,W,12,0,'#b4bdb8');
  }
  for(const x of [92,270,484,840,1032]){
    rect(x-9,0,18,H,0,'#f3eddd');rect(x-5,0,10,H,0,'#b7c3ba');
  }
  rect(137,152,862,175,42,'#d7ddcf');
  rect(266,149,590,182,18,'#a8cc92');
  const river=[];
  for(let y=-10;y<=H+10;y+=2)river.push([679+35*Math.sin(y/86),y]);
  for(const [width,c] of [[145,'#8aba87'],[123,'#e6daba'],[104,'#86a99a'],[98,'#53a9ba'],[86,'#79c6d4']])
    line(g,river,c,width);
  for(let i=0;i<95;i++){
    const y=rand()*H,x=679+35*Math.sin(y/86)+rand()*64-32;
    line(g,[[x,y],[x+4+rand()*10,y]],'#dbf9f97d',1.5);
  }
  for(const y of [-12,65,393,450]){
    for(let x=9;x<580;x+=58)roof(x,y,42,24,7,['#cb8062','#adbfce','#d09876'][Math.floor(rand()*3)]);
    for(let x=785;x<1140;x+=78)roof(x,y,55,31,12,'#cad5dc');
  }
  for(const y of [115,304]){
    for(let x=14;x<225;x+=61)roof(x,y,43,27,7,'#c58166');
    for(let x=960;x<1140;x+=72)roof(x,y,54,31,13,'#b7ccda');
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=241+i*58,y=163+j*55;
    roof(x,y,40,27,7,(i+j)%2?'#cc886c':'#95b0bc');tree(x+47,y+22,7);
  }
  // 公园与球场
  rect(476,146,113,189,25,'#e8e3ca');rect(484,154,97,173,20,'#92bc79');
  rect(501,183,63,115,6,'#c58063');rect(506,188,53,105,2,'#448e84');
  rect(511,194,43,93,0,'#eaf2de');rect(512,195,41,91,0,'#52998f');
  for(const x of [518,547])rect(x,195,1,92,0,'white');
  for(const y of [211,269])rect(518,y,29,1,0,'white');
  rect(532,211,1,59,0,'white');rect(505,239,55,3,0,'#eaf2df');
  for(const x of [766,852]){
    for(const y of [161,255])roof(x,y,65,46,18,'#b1c9d4');
    for(let i=0;i<5;i++)rect(x+4+i*12,234,7,13,2,['#e8f3fa','#7a8d9b','#f5f4ee'][i%3]);
  }
  for(let i=0;i<215;i++){
    const x=rand()*W,y=rand()*H;
    if((x<220||x>928||y<143||y>328)&&Math.abs(x-679-35*Math.sin(y/86))>65)tree(x,y,4+rand()*8);
  }
  for(let x=218;x<936;x+=22){
    if(x<628||x>765) tree(x,145+rand()*5,6+rand()*5);
    if(x<580||x>722) tree(x,330-rand()*6,7+rand()*4);
  }
  for(let y=156;y<330;y+=17){
    for(const x of [475,585,750,932])tree(x+rand()*6,y,5+rand()*4);
  }
  for(const [a,p] of paths.entries()){
    const road=[[ -8,p[0][1]],...p,[W+8,p.at(-1)[1]]];
    line(g,road.map(([x,y])=>[x,y+4]),'#203c5040',46);
    line(g,road,'#93a69f',45);line(g,road,'#e9e7d9',42);line(g,road,'#405060',34);
    line(g,road,'#52606c',29);line(g,road,'#4b5866',18);
    for(const s of [-1,1]){
      const edge=p.map(([x,y],i)=>{
        const [u,v]=p[Math.min(p.length-1,i+1)],theta=Math.atan2(v-y,u-x);
        return [x-s*12*Math.sin(theta),y+s*12*Math.cos(theta)];
      });
      line(g,edge,'#f8fbeb',1.4);
    }
    line(g,p,'#ffffff35',1.3,[9,10]);
    for(const x of [49,1086]){
      const y=p[0][1];
      rect(x-6,y-14,12,28,0,'#46535e');
      for(let j=-12;j<=12;j+=5)rect(x-5,y+j,10,2.8,0,'#f0efdf');
    }
    for(const x of [154,976]){
      const y=a?339:141;
      rect(x-16,y-13,32,26,6,colors[a]);write(g,a?'B':'A',x,y,19,'white',750);
    }
  }
  for(const [x,s] of [[61,'住宅区'],[1079,'园区入口']]){
    rect(x-51,225,102,30,7,'#142f47');write(g,s,x,239,19,'white',650);
  }
  g.save();g.translate(686,241);g.rotate(.32);write(g,'滨  河',0,0,17,'#347b8a');g.restore();
}
const paint=['#fdfdf7','#b5dcff','#eeeeea','#f9b568','#a4c4d2','#fafafa','#58d4c2','#d4d8dd','#f38765'];
function vehicle(c,a,f){
  const x=c.prev+(c.x-c.prev)*f;
  if(detail&&x<39)return;
  ctx.save();
  if(detail){
    ctx.beginPath();ctx.rect(66,0,994,H);ctx.clip();
    ctx.translate(90+(x-40)*48,a?337:143);ctx.scale(2.6,2.6);
  }
  else position(ctx,a,x);
  const col=paint[(c.id*7+Math.floor(c.id/5))%paint.length];
  box(ctx,-7,-4,16,11,3,'#101d2f88');box(ctx,-7.8,-5,15.6,10,2.7,col);
  box(ctx,-5.5,-4.4,10.8,8.8,2,'#193545');
  box(ctx,-3.4,-4.5,6.1,9,1,col);
  box(ctx,-4,-3.6,1.1,7.2,0,'#ffffff70');
  for(const y of [-4.1,2.2]){
    box(ctx,6,y,1.4,2,0,'#fffdda');
    box(ctx,-8,y,1.7,2,0,'#c63528');
    if(c.v===0||c.brake){
      box(ctx,-9.8,y-.7,4.2,3.8,1,'#f22222');box(ctx,-8.6,y,1.8,2.3,0,'#ffb196');
    }
  }
  ctx.restore();
}
function gateClosed(r,a){
  if(progress===1)return r.next>sim.t;
  return r.next>sim.t-1&&!exits.some(e=>e.a===a);
}
function closeUp(){
  box(ctx,0,0,W,H,0,'#203b53');
  for(const [a,r] of sim.roads.entries()){
    const y=a?337:143;
    box(ctx,0,y-62,W,124,0,'#cdd5d3');
    for(let i=0;i<W;i+=32)box(ctx,i,y-62,1,124,0,'#99a6aa');
    box(ctx,0,y-53,W,106,0,'#344552');box(ctx,0,y-45,W,90,0,'#4b5b68');
    for(const s of [-1,1]){
      box(ctx,0,y+s*40-2,W,4,0,'#fffcec');
      box(ctx,0,y+s*34-2,1025,4,0,colors[a]);
    }
    for(let i=0;i<20;i++){
      const x=66+i*48;
      box(ctx,x,y-31,1,62,0,'#dae9f32a');
      if(i%5===0){
        line(ctx,[[x+4,y],[x+43,y]],'#ffffffa0',4);
        line(ctx,[[x+30,y-10],[x+43,y],[x+30,y+10]],'#ffffffa0',4);
      }
    }
    box(ctx,1024,y-39,5,78,0,'#fffff0');
    box(ctx,1065,y-34,42,68,12,'#16283a');
    const wait=gateClosed(r,a);
    disk(ctx,1086,y-15,11,wait?'#ff5949':'#503d3c');
    disk(ctx,1086,y+15,11,wait?'#355351':'#39e7a2');
    const stopped=r.cars.filter(c=>c.x>=40&&!c.v).length;
    write(ctx,'末段停车  '+stopped+' 辆',704,a?442:40,21,'white');
    for(const c of r.cars)vehicle(c,a,progress);
  }
  write(ctx,'距出口 120 m',66,239,19,'#d6e6f4',600,'left');
  for(let i=1;i<4;i++)write(ctx,(120-i*30)+' m',66+i*240,239,19,'#d6e6f4');
  write(ctx,'园区闸口',1065,239,20,'white');
  if(progress<1)for(const e of exits)vehicle(e.c,e.a,progress);
}
function drawMap(){
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(bg,0,0);
  ctx.setTransform(bg.width/W,0,0,bg.height/H,0,0);
  if(detail)return closeUp();
  const {prob}=sim.guidance();
  for(const [a,r] of sim.roads.entries()){
    const p=paths[a];
    ctx.globalAlpha=(a?1-prob:prob)*.72+.10;
    line(ctx,p,colors[a],19);ctx.globalAlpha=1;
    for(let i=4;i<59;i+=6){
      ctx.save();position(ctx,a,i);
      line(ctx,[[-8,0],[6,0]],'#f8fbebbf',2.5);line(ctx,[[0,-5],[6,0],[0,5]],'#f8fbebbf',2.5);ctx.restore();
    }
    for(const car of r.cars)vehicle(car,a,progress);
    const y=a?291:189;
    box(ctx,1058,y-8,28,16,6,'#203242');
    const wait=gateClosed(r,a);
    disk(ctx,1066,y,5,wait?'#ff5345':'#603b3d');
    disk(ctx,1078,y,5,wait?'#38574c':'#53f1a2');
  }
  if(progress<1)for(const e of exits)vehicle(e.c,e.a,progress);
}
function drawPlot(){
  const el=$('plot'),g=el.getContext('2d'),w=el.clientWidth,h=el.clientHeight;
  g.setTransform(el.width/w,0,0,el.height/h,0,0);g.clearRect(0,0,w,h);
  const end=Math.max(360,sim.t),start=end-360;
  const data=sim.logs.slice(start),size=w<630?12:w>=1100?16:14;
  const max=Math.max(10,Math.ceil((Math.max(...data.flatMap(r=>r.n))+1)/10)*10);
  const x=t=>42+(w-70)*(t-start)/360,y=n=>12+(h-37)*(1-n/max);
  const spacing=w<580?120:60;
  for(let t=Math.ceil(start/spacing)*spacing;t<=end;t+=spacing){
    line(g,[[x(t),y(0)],[x(t),y(max)]],'#e7edf2',1);
    write(g,clock(t),x(t),h-9,size,'#536880',500);
  }
  const count=max%4===0&&h>130?4:max%3===0?3:2;
  for(let k=0;k<=count;k++){
    const n=max*k/count;
    line(g,[[42,y(n)],[w-28,y(n)]],'#dce5ee',1);
    write(g,n,33,y(n),size,'#52667b',500,'right');
  }
  for(const a of [0,1]){
    const path=data.map((r,i)=>[x(start+i),y(r.n[a])]);
    line(g,path,colors[a],w>850?2.8:2.2);
    disk(g,...path.at(-1),4.5,colors[a]);
  }
  const {ref,past,gain}=sim.guidance();
  if(past&&gain){
    line(g,[[x(ref),6],[x(ref),y(0)]],'#465f77',1.8,[5,4]);
    for(let a=0;a<2;a++){
      disk(g,x(ref),y(past.n[a]),5.5,colors[a]);disk(g,x(ref),y(past.n[a]),2.5,'white');
    }
  }
  const lastMark=marks.at(-1);
  if(lastMark&&lastMark.t>=start){
    const u=x(lastMark.t);
    line(g,[[u,5],[u,y(0)]],'#213e57',1);
    const pos=Math.max(89,Math.min(u,w-60));
    box(g,pos-44,0,88,22,5,'#213e57');write(g,lastMark.label,pos,11,14,'white');
  }
}
const presetButtons=[...$('modes').children];
function update(){
  const {prob,gain,past}=sim.guidance(),cfg=sim.cfg;
  const current=sim.logs.at(-1);
  $('clock').textContent=clock(sim.t);
  $('state').textContent=playing?'运行中':'已暂停';
  $('na').textContent=current.n[0]+' 辆';$('nb').textContent=current.n[1]+' 辆';
  $('qa').textContent='入口等候 '+sim.roads[0].queue.length;
  $('qb').textContent='入口等候 '+sim.roads[1].queue.length;
  $('gain').textContent='增益 '+gain.toFixed(2);
  $('obs').textContent=!gain?'不使用路况，等概率选路':!past?'历史不足，暂时等概率选路':
    (cfg.delay?cfg.delay+' 秒前':'当前')+'负载　A '+past.n[0]+' 辆 ／ B '+past.n[1]+' 辆';
  const a=Math.round(prob*100);
  const percent=n=>n===0?'<1%':n===100?'>99%':n+'%';
  $('pa').textContent='A　'+percent(a);$('pb').textContent=percent(100-a)+'　B';$('paBar').style.width=prob*100+'%';
  $('refKey').style.display=past&&gain?'':'none';
  let recent=[];
  for(let i=sim.trips.length-1;i>=0&&sim.trips[i].end>sim.t-120;i--)recent.push(sim.trips[i].time);
  $('travel').textContent=recent.length?mean(recent).toFixed(1):'—';
  $('finished').textContent=recent.length;
  $('queue').textContent=sim.roads.reduce((acc,r)=>acc+r.queue.length+r.cars.filter(c=>!c.v).length,0);
  $('sigma').textContent=current.sigma.toFixed(1);
  drawPlot();
}
function sync(){
  const c=sim.cfg;
  $('strength').value=Math.round(c.strength*100);$('delay').value=c.delay;$('demand').value=c.demand;
  $('os').textContent=$('strength').value+'%';$('od').textContent=c.delay+' 秒';$('ov').textContent=c.demand+' 辆/时';
  const ix=c.adaptive?3:c.strength===0?0:c.delay===0?1:2;
  presetButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===ix)));
  $('mode').textContent=c.adaptive?'动态增益':c.strength?'固定增益':'均匀分流';
  update();drawMap();
}
function note(label){
  const item={t:sim.t,label};
  if(marks.length&&sim.t-marks.at(-1).t<3)marks.pop();
  marks.push(item);
}
function setMode(i){
  const c=sim.cfg;
  c.adaptive=i===3;
  c.strength=i===0?0:1;
  if(i===1)c.delay=0;
  if(i>=2&&!c.delay)c.delay=60;
  note(presetButtons[i].textContent);sync();
}
presetButtons.forEach((b,i)=>b.onclick=()=>setMode(i));
for(const key of ['strength','delay','demand']){
  $(key).oninput=()=>{
    sim.cfg[key]=Number($(key).value)/(key==='strength'?100:1);
    if(key==='delay'&&!sim.cfg.delay)sim.cfg.adaptive=false;
    note({strength:'调整强度',delay:'调整延迟',demand:'调整需求'}[key]);sync();
  };
}
function setPlay(on){
  playing=on;last=performance.now();
  if(!on)progress=1;
  $('play').innerHTML=icon(on?'pause':'play')+(on?'暂停':'播放');
  $('step').disabled=on;update();drawMap();
}
function init(demo){
  sim=new Traffic(demo?base:sim.cfg);marks=[];exits=[];
  if(demo){
    if(detail)$('zoom').click();
    for(let i=0;i<645;i++)sim.step();
    $('speed').value='4×';speed=4;
  }
  setPlay(false);sync();
}
function one(){
  if(playing)return;
  exits=sim.step();progress=1;update();drawMap();
}
function frame(now){
  if(playing){
    progress+=Math.min(.15,Math.max(0,(now-last)/1000))*speed;
    last=now;
    if(progress>=1){
      do{progress--;exits=sim.step()}while(progress>=1);
      update();
    }
    drawMap();
  }
  requestAnimationFrame(frame);
}
function resize(){
  const scale=Math.min(2,devicePixelRatio||1);
  for(const canvas of [$('city'),$('plot')]){
    canvas.width=Math.max(1,Math.round(canvas.clientWidth*scale));
    canvas.height=Math.max(1,Math.round(canvas.clientHeight*scale));
  }
  bg.width=ctx.canvas.width;bg.height=ctx.canvas.height;landscape();drawMap();drawPlot();
}
$('play').onclick=()=>setPlay(!playing);$('step').onclick=one;
$('zoom').onclick=()=>{
  detail=!detail;$('map').classList.toggle('detail',detail);
  $('zoom').innerHTML=icon(detail?'rewind':'zoom')+(detail?'返回全景':'出口特写');drawMap();
};
$('reset').onclick=()=>init(false);$('demo').onclick=()=>init(true);
$('speed').onchange=()=>speed=parseFloat($('speed').value);
$('full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen();
  else alert('请按 F11 进入浏览器全屏。');
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)setPlay(false)});
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
$('help').onclick=()=>{setPlay(false);$('info').showModal()};
let batch=0;
$('comparison').onclose=()=>{batch++;$('compute').disabled=false};
async function compute(){
  if(!$('lag').reportValidity())return;
  const demand=sim.cfg.demand,delay=Number($('lag').value),id=++batch;
  const out=$('results'),cases=variants({delay}).map(v=>({...v,rows:[]}));
  $('compute').disabled=true;
  $('condition').textContent='到达需求 '+demand+' 辆/时。延迟导航与协同分流均使用 '+delay+' 秒延迟。';
  for(let seed=1;seed<=10;seed++){
    out.textContent='正在配对仿真　'+seed+' / 10';
    await new Promise(resolve=>setTimeout(resolve,12));
    if(id!==batch)return;
    for(const v of cases)v.rows.push(compare({...v,demand},seed));
  }
  const stats=cases.map(v=>({name:v.name,time:mean(v.rows.map(r=>r.time)),sigma:mean(v.rows.map(r=>r.sigma))}));
  const max=Math.max(...stats.map(s=>s.time));
  out.innerHTML='<div class="result muted"><span>策略</span><span></span><span>行程 / 秒</span><span>σ / 辆</span></div>';
  stats.forEach((r,i)=>{
    const col=['#728aa2','#1663cb','#d75415','#138172'][i];
    out.insertAdjacentHTML('beforeend','<div class="result"><span>'+r.name+'</span><div><i style="background:'+col+';width:'+r.time/max*100+'%"></i></div><b>'+r.time.toFixed(1)+'</b><em>'+r.sigma.toFixed(1)+'</em></div>');
  });
  const pct=(stats[3].time/stats[2].time-1)*100;
  const txt=Math.abs(pct)<.05?'基本相同':(pct<0?'缩短':'增加')+Math.abs(pct).toFixed(1)+'%';
  out.insertAdjacentHTML('beforeend','<h3>协同分流与延迟导航相比，平均行程时间'+txt+'。</h3>');
  $('compute').disabled=false;
}
$('bench').onclick=()=>{
  setPlay(false);$('lag').value=sim.cfg.delay;$('comparison').showModal();compute();
};
$('compute').onclick=compute;
$('lag').oninput=()=>{
  batch++;$('compute').disabled=false;
  $('results').textContent='点击“重新计算”以更新结果。';
  $('condition').textContent='到达需求 '+sim.cfg.demand+' 辆/时。延迟导航与协同分流将使用下方延迟。';
};
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target.matches('input,select'))return;
  const k=e.key.toLowerCase();
  if(k===' '){e.preventDefault();if(!e.repeat)setPlay(!playing)}
  if(k==='arrowright'){e.preventDefault();one()}
  if(e.repeat)return;
  if(k==='r')init(false);
  if(k==='f')$('full').click();
  if(k==='z')$('zoom').click();
  if(/^[1-4]$/.test(k))setMode(Number(k)-1);
});
init(true);resize();
const watcher=new ResizeObserver(resize);watcher.observe($('map'));watcher.observe($('plotbox'));
requestAnimationFrame(frame);
