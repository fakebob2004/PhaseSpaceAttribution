const $=id=>document.getElementById(id);
const samples=JSON.parse($('samples').textContent);
const colors=['#2463b4','#bf521d'];
let page=0,view=2,stamp=971,running=false,last=0,pair=[],focusLine=Q;
const time=t=>'17:'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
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

function fraction(c,f){
  const u=c.prevSide+(c.side-c.prevSide)*f;
  return u*u*(3-2*u);
}
function sprite(g,c,f,scale,focus=false){
  const side=fraction(c,f),dir=Math.sign(c.side-c.prevSide);
  g.save();g.scale(scale,scale);
  if(dir&&side>0&&side<1)g.rotate(dir*.17*Math.sin(Math.PI*side));
  const col=drivers[c.type].color;
  if(focus||c.move||dir&&f<1){
    g.beginPath();g.roundRect(-10,-7,20,14,4);g.lineWidth=1.1;g.strokeStyle='white';g.stroke();
  }
  box(g,-7,-3.7,15,9.7,2.7,'#102333aa');box(g,-7.4,-4.6,14.8,9.2,2.5,col);
  box(g,-5.1,-4,10.3,8,1.8,'#213b51');
  box(g,-2.9,-4.2,5.6,8.4,1,col);
  box(g,-3.1,-3.3,.7,6.6,0,'#ffffff85');
  box(g,3.2,-3.6,.7,7.2,0,'#90b3c9');
  for(const s of [-1,1]){
    const y=3.1*s-1;
    box(g,5.9,y,1.3,2,0,'#fffdda');
    box(g,-7.5,y,1.5,2,0,'#a82e27');
    if(c.v===0||c.brake){
      box(g,-8.1,y-.4,2.6,2.9,.5,'#f22b22');box(g,-7.8,y,.9,2,.3,'#ffb496');
    }
    if(dir===s&&(f<1||c.move)){
      g.fillStyle='#ffe261';g.beginPath();g.moveTo(0,11*s);g.lineTo(-4,6*s);g.lineTo(4,6*s);g.fill();
      if(f<.55||f>=.86)for(const x of [-6,5])disk(g,x,s*4,1.5,'#ff9d00');
    }
  }
  g.restore();
}

