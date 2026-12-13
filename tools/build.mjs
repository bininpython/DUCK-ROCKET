// Gera index.html (arquivo único, sem dependências) a partir de src/
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const core = ['util', 'motors', 'knsu', 'geometry', 'project', 'aero', 'sim', 'checks'].map((f) => `src/core/${f}.js`);
const ui = ['base', 'chart', 'draw', 'viewer3d', 'editor', 'views', 'app'].map((f) => `src/ui/${f}.js`);
const read = (f) => readFileSync(join(root, f), 'utf8');

const js = [...core, ...ui].map((f) => `/* ===== ${f} ===== */\n${read(f)}`).join('\n');
if (/<\/script/i.test(js)) throw new Error('O código contém </script>, o que quebraria a página.');
const css = read('src/ui/style.css');
const shell = read('src/ui/shell.html');
const out = shell.replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
writeFileSync(join(root, 'index.html'), out);
console.log(`index.html gerado: ${(out.length / 1024).toFixed(0)} KB`);
