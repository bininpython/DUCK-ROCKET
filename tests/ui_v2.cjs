// Teste de interface do Duck Rocket v2: começar do zero, assistente, abas novas e nuvem (Supabase simulado)
const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2] || '/tmp/shots';
require('fs').mkdirSync(out, { recursive: true });
const SUPA = 'https://tejmlldcholzntxacggi.supabase.co';

(async () => {
  const b = await chromium.launch({channel:process.env.CHROME_CHANNEL});
  const pg = await b.newPage({ viewport: { width: 1440, height: 950 } });
  const errs = [];
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_FAILED|400 \(Bad Request\)/.test(m.text())) errs.push('console: ' + m.text()); });
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

  // ---- Supabase simulado (memória) ----
  const db = { profiles:[{id:'11111111-1111-1111-1111-111111111111',editor_level:'basic',tour_completed:false}], projects: [], rocket_versions: [], flight_conditions: [] };
  const user = { id: '11111111-1111-1111-1111-111111111111', email: 'teste@example.com', user_metadata: { display_name: 'Piloto' } };
  const tok = { access_token: 'tok', refresh_token: 'ref', expires_in: 3600, user };
  await pg.route(SUPA + '/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), m = req.method();
    const json = (s, body) => route.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (m === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (u.pathname === '/auth/v1/signup') return json(200, tok);
    if (u.pathname === '/auth/v1/token') { const bd = JSON.parse(req.postData() || '{}'); return bd.password === 'errada' ? json(400, { error_description: 'Invalid login credentials' }) : json(200, tok); }
    if (u.pathname === '/auth/v1/logout') return json(204, {});
    const t = u.pathname.replace('/rest/v1/', '');
    if (!db[t]) return json(404, { message: 'nope' });
    const idf = u.searchParams.get('id'); const id = idf && idf.replace('eq.', '');
    if (m === 'GET') {
      let rows = db[t];
      if (id) rows = rows.filter((r) => r.id === id);
      if (u.searchParams.get('is_public')) rows = rows.filter((r) => r.is_public);
      if (u.searchParams.get('user_id')) rows = rows.filter((r) => r.user_id === user.id);
      return json(200, rows);
    }
    if (m === 'POST') { const row = Object.assign({ id: 'id-' + Math.random().toString(36).slice(2), user_id: user.id, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }, JSON.parse(req.postData())); db[t].push(row); return json(201, [row]); }
    if (m === 'PATCH') { const r = db[t].find((x) => x.id === id); if(t==='projects')db.rocket_versions.push({id:'v1',saved_at:r.updated_at,data:r.data}); Object.assign(r, JSON.parse(req.postData()), { updated_at: new Date().toISOString() }); return json(200, [r]); }
    if (m === 'DELETE') { db[t] = db[t].filter((x) => x.id !== id); return json(204, {}); }
  });

  const file = 'file://' + path.join(__dirname, '..', 'index.html');
  await pg.goto(file); await pg.waitForTimeout(700);
  const shot = async (n, sel, full) => { if (sel) await (await pg.$(sel)).screenshot({ path: `${out}/${n}.png` }); else await pg.screenshot({ path: `${out}/${n}.png`, fullPage: !!full }); };
  console.log('boas-vindas aberto:', await pg.$eval('#dlgNew', (d) => d.open));
  await shot('01_boasvindas');
  await pg.click('[data-tpl="branco"]'); await pg.waitForTimeout(500);
  await shot('02_branco');
  const stepsDone = async () => pg.$$eval('#coach .st.done', (x) => x.length);
  console.log('passos feitos no início:', await stepsDone());
  // passo do motor pela faixa azul
  await pg.click('#coach [data-coach="add"]'); await pg.waitForTimeout(700);
  console.log('depois do motor:', await stepsDone(), await pg.$eval('#coach .now p', (e) => e.textContent));
  await pg.click('#coach [data-coach="add"]'); await pg.waitForTimeout(500); // aletas
  console.log('depois das aletas:', await stepsDone(), await pg.$eval('#coach .now p', (e) => e.textContent));
  const ac = await pg.$('#coach [data-coach]');
  if (ac) { await ac.click(); await pg.waitForTimeout(900); }
  console.log('passo seguinte:', await stepsDone(), await pg.$eval('#coach .now p', (e) => e.textContent));
  const ac2 = await pg.$('#coach [data-coach]');
  if (ac2) { await ac2.click(); await pg.waitForTimeout(900); }
  console.log('depois:', await stepsDone(), await pg.$eval('#coach .now p', (e) => e.textContent));
  // paleta: guia e baia e massa
  for (const k of ['lug', 'avbay', 'mass']) { await pg.click(`#palette [data-add="${k}"]`); await pg.waitForTimeout(350); }
  await pg.click('#props [data-mass]'); await pg.waitForTimeout(300);
  console.log('árvore:', await pg.$$eval('#tree [data-node]', (x) => x.map((n) => n.dataset.node).join(' ')));
  console.log('kpis:', await pg.$eval('#kpis', (e) => e.innerText.replace(/\s+/g, ' ')));
  await pg.click('#tree [data-node="fins-0"]'); await pg.waitForTimeout(300);
  await pg.click('button[data-level=pro]'); await pg.click('#props [data-preset="delta"]'); await pg.waitForTimeout(400);
  // editar campo
  await pg.fill('[data-path="stages.0.fins.span"]', '60'); await pg.waitForTimeout(400);
  await shot('03_projeto', null, true);
  // clique no desenho
  await pg.click('#rocketSvg [data-go="nose"]'); await pg.waitForTimeout(300);
  console.log('seleção pelo desenho:', await pg.$eval('#props h3', (e) => e.textContent));
  // booster
  await pg.click('#palette [data-add="stage"]'); await pg.waitForTimeout(600);
  console.log('estágios:', await pg.$$eval('#tree .node.group', (x) => x.map((n) => n.innerText.split('\n')[0]).join(' | ')));
  await pg.click('#props [data-del="tube-1"]'); await pg.waitForTimeout(500);
  // motor: escolher o melhor
  await pg.click('#tree [data-node="motor-0"]'); await pg.waitForTimeout(200);
  await pg.click('#props [data-coach="best-motor"]'); await pg.waitForTimeout(900);
  console.log('porta-motor:', await pg.$eval('#props', (e) => e.innerText.replace(/\s+/g, ' ').slice(0, 160)));
  await pg.click('#props [data-coach="custom-motor"]'); await pg.waitForTimeout(500);
  await pg.fill('[data-path="motors.' + (await pg.$eval('[data-path$=".D"][data-path^="motors."]', (e) => e.dataset.path.split('.')[1])) + '.D"]', '29'); await pg.waitForTimeout(400);
  console.log('motor personalizado:', await pg.$eval('#props', (e) => (e.innerText.match(/Motor personalizado[^\n]*/) || [''])[0]), '| kpis:', await pg.$eval('#kpis', (e) => e.innerText.replace(/\s+/g, ' ')));
  // abas
  for (const t of ['impressao', 'simulacao', 'ajuda']) {
    await pg.evaluate((h) => { location.hash = '#' + h; }, t); await pg.waitForTimeout(900);
    await shot('10_' + t, null, true);
  }
  // nuvem
  await pg.evaluate(() => { location.hash = '#nuvem'; }); await pg.waitForTimeout(500);
  await shot('20_nuvem_login', null, true);
  await pg.fill('#aEmail', 'teste@example.com'); await pg.fill('#aPass', 'errada'); await pg.click('#authForm button[type=submit]'); await pg.waitForTimeout(400);
  console.log('login errado:', await pg.$eval('#authMsg', (e) => e.textContent));
  await pg.fill('#aPass', 'segredo123'); await pg.click('#authForm button[type=submit]'); await pg.waitForTimeout(700);
  console.log('chip:', await pg.$eval('#userChip', (e) => e.textContent.trim()));
  // A nuvem agora abre diretamente no projeto de foguete. await pg.waitForTimeout(200);
  await pg.evaluate(()=>DR.App.load(DR.Project.templates.simples.make(),null));
  await pg.click('button[data-level=pro]');
  await pg.waitForTimeout(300);
  if(db.profiles[0].editor_level!=='pro')throw Error('Preferência não sincronizada');
  await pg.click('nav [href="#simulacao"]');
  await pg.click('#flightBody details:first-of-type summary');
  pg.once('dialog',d=>d.accept('Teste da conta'));
  await pg.locator('#conditions button').first().click();
  await pg.waitForSelector('#conditions option[value="0"]',{state:'attached'});
  if(db.flight_conditions[0].user_id!==user.id)throw Error('Cenário sem dono');
  await pg.click('nav [href="#nuvem"]');
  await pg.fill('#cDesc', 'Teste do zero'); await pg.check('#cPub');
  await pg.click('#cSave'); await pg.waitForTimeout(700);
  console.log('projetos na nuvem:', db.projects.length, db.projects[0] && db.projects[0].summary);
  await pg.click('#cSave'); await pg.waitForTimeout(600);
  console.log('após salvar de novo (deve continuar 1):', db.projects.length);
  await pg.click('[data-history]');await pg.click('[data-version]');
  await pg.waitForFunction(()=>location.hash==='#projeto' && document.querySelector('#pname').value.includes('versão'));
  console.log('Versão aberta como cópia');
  console.log('na nuvem:', db.projects.map((p) => (p.data.kind || 'foguete') + ':' + p.name).join(', '));
  await pg.evaluate(() => { location.hash = '#nuvem'; }); await pg.waitForTimeout(600);
  await pg.click('#v-nuvem [data-open][data-mine="1"]'); await pg.waitForTimeout(700);
  console.log('abrir o 1º da lista → aba', await pg.evaluate(() => location.hash), 'nome', await pg.$eval('#pname', (e) => e.value));
  await pg.evaluate(() => { location.hash = '#nuvem'; }); await pg.waitForTimeout(500);
  await shot('21_nuvem_logado', null, true);
  // abrir cópia da galeria
  await pg.click('#pubList [data-open]'); await pg.waitForTimeout(800);
  console.log('nome após abrir cópia:', await pg.$eval('#pname', (e) => e.value), 'aba', await pg.evaluate(() => location.hash));
  // desfazer
  await pg.keyboard.press('Control+z'); await pg.waitForTimeout(500);
  console.log('após desfazer:', await pg.$eval('#pname', (e) => e.value));
  // modo escuro
  await pg.emulateMedia({ colorScheme: 'dark' }); await pg.evaluate(() => { location.hash = '#projeto'; }); await pg.waitForTimeout(700);
  await shot('30_escuro');
  // celular
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(500);
  await pg.emulateMedia({ colorScheme: 'light' });
  await shot('31_celular');
  console.log(errs.length ? 'ERROS:\n' + errs.join('\n') : 'sem erros de JS');
  await b.close();
})();

