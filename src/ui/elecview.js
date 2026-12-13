/* Duck Rocket — aba Eletrônica: montar circuito (Arduino, ESP32, Raspberry Pi), ver a placa em 3D,
   modelar caixa/suporte/trenó e gerar o código inicial. */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, Bd = DR.Boards, C = DR.Circuit, En = DR.Enclosure, Sd = DR.Solid, G = DR.Geo, E = DR.Editor;
  const KEY = 'duckrocket.eletronica.v1';
  const MODES = ['circ', 'placa', 'caixa', 'codigo'];
  const st = { c: null, enc: null, mode: 'circ', checks: [], encOut: null };
  let app = null, cv = null, c3 = null, hist = null, bound = false;
  const ui = {};

  const save = () => B.store.set(KEY, { c: st.c, enc: st.enc, mode: st.mode });
  const changed = (what) => {
    hist.mark(); save(); render();
    if (app && app.updUndo) app.updUndo();
    if (what === 'board' || what === 'all') renderLib();
  };

  /* ---------- biblioteca (placas e módulos) ---------- */
  const BOARD_ORDER = [['Arduino', ['uno', 'nano', 'mega']], ['ESP32', ['esp32']], ['Raspberry Pi', ['pico', 'pi4', 'pizero']], ['Drone', ['fc']]];
  const renderLib = () => {
    const c = st.c;
    let h = '<h3>Placa</h3><div class="blist">';
    for (const [fam, ids] of BOARD_ORDER) {
      h += `<div class="bfam">${fam}</div>`;
      for (const id of ids) {
        const b = Bd.BOARDS[id];
        h += `<button class="bcard" data-board="${id}" aria-pressed="${c.board === id}"><b>${B.esc(b.name)}</b><small>${U.fmt(b.L, 1)} × ${U.fmt(b.W, 1)} mm · lógica ${U.fmt(b.logic, 1)} V · ${b.mass} g</small></button>`;
      }
    }
    h += '</div><h3 style="margin-top:14px">Adicionar módulo</h3><p class="hint" style="margin-top:2px">Entra já ligado nos pinos certos.</p>';
    for (const g of Bd.GROUPS) {
      const mods = Object.entries(Bd.MODULES).filter(([, m]) => m.grp === g);
      if (!mods.length) continue;
      h += `<div class="bfam">${g}</div><div class="mpal">${mods.map(([k, m]) => `<button class="mbtn" data-add="${k}" title="${B.esc(m.note || m.name)}"><i style="background:rgb(${m.color.join(',')})"></i>${B.esc(m.name)}</button>`).join('')}</div>`;
    }
    ui.lib.innerHTML = h;
  };

  /* ---------- painel da direita ---------- */
  const mName = (pt) => pt.label || Bd.mod(pt.type).name;
  const selPanel = () => {
    const c = st.c, bd = Bd.board(c.board), s = cv.sel;
    if (s && s.kind === 'pend') {
      return `<h3>Ligando…</h3><p class="hint">Saindo de <b>${B.esc(C.label(c, s.e))}</b>. Clique no pino de destino. <kbd>Esc</kbd> ou clique no fundo cancela.</p>`;
    }
    if (s && s.kind === 'wire' && c.wires[s.i]) {
      const w = c.wires[s.i], j = C.judge(c, w.a, w.b), role = C.roleOf(c, w);
      return `<div class="spread"><h3>Fio</h3><span class="chip" style="border-color:${C.COLORS[role] || '#fff'};color:${C.COLORS[role] || '#fff'}">${B.esc(C.ROLE_TXT[role] || role)}</span></div>
        <p style="margin:8px 0">${B.esc(C.label(c, w.a))} → ${B.esc(C.label(c, w.b))}</p>
        ${DR.Views.alerts(j.lvl === 'ok' ? [] : [{ lvl: j.lvl, area: 'Ligação', msg: j.msg }], j.msg || 'Ligação correta.')}
        <div class="row" style="margin-top:10px"><button class="btn small" data-eact="delwire">Apagar fio</button></div>`;
    }
    if (s && s.kind === 'part') {
      const pt = C.part(c, s.id);
      if (pt) {
        const m = Bd.mod(pt.type);
        const info = [m.v ? `Alimentação ${U.fmt(m.v[0], 1)} a ${U.fmt(m.v[1], 1)} V` : (m.bat ? `bateria de ${U.fmt(m.outV || 0, 1)} V` : 'ligado direto no pino'), `consumo ~${m.mA} mA${m.peak ? ` (pico ${m.peak} mA)` : ''}`, m.i2c ? `I²C 0x${m.i2c.toString(16)}` : '', `${m.size.join(' × ')} mm`, `${m.mass} g`].filter(Boolean).join(' · ');
        return `<div class="spread"><h3>${B.esc(m.name)}</h3><span class="chip">${B.esc(m.grp)}</span></div>
          <p class="hint">${B.esc(info)}</p>${m.note ? `<p class="hint">${B.esc(m.note)}</p>` : ''}
          <div class="fields" style="margin-top:8px"><div class="f" style="grid-column:1/-1"><label for="ePtLabel">Nome no desenho</label><div class="in"><input id="ePtLabel" maxlength="40" value="${B.esc(pt.label)}" placeholder="${B.esc(m.name)}"></div></div></div>
          <div class="row" style="margin-top:8px"><button class="btn small primary" data-eact="autopart">Ligar este módulo</button><button class="btn small" data-eact="unwire">Soltar fios</button><button class="btn small ghost" data-eact="delpart">Remover</button></div>`;
      }
    }
    const used = new Set(); c.wires.forEach((w) => [w.a, w.b].forEach((e) => e.p === 'board' && used.add(e.pin)));
    return `<h3>${B.esc(bd.name)}</h3>
      <p class="hint">Lógica de ${U.fmt(bd.logic, 1)} V${bd.tol5 ? ' (aceita 5 V)' : ' (<b>não</b> aceita 5 V nos pinos)'} · ${bd.pins.length} pinos · ${used.size} em uso.
      Saídas de energia: ${Object.entries(bd.rails).map(([k, v]) => `${k.toUpperCase()} até ${v} mA`).join(', ')}. Entrada: ${U.fmt(bd.vin[0], 1)} a ${U.fmt(bd.vin[1], 1)} V.</p>
      <ol class="steps mini" style="margin-top:10px">
        <li><div>Adicione módulos na lista da esquerda: eles já entram ligados.</div></li>
        <li><div>Para ligar à mão: clique num pino e depois no pino de destino.</div></li>
        <li><div>Clique num fio ou num módulo para ver, mudar ou apagar.</div></li>
        <li><div>Veja a <b>verificação</b> abaixo: tensão, corrente, pinos repetidos e TX/RX.</div></li>
      </ol>`;
  };

  /* ---------- formulário da caixa ---------- */
  const encForm = () => {
    const o = st.enc, bd = Bd.board(st.c.board), rk = app && app.S.M ? 2 * app.S.M.dims.Ri : 0;
    let h = `<h3>Caixa / suporte da ${B.esc(bd.name.replace(/\s*\(.*\)/, ''))}</h3><div class="seg" style="margin:10px 0 4px;flex-wrap:wrap" role="radiogroup">${Object.entries(En.TYPES).map(([k, t]) => `<button role="radio" data-enctype="${k}" aria-checked="${o.type === k}">${B.esc(t.name.replace('Trenó da baia do foguete', 'Trenó (foguete)'))}</button>`).join('')}</div>
      <p class="hint">${B.esc(En.TYPES[o.type].desc)}</p><div class="fields" id="encForm">`;
    if (o.type === 'treno') {
      h += E.num('Ø interno do tubo', 'enc.tubeD', o.tubeD || Math.round((rk || 50) * 10) / 10, 'mm', { min: 15, max: 200, help: 'Diâmetro de dentro do tubo onde o trenó desliza.' });
      h += E.num('Altura dos espaçadores', 'enc.standoff', o.standoff, 'mm', { min: 2, max: 15 });
    } else {
      h += E.num('Parede', 'enc.wall', o.wall, 'mm', { min: 1.2, max: 5, help: '3 ou 4 linhas do bico de 0,4 mm.' }) +
        E.num('Fundo', 'enc.floor', o.floor, 'mm', { min: 1.2, max: 5 }) +
        E.num('Folga em volta da placa', 'enc.clear', o.clear, 'mm', { min: 0.3, max: 5 }) +
        E.num('Altura dos espaçadores', 'enc.standoff', o.standoff, 'mm', { min: 2, max: 15, help: 'Espaço embaixo da placa para os pinos soldados.' }) +
        E.num('Espaço livre em cima', 'enc.headroom', o.headroom, 'mm', { min: 0, max: 60, help: '0 = só o necessário para os componentes da placa. Aumente para módulos empilhados.' }) +
        E.num('Espaço extra ao lado', 'enc.extra', o.extra, 'mm', { min: 0, max: 80, help: 'Área livre ao lado da placa para módulos e bateria.' });
    }
    h += '</div>';
    if (o.type !== 'treno') h += `<div class="row">${E.chk('Furos de ventilação', 'enc.vents', o.vents)}${o.type === 'caixa' ? E.chk('Tampa de encaixe', 'enc.lid', o.lid) : ''}</div>`;
    if (o.type === 'treno' && rk) h += `<p class="hint">O tubo do seu foguete tem Ø interno de ${U.fmt(rk, 1)} mm. <button class="btn small ghost" data-eact="rocketD">Usar este</button></p>`;
    return h;
  };
  const encParts = () => {
    const r = st.encOut, pr = app.S.proj.print;
    if (!r) return '';
    const rows = r.parts.map((p) => {
      const b = Sd.bounds(p.tris), fit = En.fitsBed(p.tris, pr), vol = Sd.volume(p.tris) / 1000;
      return `<tr><td><b>${B.esc(p.name)}</b><br><small>${U.fmt(b.w, 0)} × ${U.fmt(b.d, 0)} × ${U.fmt(b.h, 0)} mm · ${U.fmt(vol * 1.24, 0)} g de PLA · ${fit ? 'cabe na mesa' : '<b style="color:var(--bad)">não cabe na mesa</b>'}</small><br><small class="muted">${B.esc(p.note || '')}</small></td><td><button class="btn small" data-encstl="${p.id}">STL</button></td></tr>`;
    }).join('');
    return `<div class="spread" style="margin-top:12px"><h3>Peças</h3><button class="btn small primary" data-eact="enczip">Baixar tudo (.zip)</button></div>
      <div class="scroll"><table class="stack"><thead><tr><th>Peça</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="alerts" style="margin-top:8px">${r.notes.map((n) => `<div class="al ${/não cabe|Não cabe/.test(n) ? 'perigo' : 'info'}"><p>${B.esc(n)}</p></div>`).join('')}</div>`;
  };
  const boardInfo = () => {
    const bd = Bd.board(st.c.board);
    return `<h3>Medidas da ${B.esc(bd.name)}</h3>
      <table class="stack" style="margin-top:8px"><tbody>
        <tr><td>Placa</td><td class="n">${U.fmt(bd.L, 1)} × ${U.fmt(bd.W, 1)} × ${U.fmt(bd.t, 1)} mm</td></tr>
        <tr><td>Massa</td><td class="n">${bd.mass} g</td></tr>
        <tr><td>Furos</td><td class="n">${bd.holes.length ? `${bd.holes.length} × Ø ${U.fmt(bd.holeD, 1)} mm (${B.esc(bd.screw)})` : 'sem furos'}</td></tr>
        ${bd.holes.map(([x, y], i) => `<tr><td><small>Furo ${i + 1}</small></td><td class="n"><small>x ${U.fmt(x, 1)} · y ${U.fmt(y, 1)}</small></td></tr>`).join('')}
        <tr><td>Componente mais alto</td><td class="n">${U.fmt(Math.max(...bd.parts3d.map((p) => p[4])), 1)} mm</td></tr>
      </tbody></table><p class="hint">Furos medidos a partir do canto do conector USB. Confira com um paquímetro: há clones com medidas diferentes.</p>`;
  };

  /* ---------- vistas ---------- */
  const drawView = () => {
    if (st.mode === 'circ') cv.set(st.c);
    if (st.mode === 'placa') {
      const bd = Bd.board(st.c.board);
      c3.set({ world: true, polys: En.boardPolys(bd), lines: [] });
    }
    if (st.mode === 'caixa') {
      st.encOut = En.build(st.c.board, Object.assign({}, st.enc, { tubeD: st.enc.tubeD || (app.S.M ? 2 * app.S.M.dims.Ri : 50) }));
      c3.set({ world: true, polys: st.encOut.view, lines: [] });
    }
    if (st.mode === 'codigo') {
      const k = C.code(st.c);
      ui.code.textContent = k.text;
      ui.codeLang.textContent = k.lang;
    }
  };

  const render = () => {
    if (!st.c) return;
    st.checks = C.check(st.c);
    const c = st.c, bd = Bd.board(c.board);
    ui.vp.dataset.mode = st.mode;
    ui.vp.querySelectorAll('[data-emode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.emode === st.mode)));
    ui.vp.querySelectorAll('.vpv').forEach((el) => el.toggleAttribute('hidden', el.dataset.v !== (st.mode === 'caixa' ? 'placa' : st.mode)));
    ui.legend.innerHTML = st.mode === 'circ' ? 'Clique num pino e depois noutro para ligar · arraste o título do módulo · roda: zoom'
      : st.mode === 'codigo' ? '' : 'Arraste: girar · roda ou pinça: zoom · Shift ou botão direito: mover';
    drawView();
    // KPIs
    const used = new Set(); c.wires.forEach((w) => [w.a, w.b].forEach((e) => e.p === 'board' && used.add(e.pin)));
    const mA = U.sum(c.parts, (p) => (Bd.mod(p.type).bat ? 0 : Bd.mod(p.type).mA));
    const bad = st.checks.filter((x) => x.lvl === 'perigo').length, warn = st.checks.filter((x) => x.lvl === 'atencao').length;
    const K = DR.Views.kpi;
    ui.kpis.innerHTML = K('Módulos', c.parts.length, '', '', 0, `${c.wires.length} fios`) + K('Pinos da placa', `${used.size}/${bd.pins.length}`, '', '', 0, 'em uso')
      + K('Consumo', mA, 'mA', '', 0, 'módulos, sem a placa') + K('Verificação', bad ? `${bad} erro${bad > 1 ? 's' : ''}` : warn ? `${warn} aviso${warn > 1 ? 's' : ''}` : 'OK', '', bad ? 'perigo' : warn ? 'atencao' : 'ok', 0, `${U.fmt(C.mass(c), 0)} g no total`);
    // painel direito
    ui.side.innerHTML = st.mode === 'caixa' ? encForm() + encParts() : st.mode === 'placa' ? boardInfo() : selPanel();
    ui.checks.innerHTML = DR.Views.alerts(st.checks.map((x) => ({ lvl: x.lvl, area: x.area, msg: x.msg, fix: x.fix })), c.parts.length ? 'Ligações corretas.' : 'Adicione módulos para começar.');
    // lista de fios
    const list = C.list(c);
    ui.list.innerHTML = list.length ? `<table class="stack"><thead><tr><th></th><th>De</th><th>Para</th><th>Função</th></tr></thead><tbody>${list.map((l, i) => `<tr data-wrow="${i}" class="${cv.sel && cv.sel.kind === 'wire' && cv.sel.i === i ? 'sel' : ''}"><td><i class="wsw" style="background:${l.color}"></i></td><td>${B.esc(l.from)}</td><td>${B.esc(l.to)}</td><td><span class="${l.lvl === 'perigo' ? 'no' : l.lvl === 'atencao' ? 'warn-t' : ''}">${B.esc(C.ROLE_TXT[l.role] || l.role)}</span></td></tr>`).join('')}</tbody></table>`
      : '<div class="empty">Nenhum fio ainda.</div>';
  };

  /* ---------- ações ---------- */
  const stlName = (p) => `${B.slug(st.c.name)}_${B.slug(Bd.board(st.c.board).name)}_${B.slug(p.name)}.stl`;
  const act = (a) => {
    const c = st.c, s = cv.sel;
    if (a === 'delwire' && s && s.kind === 'wire') { c.wires.splice(s.i, 1); cv.select(null); changed(); }
    if (a === 'delpart' && s && s.kind === 'part') { C.removePart(c, s.id); cv.select(null); changed(); }
    if (a === 'unwire' && s && s.kind === 'part') { c.wires = c.wires.filter((w) => w.a.p !== s.id && w.b.p !== s.id); changed(); }
    if (a === 'autopart' && s && s.kind === 'part') { const n = C.autoWire(c, s.id).length; B.toast(n ? `${n} fio(s) ligado(s).` : 'Este módulo já está todo ligado.'); changed(); }
    if (a === 'auto') { let n = 0; for (const pt of c.parts) n += C.autoWire(c, pt.id).length; B.toast(n ? `${n} fio(s) ligado(s) automaticamente.` : 'Tudo já está ligado.'); changed(); }
    if (a === 'clearw') { if (!c.wires.length) return; c.wires = []; cv.select(null); changed(); B.toast('Fios apagados. Use Desfazer para voltar.'); }
    if (a === 'rocketD') { st.enc.tubeD = Math.round(20 * app.S.M.dims.Ri) / 10; changed(); }
    if (a === 'enczip') {
      B.toast('Gerando peças…');
      setTimeout(() => {
        const files = st.encOut.parts.map((p) => ({ name: stlName(p), data: G.toSTL(Sd.onBed(p.tris), p.id) }));
        files.push({ name: B.slug(c.name) + '.duck.json', data: JSON.stringify(docOf(), null, 1) });
        files.push({ name: 'LEIA-ME.txt', data: ['Duck Rocket — ' + c.name, '', ...st.encOut.parts.map((p) => `- ${p.name}: ${p.note || ''}`), '', ...st.encOut.notes].join('\r\n') });
        B.download(`${B.slug(c.name)}_caixa.zip`, B.zip(files));
      }, 30);
    }
    if (a === 'copy') { navigator.clipboard && navigator.clipboard.writeText(ui.code.textContent).then(() => B.toast('Código copiado.'), () => B.toast('Não consegui copiar: selecione o texto.')); }
    if (a === 'dlcode') { const k = C.code(c); B.download(`${B.slug(c.name)}.${k.ext}`, k.text, 'text/plain'); }
    if (a === 'dlsvg') {
      const svg = ui.svg.cloneNode(true); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const cs = getComputedStyle(ui.svg);
      const src = svg.outerHTML.replace(/var\(--([\w-]+)(?:,\s*([^)]+))?\)/g, (m0, n, fb) => (cs.getPropertyValue('--' + n).trim() || (fb || '#fff').trim()));
      B.download(`${B.slug(c.name)}_ligacoes.svg`, src.replace('>', '><style>text{font:600 10px Barlow,Arial,sans-serif;fill:#e9ecf1}.ct-h{font-size:12px;letter-spacing:.1em}</style><rect x="-5000" y="-5000" width="10000" height="10000" fill="#000"/>'), 'image/svg+xml');
    }
    if (a === 'arrange') { C.arrange(c); cv.fit(); changed(); }
    if (a === 'fit') { if (st.mode === 'circ') cv.fit(); else c3.fit(); }
  };

  const docOf = () => ({ kind: 'circuito', v: 1, circuit: st.c, enc: st.enc });
  const loadDoc = (d) => {
    st.c = Bd.normalize(d.circuit || d);
    st.enc = Object.assign(En.defaults(), d.enc || {});
  };

  const show = () => { if (!st.c) return; renderLib(); render(); };

  const bind = (a) => {
    app = a;
    ui.root = B.$('#v-eletronica');
    ui.vp = B.$('#evp'); ui.svg = B.$('#eSvg'); ui.lib = B.$('#eLib'); ui.side = B.$('#eSide'); ui.checks = B.$('#eChecks');
    ui.list = B.$('#eList'); ui.kpis = B.$('#eKpis'); ui.code = B.$('#eCode'); ui.codeLang = B.$('#eCodeLang'); ui.legend = B.$('#eLegend');
    const saved = B.store.get(KEY);
    if (saved && saved.c) { loadDoc({ circuit: saved.c, enc: saved.enc }); st.mode = MODES.includes(saved.mode) ? saved.mode : 'circ'; }
    else { st.c = Bd.newCircuit('uno'); st.c.name = 'Altímetro do foguete'; for (const t of ['bmp280', 'sd', 'buzzer', 'bat9v']) C.addPart(st.c, t); C.arrange(st.c); st.enc = En.defaults(); }
    hist = B.history(docOf, (d) => { loadDoc(d); renderLib(); render(); save(); });
    cv = DR.CircuitView(ui.svg);
    cv.onChange(() => changed());
    cv.onSelect(() => { ui.side.innerHTML = st.mode === 'circ' || st.mode === 'codigo' ? selPanel() : ui.side.innerHTML; render(); });
    c3 = DR.Cad3D(B.$('#e3d'));
    ui.lib.addEventListener('click', (e) => {
      const b = e.target.closest('[data-board]');
      if (b && b.dataset.board !== st.c.board) {
        const c = st.c, had = c.wires.length;
        c.board = b.dataset.board; c.wires = c.wires.filter((w) => w.a.p !== 'board' && w.b.p !== 'board');
        for (const pt of c.parts) C.autoWire(c, pt.id);
        C.arrange(c);
        cv.select(null); changed('board');
        B.toast(had ? `Placa trocada para ${Bd.board(c.board).name}: religuei os módulos.` : `Placa: ${Bd.board(c.board).name}`);
        return;
      }
      const m = e.target.closest('[data-add]');
      if (m) {
        const pt = C.addPart(st.c, m.dataset.add);
        C.place(st.c, pt);
        cv.select({ kind: 'part', id: pt.id });
        changed();
        if (st.mode !== 'circ') { st.mode = 'circ'; render(); }
      }
    });
    ui.root.addEventListener('click', (e) => {
      const md = e.target.closest('[data-emode]'); if (md) { st.mode = md.dataset.emode; save(); render(); return; }
      const ea = e.target.closest('[data-eact]'); if (ea) { act(ea.dataset.eact); return; }
      const et = e.target.closest('[data-enctype]'); if (et) { st.enc.type = et.dataset.enctype; changed(); return; }
      const sb = e.target.closest('[data-encstl]');
      if (sb) { const p = st.encOut.parts.find((q) => q.id === sb.dataset.encstl); if (p) B.download(stlName(p), G.toSTL(Sd.onBed(p.tris), p.id), 'model/stl'); return; }
      const v3 = e.target.closest('[data-eview3]'); if (v3) { c3.view(v3.dataset.eview3); return; }
      const wr = e.target.closest('[data-wrow]'); if (wr) { st.mode = 'circ'; cv.select({ kind: 'wire', i: +wr.dataset.wrow }); }
    });
    const onField = (e) => {
      const el = e.target;
      if (el.id === 'ePtLabel') { const pt = cv.sel && C.part(st.c, cv.sel.id); if (pt) { pt.label = el.value.slice(0, 40); cv.render(); hist.mark(); save(); } return; }
      if (!el.dataset.path || !el.dataset.path.startsWith('enc.')) return;
      const v = B.readVal(el); if (v === undefined) return;
      B.setPath(st, el.dataset.path, v);
      if (e.type === 'change' || el.type === 'checkbox') changed(); else { save(); drawView(); }
    };
    ui.root.addEventListener('input', onField);
    ui.root.addEventListener('change', onField);
    document.addEventListener('keydown', (e) => {
      if (app.S.tab !== 'eletronica') return;
      if (e.key === 'Escape') cv.cancel();
      if ((e.key === 'Delete' || e.key === 'Backspace') && !e.target.matches('input,select,textarea') && cv.sel) {
        if (cv.sel.kind === 'wire') { e.preventDefault(); act('delwire'); } else if (cv.sel.kind === 'part') { e.preventDefault(); act('delpart'); }
      }
    });
    bound = true;
  };

  DR.ElecView = {
    bind, show, render,
    get state() { return st; },
    name: () => st.c.name, setName: (n) => { st.c.name = n; hist.mark(); save(); },
    doc: docOf,
    open(d) { hist.mark(); loadDoc(d); cv.select(null); changed('all'); },
    reset() { hist.mark(); const b = st.c.board; st.c = Bd.newCircuit(b); st.c.name = 'Novo circuito'; cv.select(null); changed('all'); },
    undo() { if (hist.undo()) cv.select(null); }, redo() { if (hist.redo()) cv.select(null); },
    get canUndo() { return hist && hist.canUndo; }, get canRedo() { return hist && hist.canRedo; },
    get ready() { return bound; }
  };
})(globalThis.DR = globalThis.DR || {});
