// Precompute both speed traces so the offline presentation opens immediately.
const fs=require('node:fs');
const dir=__dirname+'/../交通元胞自动机_同学分享版/源码/07_世界在为我让步/';
const city=require(dir+'model.js'),commute=require(dir+'commute.js');
const preset={from:97,to:385,start:480,gain:66,seed:9922};
const demo=[{from:170,to:97,t:-15}];
const path=city.route(preset.from,preset.to);
const traces=[[],demo].map(orders=>{
  const trip=commute.resolve(path,city.evaluate(preset,orders));
  return trip.segments.map(s=>s.v/3.6);
});
const js='const recordedTrip='+JSON.stringify({preset,demo,traces})+';\n';
if(process.argv.includes('--check')){
  if(fs.readFileSync(dir+'preset.js','utf8')!==js)throw Error('请刷新城市预设');
}else fs.writeFileSync(dir+'preset.js',js);
