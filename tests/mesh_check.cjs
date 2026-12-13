// gera os STL de um modelo e grava numa pasta para conferir com trimesh
const DR = require('./load.cjs'); const fs = require('fs');
const [tpl, out] = process.argv.slice(2);
const p = DR.Project.templates[tpl || 'duck2'].make(); const mo = DR.Project.motorOf(p);
const { parts } = DR.Geo.parts(p, mo);
fs.mkdirSync(out, { recursive: true });
for (const pt of parts) {
  const t0 = Date.now(); const tris = DR.Geo.partMesh(pt);
  fs.writeFileSync(out + '/' + pt.id + '.stl', DR.Geo.toSTL(tris, pt.id));
  console.log(pt.id.padEnd(16), 'tris', tris.length, 'ms', Date.now() - t0, 'vol', (DR.Geo.signedVolume(tris) / 1000).toFixed(1));
}
