'use strict';
const W = require('../交通元胞自动机_同学分享版/源码/05_通勤窗口/window.js');

const cases = [
  ['固定 A，提前 6 轮', {}],
  ['固定 A，提前 4 轮', {lead:4}],
  ['只读推荐', {source:'nav'}],
  ['只看亲历', {source:'trip'}],
  ['计时取整至 5 秒', {precision:5}],
  ['背景需求 200 辆', {demand:200}],
  ['只换路线，不加车', {mode:'passive',target:'auto'}],
  ['只挑时间，不加车', {mode:'passive',flex:2}],
];
function evaluate(options) {
  const runs = Array.from({length:64}, (_,i) => W.run({...options, seed:101+i}));
  const gains = runs.map(e => e.usual-e.at.duration);
  const sum = arr => arr.reduce((a,b)=>a+b,0);
  return {
    加车: runs.filter(e=>e.decision.chosen.extra).length,
    更快: gains.filter(d=>d>0).length,
    相同: gains.filter(d=>d===0).length,
    更慢: gains.filter(d=>d<0).length,
    平均省秒: (sum(gains)/runs.length).toFixed(2),
    只算加车平均省秒: (sum(runs.map(e=>e.saved))/runs.length).toFixed(2),
    最大损失秒: Math.max(0,-Math.min(...gains)),
  };
}
console.log('种子 101–164。与按习惯第 360 轮走 A 相比，只统计在途用时。');
console.table(Object.fromEntries(cases.map(([name, options])=>[name,evaluate(options)])));
for (const options of [{},{mode:'passive', flex:2},{seed:114}]) {
  const {cfg, decision, at, saved, usual} = W.run(options);
  console.log({seed:cfg.seed, start:decision.start, chosen:decision.chosen, actual:at.duration,
               baseline:at.baseline, saved, versusUsual:usual-at.duration});
}
