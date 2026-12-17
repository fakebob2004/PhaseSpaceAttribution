'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const root='../交通元胞自动机_同学分享版/源码/08_微观自组织/';
const Fleet=require(root+'fleet.js');
const {dt}=require(root+'micro.js');

test('one autonomous fleet conserves identities and completes cross-city trips',()=>{
  const w=new Fleet();
  assert.equal(w.ego,null);
  assert.deepEqual(w.ghosts,[]);
  assert.ok(w.net.all.every(l=>!l.source));
  let completed=0,min=Infinity,max=0;
  const park=w.park.bind(w);
  w.park=c=>{
    assert.equal(c.lane,null);
    assert.ok(c.metres>0);
    min=Math.min(min,c.metres);max=Math.max(max,c.metres);
    const destination=c.destination;
    completed++;park(c);
    assert.equal(c.origin,destination);
  };
  while(w.time<360){
    w.step();
    if(w.tick%20)continue;
    const ids=new Set();
    for(const l of w.net.all){
      let x=Infinity;
      for(const c of l.cars){
        assert.equal(c.lane,l);
        assert.ok(c.x>=0&&c.x<l.length&&x-c.x>=4);
        x=c.x;ids.add(c.id);
      }
      for(const c of l.queue)ids.add(c.id);
    }
    for(const group of w.parking.values())for(const c of group)ids.add(c.id);
    assert.equal(ids.size,w.created);
    assert.equal(w.net.all.reduce((s,l)=>s+l.cars.length,0)+w.queued+w.parked,w.created);
  }
  assert.ok(completed>0);
  assert.ok(min<1200&&max>3000,JSON.stringify({min,max}));
  assert.equal(completed,w.exited);
});

test('all drivers receive the same delayed report, held between broadcasts',()=>{
  const w=new Fleet({cars:1,delay:20});
  const lane=w.net.all.find(l=>l.group.length===1);
  lane.queue.push({});w.broadcast();lane.queue.pop();
  const first=lane.costBest;
  for(let s=1;s<=24;s++){
    w.tick=s/dt;w.broadcast();
    assert.equal(lane.costBest,first);
  }
  w.tick=25/dt;w.broadcast();
  assert.ok(lane.costBest<first);
});

test('directed OD combinations cover the network and connect successive trips',()=>{
  const w=new Fleet();
  const first=[...w.parking.values()].flat();
  assert.equal(w.od.origins.length,w.incoming.length);
  assert.equal(new Set(first.map(c=>c.origin+'>'+c.destination)).size,w.created);
  for(const origin of w.od.origins){
    const list=w.od.options[origin];
    assert.equal(list.length,w.incoming.length-1);
    const cycle=new Set(list.map(()=>w.destination(origin)));
    assert.equal(cycle.size,list.length);
    for(const to of list){
      assert.ok(cycle.has(to));
      const length=w.od.direct[to][origin];
      assert.notEqual(origin,to);
      assert.ok(Number.isFinite(length)&&length>0);
    }
  }
});
