'use strict';
const fs=require('node:fs');
const root=__dirname+'/../交通元胞自动机_同学分享版/';
const read=file=>fs.readFileSync(file,'utf8');
const city=root+'源码/07_世界在为我让步/';
const micro=root+'源码/08_微观自组织/';
const sources=[city+'flow.js',micro+'feedback.js',micro+'micro.js',micro+'fleet.js',__dirname+'/two_roads.cjs',__dirname+'/yield_trip.cjs'];
// Bundle the same CommonJS modules used by the tests. The injected two-road
// topology replaces the city graph for every world in this experiment.
const js=sources.map(file=>{
  const name=file.split('/').at(-1);
  return `modules['${name}']=(()=>{const module={};\n${read(file)}\nreturn module.exports})();`;
}).join('\n');
const {target}=require('./yield_trip.cjs');
const plans=[1040,1045].map(t=>target(t));
const html=read(__dirname+'/yield_trip.html').replace('/* modules */',()=>js).replace('/* plans */',JSON.stringify(plans));
const file=root+'09_让路窗口.html';
if(process.argv.includes('--check')){
  if(read(file)!==html)throw Error('请刷新让路窗口');
}else fs.writeFileSync(file,html);
