/* Paired evaluation of the offline demo. Run with node scripts/route_control.cjs. */
'use strict';
const T = require('../交通元胞自动机_同学分享版/源码/04_双路混沌控制/model.js');
const cases = [
  ['无改道', {limit: 0}],
  ['只读推荐', {source: 'nav'}],
  ['只看个人行程', {source: 'trip'}],
  ['推荐与个人行程', {}],
  ['个人交替走两路', {personal: 'alternate'}],
  ['个人计时 5 秒', {precision: 5}],
  ['每次至多 0.1%', {limit: 1}],
  ['任意相位', {target: 'any'}],
];

function evaluate(options) {
  const n = 64;
  let hits = 0, laps = 0, pulses = 0, faster = 0, slower = 0, saved = 0;
  for (let seed = 101; seed < 101 + n; seed++) {
    const rows = T.run({...options, seed});
    const last = rows.at(-1), departure = rows[T.defaults.departure - 1];
    const delta = T.trip('A', departure.base, 1).seconds - T.trip('A', departure.y, 1).seconds;
    hits += Number(last.best >= 10);
    laps += last.best;
    pulses += last.pulses;
    faster += Number(delta > 0);
    slower += Number(delta < 0);
    saved += delta;
  }
  return {连续十圈: hits, 平均最长圈数: (laps/n).toFixed(2), 平均改道次数: (pulses/n).toFixed(2),
          第360轮更快: faster, 持平: n-faster-slower, 更慢: slower, 平均节省秒数: (saved/n).toFixed(1)};
}

console.log('种子 101–164。前 400 轮统计周期，行程比较固定在第 360 轮走 A。');
console.table(Object.fromEntries(cases.map(([name, options]) => [name, evaluate(options)])));
const rows = T.run(), first = rows.find(r => r.u), departure = rows[T.defaults.departure - 1];
console.log('演示种子', T.defaults.seed, '首次改道轮次', first?.t, '份额', first?.u,
  '出发时无改道与当前方案用时（秒）', T.trip('A', departure.base, 1).seconds, departure.seconds,
  '撤控前最长连续圈数', rows.at(-1).best, '总改道次数', rows.at(-1).pulses);
let changed = 0;
for (let seed = 101; seed <= 164; seed++) {
  const both = T.run({seed}), personal = T.run({seed, source: 'trip'});
  if (both.some((r, i) => r.u !== personal[i].u)) changed++;
}
console.log('加入推荐后至少改变一次改道决策的种子数', changed);
