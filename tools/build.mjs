// Gera index.html (arquivo único, sem dependências) a partir de src/
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const core = ['util', 'motors', 'geometry', 'project', 'aero', 'checks', 'calc', 'coach', 'assembly', 'boards', 'circuit', 'solid', 'enclosure', 'drone'].map((f) => `src/core/${f}.js`);
const ui = ['base', 'icons', 'draw', 'cad2d', 'cad3d', 'viewer3d', 'editor', 'builder', 'views', 'circuitview', 'elecview', 'droneview', 'cloud', 'app'].map((f) => `src/ui/${f}.js`);
const read = (f) => readFileSync(join(root, f), 'utf8');

const js0 = [...core, ...ui].map((f) => `/* ===== ${f} ===== */\n${read(f)}`).join('\n');
const js = js0;
if (/<\/script/i.test(js)) throw new Error('O código contém </script>, o que quebraria a página.');
const css = read('src/ui/style.css');
const shell = read('src/ui/shell.html');
const logo = 'data:image/webp;base64,' + readFileSync(join(root, 'assets/logo.webp')).toString('base64');
const out = shell.replace('/*CSS*/', () => css).replace('/*JS*/', () => js).replace('/*LOGO*/', () => logo);
writeFileSync(join(root, 'index.html'), out);
console.log(`index.html gerado: ${(out.length / 1024).toFixed(0)} KB`);
