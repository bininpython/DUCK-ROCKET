// Abre o index.html no Chromium, percorre as abas, coleta erros e tira capturas
// uso: node tests/ui_smoke.cjs [pasta-das-capturas] [largura]
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || '/tmp/shots';
const W = +(process.argv[3] || 1360);
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: W, height: W < 800 ? 820 : 900 }, deviceScaleFactor: 1 });
  const errs = [];
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_FAILED|supabase/.test(m.text())) errs.push('console: ' + m.text()); });
  await pg.route(/fonts\.(googleapis|gstatic)\.com|supabase\.co/, (r) => r.abort());
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await pg.waitForTimeout(800);
  await pg.click('[data-tpl="duck2"]');
  await pg.waitForTimeout(500);
  const shot = (n, full = true) => pg.screenshot({ path: `${out}/${W}_${n}.png`, fullPage: full });
  for (const t of ['projeto', 'impressao', 'eletronica', 'drone', 'nuvem', 'ajuda']) {
    await pg.evaluate((h) => { location.hash = h; }, '#' + t);
    await pg.waitForTimeout(700);
    await shot(t);
  }
  // foguete
  await pg.evaluate(() => { location.hash = '#projeto'; });
  await pg.waitForTimeout(300);
  console.log('KPIs foguete:', await pg.$eval('#kpis', (e) => e.innerText.replace(/\n/g, ' | ')));
  for (const m of ['cad', '3d']) { await pg.click(`[data-vmode="${m}"]`); await pg.waitForTimeout(300); await shot('projeto_' + m, false); }
  // eletrônica: placas, modos
  await pg.evaluate(() => { location.hash = '#eletronica'; });
  await pg.waitForTimeout(300);
  for (const bd of ['esp32', 'pico', 'pi4', 'uno']) { await pg.click(`[data-board="${bd}"]`); await pg.waitForTimeout(200); }
  await pg.click('[data-add="gps"]'); await pg.waitForTimeout(200);
  await pg.click('[data-add="oled"]'); await pg.waitForTimeout(200);
  console.log('KPIs eletrônica:', await pg.$eval('#eKpis', (e) => e.innerText.replace(/\n/g, ' | ')));
  await shot('eletronica_circ', false);
  for (const m of ['placa', 'caixa', 'codigo']) { await pg.click(`[data-emode="${m}"]`); await pg.waitForTimeout(400); await shot('eletronica_' + m, false); }
  await pg.click('[data-emode="caixa"]'); await pg.click('[data-enctype="treno"]'); await pg.waitForTimeout(400); await shot('eletronica_treno', false);
  await pg.click('[data-emode="circ"]');
  // drone
  await pg.evaluate(() => { location.hash = '#drone'; });
  await pg.waitForTimeout(300);
  console.log('KPIs drone:', await pg.$eval('#dKpis', (e) => e.innerText.replace(/\n/g, ' | ')));
  for (const m of ['cotas', '3d', 'ligacoes']) { await pg.click(`[data-dmode="${m}"]`); await pg.waitForTimeout(400); await shot('drone_' + m, false); }
  await pg.click('[data-dmode="3d"]');
  console.log(errs.length ? errs.join('\n') : 'sem erros de JS');
  await b.close();
})();
