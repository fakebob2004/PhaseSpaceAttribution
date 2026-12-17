'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../交通元胞自动机_同学分享版/源码/04_双路混沌控制/model.js');

test('同一段历史，单轮反转只改变推荐方向，出行记录随后才改变', () => {
  const normal = T.run(), t = normal.find(r => r.u).t;
  const flipped = T.run({reverse: t});
  assert.deepEqual(flipped.slice(0, t-1), normal.slice(0, t-1));
  const a = normal[t-1], b = flipped[t-1];
  assert.equal(a.m, b.m);
  assert.equal(a.lastSeconds, b.lastSeconds);
  assert.notEqual(a.advice, b.advice);
  assert.notEqual(a.x, b.x);
  assert.notEqual(a.estimate, b.estimate);
  assert.ok(Math.abs(a.z + b.z - 2*a.prevZ) < 1e-12);
  assert.equal(flipped[t].lastSeconds, b.seconds);
  const blind = T.run({source: 'trip'}), blindFlip = T.run({source: 'trip', reverse: t});
  assert.equal(blind[t-1].estimate, blindFlip[t-1].estimate);
});

test('重放公开建议与本人已完成的行程即可复算全部决策', () => {
  for (const source of ['both', 'nav', 'trip']) {
    const cfg = {...T.defaults, source, personal: 'alternate', reverse: 133};
    const rows = T.run(cfg);
    const observer = new T.Observer({source, precision: cfg.precision});
    let next = 1;
    for (const row of rows) {
      const estimate = observer.estimate(source === 'trip' ? null : row.advice);
      assert.equal(estimate.x, row.estimate);
      assert.equal(estimate.m, row.memory);
      assert.equal(T.decide(row.t, cfg, next, estimate).request, row.request);
      if (row.u) next = row.t + 4;
      if (source !== 'nav') observer.arrive({route: row.route, seconds: row.seconds}, row.u);
    }
  }
});

test('本人用时只来自本轮所走的路线，不能影响本轮决策', () => {
  const a = T.run({personal: 'A'}), b = T.run({personal: 'B'});
  assert.equal(a[0].estimate, null);
  assert.equal(a[0].lastSeconds, undefined);
  assert.equal(a[0].x, b[0].x);
  assert.notEqual(a[0].seconds, b[0].seconds);
  for (const run of [a,b]) {
    for (const r of run) {
      const expected = r.route === 'A' ? 600 + 1080*r.y : 600 + 720*(1-r.y);
      assert.equal(r.seconds, Math.round(expected));
      assert.ok(Math.abs(T.splitFromTrip(r) - r.y) <= .5/720 + 1e-12);
      if (r.t > 1) assert.equal(r.lastRoute, run[r.t - 2].route);
    }
  }
});

test('改道有时间窗、幅度与最小间隔，同一公共信号实验下保留无改道对照', () => {
  for (const target of ['A', 'B', 'any']) {
    for (const limit of [0, 1, 50, 100]) {
      const cfg = {...T.defaults, target, limit, reverse: 207, release: 330};
      const rows = T.run(cfg), reference = T.run({...cfg, limit: 0});
      let last = -Infinity;
      for (const [i, r] of rows.entries()) {
        assert.equal(r.base, reference[i].y);
        assert.ok(r.y >= 0 && r.y <= 1);
        assert.ok(Math.abs(r.u) <= limit / 1000);
        if (r.u) {
          assert.ok(r.t >= 9 && r.t < cfg.release && r.t >= last + 4);
          if (target !== 'any') assert.equal((r.t + (target === 'A' ? 1 : 3)) % 4, cfg.departure % 4);
          last = r.t;
        }
      }
    }
  }
});

test('默认轨迹在撤控后脱离四周期，出发时刻可改到另一相位', () => {
  const a = T.run(), b = T.run({target: 'B'});
  assert.equal(a.find(r => r.u).t, 79);
  assert.equal(a.at(-1).best, 79);
  assert.equal(a[359].seconds, 600);
  assert.equal(T.trip('A', a[359].base, 1).seconds, 1570);
  assert.ok(a[359].y < .001 && b[359].y > .999);
  assert.ok(a.slice(400).some(r => r.phase < 0));
  assert.equal(a.at(-1).pulses, 78);
  assert.ok(T.run({precision: 5}).at(-1).best < 10);
  assert.ok(T.run({limit: 1}).at(-1).best < 10);
});

test('输入范围与份额可行性', () => {
  for (const cfg of [{source:'live'}, {precision:0}, {limit:-1}, {departure:481}, {seed:1.1}])
    assert.throws(() => T.run(cfg), RangeError);
  assert.throws(() => T.step({z:0,m:0}, .6), RangeError);
});
