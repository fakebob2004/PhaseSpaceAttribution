'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const city=require('../交通元胞自动机_同学分享版/源码/07_世界在为我让步/model.js');
const cfg={from:8,to:48,start:522,gain:66};
test('OSM geometry, connected destinations and directed streets',()=>{
  assert.ok(city.stops.length>=20);
  assert.ok(city.bridges.length>=3);
  for(const e of city.edges){
    assert.ok(Math.abs(e.length*1000-e.offsets.at(-1))<.01);
    assert.equal(city.adj[e.v].some(r=>r.id===e.id&&r.to===e.u),!e.one||e.u===e.v);
  }
  for(const p of city.stops)for(const q of city.stops){
    if(p!==q)assert.equal(city.route(p.id,q.id).at(-1).to,q.id);
  }
});
test('one reservation, identical prehistory, distance integrated from displayed speeds',()=>{
  const a=city.evaluate(cfg), b=city.evaluate(cfg,[{from:385,to:48,t:-43}]);
  assert.deepEqual(a.rows.slice(0,2),b.rows.slice(0,2));
  assert.ok(a.segments[0].v<15&&b.duration<4);
  assert.ok(a.duration-b.duration>9);
  for(const r of [a,b]){
    const km=r.segments.reduce((d,s)=>d+(s.end-s.t)*s.v/60,0);
    assert.ok(Math.abs(km-city.route(cfg.from,cfg.to).reduce((d,e)=>d+e.length,0))<1e-8);
  }
});
test('search respects observation objective and budget',()=>{
  const base=city.evaluate(cfg);
  for(const local of [true,false]){
    const r=city.search(cfg,2,local);
    assert.ok(r.orders.length<=2);
    assert.ok(local?r.segments[0].v>=base.segments[0].v:r.duration<=base.duration);
  }
});
test('continuous followers maintain ordering through a slowdown',()=>{
  global.City=city;
  const Flow=require('../交通元胞自动机_同学分享版/源码/07_世界在为我让步/flow.js');
  const edge=city.edges.reduce((a,b)=>a.length>b.length?a:b);
  const lane=new Flow.Lane(edge);
  const row=new Float64Array(12);
  lane.reset(row);
  for(let step=0;step<800;step++){
    row.fill(step<400?2:.3);
    lane.step(row,.1);
    for(let i=1;i<lane.cars.length;i++){
      assert.ok(lane.cars[i-1].x-lane.cars[i].x>=4);
      assert.ok(lane.cars[i].v>=0);
    }
  }
});

test('a booking 75 minutes before departure changes only subsequent states',()=>{
  const cfg={from:97,to:385,start:480,gain:66,horizon:90};
  const a=city.evaluate(cfg),b=city.evaluate(cfg,[{from:170,to:97,t:-75}]);
  assert.equal(a.lead,b.lead);
  assert.deepEqual(a.rows.slice(0,15),b.rows.slice(0,15));
  assert.notDeepEqual(a.rows[15],b.rows[15]);
  assert.notDeepEqual(a.rows[a.lead],b.rows[b.lead]);
  const candidates=[];
  city.search(cfg,1,false,candidates);
  assert.equal(candidates.length,3);
  assert.ok(candidates.every(r=>r.lead===90));
});

test('both recorded drives reproduce the live car-following calculation',()=>{
  const root='../交通元胞自动机_同学分享版/源码/07_世界在为我让步/';
  const commute=require(root+'commute.js');
  const source=require('node:fs').readFileSync(require.resolve(root+'preset.js'),'utf8');
  const {preset,demo,traces}=JSON.parse(source.slice(source.indexOf('=')+1,source.lastIndexOf(';')));
  const path=city.route(preset.from,preset.to);
  for(const [i,orders] of [[],demo].entries()){
    const result=city.evaluate(preset,orders);
    const live=commute.resolve(path,result),cached=commute.resolve(path,result,traces[i]);
    assert.ok(Math.abs(live.duration-cached.duration)<1e-7);
    assert.ok(Math.abs(live.duration-result.duration)>.01);
    assert.ok(cached.segments.every(s=>Number.isFinite(s.v)&&s.v>0));
  }
});

test('reverse sensitivity agrees with centered booking perturbations',()=>{
  const cfg={from:8,to:48,start:480,gain:66};
  for(const local of [true,false]){
    const prefix=[{from:48,to:97,t:-9}];
    const {gradients}=city.sensitivity(cfg,prefix,local);
    let checked=0;
    for(const {t,g} of gradients.slice(0,6)){
      for(const [from,to] of [[8,48],[170,97],[385,48],[30,93]]){
        const derivative=city.route(from,to).reduce((s,e)=>s+g[e.line]*e.length/1000,0);
        if(Math.abs(derivative)<1e-6)continue;
        const cost=amount=>city.sensitivity(cfg,[...prefix,{from,to,t,amount}],local).cost;
        const estimate=(cost(1e-6)-cost(-1e-6))/2e-6;
        assert.ok(Math.abs(derivative-estimate)<1e-6*(1+Math.abs(estimate)));
        checked++;
      }
    }
    assert.ok(checked>=4);
  }
});
test('same absolute clock reproduces the baseline and the targeted order',()=>{
  const a=city.evaluate(cfg);
  assert.deepEqual(a.rows,city.evaluate({...cfg,horizon:100}).rows.slice(55));
  assert.deepEqual(a.rows.slice(1),city.evaluate({...cfg,start:cfg.start+1}).rows.slice(0,-1));
  const plan=city.search(cfg,1);
  assert.deepEqual(plan.orders,[{from:385,to:48,t:-43}]);
  assert.deepEqual(plan.target,city.search(cfg,1).target);
});
