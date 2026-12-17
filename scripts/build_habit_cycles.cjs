'use strict';
const {simulate,summary}=require('./habit_cycles.cjs');
const svg=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 650" width="1120" height="650">
<title>双路汇入 · 导航的周期三传到了哪一层？</title>
<rect width="1120" height="650" fill="#101722"/>
<style>text{fill:#ebf3fb;font:16px sans-serif}.note{fill:#a8bacb;font-size:14px}</style>
<text x="34" y="50" style="font-size:26px">导航的周期三传到了哪一层？</text>
<text x="34" y="82" class="note">双路汇入  /  240 辆车  /  增益 31  /  初始习惯 −2  /  路况滞后 20 秒  /  正向 · 最后 60 轮（5 分钟）</text>`];
const metrics=[
  ['导航份额',r=>r.x,'state','#fed170'],
  ['选择 A 的偏好档',r=>r.policy/20,'policy','#66dfce'],
  ['实际选 A 的车',r=>r.chosen[0],'bookings','#9caeff']
];
const runs=[0,.01,.1,1].map(coupling=>{
  const [rows]=simulate({cars:240,gain:31,z0:-2,delay:20,coupling});
  const changed=rows.map(r=>r.chosen);
  return {coupling,rows:rows.slice(-60),periods:summary(rows),changed};
});
const maxCars=Math.max(...runs.flatMap(run=>run.rows.map(r=>r.chosen[0])));
for(const [i,run] of runs.entries()){
  const x=186+230*i;
  const count=run.changed.filter(([a,b],j)=>a!==runs[0].changed[j][0]||b!==runs[0].changed[j][1]).length;
  console.log(run.coupling,count,'/ 720 rounds with different booking counts');
  svg.push(`<text x="${x}" y="131">反馈权重  ${run.coupling}</text>`);
  for(const [j,[label,get,key,color]] of metrics.entries()){
    const y=153+j*147;
    if(!i)svg.push(`<text x="34" y="${y+46}">${label}</text>
      <text class="note" x="34" y="${y+72}">0 – ${['100%','20 档',maxCars+' 辆'][j]}</text>`);
    svg.push(`<rect x="${x}" y="${y}" width="208" height="96" fill="#1c293b"/>`);
    for(const [k,r] of run.rows.entries()){
      const cy=y+93-90*get(r)/(j===2?maxCars:1);
      svg.push(`<circle cx="${x+4+k*3.4|0}" cy="${cy.toFixed(2)}" r="1.55" fill="${color}"/>`);
    }
    const p=run.periods[key];
    svg.push(`<text class="note" x="${x}" y="${y+118}">${p?'周期 '+p:'未检出短周期'}</text>`);
  }
}
svg.push(`<text class="note" x="34" y="613">横轴每点间隔 5 秒。周期判定检查末 64 轮的完整状态 (z, m)、偏好档数或 A/B 两路选车数，检验周期 1–16。</text></svg>`);
require('node:fs').writeFileSync(__dirname+'/../docs/HABIT_CYCLES.svg',svg.join('\n')+'\n');
