// Teste da área de trabalho CAD: vistas lateral/cotas/3D, edição ao vivo, otimizador
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || '/tmp/shots';
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const run = async (vp, tag) => {
    const pg = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => errs.push(tag + ' pageerror: ' + e.message));
    pg.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_FAILED/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    await pg.route(/fonts\.(googleapis|gstatic)\.com|supabase\.co/, (r) => r.abort());
    await pg.goto('file://' + path.join(__dirname, '..', 'index.html'));
    await pg.click('[data-tpl="duck2"]');
    await pg.waitForTimeout(400);
    await pg.screenshot({ path: `${out}/${tag}_lateral.png` });
    // cotas
    await pg.click('[data-vmode="cad"]'); await pg.waitForTimeout(200);
    await pg.screenshot({ path: `${out}/${tag}_cad.png` });
    // 3D + girar com o mouse
    await pg.click('[data-vmode="3d"]'); await pg.waitForTimeout(200);
    const st0 = await pg.evaluate(() => 1);
    const box = await pg.locator('#cad3d').boundingBox();
    await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await pg.mouse.down(); await pg.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 40, { steps: 8 }); await pg.mouse.up();
    await pg.waitForTimeout(100);
    await pg.screenshot({ path: `${out}/${tag}_3d.png` });
    // seleciona clicando no 3D (centro do foguete = tubo)
    await pg.click('[data-view3="frente"]'); await pg.waitForTimeout(80);
    await pg.mouse.click(box.x + box.width / 2, box.y + box.height * 0.42);
    await pg.waitForTimeout(150);
    const selTitle = await pg.locator('#props h3').first().textContent().catch(() => '?');
    // edição ao vivo: muda envergadura das aletas e confere que a vista mudou antes do debounce
    await pg.evaluate(() => { const t = [...document.querySelectorAll('#tree [data-node]')].find((n) => /^fins-/.test(n.dataset.node)); t && t.click(); });
    await pg.waitForTimeout(150);
    const before = await pg.evaluate(() => document.querySelector('#cad3d').toDataURL().length);
    const span = pg.locator('#props [data-path$="fins.span"]').first();
    await span.fill('90');
    await span.dispatchEvent('input');
    await pg.waitForTimeout(60);
    const after = await pg.evaluate(() => document.querySelector('#cad3d').toDataURL().length);
    await pg.screenshot({ path: `${out}/${tag}_3d_edit.png` });
    // otimizador
    await pg.click('[data-goal="altura"]');
    await pg.click('#optRun');
    await pg.waitForSelector('#optOut .om-row', { timeout: 60000 });
    const planRows = await pg.locator('.optplan tbody tr').count();
    await pg.locator('#optCard').screenshot({ path: `${out}/${tag}_opt.png` });
    const ap0 = await pg.evaluate(() => document.querySelector('#kpis').innerText.replace(/\s+/g, ' '));
    if (planRows) { await pg.click('[data-oapply="all"]'); await pg.waitForTimeout(400); }
    const ap1 = await pg.evaluate(() => document.querySelector('#kpis').innerText.replace(/\s+/g, ' '));
    await pg.screenshot({ path: `${out}/${tag}_after_opt.png` });
    console.log(tag, '| selecionado no 3D:', selTitle, '| 3D mudou ao vivo:', before !== after, '| linhas do plano:', planRows, '\n  antes:', ap0, '\n  depois:', ap1);
    await pg.close();
  };
  await run({ width: 1440, height: 950 }, 'desk');
  await run({ width: 1100, height: 900 }, 'mid');
  await run({ width: 390, height: 844 }, 'mob');
  console.log(errs.length ? errs.join('\n') : 'sem erros de JS');
  await b.close();
})();
