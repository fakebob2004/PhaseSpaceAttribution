'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {World,dt}=require('../交通元胞自动机_同学分享版/源码/08_微观自组织/micro.js');
const order={from:138,to:364,lead:30};

test('same traffic before entry, exact one-car difference, no loss at merges',()=>{
  const a=new World({seed:19}),b=new World({seed:19,order});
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

test('actual arrivals can improve or worsen under the same rules',()=>{
  for(const seed of [19,17]){
    const worlds=[new World({seed}),new World({seed,order})];
    for(const w of worlds){
      let index=0;
      while(w.time<360&&w.ego.arrival===null){
        w.step();
        assert.ok(w.ego.index===index||w.ego.index===index+1);
        index=w.ego.index;
        if(w.ego.lane)assert.equal(w.ego.lane.edge.id,w.ego.path[index].id);
      }
      assert.equal(w.ego.index,w.ego.path.length-1);
      assert.equal(w.time,w.ego.arrival);
    }
    const [a,b]=worlds.map(w=>w.ego.arrival);
    assert.ok(seed===19?b<a:b>a);
  }
});
