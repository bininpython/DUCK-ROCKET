// Eletrônica e drone: ligar pino a pino, arrastar módulo, apagar fio, desfazer, baixar STL e código, abrir arquivo
// uso: node tests/ui_elec.cjs [pasta]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const out = process.argv[2] || '/tmp/shots';
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  const errs = [];
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_FAILED|supabase/.test(m.text())) errs.push('console: ' + m.text()); });
  await pg.route(/fonts\.(googleapis|gstatic)\.com|supabase\.co/, (r) => r.abort());
  await pg.goto('file://' + path.resolve(__dirname, '..', 'index.html') + '#eletronica');
  await pg.waitForTimeout(700);
  await pg.evaluate(() => { const d = document.querySelector('#dlgNew'); if (d.open) d.close(); });
  const wires = () => pg.evaluate(() => DR.ElecView.state.c.wires.length);
  const w0 = await wires();
  // novo módulo sem ligação automática: liga à mão
  await pg.click('[data-add="led"]'); await pg.waitForTimeout(200);
  const led = await pg.evaluate(() => DR.ElecView.state.c.parts.slice(-1)[0].id);
  await pg.click('[data-eact="unwire"]'); await pg.waitForTimeout(150);
  const w1 = await wires();
  await pg.click('#eSvg [data-pin="board|D9"] circle'); await pg.waitForTimeout(100);
  const pend = await pg.$eval('#eSide', (e) => e.innerText.slice(0, 40));
  await pg.click(`#eSvg [data-pin="${led}|+"] circle`); await pg.waitForTimeout(150);
  const w2 = await wires();
  console.log('fios:', w0, '→ soltou LED', w1, '→ ligou à mão', w2, '| painel durante a ligação:', JSON.stringify(pend));
  // arrastar o módulo
  const hd = await pg.$(`#eSvg [data-drag="${led}"]`), bb = await hd.boundingBox();
  const p0 = await pg.evaluate((id) => DR.ElecView.state.c.parts.find((p) => p.id === id).y, led);
  await pg.mouse.move(bb.x + 20, bb.y + 8); await pg.mouse.down(); await pg.mouse.move(bb.x + 20, bb.y + 80, { steps: 6 }); await pg.mouse.up();
  await pg.waitForTimeout(150);
  const p1 = await pg.evaluate((id) => DR.ElecView.state.c.parts.find((p) => p.id === id).y, led);
  console.log('arrastou o módulo: y', p0, '→', p1);
  // selecionar o fio novo e apagar com Delete; desfazer
  const wi = (await wires()) - 1;
  await pg.click(`#eList [data-wrow="${wi}"]`); await pg.waitForTimeout(150);
  await pg.keyboard.press('Delete'); await pg.waitForTimeout(150);
  const w3 = await wires();
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(200);
  console.log('apagou com Delete:', w3, '| desfazer:', await wires());
  // código e STL
  await pg.click('[data-emode="codigo"]'); await pg.waitForTimeout(200);
  const code = await pg.$eval('#eCode', (e) => e.textContent);
  console.log('código:', code.split('\n').length, 'linhas, tem pinMode/LED:', /LED|led/.test(code));
  await pg.click('[data-emode="caixa"]'); await pg.waitForTimeout(300);
  let [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-encstl]')]);
  const f1 = path.join(out, dl.suggestedFilename()); await dl.saveAs(f1);
  [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#bSave')]);
  const f2 = path.join(out, dl.suggestedFilename()); await dl.saveAs(f2);
  console.log('STL caixa:', path.basename(f1), fs.statSync(f1).size, 'bytes | arquivo do circuito:', path.basename(f2), JSON.parse(fs.readFileSync(f2, 'utf8')).kind);
  // drone: STL e corrigir
  await pg.evaluate(() => { location.hash = '#drone'; }); await pg.waitForTimeout(400);
  await pg.selectOption('[data-path="d.prop"]', '10'); await pg.waitForTimeout(300);
  const before = await pg.$eval('#dStatus', (e) => e.innerText);
  await pg.click('[data-dact="fix"]'); await pg.waitForTimeout(400);
  console.log('drone 10": antes', before, '| depois de corrigir:', await pg.$eval('#dStatus', (e) => e.innerText), '|', await pg.$eval('#dKpis', (e) => e.innerText.replace(/\s+/g, ' ')));
  await pg.click('[data-combo="0"]'); await pg.waitForTimeout(300);
  [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-dstl]')]);
  const f3 = path.join(out, dl.suggestedFilename()); await dl.saveAs(f3);
  console.log('STL drone:', path.basename(f3), fs.statSync(f3).size, 'bytes');
  // abrir o circuito salvo estando na aba drone: deve ir para Eletrônica
  await pg.setInputFiles('#fOpen', f2); await pg.waitForTimeout(600);
  console.log('abrir circuito → aba', await pg.evaluate(() => location.hash), '| nome', await pg.$eval('#pname', (e) => e.value));
  await pg.screenshot({ path: `${out}/elec_final.png` });
  console.log(errs.length ? errs.join('\n') : 'sem erros de JS');
  await b.close();
})();
