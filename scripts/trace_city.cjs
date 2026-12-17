'use strict';
// node scripts/trace_city.cjs [seconds] [cars]
// Follow the first resolved spillback in one continuous run. No seed or replay.
const root='../交通元胞自动机_同学分享版/源码/08_微观自组织/';
const Fleet=require(root+'fleet.js');
const {dt,graph}=require(root+'micro.js');
const seconds=Number(process.argv[2]??1800),cars=process.argv[3]===undefined?undefined:Number(process.argv[3]);
if(![seconds,cars??1].every(n=>Number.isSafeInteger(n)&&n>0)){
  throw Error('用法 node scripts/trace_city.cjs [正整数秒数] [正整数 cars]');
}
const city=cars===undefined?new Fleet():new Fleet({cars});
const lanes=city.net.all;
const name=l=>graph.nodes[l.from].name+' → '+graph.nodes[l.to].name+' / 车道 '+(l.index+1);
const time=t=>(t*dt).toFixed(2)+' s';
const states=new Map(lanes.map(l=>[l,{count:0,front:null,blocked:null}]));
const ongoing=new Map();
let first=null,cycle=null;

// Count a contiguous slow queue from the stop line. Speed in m/s, gap
// between vehicle centres in metres. A short connector may hold only one car.
function update(l,t){
  const s=states.get(l),front=l.cars[0];
  let count=0,x=l.length;
  for(const c of l.cars){
    if(c.v>15/3.6||x-c.x>12)break;
    x=c.x;count++;
  }
  if(count&&!s.count)s.start=t;
  s.count=count;
  s.full=count>0&&x<5;
  const exit=front?.exit;
  const blocked=front&&exit&&l.length-front.x<8&&exit.cars.length&&exit.cars.at(-1).x<5?exit:null;
  if(front!==s.front||blocked!==s.blocked||front&&Math.abs(front.x-s.x)>.1){
    s.front=front;s.blocked=blocked;s.x=front?.x;s.since=t;
  }
}

// A persistent circular wait requires the same front vehicles, same
// requested exits, and <10 cm displacement for the entire 120 s interval.
function circularWait(l,t){
  const chain=[];
  while(l){
    const s=states.get(l);
    if(!s.blocked||t-s.since<120/dt)return null;
    if(chain.includes(l))return chain.slice(chain.indexOf(l));
    chain.push(l);l=s.blocked;
  }
  return null;
}

function follow(l,t){
  const s=states.get(l);
  if(!cycle&&s.blocked&&t-s.since>=120/dt){
    const loop=circularWait(l,t);
    if(loop)cycle={loop,t};
  }
  if(first)return;
  let e=ongoing.get(l);
  if(e){
    if(!e.confirmed){
      if(s.front?.id!==e.vehicle||s.blocked!==e.down||!states.get(e.down).full||!s.count){
        ongoing.delete(l);return;
      }
      if(t-e.block>=2/dt&&s.count>=2)e.confirmed=t;
    }else if(!s.count&&!states.get(e.down).count){
      if(!e.free)e.free=t;
      if(t-e.free>=5/dt)first=e;
    }else e.free=null;
    return;
  }
  if(!s.blocked||!s.count)return;
  const down=s.blocked,d=states.get(down);
  if(d.full&&d.count>=2&&d.start<s.start){
    ongoing.set(l,{up:l,down,start:d.start,block:t,vehicle:s.front.id});
  }
}

for(let tick=1;tick<=Math.round(seconds/dt);tick++){
  city.step();
  for(const l of lanes)update(l,tick);
  for(const l of lanes)follow(l,tick);
}
console.log('单城演化 '+seconds+' 秒，步长 '+dt+' 秒，车队 '+city.created+' 辆');
console.log('队列从路口向后计，车速 ≤ 15 km/h，距路口或前车 ≤ 12 m。');
if(first){
  const {down,up,start,block,vehicle,confirmed,free}=first;
  console.log(time(start),name(down),'开始排队');
  console.log(time(block),name(down),'队尾距入口不足 5 m，阻挡',name(up),'头车 #'+vehicle);
  console.log(time(confirmed),name(up),'持续受阻至少 2 秒，排队至少两辆');
  console.log(time(free),'两条车道的路口队列均消退，持续至少 5 秒');
}else console.log('未观测到满足上述空间条件并完成消退的回溢事件。');
if(cycle)console.log(time(cycle.t),'发现持续 120 秒的循环等待',cycle.loop.map(name));
else console.log('未检出同一组头车连续 120 秒卡在同一闭环中。');