function fit(el){
 const w=el.clientWidth,h=el.clientHeight,r=Math.min(2,devicePixelRatio||1);
 el.width=Math.max(1,w*r);el.height=Math.max(1,h*r);
}
const bg=document.createElement('canvas');
const X=x=>52+1056*x/L;
function city(){
 bg.width=2320;bg.height=470;
 const g=bg.getContext('2d');g.scale(2,2);
 let n=334;
 const rnd=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 box(g,0,0,1160,235,0,'#c6d7c5');
 box(g,0,162,1112,73,0,'#b8d39f');
 line(g,[[0,195],[176,183],[320,185],[510,191],[845,187],[1108,192]],'#f6ecca',6);
 for(let x=108;x<1085;x+=56){
   const w=33+rnd()*15,h=21+rnd()*13,y=6+rnd()*30;
   box(g,x+3,y+4,w,h,2,'#80969188');box(g,x,y,w,h,2,'#f5f3e9');box(g,x+2,y+2,w-4,h-5,1,'#a7b7be');box(g,x+6,y+5,14,7,1,'#d8dfe1');
   if(x<1000){box(g,x+3,208,w,29,1,'#78927f');box(g,x,203,w,26,1,'#e8e4d7');box(g,x+2,205,w-4,21,1,'#bd8367');box(g,x+2,215,w-4,11,0,'#a7755b')}
 }
 for(let i=0;i<210;i++){
   const x=rnd()*1160,y=rnd()<.45?rnd()*72:162+rnd()*70,r=3+rnd()*6;
   disk(g,x+2,y+3,r,'#496c5c58');disk(g,x,y,r,'#538363');disk(g,x-1,y-2,r*.85,rnd()<.4?'#76aa67':'#84b47e');
 }
 // 展开后左为北，右为南。校区位于西侧，求是路自东侧接入。
 for(const [x,h] of [[X(0),235],[X(Q)+23,120],[X(L)+23,119]]){
  box(g,x-30,0,60,h,0,'#e8e8d9');box(g,x-24,0,48,h,0,'#697882');
  line(g,[[x,0],[x,h]],'#ffdc91',2);
 }
 box(g,0,75,1160,87,0,'#eeeee3');box(g,0,80,1160,77,0,'#344655');
 box(g,0,85,1160,67,0,'#475661');
 for(const y of [88,148])line(g,[[0,y],[1160,y]],'#fef8d7',2);
 line(g,[[0,118],[1160,118]],'#edf1eb',1.6,[12,10]);
 for(const x of [X(0),X(Q)+23,X(L)+23]){
  box(g,x-20,81,40,72,1,'#566772');
  box(g,x-22,89,3,58,0,'#fcfcf2');
  for(let i=0;i<9;i++)box(g,x-15,90+i*6.5,9,3.6,0,'#e4e6df');
 }
 for(let x=138;x<1080;x+=128)for(let y of [103,133]){
    line(g,[[x-10,y],[x+7,y]],'#cdd4d3',2.5);line(g,[[x+1,y-5],[x+8,y],[x+1,y+5]],'#cdd4d3',2.6);
 }
 for(const [x,label] of [[74,'西溪路口'],[X(Q),'求是路口'],[1085,'浙大路口']]){
  box(g,x-61,6,122,32,6,'#153848');write(g,label,x,21,20,'#fff');
 }
 box(g,155,167,279,34,6,'#f0f7eafb');write(g,'浙江大学 · 玉泉校区',294,184,20,'#335c49');
 box(g,706,167,199,34,6,'#f0f7eafa');write(g,'校门前路段',805,184,19,'#335c49');
 box(g,225,44,108,27,6,'#f5f9eff5');box(g,718,44,178,27,6,'#f5f9eff5');
 write(g,'约 340 m',279,57,17,'#253f4a',700);
 write(g,'约 460 m（估算）',807,57,17,'#253f4a',700);
 box(g,0,204,96,31,0,'#24475b');write(g,'北 → 南',48,219,18,'white');
 box(g,1006,203,154,32,0,'#24475b');write(g,'往浙大路方向',1083,219,18,'white');
}
function lamp(g,x,ok){
 box(g,x-22,43,44,23,7,'#162f40');
 disk(g,x-10,54,7,ok?'#63444a':'#ff6653');disk(g,x+10,54,7,ok?'#55f19a':'#355c54');
}
function map(j,t,f){
 const {frames,cfg,logs}=pair[j],el=$('road'+j),g=el.getContext('2d'),s=signals(t-1,cfg),d=logs[t-1];
 g.setTransform(el.width/1160,0,0,el.height/235,0,0);
 g.drawImage(bg,0,0,1160,235);
 lamp(g,X(0),s.entry);lamp(g,X(Q),s.main);lamp(g,X(L),s.exit);
 const cx=X(C);
 if(cfg.stop){
  box(g,cx-11,128,17,14,2,s.curb?'#fa652c':'#8b9b9e80');
  if(s.curb){
   line(g,[[cx,144],[cx,186]],'#983a22',2);
   box(g,911,168,130,31,6,'#9e3c20');write(g,'右道受阻',976,183,18,'white');
  }
 }
 box(g,X(Q)-62,169,150,30,6,'#f4f8f8');
 write(g,'支路等候 '+d.other,X(Q)+13,184,17,'#273e53');
 for(const c of frames[t-1]){
  const x=X(c.prev+(c.x-c.prev)*f),y=103+30*fraction(c,f);
  g.save();g.translate(x,y);
  if(c.v===0){box(g,-4,y<118?-12:7,7.7,5,1,'#ff6743')}
  g.scale(.46,.94);sprite(g,c,f,1);g.restore();
 }
 $('now'+j).innerHTML='路内停车 <b>'+d.park+'</b>　入口外 <b>'+d.ext+'</b>　支路 <b>'+d.other+'</b> 辆';
}
function zoom(t,f){
 const {frames,cfg,logs}=pair[view],el=$('zoom'),g=el.getContext('2d'),s=signals(t-1,cfg);
 const px=x=>1065+(x-focusLine)*10;
 g.setTransform(el.width/1160,0,0,el.height/235,0,0);
 box(g,0,0,1160,235,0,'#1c3d52');
 box(g,0,42,1160,150,0,'#cad5ce');box(g,0,48,1160,138,0,'#475766');
 for(const y of [54,180])box(g,0,y,1160,3,0,'#faf7df');
 line(g,[[0,117],[690,117]],'white',2,[24,18]);line(g,[[690,117],[1084,117]],'white',2);
 for(let i=0;i<=5;i++){
   const x=1065-200*i;
   write(g,i?30*i+' m':'停车线',x,214,19,'#e4edf2');
   if(i)for(const y of [86,148]){
    line(g,[[x-15,y],[x+15,y]],'#ffffff90',4);line(g,[[x+6,y-8],[x+15,y],[x+6,y+8]],'#ffffff90',4);
   }
 }
 box(g,1082,55,4,124,0,'white');const pass=focusLine===Q?s.main:s.exit;
 box(g,1103,77,40,81,11,'#122435');disk(g,1123,100,13,pass?'#593633':'#ff6454');disk(g,1123,135,13,pass?'#63f69c':'#28483f');
 if(focusLine===L&&s.curb){
   box(g,px(C)-8,121,16,55,2,'#fd7733');write(g,'右道受阻',px(C),21,20,'#ffd191');
 }
 write(g,'青绿 · 谨慎型　　 白色 · 常规型　　 金色 · 积极型',722,21,18,'#eff5fb');
 write(g,pass?'当前可放行':'当前停止放行',1060,21,18,pass?'#8ff6c5':'#ffb39b');
 for(const c of frames[t-1]){
   const x=px(c.prev+(c.x-c.prev)*f);
   if(x< -20||x>1084)continue;
   g.save();g.translate(x,86+62*fraction(c,f));sprite(g,c,f,2.04);g.restore();
 }
 const r=logs[t-1];
 $('focusRead').innerHTML='求是路口前停车　'+r.near+' 辆<br>求是路口后停车　'+r.far+' 辆<br>支路等待　'+r.other+' 辆<br>暂缓出发　'+r.waiting+' 辆';
}
function plot(){
 const el=$('plot'),w=el.clientWidth,h=el.clientHeight,g=el.getContext('2d'),key=$('measure').value;
 g.setTransform(el.width/w,0,0,el.height/h,0,0);g.clearRect(0,0,w,h);
 const top=10,bottom=h-21,x=i=>38+(w-65)*i/T;
 const sets=pair.map(p=>p.logs.slice(0,T).map(r=>r[key]));
 const max=Math.max(10,Math.ceil(Math.max(...sets[0],...sets[1])/10)*10),y=v=>bottom-(bottom-top)*v/max;
 box(g,x(540),top,x(1260)-x(540),bottom-top,0,'#eef3ee');
 for(const n of [0,max/2,max]){
  line(g,[[38,y(n)],[w-27,y(n)]],'#d6e0e5',1);
  write(g,n,32,y(n),13,'#556879',500,'right');
 }
 for(let i=0;i<=1800;i+=w>500?300:600)write(g,time(i).slice(0,5),x(i),h-7,13,'#465f72',500);
 for(let j=0;j<2;j++){
   const pts=sets[j].map((v,i)=>[x(i+1),y(v)]);
   if(view===2||j===view)line(g,pts,colors[j],1.8);
 }
 const t=Math.floor(stamp);
 line(g,[[x(t),1],[x(t),bottom]],'#182e42',1.5,[4,2]);
 for(let j=0;j<2;j++)if(view===2||view===j){disk(g,x(t),y(sets[j][t-1]),4.5,colors[j]);disk(g,x(t),y(sets[j][t-1]),2,'#fff')}
}
function paint(){
 const t=Math.min(T,Math.ceil(stamp)),f=stamp-t+1;
 for(let j=0;j<2;j++)if(view===2||view===j)map(j,t,f);
 if(view<2)zoom(t,f);
 if(lastPlot!==t){$('clock').textContent=time(t);$('bar').value=t;plot();lastPlot=t}
}
let lastPlot=-1;
function resize(){
 for(const el of [$('road0'),$('road1'),$('plot'),$('zoom')])fit(el);
 lastPlot=-1;paint();
}
function pause(){running=false;$('play').textContent='▶ 播放';stamp=Math.ceil(stamp);paint()}
function toggle(){
 if(running){pause();return}
 if(stamp>=T)stamp=1;
 running=true;last=performance.now();$('play').textContent='Ⅱ 暂停';
}
function frame(now){
 if(running){
   stamp=Math.min(T,stamp+Math.min(.12,Math.max(0,now-last)/1000)*parseInt($('speed').value));
   last=now;paint();if(stamp>=T)pause();
 }
 requestAnimationFrame(frame);
}
function seek(t){pause();stamp=t;paint()}
function setView(i){
 view=i;
 $('lens').hidden=$('lesson').hidden=i===2;
 $('numbers').hidden=$('title').parentElement.hidden=i!==2;
 $('more').textContent=i===2?'数据分析':i===0?'再看 B':'同步对照';
 document.querySelector('.ca').hidden=i===1;document.querySelector('.cb').hidden=i===0;
 if(i!==2){
  $('cond').textContent=(i?'B　':'A　')+cases[page][i+1];
  $('predict').textContent=['看连续几个绿灯结束时，停车的车辆是否越来越多。','后车能绕过慢车，是否也能缩短等红灯的时间？','注意浙大路口前约 100 米处，两条车道的车速有什么变化？','如果南向队伍缩短，求是路上的车辆还能在一轮绿灯内走完吗？','西溪路放出的车队到达时，求是路口是红灯还是绿灯？','暂缓出发的人少在路上等了，连出发前的等待一起算呢？','比较两个路口的停车数，也要看入口外等候数。'][page];
 }
 $('qLens').classList.toggle('active',focusLine===Q);$('zLens').classList.toggle('active',focusLine===L);
 [0,1].forEach(j=>$('row'+j).hidden=i!==2&&i!==j);
 ['va','vb','both'].forEach((id,j)=>$(id).classList.toggle('active',j===i));
 resize()
}

