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

test('两个时刻独立锁定。即使打车更慢也按手动安排执行', () => {
  const fixed = {mode:'manual', departure:360, taxi:356, target:'A', taxiRoute:'B'};
  const early = W.run(fixed), late = W.run({...fixed,taxi:358}), wait = W.run({...fixed,departure:361});
  for (const [e,when,t,saved] of [[early,356,360,23],[late,358,360,-2],[wait,356,361,0]]) {
    assert.equal(e.at.t,t);
    assert.equal(e.at.route,'A');
    assert.deepEqual(e.rows.filter(r=>r.extra).map(r=>[r.t,r.extra]),[[when,'B']]);
    assert.equal(e.saved,saved);
  }
  const optional = W.run({...fixed,taxi:358,mode:'once'});
  assert.equal(optional.decision.chosen.extra,null);
  assert.equal(optional.at.duration,late.at.baseline);
});

test('两个时间范围可以重叠，穷举时打车必须早于实际出发', () => {
  const cfg = {mode:'manual',taxi:359,taxiFlex:4,departure:360,flex:2,target:'auto',taxiRoute:'auto'};
  const {decision} = W.run(cfg);
  const active = decision.candidates.filter(c=>c.when!==null);
  assert.equal(active.length,(1+2+3)*2*2);
  assert.deepEqual([...new Set(active.map(c=>[c.when,c.t].join('/')))],
    ['359/360','359/361','359/362','360/361','360/362','361/362']);
  assert.equal(decision.chosen.seconds,Math.min(...active.map(c=>c.seconds)));
  const narrowed=W.run({...cfg,taxi:361,taxiFlex:0});
  assert.equal(narrowed.at.t,362);
  assert.equal(narrowed.decision.chosen.when,361);
  assert.throws(()=>W.run({...cfg,taxi:362}),/打车必须/);
  assert.equal(W.run({...cfg,mode:'once',taxi:362}).decision.chosen.extra,null);
});

test('打车早于原规划轮就提前锁定，之后的个人行程不参与决策', () => {
  const {cfg,rows,decision}=W.run({mode:'manual',taxi:349,taxiFlex:3,departure:360,lead:1});
  assert.equal(decision.start,349);
  const observer=new T.Observer({source:cfg.source,precision:cfg.precision});
  let estimate;
  for (const row of rows.slice(0,349)) {
    estimate=observer.estimate(row.advice);
    if(row.t<349) observer.arrive({route:row.route,seconds:row.seconds},0);
  }
  const {seed,source,precision,personal,...planning}=cfg;
  assert.deepEqual(W.plan(estimate,planning),decision);
  assert.ok(rows.slice(349).every(row=>row.estimate===undefined));
});

test('手调边界、缺失观测和不打车模式', () => {
  const early=W.run({mode:'manual',taxi:1,taxiRoute:'B',departure:2});
  assert.equal(early.decision.chosen.seconds,null);
  assert.equal(early.rows[0].extra,'B');
  assert.equal(early.at.t,2);
  const last=W.run({mode:'manual',taxi:479,taxiFlex:5,departure:480,flex:6});
  assert.equal(last.at.t,480);
  assert.equal(last.decision.chosen.when,479);
  const passive=W.run({mode:'passive',taxi:10,departure:360});
  assert.equal(passive.decision.start,354);
  assert.ok(passive.rows.every(r=>!r.extra));
  for (const invalid of [{taxi:null},{taxi:0},{taxi:481},{taxi:2.5},{taxiFlex:7},{taxiRoute:'C'}])
    assert.throws(()=>W.run({mode:'manual',taxi:356,...invalid}),RangeError);
});
