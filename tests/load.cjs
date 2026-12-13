// carrega os scripts do núcleo no Node (sem navegador)
const fs = require('fs'), path = require('path'), vm = require('vm');
const files = ['util', 'motors', 'knsu', 'geometry', 'aero', 'sim', 'checks', 'project', 'calc', 'coach', 'optimize', 'assembly'];
globalThis.DR = {};
for (const f of files) {
  const p = path.join(__dirname, '..', 'src', 'core', f + '.js');
  if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p });
}
module.exports = globalThis.DR;
