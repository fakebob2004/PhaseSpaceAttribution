'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.TwoRoute=require('../交通元胞自动机_同学分享版/源码/04_双路混沌控制/model.js');
const Portal=require('../交通元胞自动机_同学分享版/源码/06_混沌任意门/model.js');

test('each road keeps local demand, with normalized navigation feedback',()=>{
  for(const z of [-100,-10,0,10,100]){
    const x=Portal.share(z);
    assert.ok(x>=.15&&x<=.85);
  }
  const s=Portal.start(40);
  const p=Portal.next(s,40,.001),q=Portal.next(s,40);
  assert.ok(Math.abs(p.m-q.m-.001/1.4)<1e-12);
  const cycle=Portal.path(Portal.start(31),31,0,3);
  assert.ok(Math.abs(cycle[0].z-cycle[3].z)<1e-10);
});
test('search checks every round in order and continues beyond 14',()=>{
  const s=Portal.start(40),budget=.0001;
  const samples=Portal.cloud(40,budget,s);
  const p=samples.at(24)[117];
  const distance=q=>Math.hypot(q.z-p.z,q.m-p.m);
  const search=Portal.search(s,40,budget,distance,1e-10);
  let r=search.next(),k=1;
  while(!r.done){
    assert.equal(r.value.k,k++);
    assert.ok(k<=24);r=search.next();
  }
  assert.equal(r.value.k,24);
  assert.ok(Math.abs(r.value.u)<=budget);
  assert.ok(distance(Portal.path(s,40,r.value.u,k)[k])<=1e-10);
});
