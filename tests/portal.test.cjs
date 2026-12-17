'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.TwoRoute = require('../交通元胞自动机_同学分享版/源码/04_双路混沌控制/model.js');
const Portal = require('../交通元胞自动机_同学分享版/源码/06_混沌任意门/model.js');

test('One pulse only, matching the original dynamics', () => {
  const start = Portal.start(66);
  const path = Portal.path(start,66,.001);
  for (let k=1;k<=14;k++) {
    const {z,m}=TwoRoute.step(path[k-1],k===1?.001:0);
    assert.deepEqual(path[k],{z,m});
  }
  const cycle=Portal.path(Portal.start(31),31,0);
  assert.ok(Math.abs(cycle[0].z-cycle[3].z)<1e-10);
});

test('Targets from a separate trajectory at 1920 by 1080, default zoom', () => {
  const data=Portal.cloud(66,.005);
  for (const p of Portal.path(TwoRoute.initial(7),66,0,50)) {
    const distance=q=>Math.hypot((p.z-q.z)*1920*.0305,
      (Portal.next(p,66).z-Portal.next(q,66).z)*1080*.023);
    const hit=Portal.target(data,distance);
    assert.ok(hit.k>=1 && hit.k<=14 && Math.abs(hit.u)<=.005);
    assert.ok(distance(hit.points[hit.k])<=12);
  }
});
