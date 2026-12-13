// Abre o index.html no Chromium, percorre as abas, coleta erros e tira capturas
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || '/tmp/shots';
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1 });
  const errs = [];
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_FAILED/.test(m.text())) errs.push('console: ' + m.text()); });
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await pg.waitForTimeout(800);
  await pg.click('[data-tpl="duck2"]');   // tela de boas-vindas: abre o modelo de 2 estágios
  await pg.waitForTimeout(500);
  for (const t of ['projeto', 'motor', 'simulacao', 'impressao', 'ajuda']) {
    await pg.evaluate((h) => { location.hash = h; }, '#' + t);
    await pg.waitForTimeout(t === 'simulacao' ? 1200 : 700);
    await pg.screenshot({ path: `${out}/${t}.png`, fullPage: true });
  }
  // interações: mudar envergadura, adicionar estágio, ver por dentro
  await pg.evaluate(() => { location.hash = '#projeto'; });
  await pg.waitForTimeout(400);
  await pg.check('#cut');
  await pg.click('#tree [data-node="fins-0"]');
  await pg.fill('[data-path="stages.0.fins.span"]', '65');
  await pg.waitForTimeout(600);
  await pg.screenshot({ path: `${out}/projeto_corte.png` });
  const kpi = await pg.$eval('#kpis', (e) => e.innerText.replace(/\n/g, ' | '));
  console.log('KPIs:', kpi);
  console.log(errs.length ? errs.join('\n') : 'Sem erros no console');
  await b.close();
})();
