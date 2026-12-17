'use strict';
const fs = require('node:fs');
const path = require('node:path');
const share = path.join(__dirname, '..', '交通元胞自动机_同学分享版');
for (const name of ['04_双路混沌控制', '05_通勤窗口', '06_混沌任意门', '07_世界在为我让步','08_微观自组织']) {
  const read = file => fs.readFileSync(path.join(share, '源码', name, file), 'utf8');
  const page = read('index.html')
    .replace('<!-- network.json -->', () => read('../07_世界在为我让步/network.json').replaceAll('<', '\\u003c'))
    .replace(/<link rel="stylesheet" href="([^"]+\.css)">/g, (_, file) => '<style>\n' + read(file) + '</style>')
    .replace(/<script src="([^"]+\.js)"><\/script>/g, (_, file) => '<script>\n' + read(file).replaceAll('\r\n', '\n') + '</script>');
  const file = path.join(share, name + '.html');
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(file, 'utf8') !== page) throw Error('请重新运行 node scripts/build_route_control.cjs');
  } else {
    fs.writeFileSync(file, page);
  }
}
