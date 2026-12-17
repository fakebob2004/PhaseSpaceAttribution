'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const city=require('../交通元胞自动机_同学分享版/源码/07_世界在为我让步/model.js');
const cfg={from:7,to:27,seed:4921,gain:66};
test('32 connected junctions, three grade separations and bidirectional roads',()=>{
  assert.equal(city.stops.length,32);
  assert.equal(city.edges.filter(e=>e.over).length,3);
  for(const e of city.edges){
    assert.ok(e.length>=.8&&e.length<=2);
    assert.ok(city.adj[e.v].some(r=>r.to===e.u));
  }
  for(const p of city.stops)for(const q of city.stops){
    if(p!==q)assert.equal(city.route(p.id,q.id).at(-1).to,q.id);
  }
});
test('one reservation, identical prehistory, distance integrated from displayed speeds',()=>{
  const a=city.evaluate(cfg), b=city.evaluate(cfg,[{from:23,to:34,t:-12}]);
  assert.deepEqual(a.rows.slice(0,8),b.rows.slice(0,8));
  assert.ok(a.segments[0].v<15&&b.segments[0].v>50);
  assert.ok(a.duration-b.duration>6);
  for(const r of [a,b]){
    const km=r.segments.reduce((d,s)=>d+(s.end-s.t)*s.v/60,0);
    assert.ok(Math.abs(km-city.route(7,27).reduce((d,e)=>d+e.length,0))<1e-8);
  }
});
test('search respects observation objective and budget',()=>{
  const base=city.evaluate(cfg);
  for(const local of [true,false]){
    const r=city.search(cfg,2,60,local);
    assert.ok(r.orders.length<=2);
    assert.ok(local?r.segments[0].v>=base.segments[0].v:r.duration<=base.duration);
  }
});
