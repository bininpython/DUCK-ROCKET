/* Duck Rocket — aplicação: estado, histórico, cálculo e eventos */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, P = DR.Project, V = DR.Views, G = DR.Geo, Bd = DR.Builder, Cl = DR.Cloud;
  const KEY = 'duckrocket.projeto.v1', KKEY = 'duckrocket.motor.v1', LKEY = 'duckrocket.nuvem.v1';
  const TABS = ['projeto', 'motor', 'simulacao', 'aerodinamica', 'calculadoras', 'impressao', 'nuvem', 'ajuda'];

  const S = {
    proj: null, M: null, sim: null, checks: [], kd: null, kres: null,
    selMotor: null, selPart: null, picks: ['y', 'v'], zoomAscent: true,
    hist: [], fut: [], tab: 'projeto', vmode: 'lateral', dirty: {}, sel: null, addStage: 0, coachStep: null, rank: null, cloud: null, calc: null
  };
  const ctx = {};

  /* ---------- histórico ---------- */
  let lastSnap = '';
  const snapshot = () => JSON.stringify(S.proj);
  const pushHist = B.debounce(() => {
    const s = snapshot();
    if (s === lastSnap) return;
    if (lastSnap) S.hist.push(lastSnap);
    if (S.hist.length > 120) S.hist.shift();
    lastSnap = s; S.fut = [];
    B.store.set(KEY, S.proj);
    updUndo();
  }, 450);
  const updUndo = () => { B.$('#bUndo').disabled = !S.hist.length; B.$('#bRedo').disabled = !S.fut.length; };
  const undo = () => { if (!S.hist.length) return; S.fut.push(snapshot()); const s = S.hist.pop(); lastSnap = s; S.proj = P.normalize(JSON.parse(s)); afterLoad(); };
  const redo = () => { if (!S.fut.length) return; S.hist.push(snapshot()); const s = S.fut.pop(); lastSnap = s; S.proj = P.normalize(JSON.parse(s)); afterLoad(); };

  /* ---------- cálculo ---------- */
  const compute = () => {
    try {
      S.M = DR.Aero.build(S.proj);
      S.sim = DR.Sim.run(S.proj, { model: S.M });
      S.checks = DR.Checks.all(S.M, S.sim);
      S.err = null;
    } catch (e) {
      console.error(e);
      S.err = e;
      B.toast('Valor fora do esperado: confira o último campo alterado.');
    }
  };
  const renderAll = () => {
    if (!S.M) return;
    B.$('#pname').value = S.proj.name || '';
    if (S.tab === 'projeto') { drawVP(); V.project(S); Bd.render(S); }
    if (S.tab === 'aerodinamica') aeroLater();
    if (S.tab === 'nuvem') Cl.View.render();
    if (S.tab === 'simulacao') { V.sim(S, ctx); scheduleWind(); }
    if (S.tab === 'impressao') { V.print(S); showPart(); }
    if (S.tab === 'motor') { V.motorList(S); V.motorSel(S); }
    S.dirty = {};
  };
  const recalc = B.debounce(() => { compute(); renderAll(); }, 120);

  /* ---------- vista do projeto: lateral / cotas / 3D ---------- */
  const drawVP = () => {
    if (!S.M) return;
    if (S.vmode === 'cad') ctx.cad.set(S.M, S.sel);
    else if (S.vmode === '3d') ctx.c3.set(DR.Asm.build(S.M, { xray: B.$('#xray').checked }), S.sel);
    else ctx.draw.set(S.M, B.$('#cut').checked, S.sel);
  };
  const setVMode = (m) => {
    S.vmode = ['lateral', 'cad', '3d'].includes(m) ? m : 'lateral';
    B.store.set('duckrocket.vista.v1', S.vmode);
    const vp = B.$('#vp');
    vp.dataset.mode = S.vmode;
    vp.querySelectorAll('[data-vmode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.vmode === S.vmode)));
    vp.querySelectorAll('.vpv').forEach((el) => el.toggleAttribute('hidden', el.dataset.v !== S.vmode));
    B.$('#vpLegend').innerHTML = S.vmode === '3d' ? 'Arraste: girar · roda ou pinça: zoom · Shift ou botão direito: mover · clique: editar peça'
      : S.vmode === 'cad' ? 'Medidas em mm a partir da ponta da coifa · clique numa peça para editar'
        : '<span><i class="dot" style="background:var(--cg)"></i>CG</span><span><i class="dot" style="background:var(--cp)"></i>CP</span><span>Clique numa peça para editar</span>';
    drawVP();
  };
  /* redesenho imediato enquanto digita (geometria e CG/CP); a simulação vem logo depois */
  let liveRaf = 0;
  const live = () => {
    if (liveRaf || S.tab !== 'projeto') return;
    liveRaf = requestAnimationFrame(() => {
      liveRaf = 0;
      try { S.M = DR.Aero.build(P.normalize(S.proj)); drawVP(); } catch (e) { /* a recalculação completa avisa */ }
    });
  };
  const svgDownload = () => {
    const svg = B.$('#cadSvg'), cs = getComputedStyle(svg);
    let src = svg.outerHTML.replace(/ hidden=""/, '').replace(/var\(--([\w-]+)(?:,\s*([^)]+))?\)/g, (m0, n, fb) => (cs.getPropertyValue('--' + n).trim() || (fb || '#fff').trim()));
    const vb = svg.getAttribute('viewBox').split(' ');
    src = src.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" style="background:#000" `).replace('>', `><rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#000"/>`);
    B.download(`${B.slug(S.proj.name)}_desenho.svg`, src, 'image/svg+xml');
  };
  const scheduleWind = B.debounce(() => { if (S.tab === 'simulacao') V.windCompare(S); }, 400);
  const aeroLater = B.debounce(() => { if (S.tab === 'aerodinamica' && S.M) DR.AeroView.render(S, ctx); }, 60);

  /* muda o projeto por uma ação (adicionar peça, ajuste automático…) e redesenha tudo */
  const commit = (selKey, keepRank) => {
    if (selKey) S.sel = selKey;
    if (!keepRank) S.rank = null;
    S.proj = P.normalize(S.proj);
    pushHist(); compute(); renderAll(); Bd.props(S);
  };

  const afterLoad = () => {
    S.proj = P.normalize(S.proj);
    S.calc = null; S.rank = null; S.coachStep = null;
    DR.OptView.reset();
    V.launchForm(S); V.printForm(S);
    compute(); renderAll(); Bd.props(S); updUndo();
    B.store.set(KEY, S.proj);
  };

  /* ---------- edição de campos ---------- */
  const readVal = (el) => {
    const k = el.dataset.kind;
    if (k === 'bool') return el.checked;
    if (k === 'num' || k === 'pct') {
      const v = parseFloat(String(el.value).replace(',', '.'));
      if (!isFinite(v)) return undefined;
      const mn = el.min !== '' ? parseFloat(el.min) : -Infinity, mx = el.max !== '' ? parseFloat(el.max) : Infinity;
      const c = U.clamp(v, mn, mx);
      return k === 'pct' ? c / 100 : c;
    }
    return el.value;
  };
  const onField = (e) => {
    const el = e.target.closest('[data-path]');
    if (!el) return;
    const path = el.dataset.path;
    const v = readVal(el);
    if (v === undefined) return;
    if (path.startsWith('kd.')) {
      B.setPath(S, path, v);
      B.store.set(KKEY, S.kd);
      knsuRecalc();
      return;
    }
    B.setPath(S.proj, path, path.endsWith('.n') ? Math.round(v) : v);
    if (path === 'print.printer' && v !== 'custom') Object.assign(S.proj.print, { w: P.PRINTERS[v].w, d: P.PRINTERS[v].d, h: P.PRINTERS[v].h });
    if (e.type === 'change' && path === 'print.printer') V.printForm(S);
    if (e.type === 'change' && el.dataset.struct && el.closest('#props')) setTimeout(() => Bd.props(S), 160);
    pushHist(); live(); recalc();
  };
  const knsuRecalc = B.debounce(() => V.knsuResult(S), 120);

  /* clique no desenho → seleciona a peça */
  const pick = (target) => {
    const k = String(target).replace(/^stage-/, 'tube-');
    if (DR.Coach.nodes(S.proj).some((n) => n.key === k)) Bd.select(S, k);
    B.$('#props').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  };

  /* ---------- motores ---------- */
  const onMotorClick = (e) => {
    const c = e.target.closest('[data-motor]');
    if (c) { S.selMotor = c.dataset.motor; V.motorList(S); V.motorSel(S); return; }
    const a = e.target.closest('[data-mact]');
    if (!a) return;
    const p = S.proj, m = p.motors.find((q) => q.id === S.selMotor);
    if (!m) return;
    const act = a.dataset.mact;
    if (act === 'use') { const i = +B.$('#useStage').value; p.stages[i].motorId = m.id; B.toast(`${m.name} no ${p.stages[i].name}`); S.sel = `motor-${i}`; }
    if (act === 'cloud') { if (!Cl.user()) { B.toast('Entre na aba Nuvem para guardar motores.'); return; } Cl.saveMotor(m, false).then(() => { B.toast('Motor guardado na nuvem.'); Cl.reset(); }).catch((er) => B.toast(er.message)); return; }
    if (act === 'eng') B.download(B.slug(m.name) + '.eng', DR.Motors.toEng(m), 'text/plain');
    if (act === 'dup') { const c2 = JSON.parse(JSON.stringify(m)); c2.id = 'm-' + U.uid(); c2.name = m.name + '-copia'; p.motors.push(c2); S.selMotor = c2.id; }
    if (act === 'del') { p.motors = p.motors.filter((q) => q.id !== m.id); S.selMotor = p.motors[0]?.id; }
    if (act === 'edit' && m.design) { S.kd = Object.assign(DR.KNSU.defaults(), m.design, { motorId: m.id }); V.knsuForm(S); V.knsuResult(S); B.$('#kForm').scrollIntoView({ block: 'start' }); }
    pushHist(); compute(); renderAll();
  };
  const onKnsuClick = (e) => {
    if (e.target.id === 'kSave') {
      const r = S.kres; if (!r || !r.ok) return;
      const p = S.proj;
      const ex = S.kd.motorId && p.motors.find((q) => q.id === S.kd.motorId && q.source === 'projetado');
      const m = DR.KNSU.toMotor(S.kd, r, ex ? ex.id : undefined);
      if (ex) Object.assign(ex, m); else { p.motors.push(m); S.kd.motorId = m.id; }
      S.selMotor = m.id;
      B.toast(ex ? `Motor ${m.name} atualizado` : `Motor ${m.name} salvo na biblioteca`);
      pushHist(); compute(); renderAll();
    }
    if (e.target.id === 'kEng') {
      const r = S.kres; if (!r || !r.ok) return;
      const m = DR.KNSU.toMotor(S.kd, r);
      B.download(B.slug(m.name) + '.eng', DR.Motors.toEng(m), 'text/plain');
    }
  };
  const importEng = async (files) => {
    let n = 0;
    for (const f of files) {
      try {
        const txt = await B.readFile(f);
        for (const m of DR.Motors.parseEng(txt)) { m.id = 'm-' + U.uid(); S.proj.motors.push(m); S.selMotor = m.id; n++; }
      } catch (e) { /* ignora */ }
    }
    B.toast(n ? `${n} motor(es) importado(s)` : 'Nenhum motor válido no arquivo');
    pushHist(); compute(); renderAll();
  };

  /* ---------- impressão / STL ---------- */
  const meshCache = new Map();
  const partById = (id) => S.M.parts.find((q) => q.id === id);
  const showPart = () => {
    if (!S.M) return;
    if (!partById(S.selPart)) S.selPart = S.M.parts.find((q) => q.main)?.id || S.M.parts[0]?.id;
    const pt = partById(S.selPart);
    if (!pt) return;
    const key = JSON.stringify([pt.polys, pt.extras.map((x) => [x.type, x.ang, x.f, x.u0, x.len]), pt.flip]);
    let tris = meshCache.get(key);
    if (!tris) { tris = G.partMesh(pt, { res: 0.35, seg: 48 }); meshCache.clear(); meshCache.set(key, tris); }
    const e = G.partEnvelope(pt);
    ctx.v3d.show(tris, { plate: { w: S.proj.print.w, d: S.proj.print.d }, color: pt.color, label: `${pt.name} · ${U.fmt(e.h, 0)} mm de altura · arraste para girar` });
  };
  const stlOf = (pt) => G.toSTL(G.partMesh(pt, { res: 0.1, seg: 144 }), pt.id);
  const fileName = (pt) => `${B.slug(S.proj.name)}_${B.slug(pt.name)}.stl`;
  const onPrintClick = (e) => {
    const b = e.target.closest('[data-stl]');
    if (b) {
      const pt = partById(b.dataset.stl);
      B.toast('Gerando STL…');
      setTimeout(() => B.download(fileName(pt), stlOf(pt), 'model/stl'), 30);
      return;
    }
    const r = e.target.closest('tr[data-part]');
    if (r) { S.selPart = r.dataset.part; B.$$('#partsTable tr[data-part]').forEach((t) => t.classList.toggle('sel', t.dataset.part === S.selPart)); showPart(); }
  };
  const zipAll = () => {
    B.toast('Gerando todas as peças…', 6000);
    setTimeout(() => {
      const files = S.M.parts.map((pt) => ({ name: fileName(pt), data: stlOf(pt) }));
      files.push({ name: B.slug(S.proj.name) + '.duck.json', data: JSON.stringify(S.proj, null, 1) });
      S.proj.motors.filter((m) => S.proj.stages.some((s) => s.motorId === m.id)).forEach((m) => files.push({ name: 'motores/' + B.slug(m.name) + '.eng', data: DR.Motors.toEng(m) }));
      files.push({ name: 'LEIA-ME.txt', data: readme() });
      B.download(B.slug(S.proj.name) + '_pecas.zip', B.zip(files));
    }, 40);
  };
  const readme = () => {
    const st = V.partStats(S);
    return ['Duck Rocket — ' + S.proj.name, '', 'Peças (imprimir sem suporte, 4 paredes, 25% giroide, camada 0,2 mm):',
      ...st.map((q) => `- ${q.pt.name} x${q.pt.qty}: ${U.fmt(q.e.w, 0)} x ${U.fmt(q.e.d, 0)} x ${U.fmt(q.e.h, 0)} mm, ${U.fmt(q.m, 0)} g. ${q.pt.note || ''}`),
      '', 'Os arquivos .eng da pasta motores funcionam no OpenRocket (copie para a pasta ThrustCurves).',
      'O arquivo .duck.json abre de novo no Duck Rocket (botão Abrir).'].join('\r\n');
  };

  /* ---------- abas ---------- */
  const route = () => {
    const h = (location.hash || '').replace('#', '');
    S.tab = TABS.includes(h) ? h : 'projeto';
    TABS.forEach((t) => {
      B.$('#v-' + t).classList.toggle('on', t === S.tab);
      const a = B.$(`nav.tabs a[href="#${t}"]`);
      if (t === S.tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (S.tab === 'motor') { V.knsuForm(S); V.knsuResult(S); }
    if (S.tab === 'calculadoras') DR.CalcView.render(S);
    if (S.tab === 'projeto') Bd.props(S);
    renderAll();
  };

  /* ---------- arquivos de projeto ---------- */
  const saveFile = () => B.download(B.slug(S.proj.name) + '.duck.json', JSON.stringify(S.proj, null, 1), 'application/json');
  const openFile = async (f) => {
    try {
      const raw = JSON.parse(await B.readFile(f));
      S.hist.push(snapshot()); S.proj = raw; S.cloud = null; persistLink(); afterLoad(); lastSnap = snapshot();
      B.toast('Projeto aberto: ' + (S.proj.name || f.name));
    } catch (e) { B.toast('Não consegui ler este arquivo (.duck.json esperado).'); }
  };

  /* ---------- início ---------- */
  const persistLink = () => B.store.set(LKEY, S.cloud);
  /* carrega um projeto (da nuvem, de um modelo…) mantendo o atual no histórico */
  const load = (data, cloudMeta, newName) => {
    S.hist.push(snapshot());
    S.proj = P.normalize(U.clone(data));
    if (newName) S.proj.name = newName;
    S.cloud = cloudMeta || null; persistLink();
    S.sel = null; afterLoad(); lastSnap = snapshot();
  };

  const showWelcome = () => { const dlg = B.$('#dlgNew'); if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', ''); };

  /* ---------- início ---------- */
  const init = async () => {
    DR.applyLogo();
    const saved = B.store.get(KEY);
    S.proj = saved || P.templates.branco.make();
    S.cloud = B.store.get(LKEY) || null;
    S.kd = Object.assign(DR.KNSU.defaults(), B.store.get(KKEY) || {});
    S.proj = P.normalize(S.proj);
    lastSnap = snapshot();
    ctx.draw = DR.Draw(B.$('#rocketSvg'));
    ctx.draw.onPick(pick);
    ctx.cad = DR.CadDraw(B.$('#cadSvg'));
    ctx.cad.onPick(pick);
    ctx.c3 = DR.Cad3D(B.$('#cad3d'));
    ctx.c3.onPick(pick);
    S.vmode = B.store.get('duckrocket.vista.v1') || 'lateral';
    ctx.simChart = DR.Chart(B.$('#simChart'), B.$('#simTip'));
    ctx.traj = DR.Chart(B.$('#trajSvg'), null);
    ctx.v3d = DR.Viewer3D(B.$('#cv3d'), B.$('#ov3d'));
    ctx.cdChart = DR.Chart(B.$('#cdChart'), B.$('#cdTip'));
    ctx.cgcpChart = DR.Chart(B.$('#cgcpChart'), B.$('#cgcpTip'));
    ctx.stabChart = DR.Chart(B.$('#stabChart'), B.$('#stabTip'));

    V.launchForm(S); V.printForm(S);
    for (const sel of ['#props', '#launchForm', '#printForm', '#kForm']) {
      B.$(sel).addEventListener('input', onField);
      B.$(sel).addEventListener('change', onField);
    }
    Bd.bind(S, { commit, redraw: drawVP });
    DR.AeroView.bind(S, ctx, () => DR.AeroView.render(S, ctx));
    DR.CalcView.bind(S);
    Cl.View.bind({ S, load, persistLink, addMotor: (m) => { const c = DR.Motors.normalize(U.clone(m)); c.id = 'm-' + U.uid(); S.proj.motors.push(c); commit(); B.toast(`Motor ${c.name} adicionado ao projeto.`); } });
    Cl.onChange = (sess) => {
      const ch = B.$('#userChip');
      ch.classList.toggle('on', !!sess);
      ch.querySelector('span').textContent = sess ? Cl.name() : 'Entrar';
      ch.title = sess ? 'Conectado à nuvem' : 'Entrar para salvar na nuvem';
    };
    B.$('#bCloudSave').addEventListener('click', () => Cl.saveCurrent(false));
    B.$('#v-motor').addEventListener('click', onMotorClick);
    B.$('#kRes').addEventListener('click', onKnsuClick);
    B.$('#v-impressao').addEventListener('click', onPrintClick);
    B.$('#zipAll').addEventListener('click', zipAll);
    B.$('#cut').addEventListener('change', drawVP);
    B.$('#xray').addEventListener('change', drawVP);
    B.$('#vp').addEventListener('click', (e) => {
      const m = e.target.closest('[data-vmode]'); if (m) { setVMode(m.dataset.vmode); return; }
      const v = e.target.closest('[data-view3]'); if (v) { ctx.c3.view(v.dataset.view3); return; }
      if (e.target.closest('#spin3')) { const on = ctx.c3.spin(); B.$('#spin3').setAttribute('aria-pressed', String(on)); return; }
      if (e.target.closest('#fit3')) { ctx.c3.fit(); return; }
      if (e.target.closest('#cadSvgDl')) svgDownload();
    });
    const hdr = () => document.documentElement.style.setProperty('--hdr', `${getComputedStyle(B.$('header')).position === 'sticky' ? B.$('header').offsetHeight : 0}px`);
    hdr(); window.addEventListener('resize', hdr);
    DR.OptView.bind(S, { commit });
    B.$('#picks').addEventListener('click', (e) => {
      if (e.target.closest('[data-zoom]')) { S.zoomAscent = !S.zoomAscent; V.sim(S, ctx); return; }
      const b = e.target.closest('[data-pick]'); if (!b) return;
      const k = b.dataset.pick;
      S.picks = S.picks.includes(k) ? S.picks.filter((x) => x !== k) : S.picks.concat(k);
      if (!S.picks.length) S.picks = [k];
      V.sim(S, ctx);
    });
    B.$('#play').addEventListener('click', animate);
    B.$('#pname').addEventListener('input', (e) => { S.proj.name = e.target.value; pushHist(); });
    B.$('#bSave').addEventListener('click', saveFile);
    B.$('#bOpen').addEventListener('click', () => B.$('#fOpen').click());
    B.$('#fOpen').addEventListener('change', (e) => { if (e.target.files[0]) openFile(e.target.files[0]); e.target.value = ''; });
    B.$('#mImport').addEventListener('click', () => B.$('#fEng').click());
    B.$('#fEng').addEventListener('change', (e) => { importEng(Array.from(e.target.files)); e.target.value = ''; });
    B.$('#bUndo').addEventListener('click', undo);
    B.$('#bRedo').addEventListener('click', redo);
    document.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.target.matches('input[type=text],input:not([type]),input[type=search],input[type=email]')) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    });
    // boas-vindas / novo projeto
    const dlg = B.$('#dlgNew');
    const icon = { branco: 'wand', simples: 'tube', duck2: 'stage' };
    B.$('#tplList').innerHTML = P.templateOrder.map((k) => { const t = P.templates[k]; return `<button class="opt ${k === 'branco' ? 'main' : ''}" data-tpl="${k}"><span style="color:var(--accent)">${DR.Icons[icon[k]] ? DR.Icons[icon[k]].replace('<svg ', '<svg width="26" height="26" ') : ''}</span><b>${B.esc(t.title)}</b><span>${B.esc(t.desc)}</span></button>`; }).join('') +
      `<button class="opt" data-tpl="@open"><span style="color:var(--accent)">${DR.Icons.avbay.replace('<svg ', '<svg width="26" height="26" ')}</span><b>Abrir arquivo</b><span>Um projeto .duck.json salvo no computador.</span></button>
       <button class="opt" data-tpl="@cloud"><span style="color:var(--accent)">${DR.Icons.chute.replace('<svg ', '<svg width="26" height="26" ')}</span><b>Nuvem e galeria</b><span>Seus projetos salvos e os da comunidade.</span></button>`;
    B.$('#bNew').addEventListener('click', showWelcome);
    B.$('#dlgClose').addEventListener('click', () => dlg.close());
    B.$('#tplList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tpl]'); if (!b) return;
      const k = b.dataset.tpl;
      dlg.close();
      if (k === '@open') { B.$('#fOpen').click(); return; }
      if (k === '@cloud') { location.hash = '#nuvem'; return; }
      load(P.templates[k].make(), null);
      location.hash = '#projeto';
      if (k === 'branco') B.toast('Siga a barra de passos no topo: ela mostra o próximo passo.', 4500);
    });
    window.addEventListener('hashchange', route);
    const back = await Cl.init();
    compute();
    setVMode(S.vmode);
    route();
    Bd.props(S);
    updUndo();
    if (!saved && !back && !/^#(nuvem|ajuda)$/.test(location.hash)) showWelcome();
  };

  /* animação da trajetória */
  let animRaf = 0;
  const animate = () => {
    const r = S.sim; if (!r || !r.ok) return;
    const svg = B.$('#trajSvg'), dot = svg.querySelector('#rk'), m = svg._map;
    if (!dot || !m) return;
    cancelAnimationFrame(animRaf);
    const s = r.series, T = s.t[s.t.length - 1];
    const speed = T / 12;            // o voo todo em ~12 s
    const t0 = performance.now();
    dot.style.display = '';
    const step = (now) => {
      const t = (now - t0) / 1000 * speed;
      let i = s.t.findIndex((x) => x >= t); if (i < 0) i = s.t.length - 1;
      dot.setAttribute('cx', m.X(s.x[i])); dot.setAttribute('cy', m.Y(s.y[i]));
      B.$('#play').textContent = `${U.fmt(s.t[i], 1)} s · ${U.fmt(s.y[i], 0)} m`;
      if (t < T) animRaf = requestAnimationFrame(step); else B.$('#play').textContent = '▶ Animar voo';
    };
    animRaf = requestAnimationFrame(step);
  };

  DR.App = { S, init, compute, commit, load };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }
})(globalThis.DR = globalThis.DR || {});
