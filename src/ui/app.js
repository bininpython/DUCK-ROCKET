/* Duck Rocket — aplicação: estado, histórico, cálculo e eventos */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, P = DR.Project, V = DR.Views, G = DR.Geo, Bd = DR.Builder, Cl = DR.Cloud;
  const KEY = 'duckrocket.projeto.v1', LKEY = 'duckrocket.nuvem.v1';
  const TABS = ['projeto', 'impressao', 'eletronica', 'drone', 'nuvem', 'ajuda'];

  const S = {
    proj: null, M: null, sim: null, checks: [], selPart: null,
    hist: [], fut: [], tab: 'projeto', vmode: 'lateral', dirty: {}, sel: null, addStage: 0, coachStep: null, work: 'foguete'
  };
  const ctx = {};
  /* três tipos de trabalho: foguete, circuito e drone. Cada um tem seu link com a nuvem. */
  const TAB_WORK = { projeto: 'foguete', impressao: 'foguete', eletronica: 'circuito', drone: 'drone' };
  const WORK_TAB = { foguete: 'projeto', circuito: 'eletronica', drone: 'drone' };
  let links = { foguete: null, circuito: null, drone: null };
  Object.defineProperty(S, 'cloud', { get: () => links[S.work], set: (v) => { links[S.work] = v; }, enumerable: true });
  const ws = () => (S.tab === 'eletronica' ? DR.ElecView : S.tab === 'drone' ? DR.DroneView : null);
  const wsOf = (k) => (k === 'circuito' ? DR.ElecView : k === 'drone' ? DR.DroneView : null);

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
  const updUndo = () => {
    const w = ws();
    B.$('#bUndo').disabled = w ? !w.canUndo : !S.hist.length; B.$('#bRedo').disabled = w ? !w.canRedo : !S.fut.length;
  };
  const syncName = () => { const w = wsOf(S.work); const el = B.$('#pname'); if (document.activeElement !== el) el.value = (w ? w.name() : S.proj.name) || ''; };
  const undo = () => { const w = ws(); if (w) { w.undo(); syncName(); updUndo(); return; } if (!S.hist.length) return; S.fut.push(snapshot()); const s = S.hist.pop(); lastSnap = s; S.proj = P.normalize(JSON.parse(s)); afterLoad(); };
  const redo = () => { const w = ws(); if (w) { w.redo(); syncName(); updUndo(); return; } if (!S.fut.length) return; S.hist.push(snapshot()); const s = S.fut.pop(); lastSnap = s; S.proj = P.normalize(JSON.parse(s)); afterLoad(); };

  /* ---------- cálculo ---------- */
  const compute = () => {
    try {
      S.M = DR.Aero.build(S.proj);
      S.checks = DR.Checks.all(S.M);
      S.err = null;
    } catch (e) {
      console.error(e);
      S.err = e;
      B.toast('Valor fora do esperado: confira o último campo alterado.');
    }
  };
  const renderAll = () => {
    if (!S.M) return;
    syncName();
    if (S.tab === 'projeto') { drawVP(); V.project(S); Bd.render(S); }
    if (S.tab === 'nuvem') Cl.View.render();
    if (S.tab === 'impressao') { V.print(S); showPart(); }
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
  /* redesenho imediato enquanto digita (geometria e CG/CP) */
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

  /* muda o projeto por uma ação (adicionar peça, ajuste automático…) e redesenha tudo */
  const commit = (selKey) => {
    if (selKey) S.sel = selKey;
    S.proj = P.normalize(S.proj);
    pushHist(); compute(); renderAll(); Bd.props(S);
  };

  const afterLoad = () => {
    S.proj = P.normalize(S.proj);
    S.coachStep = null;
    V.printForm(S);
    compute(); renderAll(); Bd.props(S); updUndo();
    B.store.set(KEY, S.proj);
  };

  /* ---------- edição de campos ---------- */
  const readVal = B.readVal;
  const onField = (e) => {
    const el = e.target.closest('[data-path]');
    if (!el) return;
    const path = el.dataset.path;
    const v = readVal(el);
    if (v === undefined) return;
    B.setPath(S.proj, path, path.endsWith('.n') ? Math.round(v) : v);
    if (path === 'print.printer' && v !== 'custom') Object.assign(S.proj.print, { w: P.PRINTERS[v].w, d: P.PRINTERS[v].d, h: P.PRINTERS[v].h });
    if (e.type === 'change' && path === 'print.printer') V.printForm(S);
    if (e.type === 'change' && el.dataset.struct && el.closest('#props')) setTimeout(() => Bd.props(S), 160);
    pushHist(); live(); recalc();
  };

  /* clique no desenho → seleciona a peça */
  const pick = (target) => {
    const k = String(target).replace(/^stage-/, 'tube-');
    if (DR.Coach.nodes(S.proj).some((n) => n.key === k)) Bd.select(S, k);
    B.$('#props').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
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
      files.push({ name: 'LEIA-ME.txt', data: readme() });
      B.download(B.slug(S.proj.name) + '_pecas.zip', B.zip(files));
    }, 40);
  };
  const readme = () => {
    const st = V.partStats(S);
    return ['Duck Rocket — ' + S.proj.name, '', 'Peças (imprimir sem suporte, 4 paredes, 25% giroide, camada 0,2 mm):',
      ...st.map((q) => `- ${q.pt.name} x${q.pt.qty}: ${U.fmt(q.e.w, 0)} x ${U.fmt(q.e.d, 0)} x ${U.fmt(q.e.h, 0)} mm, ${U.fmt(q.m, 0)} g. ${q.pt.note || ''}`),
      '', 'O arquivo .duck.json abre de novo no Duck Rocket (botão Abrir).'].join('\r\n');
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
    if (TAB_WORK[S.tab]) S.work = TAB_WORK[S.tab];
    document.body.dataset.tab = S.tab;
    syncName(); updUndo();
    if (S.tab === 'projeto') Bd.props(S);
    if (S.tab === 'eletronica') DR.ElecView.show();
    if (S.tab === 'drone') DR.DroneView.show();
    renderAll();
  };

  /* ---------- arquivos de projeto ---------- */
  const saveFile = () => {
    const w = ws();
    if (w) { B.download(B.slug(w.name()) + '.duck.json', JSON.stringify(w.doc(), null, 1), 'application/json'); return; }
    B.download(B.slug(S.proj.name) + '.duck.json', JSON.stringify(S.proj, null, 1), 'application/json');
  };
  const openFile = async (f) => {
    try {
      const raw = JSON.parse(await B.readFile(f));
      if (raw.kind === 'circuito' || raw.kind === 'drone') { load(raw, null); B.toast('Aberto: ' + (wsOf(raw.kind).name() || f.name)); return; }
      S.work = 'foguete';
      S.hist.push(snapshot()); S.proj = raw; S.cloud = null; persistLink(); afterLoad(); lastSnap = snapshot();
      if (S.tab !== 'projeto' && S.tab !== 'impressao') location.hash = '#projeto';
      B.toast('Projeto aberto: ' + (S.proj.name || f.name));
    } catch (e) { B.toast('Não consegui ler este arquivo (.duck.json esperado).'); }
  };

  /* ---------- início ---------- */
  const persistLink = () => B.store.set(LKEY, links);
  /* carrega um projeto (da nuvem, de um modelo…) mantendo o atual no histórico */
  const load = (data, cloudMeta, newName) => {
    const kind = data && (data.kind === 'circuito' || data.kind === 'drone') ? data.kind : 'foguete';
    S.work = kind;
    if (kind !== 'foguete') {
      const w = wsOf(kind);
      w.open(U.clone(data));
      if (newName) w.setName(newName);
      S.cloud = cloudMeta || null; persistLink();
      location.hash = '#' + WORK_TAB[kind];
      syncName(); updUndo();
      return;
    }
    if (S.tab !== 'projeto' && S.tab !== 'impressao') location.hash = '#projeto';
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
    const lk = B.store.get(LKEY);
    if (lk && lk.id) links.foguete = lk; else if (lk) links = Object.assign(links, lk);
    S.proj = P.normalize(S.proj);
    lastSnap = snapshot();
    ctx.draw = DR.Draw(B.$('#rocketSvg'));
    ctx.draw.onPick(pick);
    ctx.cad = DR.CadDraw(B.$('#cadSvg'));
    ctx.cad.onPick(pick);
    ctx.c3 = DR.Cad3D(B.$('#cad3d'));
    ctx.c3.onPick(pick);
    S.vmode = B.store.get('duckrocket.vista.v1') || 'lateral';
    ctx.v3d = DR.Viewer3D(B.$('#cv3d'), B.$('#ov3d'));

    V.printForm(S);
    for (const sel of ['#props', '#printForm']) {
      B.$(sel).addEventListener('input', onField);
      B.$(sel).addEventListener('change', onField);
    }
    Bd.bind(S, { commit, redraw: drawVP });
    const current = () => {
      const w = wsOf(S.work);
      if (!w) return { kind: 'foguete', name: S.proj.name, data: S.proj, summary: Cl.summary(S) };
      const doc = w.doc();
      if (S.work === 'circuito') { const bd = DR.Boards.board(doc.circuit.board); return { kind: 'circuito', name: w.name(), data: doc, summary: { tag: 'Circuito', board: bd.name.replace(/\s*\(.*\)/, ''), mods: doc.circuit.parts.length } }; }
      const c = DR.Drone.calc(doc.d);
      return { kind: 'drone', name: w.name(), data: doc, summary: { tag: 'Drone', type: DR.Drone.TYPES[doc.d.type].split(' (')[0], prop: doc.d.prop, mass: Math.round(c.mass), tw: +c.tw.toFixed(1) } };
    };
    Cl.View.bind({ S, load, persistLink, current });
    DR.ElecView.bind({ S, updUndo });
    DR.DroneView.bind({ S, updUndo });
    Cl.onChange = (sess) => {
      const ch = B.$('#userChip');
      ch.classList.toggle('on', !!sess);
      ch.querySelector('span').textContent = sess ? Cl.name() : 'Entrar';
      ch.title = sess ? 'Conectado à nuvem' : 'Entrar para salvar na nuvem';
    };
    B.$('#bCloudSave').addEventListener('click', () => Cl.saveCurrent(false));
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
    B.$('#pname').addEventListener('input', (e) => { const w = ws(); if (w) { w.setName(e.target.value); updUndo(); return; } S.proj.name = e.target.value; pushHist(); });
    B.$('#bSave').addEventListener('click', saveFile);
    B.$('#bOpen').addEventListener('click', () => B.$('#fOpen').click());
    B.$('#fOpen').addEventListener('change', (e) => { if (e.target.files[0]) openFile(e.target.files[0]); e.target.value = ''; });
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
       <button class="opt" data-tpl="@elec"><span style="color:var(--accent)">${DR.Icons.chip.replace('<svg ', '<svg width="26" height="26" ')}</span><b>Eletrônica</b><span>Circuito com Arduino, ESP32 ou Raspberry Pi, caixa e código.</span></button>
       <button class="opt" data-tpl="@drone"><span style="color:var(--accent)">${DR.Icons.drone.replace('<svg ', '<svg width="26" height="26" ')}</span><b>Drone</b><span>Frame, componentes, tempo de voo e STL.</span></button>
       <button class="opt" data-tpl="@cloud"><span style="color:var(--accent)">${DR.Icons.chute.replace('<svg ', '<svg width="26" height="26" ')}</span><b>Nuvem e galeria</b><span>Seus projetos salvos e os da comunidade.</span></button>`;
    B.$('#bNew').addEventListener('click', () => {
      const w = ws();
      if (!w) { showWelcome(); return; }
      if (!confirm(S.tab === 'drone' ? 'Começar um drone novo? O atual fica no Desfazer.' : 'Começar um circuito novo (mesma placa)? O atual fica no Desfazer.')) return;
      w.reset(); S.cloud = null; persistLink(); syncName(); updUndo();
    });
    B.$('#dlgClose').addEventListener('click', () => dlg.close());
    B.$('#tplList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tpl]'); if (!b) return;
      const k = b.dataset.tpl;
      dlg.close();
      if (k === '@open') { B.$('#fOpen').click(); return; }
      if (k === '@cloud') { location.hash = '#nuvem'; return; }
      if (k === '@elec') { location.hash = '#eletronica'; return; }
      if (k === '@drone') { location.hash = '#drone'; return; }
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

  DR.App = { S, init, compute, commit, load };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }
})(globalThis.DR = globalThis.DR || {});
