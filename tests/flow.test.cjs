'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const root='../交通元胞自动机_同学分享版/源码/07_世界在为我让步/';
const City=require(root+'model.js');
const Flow=require(root+'flow.js');

test('vehicles keep their identity across junctions and ramps without overlap',()=>{
  const network=new Flow.Network(City);
  const row=new Float64Array(12);
  network.reset(row);
  const seen=new Map();
  let ramps=0,brakes=0;
  for(let i=0;i<400;i++){
    const ids=new Set();
    for(const lane of network.all){
      let front=Infinity;
      for(const c of lane.cars){
        assert.ok(c.x>=0&&c.x<lane.length&&front-c.x>=4);
        front=c.x;
        assert.ok(!ids.has(c.id));
        ids.add(c.id);
        const old=seen.get(c.id);
        if(old&&old!==lane){
          assert.equal(old.to,lane.from);
          if(lane.edge.ramp)ramps++;
        }
        seen.set(c.id,lane);
        if(c.brake)brakes++;
      }
    }
    network.step(i<200?row:busy,.05);
  }
  assert.ok(ramps>0&&brakes>0);
});
const busy=new Float64Array(12).fill(2);

test('arterial directions have separate occupied lanes, ramps stay single',()=>{
  const network=new Flow.Network(City);
  network.reset(new Float64Array(12));
  const main=network.lanes.find(l=>l.edge.kind==='primary'&&l.length>100&&!l.edge.one);
  for(const group of [main.group,network.reverse[main.edge.id].group]){
    assert.equal(group.length,2);
    assert.ok(group.every(l=>l.cars.length));
    assert.notEqual(group[0].cars[0].x,group[1].cars[0].x);
    assert.notEqual(group[0].cars[0].id,group[1].cars[0].id);
  }
  assert.ok(network.all.filter(l=>l.edge.ramp).every(l=>l.group.length===1));
});
