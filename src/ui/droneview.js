/* Duck Rocket — aba Drone: frame (quad X / H / hexa), componentes, cálculos de voo, desenho cotado,
   3D, ligações da eletrônica e STL do frame. */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, D = DR.Drone, Bd = DR.Boards, C = DR.Circuit, Sd = DR.Solid, G = DR.Geo, E = DR.Editor;
  const KEY = 'duckrocket.drone.v1';
  const MODES = ['cotas', '3d', 'ligacoes'];
  const st = { d: null, wire: null, mode: '3d', res: null };
  let app = null, c3 = null, cv = null, hist = null, bound = false;
  const ui = {};
  const f0 = (v, d = 0) => U.fmt(v, d);

  const save = () => B.store.set(KEY, { d: st.d, wire: st.wire, mode: st.mode });
  const changed = (formToo) => { st.d = D.normalize(st.d); hist.mark(); save(); if (formToo) form(); render(); if (app && app.updUndo) app.updUndo(); };

  /* ---------- ligações a partir dos componentes ---------- */
  const presetWiring = (d) => {
    const c = Bd.newCircuit('fc'); c.name = d.name;
    const b = D.BATS[d.bat];
    const parts = [b.cells >= 4 ? 'lipo4s' : b.cells >= 2 ? 'lipo2s' : 'lipo1s', 'esc4in1'];
    if (d.rx !== 'none') parts.push('elrs');
    if (d.gps !== 'none') parts.push('dronegps');
    if (d.vtx !== 'none') parts.push('vtx');
    if (d.cam !== 'none') parts.push('fpvcam');
    for (const t of parts) if (Bd.MODULES[t]) C.addPart(c, t);
    C.arrange(c);
    return c;
  };

  /* ---------- formulário ---------- */
  const opts = (lib) => Object.entries(lib).map(([k, v]) => [k, v.name]);
  const form = () => {
    const d = st.d, g = D.geo(d);
    ui.form.innerHTML = `<h3>Frame</h3>
      <div class="seg" style="margin:8px 0 6px;flex-wrap:wrap" role="radiogroup" aria-label="Tipo">${Object.entries(D.TYPES).map(([k, t]) => `<button role="radio" data-dtype="${k}" aria-checked="${d.type === k}">${B.esc(t.split(' (')[0])}</button>`).join('')}</div>
      <div class="fields">
        ${E.sel('Hélice', 'd.prop', d.prop, Object.keys(D.PROPS).sort((a, b) => a - b).map((k) => [k, `${U.fmt(+k, 1)}" (${f0(k * 25.4)} mm)`]), { kind: 'num' })}
        ${E.num('Distância entre motores (diagonal)', 'd.wb', d.wb || g.wb, 'mm', { min: 60, max: 1200, help: 'A "classe" do frame: 220 mm para hélice de 5". Mínimo para as hélices não se tocarem: ' + f0(D.minWB(d)) + ' mm.' })}
        ${E.sel('Montagem', 'd.style', d.style, [['unibody', 'Peça única (placa + braços)'], ['bracos', 'Braços separados (parafusados)']])}
        ${E.sel('Material', 'd.mat', d.mat, opts(D.MATS))}
        ${E.num('Largura do braço', 'd.armW', d.armW || g.armW, 'mm', { min: 6, max: 60 })}
        ${E.num('Espessura do braço', 'd.armT', d.armT, 'mm', { min: 1.5, max: 20, help: 'O que mais define a resistência do braço.' })}
        ${E.num('Espessura da placa de baixo', 'd.plateT', d.plateT, 'mm', { min: 1.5, max: 10 })}
        ${E.num('Espessura da placa de cima', 'd.topT', d.topT, 'mm', { min: 1.2, max: 8 })}
        ${E.num('Altura entre placas', 'd.standoff', d.standoff, 'mm', { min: 10, max: 60, help: 'Espaçadores M3. 20–30 mm para stack com câmera micro.' })}
      </div>
      <h3 style="margin-top:12px">Componentes</h3>
      <div class="fields">
        ${E.sel('Motores', 'd.motor', d.motor, opts(D.MOTORS))}
        ${E.sel('Bateria', 'd.bat', d.bat, opts(D.BATS))}
        ${E.sel('Posição da bateria', 'd.batPos', d.batPos, [['top', 'Em cima'], ['bottom', 'Embaixo']])}
        ${E.sel('ESC', 'd.esc', d.esc, opts(D.ESCS))}
        ${E.sel('Controladora', 'd.fc', d.fc, opts(D.FCS))}
        ${E.sel('Câmera', 'd.cam', d.cam, opts(D.CAMS))}
        ${E.sel('Vídeo', 'd.vtx', d.vtx, opts(D.VTXS))}
        ${E.sel('Receptor', 'd.rx', d.rx, opts(D.RXS))}
        ${E.sel('GPS', 'd.gps', d.gps, opts(D.GPSS))}
      </div>`;
  };

  /* ---------- desenho cotado (vista de cima) ---------- */
  const cotas = (r) => {
    const g = r.c.g, d = g.d, m = g.m;
    const ext = g.r + g.pd / 2 + 40, fs = Math.max(7, ext / 17), W = 2 * ext, H = 2 * ext + fs * 9;
    const X = (x) => x, Y = (y) => -y;
    let h = `<defs><marker id="dar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="#9aa3ad"/></marker></defs>`;
    h += `<style>.dl{stroke:#9aa3ad;stroke-width:${fs / 9};fill:none}.dt{font:600 ${fs}px var(--mono,monospace);fill:#e9ecf1}.ol{stroke:#e9ecf1;stroke-width:${fs / 6};fill:rgba(255,255,255,.04)}.or{stroke:#ff8a3d;stroke-width:${fs / 7};fill:rgba(253,101,2,.08)}.hd{stroke:#9aa3ad;stroke-width:${fs / 10};fill:none;stroke-dasharray:${fs / 2} ${fs / 3}}</style>`;
    // hélices
    for (const mo of g.motors) h += `<circle cx="${X(mo.x)}" cy="${Y(mo.y)}" r="${g.pd / 2}" class="hd"/>`;
    // braços
    for (const mo of g.motors) {
      const deg = Math.atan2(-mo.y, mo.x) * 180 / Math.PI, L = Math.hypot(mo.x, mo.y) + g.pad / 2;
      h += `<g transform="rotate(${deg})"><rect x="0" y="${-g.armW / 2}" width="${L - g.pad / 2}" height="${g.armW}" class="or"/><rect x="${L - g.pad}" y="${-g.pad / 2}" width="${g.pad}" height="${g.pad}" class="or"/></g>`;
    }
    // placa, stack, espaçadores
    h += `<rect x="${-g.plateL / 2}" y="${-g.plateW / 2}" width="${g.plateL}" height="${g.plateW}" class="ol"/>`;
    if (g.pattern) h += `<rect x="${-g.pattern / 2 - 3}" y="${-g.pattern / 2 - 3}" width="${g.pattern + 6}" height="${g.pattern + 6}" class="hd"/>` + [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => `<circle cx="${a * g.pattern / 2}" cy="${b * g.pattern / 2}" r="1.6" class="ol"/>`).join('');
    for (const [x, y] of g.so) h += `<circle cx="${X(x)}" cy="${Y(y)}" r="2.6" class="ol"/>`;
    const b = D.BATS[d.bat];
    h += `<rect x="${-b.dims[0] / 2}" y="${-b.dims[1] / 2}" width="${b.dims[0]}" height="${b.dims[1]}" class="hd" style="stroke:#4a9dff"/>`;
    // motores
    for (const mo of g.motors) h += `<circle cx="${X(mo.x)}" cy="${Y(mo.y)}" r="${m.bell / 2}" class="ol" style="fill:rgba(150,156,166,.25)"/><circle cx="${X(mo.x)}" cy="${Y(mo.y)}" r="1.5" fill="#e9ecf1"/>`;
    // frente
    h += `<path d="M${g.plateL / 2 + 8} -6L${g.plateL / 2 + 20} 0L${g.plateL / 2 + 8} 6z" fill="var(--accent)"/><text x="${g.plateL / 2 + 24}" y="${fs / 3}" class="dt" style="fill:var(--accent)">FRENTE</text>`;
    // cotas
    const dim = (x1, y1, x2, y2, off, txt) => {
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L * off, ny = dx / L * off;
      const a = [x1 + nx, y1 + ny], bb = [x2 + nx, y2 + ny], mx = (a[0] + bb[0]) / 2, my = (a[1] + bb[1]) / 2;
      let ang = Math.atan2(bb[1] - a[1], bb[0] - a[0]) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
      return `<line x1="${x1}" y1="${y1}" x2="${a[0]}" y2="${a[1]}" class="dl" opacity=".5"/><line x1="${x2}" y1="${y2}" x2="${bb[0]}" y2="${bb[1]}" class="dl" opacity=".5"/>
        <line x1="${a[0]}" y1="${a[1]}" x2="${bb[0]}" y2="${bb[1]}" class="dl" marker-start="url(#dar)" marker-end="url(#dar)"/>
        <text transform="translate(${mx},${my}) rotate(${ang})" y="${-fs / 3}" text-anchor="middle" class="dt">${txt}</text>`;
    };
    // distância entre motores (em x e em y) por fora das hélices, diâmetro da hélice embaixo
    const xs = g.motors.map((q) => q.x), ys = g.motors.map((q) => q.y);
    const xa = Math.min(...xs), xb = Math.max(...xs), ya = Math.min(...ys), yb = Math.max(...ys);
    const top = -(yb + g.pd / 2 + fs * 0.6), right = xb + g.pd / 2 + fs * 0.6;
    h += dim(xa, -yb, xb, -yb, -(g.pd / 2 + fs * 0.6), f0(xb - xa));
    h += dim(xb, -ya, xb, -yb, g.pd / 2 + fs * 0.6, f0(yb - ya));
    const pb = g.motors.reduce((a, q) => (q.y < a.y || (q.y === a.y && q.x < a.x) ? q : a), g.motors[0]);
    h += dim(X(pb.x) - g.pd / 2, Y(pb.y) + g.pd / 2, X(pb.x) + g.pd / 2, Y(pb.y) + g.pd / 2, -(fs * 1.4), `Ø ${f0(g.pd)} (${U.fmt(d.prop, 1)}")`);
    h += `<text x="0" y="${g.plateW / 2 + fs * 1.3}" text-anchor="middle" class="dt">placa ${f0(g.plateL)} × ${f0(g.plateW)}</text>`;
    if (g.n >= 4) { const a = g.motors[0], c2 = g.motors[1]; h += `<text x="${(a.x + c2.x) / 2}" y="${-(a.y + c2.y) / 2 + fs * 0.4}" text-anchor="middle" class="dt" style="fill:${g.gap < 2 ? 'var(--bad)' : '#9aa3ad'}">folga ${f0(g.gap, 1)}</text>`; }
    void top; void right;
    // carimbo
    const tb = [['PROJETO', d.name], ['TIPO', D.TYPES[d.type]], ['DIAGONAL', `${f0(g.wb)} mm`], ['MOTOR', m.name], ['MASSA', `${f0(r.c.mass)} g`], ['EMPUXO/PESO', U.fmt(r.c.tw, 1)], ['DATA', new Date().toLocaleDateString('pt-BR')]];
    const tw = W - fs, cw = tw / 2, rh = fs * 2, tx = -ext + fs / 2, ty = ext + fs * 0.5;
    h += `<g transform="translate(${tx},${ty})"><rect width="${tw}" height="${rh * Math.ceil(tb.length / 2)}" class="ol" style="fill:#000"/>` + tb.map(([k, v], i) => {
      const cx = (i % 2) * cw, cy = Math.floor(i / 2) * rh;
      return `<rect x="${cx}" y="${cy}" width="${cw}" height="${rh}" class="dl"/><text x="${cx + 4}" y="${cy + fs * 0.75}" class="dt" style="font-size:${fs * 0.6}px;fill:#9aa3ad">${k}</text><text x="${cx + 4}" y="${cy + rh - fs * 0.35}" class="dt" style="font-size:${fs * 0.85}px">${B.esc(String(v).slice(0, 30))}</text>`;
    }).join('') + '</g>';
    ui.svg.setAttribute('viewBox', `${-ext} ${-ext} ${W} ${H}`);
    ui.svg.innerHTML = h;
  };

  /* ---------- tela ---------- */
  const render = () => {
    if (!st.d) return;
    const pr = app.S.proj.print;
    st.res = D.checks(st.d, pr);
    const r = st.res, c = r.c, d = c.d;
    ui.vp.dataset.mode = st.mode;
    ui.vp.querySelectorAll('[data-dmode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.dmode === st.mode)));
    ui.vp.querySelectorAll('.vpv').forEach((el) => el.toggleAttribute('hidden', el.dataset.v !== st.mode));
    ui.legend.innerHTML = st.mode === '3d' ? 'Arraste: girar · roda ou pinça: zoom · Shift ou botão direito: mover'
      : st.mode === 'cotas' ? 'Vista de cima · medidas em mm · frente para a direita' : 'Clique num pino e depois noutro para ligar · arraste o título do módulo';
    if (st.mode === '3d') c3.set(D.view(d));
    if (st.mode === 'cotas') cotas(r);
    if (st.mode === 'ligacoes') cv.set(st.wire);
    const K = DR.Views.kpi;
    ui.kpis.innerHTML = K('Massa', c.mass, 'g', c.mass < 250 ? 'ok' : '', 0, c.mass < 250 ? 'abaixo de 250 g' : 'acima de 250 g')
      + K('Empuxo / peso', c.tw, '', c.tw < 1.6 ? 'perigo' : c.tw < 2.2 ? 'atencao' : 'ok', 1, c.cls)
      + K('Tempo pairando', c.tHover, 'min', '', 1, `voo misto ~${U.fmt(c.tMix, 1)} min`)
      + K('Acelerador p/ pairar', c.hoverThr * 100, '%', c.hoverThr > 0.75 ? 'atencao' : '', 0, `${U.fmt(c.iHover, 1)} A pairando`);
    const bad = r.list.filter((x) => x.lvl === 'perigo').length, warn = r.list.filter((x) => x.lvl === 'atencao').length;
    ui.status.innerHTML = bad ? `<b style="color:var(--bad)">${bad} problema(s) grave(s)</b>` : warn ? `<b style="color:var(--warn)">${warn} aviso(s)</b>` : '<b style="color:var(--ok)">Projeto OK</b>';
    ui.checks.innerHTML = DR.Views.alerts(r.list);
    // massas
    ui.mass.innerHTML = `<table class="stack"><thead><tr><th>Item</th><th class="n">g</th></tr></thead><tbody>${c.items.map(([n, m]) => `<tr><td>${B.esc(n)}</td><td class="n">${f0(m, 0)}</td></tr>`).join('')}<tr><th>Total</th><th class="n">${f0(c.mass)}</th></tr></tbody></table>
      <p class="hint">Empuxo máximo ~${f0(c.thrust)} g por motor · ${f0(c.ampsMax)} A por motor · ${U.fmt(c.V, 1)} V · ponta da hélice Mach ${U.fmt(c.tipMach, 2)}. Braços aguentam ${U.fmt(c.sf, 1)}× o empuxo máximo.</p>`;
    // peças
    const P = D.parts(d).parts;
    ui.parts.innerHTML = `<table class="stack"><thead><tr><th>Peça</th><th class="n">Qtd</th><th class="n">mm</th><th class="n">${B.esc(D.MATS[d.mat].name)}</th><th>Cabe?</th><th></th></tr></thead><tbody>${P.map((p) => {
      const bb = Sd.bounds(p.tris), fit = (bb.w <= pr.w && bb.d <= pr.d) || (bb.w <= pr.d && bb.d <= pr.w);
      return `<tr><td><b>${B.esc(p.name)}</b><br><small>${B.esc(p.note || '')}</small></td><td class="n">${p.qty}</td><td class="n">${f0(bb.w)} × ${f0(bb.d)} × ${U.fmt(bb.h, 1)}</td><td class="n">${f0(Sd.volume(p.tris) / 1000 * D.MATS[d.mat].rho * (p.qty || 1))} g</td><td>${fit ? '<span class="yes">sim</span>' : '<span class="no">não</span>'}</td><td><button class="btn small" data-dstl="${p.id}">STL</button></td></tr>`;
    }).join('')}</tbody></table>
      <p class="hint">Ferragens: ${g4(c)}.</p>`;
    // ligações (verificação)
    if (st.mode === 'ligacoes') { const ch = C.check(st.wire); ui.wchecks.innerHTML = DR.Views.alerts(ch.map((x) => ({ lvl: x.lvl, area: x.area, msg: x.msg, fix: x.fix })), 'Ligações corretas.'); ui.wchecks.closest('.card').hidden = false; }
    else ui.wchecks.closest('.card').hidden = true;
  };
  const g4 = (c) => {
    const g = c.g, m = g.m;
    return [`${g.n * 4} parafusos ${m.screw} × ${Math.ceil(c.d.armT + 3)} mm (motores)`, `4 espaçadores M3 × ${f0(c.d.standoff)} mm e 8 parafusos M3 × 6`, g.pattern ? `stack ${U.fmt(g.pattern, 1)} × ${U.fmt(g.pattern, 1)} com parafusos M${g.pattern === 20 ? 2 : 3} e borrachas antivibração` : '', c.d.style === 'bracos' ? `${g.n * 2} parafusos M3 × ${Math.ceil(c.d.armT + c.d.plateT + 2)} com porca (braços)` : '', 'fita de velcro para a bateria'].filter(Boolean).join('; ');
  };

  const combos = () => {
    const k = D.combos(st.d);
    const rows = ['tempo', 'agil', 'leve'].map((key) => k[key]).flat();
    ui.combos.innerHTML = rows.length ? `<table class="stack"><thead><tr><th>Objetivo</th><th>Motor</th><th>Bateria</th><th>ESC</th><th class="n">Massa</th><th class="n">E/P</th><th class="n">Pairando</th><th></th></tr></thead><tbody>${rows.map((o, i) => `<tr><td>${B.esc(o.goal)}</td><td>${B.esc(o.motor)}</td><td>${B.esc(o.bat)}</td><td>${B.esc(o.esc)}</td><td class="n">${f0(o.c.mass)} g</td><td class="n">${U.fmt(o.c.tw, 1)}</td><td class="n">${U.fmt(o.c.tHover, 1)} min</td><td><button class="btn small" data-combo="${i}">Usar</button></td></tr>`).join('')}</tbody></table>`
      : `<div class="empty">Nenhum motor da biblioteca serve para hélice de ${U.fmt(st.d.prop, 1)}".</div>`;
    ui.combos._rows = rows;
  };

  const show = () => { if (!st.d) return; form(); render(); combos(); };

  const bind = (a) => {
    app = a;
    ui.root = B.$('#v-drone'); ui.vp = B.$('#dvp'); ui.form = B.$('#dForm'); ui.svg = B.$('#dSvg'); ui.kpis = B.$('#dKpis');
    ui.checks = B.$('#dChecks'); ui.status = B.$('#dStatus'); ui.mass = B.$('#dMass'); ui.parts = B.$('#dParts'); ui.combos = B.$('#dCombos');
    ui.legend = B.$('#dLegend'); ui.wchecks = B.$('#dWChecks');
    const saved = B.store.get(KEY);
    st.d = D.normalize(saved && saved.d);
    st.wire = saved && saved.wire ? Bd.normalize(saved.wire) : presetWiring(st.d);
    st.mode = saved && MODES.includes(saved.mode) ? saved.mode : '3d';
    hist = B.history(() => ({ kind: 'drone', d: st.d, wire: st.wire }), (o) => { st.d = D.normalize(o.d); st.wire = Bd.normalize(o.wire); save(); show(); });
    c3 = DR.Cad3D(B.$('#d3d'));
    cv = DR.CircuitView(B.$('#dWire'));
    cv.onChange(() => { hist.mark(); save(); render(); });
    cv.onSelect(() => {});
    const onField = (e) => {
      const el = e.target;
      if (!el.dataset.path || !el.dataset.path.startsWith('d.')) return;
      let v = B.readVal(el); if (v === undefined) return;
      if (el.dataset.path === 'd.prop') { v = +v; st.d.wb = 0; st.d.armW = 0; }
      B.setPath(st, el.dataset.path, v);
      if (e.type === 'change') { changed(el.tagName === 'SELECT'); combos(); } else { st.d = D.normalize(st.d); save(); render(); }
    };
    ui.root.addEventListener('input', onField);
    ui.root.addEventListener('change', onField);
    ui.root.addEventListener('click', (e) => {
      const md = e.target.closest('[data-dmode]'); if (md) { st.mode = md.dataset.dmode; save(); render(); return; }
      const ty = e.target.closest('[data-dtype]'); if (ty) { st.d.type = ty.dataset.dtype; st.d.wb = 0; changed(true); combos(); return; }
      const v3 = e.target.closest('[data-dview3]'); if (v3) { c3.view(v3.dataset.dview3); return; }
      const cb = e.target.closest('[data-combo]');
      if (cb) { const o = ui.combos._rows[+cb.dataset.combo]; Object.assign(st.d, { motor: o.d.motor, bat: o.d.bat, esc: o.d.esc }); changed(true); combos(); B.toast(`Usando ${o.motor} + ${o.bat}.`); return; }
      const sb = e.target.closest('[data-dstl]');
      if (sb) { const p = D.parts(st.d).parts.find((q) => q.id === sb.dataset.dstl); if (p) B.download(`${B.slug(st.d.name)}_${B.slug(p.name)}.stl`, G.toSTL(Sd.onBed(p.tris), p.id), 'model/stl'); return; }
      const ac = e.target.closest('[data-dact]'); if (!ac) return;
      const k = ac.dataset.dact;
      if (k === 'fix') { const r = D.autofix(st.d, app.S.proj.print); st.d = r.d; changed(true); combos(); B.toast('Corrigido: ' + r.msg + '.', 5000); }
      if (k === 'zip') {
        B.toast('Gerando peças…');
        setTimeout(() => {
          const P = D.parts(st.d).parts;
          const files = P.map((p) => ({ name: `${B.slug(st.d.name)}_${B.slug(p.name)}${p.qty > 1 ? '_x' + p.qty : ''}.stl`, data: G.toSTL(Sd.onBed(p.tris), p.id) }));
          files.push({ name: B.slug(st.d.name) + '.duck.json', data: JSON.stringify(doc(), null, 1) });
          files.push({ name: 'LEIA-ME.txt', data: ['Duck Rocket — ' + st.d.name, '', ...P.map((p) => `- ${p.name} x${p.qty}: ${p.note}`), '', 'Ferragens: ' + g4(st.res.c) + '.', '', 'Imprima com 4 paredes e 40% de preenchimento (braços com 100% se for PLA).'].join('\r\n') });
          B.download(`${B.slug(st.d.name)}_frame.zip`, B.zip(files));
        }, 30);
      }
      if (k === 'svg') {
        const src = ui.svg.outerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" style="background:#000" ').replace(/ hidden=""/, '').replace(/var\(--accent\)/g, '#fd6502').replace(/var\(--bad\)/g, '#ff4d4f').replace(/var\(--mono,monospace\)/g, 'monospace');
        B.download(`${B.slug(st.d.name)}_desenho.svg`, src, 'image/svg+xml');
      }
      if (k === 'rewire') { st.wire = presetWiring(st.d); hist.mark(); save(); render(); B.toast('Ligações refeitas a partir dos componentes.'); }
      if (k === 'fit') { if (st.mode === '3d') c3.fit(); else if (st.mode === 'ligacoes') cv.fit(); }
      if (k === 'code') { const t = C.code(st.wire); B.download(`${B.slug(st.d.name)}_betaflight.txt`, t.text, 'text/plain'); }
    });
    document.addEventListener('keydown', (e) => {
      if (app.S.tab !== 'drone' || st.mode !== 'ligacoes') return;
      if (e.key === 'Escape') cv.cancel();
      if ((e.key === 'Delete' || e.key === 'Backspace') && !e.target.matches('input,select,textarea') && cv.sel && cv.sel.kind === 'wire') { e.preventDefault(); st.wire.wires.splice(cv.sel.i, 1); cv.select(null); hist.mark(); save(); render(); }
    });
    bound = true;
  };

  const doc = () => ({ kind: 'drone', v: 1, d: st.d, wire: st.wire });
  DR.DroneView = {
    bind, show, render, doc,
    get state() { return st; },
    name: () => st.d.name, setName: (n) => { st.d.name = n; hist.mark(); save(); },
    open(o) { hist.mark(); st.d = D.normalize(o.d); st.wire = o.wire ? Bd.normalize(o.wire) : presetWiring(st.d); hist.mark(); save(); show(); },
    reset() { hist.mark(); st.d = D.defaults(); st.wire = presetWiring(st.d); hist.mark(); save(); show(); },
    undo() { hist.undo(); }, redo() { hist.redo(); },
    get canUndo() { return hist && hist.canUndo; }, get canRedo() { return hist && hist.canRedo; },
    get ready() { return bound; }
  };
})(globalThis.DR = globalThis.DR || {});
