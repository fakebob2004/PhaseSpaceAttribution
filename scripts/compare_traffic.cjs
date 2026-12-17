// Call the offline demos' own comparison routines. No changes to the classroom files.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const names = ['01_双路径基础版', '02_双路径多车道版'];
function loadDemo(name) {
  const root = path.join(__dirname, '..', '交通元胞自动机_同学分享版');
  const source = fs.readFileSync(path.join(root, '源码', name, 'model.js'), 'utf8');
  const demo = fs.readFileSync(path.join(root, name + '.html'), 'utf8');
  assert(demo.replaceAll('\r\n', '\n').includes(source.trim().replaceAll('\r\n', '\n')),
    name + ' 的单文件与源码模型不同，请核对后再比较');
  const exports = name === names[1] ? ', drivers, GAP, occupies' : '';
  return new Function(source +
    '\nreturn {base, Traffic, variants, compare, mean' + exports + '}')();
}

function comparison(name) {
  const {base, variants, compare, mean} = loadDemo(name);
  const [free, realtime, delayed, adaptive] = variants(base);
  const scan = Array.from({length: 24}, (_, i) => ({...delayed, delay: (i + 1) * 5}));
  const reference = [];
  return [free, realtime, ...scan, adaptive].map(config => {
    const rows = Array.from({length: 10}, (_, i) => compare(config, i + 1));
    if (config === free) reference.push(...rows);
    const slower = rows.filter((row, i) => row.time > reference[i].time).length;
    return {strategy: config.name, delay: config.delay, demand: base.demand,
      time: mean(rows.map(r => r.time)), sigma: mean(rows.map(r => r.sigma)), slower};
  });
}

if (require.main === module) {
  for (const name of names) {
    const rows = comparison(name);
    console.log(name, rows[0].demand, '辆/时');
    console.log('策略  延迟(s)  行程(s)  负载差标准差(辆)  比自由选路慢的种子数');
    for (const r of rows) {
      console.log(r.strategy, r.delay, r.time.toFixed(2), r.sigma.toFixed(2), r.slower);
    }
  }
}
module.exports = {loadDemo, names, comparison};
