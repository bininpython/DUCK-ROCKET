/* Duck Rocket — editor de circuito em SVG: placa no centro, módulos arrastáveis, fios pino a pino.
   Clique num pino e depois noutro para ligar · arraste o título do módulo para mover · clique num fio para selecionar.
   Roda do mouse: zoom · arrastar o fundo: mover · duplo clique no fundo: enquadrar. */
(function (DR) {
  'use strict';
  const Bd = DR.Boards, C = DR.Circuit, B = DR.UI;
  const BW = 156, MW = 150, ROW = 15, HD = 26;
  const CAPTXT = { gnd: 'terra', '5v': 'saída 5 V', '3v3': 'saída 3,3 V', '9v': 'saída 9 V', vin: 'entrada de energia', vbat: 'entrada da bateria', dio: 'digital', pwm: 'PWM', adc: 'analógico', sda: 'I²C SDA', scl: 'I²C SCL', mosi: 'SPI MOSI', miso: 'SPI MISO', sck: 'SPI SCK', ss: 'SPI CS', tx: 'serial TX', rx: 'serial RX', in: 'só entrada', strap: 'pino de boot (evite)', mout: 'saída de motor', vid: 'vídeo' };
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const pinColor = (caps) => caps.includes('gnd') ? '#8b93a1' : caps.some((k) => ['5v', '3v3', '9v', 'vin', 'vbat'].includes(k)) ? '#ff4d4f' : caps.includes('mout') ? '#b26bff' : '#e9ecf1';

  /* geometria do desenho (placa centrada em 0,0) */
  C.layout = (c) => {
    const bd = Bd.board(c.board), n = bd.pins.length, half = Math.ceil(n / 2);
    const bh = HD + 12 + half * ROW;
    const pins = {};
    bd.pins.forEach((p, i) => {
      const left = i < half, r = left ? i : i - half;
      pins['board|' + p.id] = { x: left ? -BW / 2 : BW / 2, y: -bh / 2 + HD + 10 + r * ROW, dir: left ? -1 : 1, p, left };
    });
    const mods = {};
    for (const pt of c.parts) {
      const m = Bd.mod(pt.type), h = HD + 8 + m.pins.length * ROW, onLeft = pt.x < 0;
      mods[pt.id] = { x: pt.x - MW / 2, y: pt.y, w: MW, h, onLeft };
      m.pins.forEach((q, i) => { pins[pt.id + '|' + q[0]] = { x: onLeft ? pt.x + MW / 2 : pt.x - MW / 2, y: pt.y + HD + 4 + i * ROW + ROW / 2 - 1, dir: onLeft ? 1 : -1, role: q[1] }; });
    }
    return { bd, bh, pins, mods };
  };

  /* põe o módulo novo abaixo do último do mesmo lado, para não sobrepor */
  /* lado preferido: onde estão os pinos da placa ligados ao módulo */
  const sideOf = (c, L, pt) => {
    let s = 0;
    for (const w of c.wires) for (const [e, o] of [[w.a, w.b], [w.b, w.a]]) if (o.p === pt.id && e.p === 'board') { const q = L.pins['board|' + e.pin]; if (q) s += q.dir; }
    return s;
  };
  C.place = (c, pt) => {
    const L = C.layout(c), pref = sideOf(c, L, pt);
    if (pref) pt.x = Math.sign(pref) * Math.abs(pt.x || 230);
    const side = pt.x < 0 ? -1 : 1;
    const others = c.parts.filter((q) => q !== pt && Math.sign(q.x) === side);
    if (!others.length) { pt.y = -L.bh / 2; return; }
    const bottom = Math.max(...others.map((q) => L.mods[q.id].y + L.mods[q.id].h));
    const otherSide = c.parts.filter((q) => q !== pt && Math.sign(q.x) !== side);
    const bottom2 = otherSide.length ? Math.max(...otherSide.map((q) => L.mods[q.id].y + L.mods[q.id].h)) : -Infinity;
    if (!pref && bottom2 + 40 < bottom) { pt.x = -pt.x; pt.y = otherSide.length ? bottom2 + 18 : -L.bh / 2; return; }
    pt.y = bottom + 18;
  };

  /* organiza todos os módulos: cada um do lado dos seus pinos, empilhados sem sobrepor */
  C.arrange = (c) => {
    const L = C.layout(c), X = BW / 2 + MW / 2 + 70;
    const cols = { '-1': [], '1': [] };
    for (const pt of c.parts) { const s = sideOf(c, L, pt); cols[s < 0 ? '-1' : s > 0 ? '1' : (cols['-1'].length <= cols['1'].length ? '-1' : '1')].push(pt); }
    for (const k of ['-1', '1']) {
      // ordena pela altura média dos pinos ligados (menos cruzamentos)
      const avg = (pt) => { let n = 0, y = 0; for (const w of c.wires) for (const [e, o] of [[w.a, w.b], [w.b, w.a]]) if (o.p === pt.id && e.p === 'board') { const q = L.pins['board|' + e.pin]; if (q) { y += q.y; n++; } } return n ? y / n : 0; };
      const list = cols[k].sort((a, b) => avg(a) - avg(b));
      const hs = list.map((pt) => HD + 8 + Bd.mod(pt.type).pins.length * ROW);
      const tot = hs.reduce((a, b) => a + b, 0) + 18 * Math.max(0, list.length - 1);
      let y = Math.min(-L.bh / 2, -tot / 2);
      list.forEach((pt, i) => { pt.x = +k * X; pt.y = Math.round(y); y += hs[i] + 18; });
    }
  };

  DR.CircuitView = (svg) => {
    let c = null, L = null, sel = null, pend = null, vb = null, userVB = false;
    let onChange = () => {}, onSelect = () => {};
    let drag = null;

    const ptOf = (e) => {
      const m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 };
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      return { x: p.x, y: p.y };
    };
    const bounds = () => {
      let x0 = -BW / 2 - 40, x1 = BW / 2 + 40, y0 = -L.bh / 2 - 30, y1 = L.bh / 2 + 30;
      for (const k in L.mods) { const m = L.mods[k]; x0 = Math.min(x0, m.x - 20); x1 = Math.max(x1, m.x + m.w + 20); y0 = Math.min(y0, m.y - 20); y1 = Math.max(y1, m.y + m.h + 20); }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };
    const wirePath = (a, b) => {
      // pino da placa e módulo do mesmo lado de fora: o fio contorna a placa por cima ou por baixo
      const board = a.p ? a : b.p ? b : null, mod = board === a ? b : a;
      if (board && Math.sign(mod.x) !== Math.sign(board.x) && Math.abs(mod.x) > BW / 2) {
        const top = (mod.y + board.y) / 2 < 0, gy = top ? -L.bh / 2 - 14 - (Math.abs(board.y) % 7) * 2 : L.bh / 2 + 14 + (Math.abs(board.y) % 7) * 2;
        const xo = board.x + board.dir * (10 + (Math.abs(board.y) % 9)), xm = mod.x + mod.dir * 22, r = 6;
        const pts = [[board.x, board.y], [xo, board.y], [xo, gy], [xm, gy], [xm, mod.y], [mod.x, mod.y]];
        let d = `M${pts[0][0]} ${pts[0][1]}`;
        for (let i = 1; i < pts.length - 1; i++) {
          const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
          const l1 = Math.hypot(x - px, y - py) || 1, l2 = Math.hypot(nx - x, ny - y) || 1, rr = Math.min(r, l1 / 2, l2 / 2);
          d += `L${x - (x - px) / l1 * rr} ${y - (y - py) / l1 * rr}Q${x} ${y} ${x + (nx - x) / l2 * rr} ${y + (ny - y) / l2 * rr}`;
        }
        return d + `L${pts[pts.length - 1][0]} ${pts[pts.length - 1][1]}`;
      }
      const k = Math.max(36, Math.abs(b.x - a.x) * 0.45);
      return `M${a.x} ${a.y}C${a.x + a.dir * k} ${a.y} ${b.x + b.dir * k} ${b.y} ${b.x} ${b.y}`;
    };
    const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

    const render = () => {
      if (!c) { svg.innerHTML = ''; return; }
      L = C.layout(c);
      if (!userVB || !vb) vb = bounds();
      svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
      const bd = L.bd;
      let h = `<defs><pattern id="cgrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="var(--line)" stroke-width=".6"/></pattern></defs>`;
      h += `<rect x="${vb.x - vb.w}" y="${vb.y - vb.h}" width="${vb.w * 3}" height="${vb.h * 3}" fill="url(#cgrid)" data-bg="1"/>`;
      // fios (embaixo)
      const wires = c.wires.map((w, i) => {
        const a = L.pins[w.a.p + '|' + w.a.pin], b = L.pins[w.b.p + '|' + w.b.pin];
        if (!a || !b) return '';
        const d = wirePath(a, b), col = C.COLORS[C.roleOf(c, w)] || '#e9ecf1';
        const isSel = sel && sel.kind === 'wire' && sel.i === i;
        const halo = w._lvl === 'perigo' ? '<path d="' + d + '" stroke="var(--bad)" stroke-width="7" opacity=".45" fill="none"/>' : w._lvl === 'atencao' ? '<path d="' + d + '" stroke="var(--warn)" stroke-width="6" opacity=".35" fill="none"/>' : '';
        return `<g class="wire${isSel ? ' sel' : ''}" data-wire="${i}">${halo}<path d="${d}" stroke="${col}" stroke-width="${isSel ? 3.2 : 2}" fill="none"/>${isSel ? `<path d="${d}" stroke="#fff" stroke-width="1" stroke-dasharray="4 4" fill="none"/>` : ''}<path d="${d}" stroke="transparent" stroke-width="12" fill="none" class="hit"/><title>${B.esc(C.label(c, w.a))} → ${B.esc(C.label(c, w.b))}</title></g>`;
      }).join('');
      h += `<g class="wires">${wires}</g>`;
      // placa
      const bx = -BW / 2, by = -L.bh / 2;
      h += `<g class="cboard"><rect x="${bx}" y="${by}" width="${BW}" height="${L.bh}" fill="${rgb(bd.color.map((v) => v * 0.55))}" stroke="${rgb(bd.color)}" stroke-width="1.5"/>
        <text x="0" y="${by + 17}" text-anchor="middle" class="ct-h">${B.esc(short(bd.name.replace(/\s*\(.*\)/, '').replace('Controladora de voo', 'Controladora'), 19))}</text>`;
      for (const k in L.pins) {
        if (!k.startsWith('board|')) continue;
        const q = L.pins[k], p = q.p, used = C.wiresOf(c, { p: 'board', pin: p.id }).length;
        const isP = pend && pend.p === 'board' && pend.pin === p.id;
        h += `<g class="pin${isP ? ' pend' : ''}${used ? ' used' : ''}" data-pin="board|${p.id}"><title>${B.esc(p.label)}: ${B.esc(p.caps.map((x) => CAPTXT[x] || x).join(', '))}</title>
          <rect x="${q.x - 9}" y="${q.y - 7}" width="18" height="14" fill="transparent"/>
          <circle cx="${q.x}" cy="${q.y}" r="${isP ? 5 : 3.6}" fill="${used ? pinColor(p.caps) : 'var(--bg)'}" stroke="${pinColor(p.caps)}" stroke-width="1.4"/>
          <text x="${q.x - q.dir * 9}" y="${q.y + 3.5}" text-anchor="${q.left ? 'start' : 'end'}" class="ct-p">${B.esc(p.label)}</text></g>`;
      }
      h += '</g>';
      // módulos
      for (const pt of c.parts) {
        const m = Bd.mod(pt.type), g = L.mods[pt.id], isSel = sel && sel.kind === 'part' && sel.id === pt.id;
        h += `<g class="cmod${isSel ? ' sel' : ''}" data-mod="${pt.id}">
          <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" fill="var(--panel)" stroke="${isSel ? 'var(--accent)' : 'var(--line-strong, rgba(255,255,255,.28))'}" stroke-width="${isSel ? 2 : 1}"/>
          <rect x="${g.x}" y="${g.y}" width="${g.w}" height="${HD - 4}" fill="${rgb(m.color)}" class="hd" data-drag="${pt.id}"/>
          <text x="${g.x + 7}" y="${g.y + 15}" class="ct-m" pointer-events="none">${B.esc(short(pt.label || m.name, 24))}</text>`;
        m.pins.forEach((q) => {
          const pp = L.pins[pt.id + '|' + q[0]], used = C.wiresOf(c, { p: pt.id, pin: q[0] }).length;
          const isP = pend && pend.p === pt.id && pend.pin === q[0], col = C.COLORS[q[1]] || '#e9ecf1';
          h += `<g class="pin${isP ? ' pend' : ''}" data-pin="${pt.id}|${B.esc(q[0])}"><title>${B.esc(q[0])}: ${B.esc(C.ROLE_TXT[q[1]] || q[1])}</title>
            <rect x="${g.onLeft ? g.x + 4 : g.x - 9}" y="${pp.y - 7}" width="${g.w + 5}" height="14" fill="transparent"/>
            <circle cx="${pp.x}" cy="${pp.y}" r="${isP ? 5 : 3.6}" fill="${used ? col : 'var(--bg)'}" stroke="${col}" stroke-width="1.4"/>
            <text x="${g.onLeft ? pp.x - 9 : pp.x + 9}" y="${pp.y + 3.5}" text-anchor="${g.onLeft ? 'end' : 'start'}" class="ct-p">${B.esc(q[0])}</text></g>`;
        });
        h += '</g>';
      }
      svg.innerHTML = h;
      if (pend) { const pa = L.pins[pend.p + '|' + pend.pin]; if (pa) svg.insertAdjacentHTML('beforeend', `<path id="rubber" d="M${pa.x} ${pa.y}" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="5 4" fill="none" pointer-events="none"/>`); }
    };

    const select = (s) => { sel = s; pend = null; render(); onSelect(sel); };
    const keyOf = (s) => { const i = s.indexOf('|'); return { p: s.slice(0, i), pin: s.slice(i + 1) }; };

    svg.addEventListener('pointerdown', (e) => {
      if (!c || e.button === 2) return;
      const dg = e.target.closest('[data-drag]');
      const p = ptOf(e);
      if (dg) {
        const pt = C.part(c, dg.dataset.drag);
        drag = { kind: 'mod', pt, dx: p.x - pt.x, dy: p.y - pt.y, x0: e.clientX, y0: e.clientY, moved: false };
      } else if (e.target.closest('[data-bg]')) {
        drag = { kind: 'pan', x0: e.clientX, y0: e.clientY, vb0: Object.assign({}, vb), moved: false };
      } else return;
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (pend && !drag) {
        const r = svg.querySelector('#rubber'), pa = L && L.pins[pend.p + '|' + pend.pin];
        if (r && pa) { const p = ptOf(e); r.setAttribute('d', wirePath(pa, { x: p.x, y: p.y, dir: -pa.dir })); }
      }
      if (!drag) return;
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 3) drag.moved = true;
      if (!drag.moved) return;
      if (drag.kind === 'mod') {
        const p = ptOf(e);
        drag.pt.x = Math.round((p.x - drag.dx) / 5) * 5; drag.pt.y = Math.round((p.y - drag.dy) / 5) * 5;
        if (Math.abs(drag.pt.x) < BW / 2 + MW / 2 + 10) drag.pt.x = Math.sign(drag.pt.x || 1) * (BW / 2 + MW / 2 + 10);
        userVB = true; render();
      } else {
        const r = svg.getBoundingClientRect(), k = vb.w / r.width;
        vb = Object.assign({}, drag.vb0, { x: drag.vb0.x - (e.clientX - drag.x0) * k, y: drag.vb0.y - (e.clientY - drag.y0) * k });
        userVB = true; svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
      }
    });
    const end = (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.kind === 'mod') { if (d.moved) onChange('move'); else select({ kind: 'part', id: d.pt.id }); }
      else if (!d.moved) { if (pend) { pend = null; render(); } else if (sel) select(null); }
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', () => { drag = null; });
    svg.addEventListener('click', (e) => {
      if (!c) return;
      const pg = e.target.closest('[data-pin]');
      if (pg) {
        const k = keyOf(pg.dataset.pin);
        if (!pend) { pend = k; sel = null; render(); onSelect({ kind: 'pend', e: k }); return; }
        if (pend.p === k.p && pend.pin === k.pin) { pend = null; render(); onSelect(null); return; }
        if (pend.p === k.p) { pend = k; render(); onSelect({ kind: 'pend', e: k }); return; }
        const dup = c.wires.findIndex((w) => (C.key(w.a) === C.key(pend) && C.key(w.b) === C.key(k)) || (C.key(w.b) === C.key(pend) && C.key(w.a) === C.key(k)));
        if (dup >= 0) { pend = null; select({ kind: 'wire', i: dup }); return; }
        const w = pend.p === 'board' ? { a: pend, b: k } : k.p === 'board' ? { a: k, b: pend } : { a: pend, b: k };
        c.wires.push(w); pend = null; sel = { kind: 'wire', i: c.wires.length - 1 };
        onChange('wire'); onSelect(sel);
        return;
      }
      const wg = e.target.closest('[data-wire]');
      if (wg) { select({ kind: 'wire', i: +wg.dataset.wire }); }
    });
    svg.addEventListener('dblclick', (e) => { if (e.target.closest('[data-bg]')) { userVB = false; render(); } });
    svg.addEventListener('wheel', (e) => {
      if (!c || !vb) return;
      e.preventDefault();
      const p = ptOf(e), f = Math.exp(Math.sign(e.deltaY) * 0.12);
      const w = Math.min(4000, Math.max(120, vb.w * f)), k = w / vb.w;
      vb = { x: p.x - (p.x - vb.x) * k, y: p.y - (p.y - vb.y) * k, w, h: vb.h * k };
      userVB = true; svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    }, { passive: false });
    svg.addEventListener('contextmenu', (e) => { if (pend) { e.preventDefault(); pend = null; render(); onSelect(null); } });

    return {
      set(circ, s) { const fresh = !c || circ !== c; c = circ; if (fresh) userVB = false; if (s !== undefined) sel = s; render(); },
      get sel() { return pend ? { kind: 'pend', e: pend } : sel; },
      select,
      cancel() { if (pend) { pend = null; render(); onSelect(null); return true; } return false; },
      fit() { userVB = false; render(); },
      render,
      onChange(f) { onChange = f; },
      onSelect(f) { onSelect = f; }
    };
  };
})(globalThis.DR = globalThis.DR || {});