const notes=[
 ['晚高峰的队伍是怎样形成的？','只提高峰段需求。观察求是路口每轮绿灯结束时，上一轮停下的车是否已经走完。','峰段来车越集中，停车越多','从低峰到高峰，路内同时停车的峰值增至约 2.4 倍。先按信号周期数车，再判断哪里需要疏导。','park'],
 ['允许换道，能让整条路快多少？','固定来车和驾驶员构成。A 组只跟车，B 组在前后间距足够时允许跨线，换道用时 2 秒。','换道能帮个别车，整体收益小','开放换道后，平均全程仅缩短约 2.7 秒，停车峰值还略有上升。先排查共同瓶颈，别把频繁换道当作治堵办法。','park'],
 ['校门前少一次干扰，队伍会短多少？','假设距浙大路口约 100 米处，右道每 150 秒受阻 34 秒。B 组只取消这项干扰。','先核查右道有没有反复受阻','如果现场确有接送车占道，可试验路外等候、分散上客。这里测试的是车道受阻，尚未确认原因。','far'],
 ['只给玉古路多 12 秒绿灯，谁在等？','周期仍为 90 秒。求是路口南向绿灯从 49 秒增至 61 秒，支路可用时长从 35 秒降至 23 秒。','南向快了，支路代价更大','支路平均等候增加约 286 秒。两股车流合计耗时上升，不能只凭玉古路的改善判断方案有效。','other'],
 ['不加绿灯，能让车队少停一次吗？','保持各方向绿灯时长，将求是路口南向启绿相对西溪路口推迟 30 秒，让先头车接近时再放行。','先试协调时刻，再考虑加绿','南向全程缩短约 23 秒，支路平均等待变化不到 1 秒。现场应按实测车队到达时间确定偏移。','near'],
 ['导航提醒更及时，等候就会减少吗？','当路内有至少 22 辆停车，约一半来车暂缓出发 120 秒。只改变信息时滞，全程仍从原计划出发时算。','更新信息有帮助，统一推迟仍吃亏','即时组比滞后组快约 5 秒，但仍慢于不提醒的 147.2 秒。应检验错峰幅度和人数，避免一批车同时再出发。','waiting'],
 ['把两项措施放在一起，效果能保留吗？','在同一批来车上，同时取消假设的右道干扰、将求是路口启绿推迟 30 秒。其他条件与高峰基准一致。','优先验证信号协调与路侧管理','南向全程缩短约 29%，支路平均等候基本持平。高需求下入口仍会积压，不能承诺消除拥堵。','park']
];
const labels={time:'南向全程 / 秒',peak:'停车峰值 / 辆',other:'支路等候 / 秒',ext:'入口外峰值 / 辆',total:'累计耗时 / 车分',changes:'换道次数',n:'南向来车 / 辆',m:'支路来车 / 辆',advised:'暂缓出发 / 辆',out:'30 分钟驶出 / 辆',unfinished:'期末在途及等候 / 辆',clear:'额外排空 / 秒'};
const data=cfg=>samples[JSON.stringify(cfg)];
const avg=(cfg,key)=>mean(data(cfg).map(r=>r[key]));
const num=v=>v.toFixed(1);
function rows(keys,i=page){
 const [,,,a,b]=cases[i];
 return keys.map(k=>'<tr><td>'+labels[k]+'</td><td>'+num(avg(a,k))+'</td><td>'+num(avg(b,k))+'</td></tr>').join('');
}
function effect(i){
 const [,,,a,b]=cases[i],diff=data(a).map((r,k)=>r.time-data(b)[k].time);
 const d=mean(diff),ci=2.093*spread(diff)/Math.sqrt(seeds-1);
 return 'B 比 A '+(d>0?'快 ':'慢 ')+num(Math.abs(d))+' 秒 · 95% 区间 '+num(Math.abs(d)-ci)+'–'+num(Math.abs(d)+ci)+' 秒';
}
function loadCase(i){
 running=false;$('play').textContent='▶ 播放';page=i;
 const [name,a,b,c,d]=cases[i],[q,why,title,conclusion,key]=notes[i];
 pair=[run(c,true),run(d,true)];
 $('name0').textContent=a;$('name1').textContent=b;
 $('serial').textContent='实验 '+(i+1)+' / 7　'+name+' · 情景仿真';
 $('question').textContent=q;$('why').textContent=why;$('title').textContent=title;$('conclusion').textContent=conclusion;
 $('stats').innerHTML=rows(['time','peak','other',i===1?'changes':i===5?'advised':i===3?'total':'ext']);
 $('uncert').textContent=effect(i);
 $('measure').value=key;$('next').textContent=i===6?'汇总结论 →':'下一组 →';
 [...$('nav').children].forEach((b,j)=>b.setAttribute('aria-current',String(i===j)));
 stamp=i===3?1255:971;
 focusLine=i===2?L:Q;setView(2);
}
function dialog(title,html){
 pause();$('mt').textContent=title;$('body').innerHTML=html;$('modal').showModal();
}
function extra(){
 if(page===4||page===6){
  const phase=page===4;
  const values=phase?[0,15,25,30,35,45]:[1800,2100,2400];
  const table=values.map(v=>{
   const a=phase?(v?{offset:v}:{}):(v===2100?{}:{peak:v});
   const b=phase?a:{...a,stop:0,offset:30};
   return '<tr><td>'+v+'</td><td>'+num(avg(a,'time'))+'</td><td>'+num(avg(b,phase?'other':'time'))+'</td><td>'+num(avg(b,'ext'))+'</td></tr>';
  }).join('');
  return '<h3>'+(phase?'启绿偏移敏感性':'需求变化下的组合方案')+'</h3><table><thead><tr><th>'+(phase?'偏移 / 秒':'峰值需求 / 辆每时')+'</th><th>'+(phase?'南向全程':'基准全程')+' / 秒</th><th>'+(phase?'支路等候':'组合全程')+' / 秒</th><th>入口外峰值 / 辆</th></tr></thead><tbody>'+table+'</tbody></table><p>'+(phase?'25–35 秒三个测试点的结果接近。340 米按约 41 km/h 行驶需约 30 秒，提供了试验量级。现场车速和车队长度会改变这个窗口。':'三档需求下南向全程均缩短。峰值 2400 辆/时时，组合方案入口外仍平均最多等约 82 辆，需继续检查西溪路一侧的排队。')+'</p>';
 }
 return '';
}
function details(){
 const [name,a,b,c,d]=cases[page];
 const wins=data(d).filter((r,k)=>r.time<data(c)[k].time).length;
 dialog('实验 '+(page+1)+' · '+name,'<p><b class="ca">A　'+a+'</b>　　<b class="cb">B　'+b+'</b></p><p>'+notes[page][1]+'</p><table id="results"><thead><tr><th>20 次均值</th><th>A</th><th>B</th></tr></thead><tbody>'+rows(Object.keys(labels))+'</tbody></table><p><b>'+effect(page)+'</b>。20 对中有 '+wins+' 对 B 全程更短。</p>'+extra()+'<p class="sub">区间来自每对种子的平均行程差，采用配对 t 区间，只反映模拟随机性。南向含入口外等待和延后出发，支路仅计排队。累计耗时为两者逐车相加，不含其他道路。停车峰值逐次求最大值后取均值。排空时间从 17:30 起计。</p>');
}
function summary(){
 dialog('玉古路南向 · 七组实验结论','<p>点击任一组回看。数值来自假设晚高峰，尚未实测校准。</p><div id="sumRows">'+notes.map((r,i)=>'<button data-page="'+i+'">'+(i+1)+'　'+r[2]+'<small>'+effect(i)+'</small><small>'+r[3]+'</small></button>').join('')+'</div><h3>现场优先做什么？</h3><p>先在两个工作日晚高峰，同步记录三处路口的启绿时间、每 5 分钟车流、车队到达时间、支路等候和右道被占秒数。若存在稳定车队，优先检验协调启绿。若无反复占道，应采用第 5 组的估计，不能套用第 7 组的收益。</p><p>实地验证应由交通管理部门评估行人、非机动车、北向和转向车流，并检查排队是否转移到西溪路。模型参数不作为现场配时指令。</p>');
 $('sumRows').onclick=e=>{const btn=e.target.closest('button');if(btn){$('modal').close();loadCase(Number(btn.dataset.page))}};
}
function guide(){
 dialog('研究范围与模型假设',`<div id="guide"><div>
 <svg viewBox="0 0 340 500" role="img" aria-label="依据所给地图重绘的玉古路区位示意，北向朝上">
 <path d="M27 150L189 210L104 436L0 405Z" fill="#c1dfbe"/><path d="M15 106L185 176L240 25M185 176L295 197M151 267L340 343M107 395L268 451L337 331" fill="none" stroke="#fff" stroke-width="15" stroke-linejoin="round"/>
 <path d="M4 29L338 51" stroke="#c4cbd1" stroke-width="17"/>
 <path d="M185 176L151 267L107 395" fill="none" stroke="#126956" stroke-width="10"/>
 <path d="M158 211L167 231L183 219M115 323L125 345L141 333" stroke="#126956" stroke-width="5" fill="none"/>
 <g stroke="#126956" stroke-width="4" fill="white"><circle cx="185" cy="176" r="8"/><circle cx="151" cy="267" r="8"/><circle cx="107" cy="395" r="8"/></g>
 <g font-family="Microsoft YaHei" font-size="15" font-weight="600" fill="#23485c"><text x="48" y="21">天目山路</text><text x="24" y="96">古荡</text><text x="53" y="126" transform="rotate(22 53 126)">西溪路</text><text x="203" y="167">西溪路口</text><text x="173" y="257">求是路口</text><text x="90" y="208">约 340 m</text><text x="155" y="358">约 460 m</text><text x="15" y="281">浙江大学</text><text x="15" y="303">玉泉校区</text><text x="18" y="416">浙大路口</text><text x="204" y="452">浙大路</text><text x="268" y="394" transform="rotate(-59 268 394)">曙光路</text><text x="125" y="151" transform="rotate(-70 125 151)" fill="#07634f">玉古路</text><text x="293" y="88">北</text><path d="M301 96l-9 28 9-5 9 5Z" fill="#183f51"/></g></svg>
 <p class="sub">按提供的高德地图截图重绘。上北下南，深绿为研究段。主画面为沿南行方向展开的示意图，车道宽度与楼宇不按比例。</p></div>
 <div><h3>哪些来自道路资料？</h3><p>路口次序与地标依据所给截图。<a href="https://html.rhhz.net/GLJTKJ/20180514.htm" target="_blank" rel="noopener">许雪琦等（2018），表 1 和瓶颈分析</a>记录西溪路至求是路约 340 米，该研究分析历史早高峰。南段按截图两段像素比例估为约 460 米。10:14 的截图不能证明晚高峰流量。</p>
 <h3>哪些是实验设定？</h3><p>南向等效双车道，按 1.5 米取整为 340.5 米和 460.5 米。西溪路口以南向入口窗口表示，求是路口有主、支两相，浙大路口以有效离开窗口表示。未复刻真实渠化或灯控。支路为单股等效冲突车流，未逐车模拟转向、行人、北向或绕行。</p>
 <p>从空路开始，17:00–17:05 和 17:25–17:30 需求为 840 辆/时，17:09–17:21 取峰值，中间线性过渡。每秒以需求除以 3600 的概率来一辆。高峰默认 2100 辆/时，支路 620 辆/时。17:30 后停进车并排空。</p>
 <p>周期 90 秒。西溪路口每周期前 62 秒放行，求是路口前 49 秒南向放行，双方各留 3 秒清空，支路放行 35 秒，每两秒最多一辆。浙大路口从第 63 秒起开放 48 秒，跨周期。距终点约 100 米的右道每 150 秒假设受阻 34 秒。红灯和受阻按硬停车线处理。</p>
 <h3>如何读图？</h3><p>青绿、白、金表示谨慎、常规、积极型，比例 25%、50%、25%。沿用原版双车道元胞规则，换道跨线两秒，靠近路口限制换道。红短线标示停车，右道橙色块为假设干扰。支路显示当前队列数。曲线绿色底为恒定峰值时段。</p>
 <p>动画与曲线取种子 1，表格取 20 个配对种子。每组从同一高峰基准单独改变指定条件，组 7 合并两项措施。组 6 把原双路径导航改为单走廊出发提醒，不假定附近有等价捷径。方向键切组，空格播放，F 全屏。</p></div></div>`);
}
cases.forEach((c,i)=>{
 const b=document.createElement('button');
 b.innerHTML='<span>0'+(i+1)+'</span>'+c[0];b.onclick=()=>loadCase(i);$('nav').appendChild(b)
});
$('va').onclick=()=>setView(0);$('vb').onclick=()=>setView(1);$('both').onclick=()=>setView(2);
$('play').onclick=toggle;$('step').onclick=()=>seek(Math.min(T,Math.floor(stamp)+1));
$('bar').oninput=()=>seek(Number($('bar').value));$('reset').onclick=()=>seek(1);
$('peak').onclick=()=>seek(971);$('measure').onchange=plot;
$('more').onclick=()=>view===2?details():setView(view+1);$('modelBtn').onclick=guide;$('summaryBtn').onclick=summary;
$('qLens').onclick=()=>{focusLine=Q;setView(view)};
$('zLens').onclick=()=>{focusLine=L;setView(view)};
$('close').onclick=()=>$('modal').close();
$('next').onclick=()=>page===6?summary():loadCase(page+1);
$('fs').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.fullscreenEnabled?document.documentElement.requestFullscreen():alert('请按 F11 切换全屏');
document.addEventListener('keydown',e=>{
 if($('modal').open||e.target.matches('input,select')||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.key===' '){e.preventDefault();if(!e.repeat)toggle()}
 if(e.key==='ArrowRight')$('next').click();
 if(e.key==='ArrowLeft'&&page)loadCase(page-1);
 if(e.key.toLowerCase()==='f')$('fs').click();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
city();loadCase(0);new ResizeObserver(resize).observe($('maps'));requestAnimationFrame(frame);
