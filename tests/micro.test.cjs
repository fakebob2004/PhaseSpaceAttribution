'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const root='../交通元胞自动机_同学分享版/源码/08_微观自组织/';
const {World,dt,preset}=require(root+'micro.js');
const feedback=require(root+'feedback.js');
const targeting=require(root+'targeting.js');
const order={from:138,to:364,lead:30};

test('same traffic before entry, exact one-car difference, no loss at merges',()=>{
  const a=new World({lead:45}),b=new World({lead:45,order});
  assert.equal(dt,.05);
  for(let i=0;i<2400;i++){
    a.step();b.step();
    assert.equal(b.created-a.created,i<300?0:1);
    if(i%120)continue;
    for(const world of [a,b]){
      let count=0,waiting=0;
      const ids=new Set();
      for(const l of world.net.all){
        let previous=Infinity;
        for(const c of l.cars){
          assert.ok(c.x>=0&&c.x<=l.length);
          assert.ok(previous-c.x>=4);
          assert.equal(c.lane,l);
          assert.ok(!ids.has(c.id));ids.add(c.id);
          previous=c.x;count++;
        }
        waiting+=l.queue.length;
      }
      assert.equal(waiting,world.queued);
      assert.equal(count+waiting+world.exited,world.created);
    }
    if(i<300)assert.deepEqual(a.net.all.map(l=>l.memory),b.net.all.map(l=>l.memory));
  }
});

function departure(cfg){
  const w=new World(cfg);
  while(w.tick<0)w.step();
  return w;
}
function finish(w){
  let index=0;
  while(w.time<600&&w.ego.arrival===null){
    w.step();
    assert.ok(w.ego.index===index||w.ego.index===index+1);
    index=w.ego.index;
    if(w.ego.lane)assert.equal(w.ego.lane.edge.id,w.ego.path[index].id);
  }
  assert.equal(w.ego.index,w.ego.path.length-1);
  assert.equal(w.time,w.ego.arrival);
  return w.time;
}
test('the conditional adjoint matches signed perturbations of the measured input',()=>{
  const w=departure({...preset,orders:[]});
  const fork=w.targets.find(f=>f.node===216);
  function replay(time,delta){
    const state={z:0,m:0};
    for(const point of fork.tape){
      feedback.advance(state,point.input+(point.time===time?delta:0),w.gain);
    }
    return feedback.share(state.z);
  }
  assert.equal(replay(0,0),fork.x);
  for(const {time,value} of feedback.reverse(fork,w.gain).slice(0,8)){
    const finite=(replay(time,1e-7)-replay(time,-1e-7))/2e-7;
    assert.ok(Math.abs(finite-value)<1e-6);
  }
  assert.ok(fork.logGrowth>0);
  const disabled=departure({...preset,gain:0,orders:[]});
  assert.deepEqual(targeting.rank(disabled,55),[]);
});
test('one fixed timetable, both signs of the effect, actual arrival only',()=>{
  const base=departure({...preset,orders:[]});
  const candidates=targeting.rank(base,preset.horizon);
  assert.ok(candidates.some(c=>c.node===216&&c.order.lead===41));
  const faster=departure(preset);
  assert.notEqual(faster.targets.find(f=>f.node===216).z,base.targets.find(f=>f.node===216).z);
  const original=finish(base);
  assert.ok(finish(faster)<original);
  assert.ok(finish(departure({...preset,order:candidates[0].order}))>original);
});
test('longer horizons, multiple actual insertions and local observation',()=>{
  const cfg={...preset,budget:2,lead:95,horizon:90,orders:[{...order,lead:89},order]};
  const a=departure({...cfg,orders:[]}),b=departure(cfg);
  assert.equal(b.created-a.created,2);
  assert.equal(b.ghosts.length,2);
  assert.ok(targeting.rank(a,90,true).every(c=>c.node===a.targets[0].node));
  const scan=targeting.search({...cfg,gain:0},true);
  let r;
  do{r=scan.next()}while(!r.done);
  assert.deepEqual(r.value.orders,[]);
});

test('tiny navigation change alone reaches actual lane occupancy',()=>{
  const a=new World(),b=new World();
  b.targets.find(f=>f.node===216).z+=1e-8;
  const {firstOccupancyDifference}=require(root+'micro.js');
  let split=null;
  while(a.time<60&&!split){
    a.step();b.step();
    split=firstOccupancyDifference(a,b);
  }
  assert.equal(a.created,b.created);
  assert.ok(split&&split.time>0);
  assert.ok(Math.abs(a.targets[5].z-b.targets[5].z)>1e-3);
});

test('reverse targeting rediscovers the demo without reading its order',()=>{
  const search=targeting.search({...preset,order:null});
  let state;
  do{state=search.next()}while(!state.done);
  const {orders,baseline,best}=state.value;
  assert.deepEqual(orders,[preset.order]);
  assert.equal(baseline,415.05);
  assert.equal(best,365.8);
});
