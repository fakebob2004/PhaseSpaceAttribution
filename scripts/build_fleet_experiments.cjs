'use strict';
// Run all cases, or reuse a directory of JSON reports from audit_fleet.cjs.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const cases=[];
function add(model,cars,delays,gains){
  for(const n of cars)for(const delay of delays)for(const gain of gains){
    cases.push({model,cars:n,delay,gain});
  }
}
add('dual',[80,160,240,320],[40],[66]);
add('merge',[80,160,240,320],[20,40,60],[66,80]);
add('city',[550,1600,2000,2400],[40],[66,80]);
add('city',[650,800,1000,1200],[40],[80]);
const reports=cases.map(({model,cars,delay,gain})=>{
  const key=model==='city'?[model,cars,gain]:[model,cars,delay,gain];
  const source=process.argv[2]?fs.readFileSync(path.join(process.argv[2],key.join('-')+'.json'),'utf8'):
    execFileSync(process.execPath,[path.join(__dirname,'audit_fleet.cjs'),'--model',model,
      '--cars',String(cars),'--gain',String(gain),'--delay',String(delay)],{encoding:'utf8'});
  const a=JSON.parse(source),s=a.sensitivity,c=a.config;
  if(c.model!==model||c.cars!==cars||c.delay!==delay||c.gain!==gain||c.seconds!==1800)throw Error(key.join('-'));
  const bands=a.broadband.corridors;
  return {model,cars,delay,gain,departure:c.departure,completed:a.completedLast20,
    constant:a.migration.constant,final:a.migration.final,bands:bands.filter(v=>v.pass).length+'/'+bands.length,
    ...a.events,pass:a.pass,windows:s.windows,gap:s.plateau,overlap:s.finalOverlap,
    trace:s.trace.filter(([t])=>t>=600)};
});
const file=path.join(__dirname,'../docs/FLEET_EXPERIMENTS.html');
const html=fs.readFileSync(file,'utf8');
fs.writeFileSync(file,html.replace(/^const data=.*;$/m,'const data='+JSON.stringify(reports)+';'));
