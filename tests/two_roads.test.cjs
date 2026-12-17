'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {twoRoads}=require('../scripts/two_roads.cjs');

test('both experimental layouts have exactly two trip endpoints and independent directions',()=>{
  for(const merge of [false,true]){
    const w=twoRoads({cars:80},merge);
    assert.deepEqual(w.od.origins,[0,1]);
    assert.equal(w.net.all.length,merge?76:40);
    for(const id of [0,1])assert.equal(w.outgoing[id].length,2);
    const park=w.park.bind(w);
    w.park=c=>{
      assert.equal(c.origin+c.destination,1);
      assert.ok([1400,1600].some(m=>Math.abs(c.metres-m)<1e-8));
      park(c);
    };
    while(w.time<300)w.step();
    assert.ok(w.exited>0);
    assert.equal(w.net.all.reduce((s,l)=>s+l.cars.length+l.queue.length,0)+w.parked,80);
  }
});

test('same probe, same history up to the departure tick',()=>{
  const config={cars:240,delay:20,gain:66};
  const a=twoRoads(config,true),b=twoRoads({...config,shift:.1},true);
  while(!a.probe&&a.time<700){
    a.step();b.step();
    if(!a.probe&&a.tick%20===0)assert.deepEqual(a.net.all.map(l=>l.memory),b.net.all.map(l=>l.memory));
  }
  assert.ok(a.probe);
  assert.deepEqual(a.probe,b.probe);
  assert.equal(b.parked,a.parked+1);
  for(let i=0;i<2;i++){a.step();b.step()}
  assert.equal(b.parked,a.parked);
});
