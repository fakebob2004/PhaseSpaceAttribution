// 运行 node 复算实验.cjs。直接调用课堂页面中的同一份模型。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=__dirname,src=fs.readFileSync(path.join(dir,'玉古路南向_课堂仿真.html'),'utf8');
const {run,cases,seeds,occupies,signals,Q,C,L,GAP,T,base,drivers}=new Function(src.split('<script id="model">')[1].split('</script>')[0]+';return {run,cases,seeds,occupies,signals,Q,C,L,GAP,T,base,drivers}')();
let ticks=0,moves=0;
function check(s){
 const {r,t,cfg}=s,flag=signals(t-1,cfg);
 assert.equal(s.n,r.cars.length+r.queue.length+s.defer.size+s.transit.length);
 assert.equal(s.m,s.cross.length+s.sideWait.length);
 const x=[Infinity,Infinity],prev=[Infinity,Infinity];
 for(const c of r.cars){
  assert(c.x>=0&&c.x<L&&c.v>=0&&c.v<=drivers[c.type].max);
  if(!flag.main)assert(!(c.prev<Q&&c.x>=Q));
  if(flag.curb&&occupies(c,1))assert(!(c.prev<C&&c.x>=C));
  if(c.move)moves++;
  for(const j of [0,1])if(occupies(c,j)||c.prevSide!==c.side){
    assert(x[j]-c.x>=GAP&&prev[j]-c.prev>=GAP);
    x[j]=c.x;prev[j]=c.prev;
  }
 }
 ticks++;
}
const cache=new Map();
function rows(cfg){
 const key=JSON.stringify(cfg);
 if(!cache.has(key)){
  let a=Array.from({length:seeds},(_,i)=>run({...cfg,seed:i+1},false,i===0?check:null).stats);
  for(const r of a){assert(r.time>0&&r.other>=0&&r.out+r.unfinished===r.n);if(cfg.change===false)assert.equal(r.changes,0)}
  cache.set(key,a);
 }
 return cache.get(key);
}
const tests=[...cases,...[1800,2400].map(peak=>['需求复核 '+peak,'基准','组合',{peak},{peak,stop:0,offset:30}]),
 ...[15,25,35,45].map(offset=>['相位复核 '+offset,'同时启绿','错开 '+offset+' 秒',{},{offset}])];
const cols={n:'南向到达_辆',m:'支路到达_辆',time:'南向全程_秒',other:'支路等候_秒',peak:'路内停车峰值_辆',ext:'入口外等候峰值_辆',out:'30分钟驶出_辆',unfinished:'30分钟未完成_辆',clear:'全部排空额外秒数',changes:'换道_次',advised:'暂缓出发_辆',total:'两股车流累计耗时_车分'};
const csv=[['实验','条件','配对种子','需求峰值_辆每时','南向绿灯_秒','启绿偏移_秒','右道受阻_秒每150秒','换道','导航延迟_秒',...Object.values(cols)]];
for(const [title,a,b,u,v] of tests){
 const first=rows(u),second=rows(v);
 if(title!=='需求上升')first.forEach((r,i)=>assert(r.n===second[i].n&&r.m===second[i].m));
 for(const [label,params,group] of [[a,u,first],[b,v,second]]){
  const c={...base,...params};
  group.forEach((r,i)=>csv.push([title,label,i+1,c.peak,c.green,c.offset,c.stop,c.change?'开':'关',c.advice===false?'关闭':c.advice,...Object.keys(cols).map(k=>Number(r[k].toFixed(4)))]));
 }
}
let data=Object.fromEntries(cache);
if(process.argv.includes('--build')){
 const file=path.join(dir,'玉古路南向_课堂仿真.html');
 fs.writeFileSync(file,src.replace(/<script id="samples" type="application\/json">.*?<\/script>/,'<script id="samples" type="application/json">'+JSON.stringify(data)+'</script>'));
 fs.writeFileSync(path.join(dir,'实验数据_配对明细.csv'),'\ufeff'+csv.map(r=>r.map(v=>typeof v==='string'?'"'+v.replaceAll('"','""')+'"':v).join(',')).join('\r\n'));
}else{
 assert.deepEqual(data,JSON.parse(src.split('<script id="samples" type="application/json">')[1].split('</script>')[0]));
}
for(const [k,group] of cache){
 const avg=m=>group.reduce((a,b)=>a+b[m],0)/seeds;
 console.log(k,...['n','time','other','peak','ext','changes','advised','total'].map(m=>avg(m).toFixed(2)),group.filter((r,i)=>r.time<rows({})[i].time).length);
}
console.log({ticks,moves,scenarios:cache.size,runs:seeds*cache.size,rows:csv.length-1});
