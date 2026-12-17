'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../交通元胞自动机_同学分享版/源码/05_通勤窗口/window.js');
const T = require('../交通元胞自动机_同学分享版/源码/04_双路混沌控制/model.js');

test('一趟额外需求只增加所走路线的负载，改变下一轮信号或偏好', () => {
  const s={z:T.logit(.4),m:0};
  for (const route of ['A','B']) {
    const changed = W.advance(s,route,100);
    assert.ok(Math.abs(changed.m-(route==='A' ? .003 : -.002))<1e-13);
    assert.equal(changed.advice,route==='A' ? 'B' : 'A');
    const other=route==='A'?'B':'A';
    assert.equal(W.time(other,.4,route,100),T.trip(other,.4,1).seconds);
    assert.ok(W.time(route,.4,route,100)>T.trip(route,.4,1).seconds);
  }
});

test('最多只加一次，出发后完全自然演化，没有周期目标', () => {
  for (const seed of [27,101,114,132]) for (const target of ['A','B','auto']) {
    const run=W.run({seed,target});
    const {chosen,start}=run.decision;
    const extra=run.rows.filter(r=>r.extra);
    assert.ok(extra.length<=1);
    if (extra.length) {
      assert.ok(chosen.when>=start && chosen.when<run.cfg.departure);
      assert.equal(extra[0].t,chosen.when);
      assert.equal(extra[0].x,extra[0].natural);
    }
    let state=T.initial(seed,3999);
    for (const r of run.rows) {
      state=T.step(state);
      assert.equal(r.natural,T.share(state.z));
      if (!chosen.extra || r.t<=chosen.when) assert.equal(r.x,r.natural);
      assert.equal(r.baseline,T.trip(chosen.route,r.natural,1).seconds);
    }
  }
});

test('只凭决策轮已知的记录复算选择，不读取当轮耗时和未来', () => {
  for (const source of ['nav','trip','both']) {
    const {cfg,decision,rows}=W.run({source,target:'auto',flex:2,personal:'alternate'});
    const observer=new T.Observer({source,precision:cfg.precision});
    let estimate;
    for(const row of rows.slice(0,decision.start)) {
      estimate=observer.estimate(source==='trip'?null:row.advice);
      if(row.t<decision.start && source!=='nav')
        observer.arrive({route:row.route,seconds:row.seconds},0);
    }
    const {departure,lead,flex,target,demand,mode}=cfg;
    const replay=W.plan(estimate,{departure,lead,flex,target,demand,mode});
    assert.deepEqual(replay,decision);
    assert.equal(decision.candidates.length,13*3*2);
    assert.equal(decision.chosen.seconds,Math.min(...decision.candidates.map(c=>c.seconds)));
    assert.ok(decision.chosen.seconds<=decision.passive.seconds);
  }
});

test('被动等候或改选路线不会改变背景车流，也不会记到加车收益上', () => {
  const wait=W.run({mode:'passive',flex:2});
  assert.equal(wait.decision.chosen.t,361);
  assert.equal(wait.at.duration,600);
  assert.equal(wait.usual,1570);
  for (const e of [wait,W.run({mode:'passive',target:'auto'})]) {
    assert.equal(e.saved,0);
    assert.equal(e.passiveTime,e.at.duration);
    assert.ok(e.rows.every(r=>!r.extra && r.x===r.natural));
  }
});

test('同一轮次同一路线的配对结果，保留误判反例', () => {
  const demo=W.run(), miss=W.run({seed:114});
  assert.equal(demo.decision.chosen.when,356);
  assert.equal(demo.decision.chosen.extra,'B');
  assert.deepEqual([demo.at.baseline,demo.at.duration,demo.saved],[1570,1547,23]);
  assert.ok(miss.decision.chosen.seconds<miss.decision.passive.seconds);
  assert.equal(miss.saved,-623);
});

test('早期没有观测就不加车，末尾窗口不越界，平局不加车', () => {
  const early=W.run({departure:1,target:'auto'});
  assert.equal(early.decision.chosen.seconds,null);
  assert.equal(early.decision.chosen.extra,null);
  assert.equal(early.at.t,1);
  const late=W.run({departure:480,flex:3,lead:0});
  assert.equal(late.decision.end,480);
  assert.equal(late.decision.chosen.extra,null);
  const same=W.plan({x:.5,m:0},{...W.defaults,lead:1,demand:100000});
  assert.equal(same.chosen.extra,null);
  for (const cfg of [{departure:0},{lead:13},{target:'X'},{demand:0},{mode:'control'}])
    assert.throws(()=>W.run(cfg),RangeError);
});
