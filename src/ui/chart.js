/* Duck Rocket — gráfico de linhas em SVG, redesenhado pelo tamanho real, com cursor e dica */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI;
  const NS = 'http://www.w3.org/2000/svg';

  const niceStep = (span, n) => {
    const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  };
  const ticks = (a, b, n) => {
    if (!(b > a)) { b = a + 1; }
    const s = niceStep(b - a, n), out = [];
    for (let v = Math.ceil(a / s) * s; v <= b + s * 1e-6; v += s) out.push(+v.toFixed(10));
    return { list: out, step: s };
  };
  const dec = (step) => Math.max(0, -Math.floor(Math.log10(step) + 1e-9));

  /* opts: { series:[{name,color,pts,unit,dash}], xLabel, xUnit, markers:[{x,label}], yMin, equal(bool), area } */
  DR.Chart = (svg, tip) => {
    let opts = null;
    const draw = () => {
      if (!opts || !svg.isConnected) return;
      const W = svg.clientWidth || 600, H = svg.clientHeight || 300;
      if (W < 20) return;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const series = opts.series.filter((s) => s.pts && s.pts.length);
      let xs = [], ys = [];
      for (const s of series) for (const [x, y] of s.pts) { if (isFinite(x) && isFinite(y)) { xs.push(x); ys.push(y); } }
      if (!xs.length) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Sem dados</text>`; return; }
      let x0 = opts.xMin ?? Math.min(...xs), x1 = opts.xMax ?? Math.max(...xs);
      let y0 = opts.yMin ?? Math.min(0, ...ys), y1 = Math.max(...ys);
      if (y1 - y0 < 1e-9) y1 = y0 + 1;
      y1 += (y1 - y0) * 0.06;
      const padL = 52, padR = 14, padT = 14, padB = 34;
      let pw = W - padL - padR, ph = H - padT - padB;
      if (opts.equal) {   // escala igual nos dois eixos (trajetória)
        const sx = pw / (x1 - x0 || 1), sy = ph / (y1 - y0 || 1), s = Math.min(sx, sy);
        const cx = (x0 + x1) / 2; const half = pw / s / 2; x0 = cx - half; x1 = cx + half;
        const cy0 = y0; y1 = cy0 + ph / s;
      }
      const X = (x) => padL + (x - x0) / (x1 - x0 || 1) * pw;
      const Y = (y) => padT + ph - (y - y0) / (y1 - y0 || 1) * ph;
      const tx = ticks(x0, x1, Math.max(3, Math.floor(pw / 90))), ty = ticks(y0, y1, Math.max(3, Math.floor(ph / 50)));
      let g = '<g class="grid">';
      for (const v of ty.list) g += `<line x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}"/>`;
      g += '</g>';
      let lab = '';
      for (const v of ty.list) lab += `<text x="${padL - 6}" y="${Y(v) + 4}" text-anchor="end">${U.fmt(v, dec(ty.step))}</text>`;
      for (const v of tx.list) lab += `<text x="${X(v)}" y="${H - padB + 18}" text-anchor="middle">${U.fmt(v, dec(tx.step))}</text>`;
      lab += `<text x="${W - padR}" y="${H - 4}" text-anchor="end">${B.esc(opts.xLabel || '')}</text>`;
      let mk = '';
      for (const m of opts.markers || []) {
        if (m.x < x0 || m.x > x1) continue;
        mk += `<line x1="${X(m.x)}" x2="${X(m.x)}" y1="${padT}" y2="${padT + ph}" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="3 4"/>`;
      }
      let lines = '';
      for (const s of series) {
        let d = '';
        const step = Math.max(1, Math.floor(s.pts.length / (pw * 1.5)));
        for (let i = 0; i < s.pts.length; i += step) {
          const [x, y] = s.pts[i];
          if (!isFinite(y)) continue;
          d += (d ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1);
        }
        const last = s.pts[s.pts.length - 1];
        if (last) d += 'L' + X(last[0]).toFixed(1) + ' ' + Y(last[1]).toFixed(1);
        lines += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.4}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"/>`;
      }
      // rótulos das séries na ponta da linha (sem legenda separada)
      let tags = '';
      const boxes = [];   // [x, y(linha de base), largura] de cada rótulo já colocado
      if (series.length > 1 || opts.tagSingle) {
        const used = [];
        for (const s of series) {
          if (s.tag === false) continue;
          // rótulo no fim visível da linha, acima dela
          let last = s.pts[s.pts.length - 1];
          for (let i = s.pts.length - 1; i >= 0; i--) if (s.pts[i][0] <= x1) { last = s.pts[i]; break; }
          let ty2 = U.clamp(Y(last[1]) - 8, padT + 12, padT + ph - 4);
          const tx2 = Math.min(X(last[0]), W - padR);
          while (used.some((u) => Math.abs(u - ty2) < 15)) ty2 = ty2 + 15 > padT + ph ? ty2 - 30 : ty2 + 15;
          used.push(ty2);
          boxes.push([tx2 - s.name.length * 7.5 - 4, ty2, s.name.length * 7.5 + 8]);
          tags += `<text x="${tx2}" y="${ty2}" text-anchor="end" style="fill:${s.color};font-weight:700;font-size:13px;paint-order:stroke;stroke:var(--card);stroke-width:4px">${B.esc(s.name)}</text>`;
        }
      }
      let mlab = '';
      for (const m of opts.markers || []) {
        if (!m.label || m.x < x0 || m.x > x1) continue;
        const wl = m.label.length * 6.4 + 8;
        let xl = X(m.x) + 4;
        if (xl + wl > W - padR) xl = X(m.x) - 4 - wl;          // perto da borda: escreve à esquerda da linha
        let yy = padT + 12;
        while (boxes.some((u) => xl < u[0] + u[2] && u[0] < xl + wl && Math.abs(u[1] - yy) < 13) && yy < padT + ph) yy += 14;
        boxes.push([xl, yy, wl]);
        mlab += `<text x="${xl}" y="${yy}" style="font-size:11.5px;paint-order:stroke;stroke:var(--card);stroke-width:4px">${B.esc(m.label)}</text>`;
      }
      const extra = opts.extra ? opts.extra({ X, Y, W, H, padL, padT, pw, ph }) : '';
      svg.innerHTML = g + `<line class="axis" x1="${padL}" x2="${padL}" y1="${padT}" y2="${padT + ph}"/>` + mk + lines + extra + tags + mlab + lab +
        `<line id="cur" x1="0" x2="0" y1="${padT}" y2="${padT + ph}" stroke="currentColor" stroke-opacity=".5" style="display:none"/>` +
        `<rect x="${padL}" y="${padT}" width="${pw}" height="${ph}" fill="transparent" class="hit"/>`;
      svg._map = { X, Y, x0, x1, padL, pw };
    };
    const ro = new ResizeObserver(draw);
    ro.observe(svg);
    if (tip) {
      svg.addEventListener('pointermove', (e) => {
        if (!opts || !svg._map || opts.noTip) return;
        const r = svg.getBoundingClientRect(), m = svg._map;
        const sx = (e.clientX - r.left) * ((svg.viewBox.baseVal.width || r.width) / r.width);
        const x = m.x0 + (sx - m.padL) / m.pw * (m.x1 - m.x0);
        if (x < m.x0 || x > m.x1) { tip.style.display = 'none'; return; }
        const rows = opts.series.filter((s) => s.pts && s.pts.length).map((s) => {
          let lo = 0, hi = s.pts.length - 1;
          while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (s.pts[mid][0] < x) lo = mid; else hi = mid; }
          const p = Math.abs(s.pts[lo][0] - x) < Math.abs(s.pts[hi][0] - x) ? s.pts[lo] : s.pts[hi];
          return `${B.esc(s.name)}: <b>${U.fmt(p[1], s.dec ?? 1)}</b> ${B.esc(s.unit || '')}`;
        });
        tip.innerHTML = `${B.esc(opts.xLabel || '')} ${U.fmt(x, 2)}<br>` + rows.join('<br>');
        tip.style.display = 'block';
        tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px';
        const cur = svg.querySelector('#cur');
        if (cur) { cur.style.display = ''; cur.setAttribute('x1', m.X(x)); cur.setAttribute('x2', m.X(x)); }
      });
      svg.addEventListener('pointerleave', () => { tip.style.display = 'none'; const cur = svg.querySelector('#cur'); if (cur) cur.style.display = 'none'; });
    }
    return { set(o) { opts = o; draw(); }, draw };
  };
})(globalThis.DR = globalThis.DR || {});
