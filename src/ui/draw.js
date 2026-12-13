/* Duck Rocket — desenho lateral do foguete (SVG), com modo "ver por dentro" */
(function (DR) {
  'use strict';
  const U = DR.U, G = DR.Geo, A = DR.Aero, B = DR.UI;

  const cache = new WeakMap();   // modelo → contornos das peças

  DR.Draw = (svg) => {
    let M = null, cut = false, onPick = null, sel = null;
    const draw = () => {
      if (!M || !svg.isConnected) return;
      const p = M.proj, D = M.dims, R = D.R;
      const L = D.length;
      const maxSpan = Math.max(R * 0.6, ...p.stages.map((s) => (s.fins.n > 0 ? s.fins.span : 0)));
      const pxW = svg.clientWidth || 900;
      const padX = L * 0.04;
      const vbW = L + 2 * padX;
      const k = pxW / vbW;                       // px por mm
      const fs = 13 / k;                         // fonte de 13 px
      const top = -(R + maxSpan) - fs * 3.4, bot = R + maxSpan + fs * 6.6;
      svg.setAttribute('viewBox', `${-padX} ${top} ${vbW} ${bot - top}`);
      const ink = 'currentColor';
      const sw = 1.2 / k;
      let s = '';

      // aletas (atrás do corpo)
      p.stages.forEach((st, i) => {
        const f = st.fins, P = D.pos[i];
        const te = P.xBot - f.offset, le = te - f.root, tle = le + f.sweep, tte = tle + f.tip;
        for (let q = 0; q < f.n; q++) {
          const c = Math.cos(2 * Math.PI * q / f.n);
          if (Math.abs(c) < 0.12) continue;
          const sg = c > 0 ? -1 : 1, h = f.span * Math.abs(c);
          const y0 = sg * R, y1 = sg * (R + h);
          const op = Math.abs(c) > 0.9 ? 1 : 0.78;
          s += `<path data-go="fins-${i}" d="M${te} ${y0}L${le} ${y0}L${tle} ${y1}L${tte} ${y1}Z" fill="${p.nose.color}" fill-opacity="${op}" stroke="${ink}" stroke-width="${sw}"/>`;
        }
      });
      // coifa
      const N = 48;
      let up = '', dn = '';
      for (let j = 0; j <= N; j++) {
        const x = p.nose.L * j / N, r = G.noseRadius(p.nose.shape, p.nose.L, R, x);
        up += (j ? 'L' : 'M') + x.toFixed(2) + ' ' + (-r).toFixed(2);
        dn = 'L' + x.toFixed(2) + ' ' + r.toFixed(2) + dn;
      }
      const bodyOp = cut ? 0.18 : 1;
      s += `<path data-go="nose" d="${up}${dn}Z" fill="${p.nose.color}" fill-opacity="${bodyOp}" stroke="${ink}" stroke-width="${sw}"/>`;
      // corpos
      p.stages.forEach((st, i) => {
        const P = D.pos[i];
        s += `<rect data-go="stage-${i}" x="${P.xTop}" y="${-R}" width="${st.L}" height="${2 * R}" fill="${st.color || '#f4f4f2'}" fill-opacity="${bodyOp}" stroke="${ink}" stroke-width="${sw}"/>`;
        if (st.avbay && st.avbay.on && i === 0) {
          s += `<rect data-go="avbay-${i}" x="${P.xTop + st.avbay.pos}" y="${-R}" width="${st.avbay.band}" height="${2 * R}" fill="#0a2147" fill-opacity="${cut ? 0.35 : 1}"/>`;
        }
      });

      if (cut) s += cutaway();

      // separação entre estágios
      p.stages.forEach((st, i) => {
        if (i === 0) return;
        const x = D.pos[i].xTop;
        s += `<line x1="${x}" x2="${x}" y1="${-R - 4 / k}" y2="${R + 4 / k}" stroke="${ink}" stroke-width="${2 / k}" stroke-dasharray="${4 / k} ${3 / k}"/>`;
      });

      // CG e CP do foguete completo
      const kk = p.stages.length - 1;
      const st = A.stability(M, kk, null);
      const rr = Math.max(R * 0.42, 7 / k);
      const cgx = st.cg, cpx = st.cp;
      s += `<g><circle cx="${cgx}" cy="0" r="${rr}" fill="#fff" stroke="var(--cg)" stroke-width="${2 / k}"/>` +
        `<path d="M${cgx} 0L${cgx} ${-rr}A${rr} ${rr} 0 0 1 ${cgx + rr} 0Z" fill="var(--cg)"/><path d="M${cgx} 0L${cgx} ${rr}A${rr} ${rr} 0 0 1 ${cgx - rr} 0Z" fill="var(--cg)"/></g>`;
      s += `<circle cx="${cpx}" cy="0" r="${rr}" fill="none" stroke="var(--cp)" stroke-width="${2.4 / k}"/><circle cx="${cpx}" cy="0" r="${rr * 0.38}" fill="var(--cp)"/>`;
      // rótulos acima
      const ly = -(R + maxSpan) - fs * 0.9;
      const close = Math.abs(cpx - cgx) * k < 120;
      s += `<line x1="${cgx}" x2="${cgx}" y1="${-rr}" y2="${ly + fs * 0.3}" stroke="var(--cg)" stroke-width="${1 / k}"/>`;
      s += `<line x1="${cpx}" x2="${cpx}" y1="${-rr}" y2="${ly + fs * 0.3 - (close || cpx + 4 / k + (13 + U.fmt(cpx, 0).length) * fs * 0.58 > L + padX ? fs * 1.3 : 0)}" stroke="var(--cp)" stroke-width="${1 / k}"/>`;
      const cgT = `CG ${U.fmt(cgx, 0)} mm`, cpT = `CP ${U.fmt(cpx, 0)} mm · ${U.fmt(st.cal, 2)} cal`, cw = fs * 0.58;
      const cgLeft = cgx - 4 / k - cgT.length * cw > -padX;
      const cpRight = cpx + 4 / k + cpT.length * cw < L + padX;
      s += `<text x="${cgLeft ? cgx - 4 / k : cgx + 4 / k}" y="${ly}" text-anchor="${cgLeft ? 'end' : 'start'}" style="font-size:${fs}px;font-weight:700;fill:var(--cg)">${cgT}</text>`;
      s += `<text x="${cpRight ? cpx + 4 / k : cpx - 4 / k}" y="${ly - (close || !cpRight ? fs * 1.3 : 0)}" text-anchor="${cpRight ? 'start' : 'end'}" style="font-size:${fs}px;font-weight:700;fill:var(--cp)">${cpT}</text>`;

      // nomes dos estágios e cotas
      const yb = R + maxSpan + fs * 1.4;
      p.stages.forEach((stg, i) => {
        const P = D.pos[i];
        const cx = (P.xTop + P.xBot) / 2;
        s += `<text data-go="stage-${i}" x="${cx}" y="${yb}" text-anchor="middle" style="font-size:${fs}px;font-weight:700;fill:var(--ink);cursor:pointer">${B.esc(stg.name)}</text>`;
        s += `<text x="${cx}" y="${yb + fs * 1.15}" text-anchor="middle" style="font-size:${fs * 0.9}px;fill:var(--muted)">${U.fmt(stg.L, 0)} mm · ${B.esc(M.motorOf(stg.motorId)?.name || 'sem motor')}</text>`;
      });
      s += `<text data-go="nose" x="${p.nose.L / 2}" y="${yb}" text-anchor="middle" style="font-size:${fs}px;font-weight:700;fill:var(--ink);cursor:pointer">Coifa</text>`;
      const yd = yb + fs * 3.3;
      s += `<path d="M0 ${yd}H${L}M0 ${yd - fs * 0.4}V${yd + fs * 0.4}M${L} ${yd - fs * 0.4}V${yd + fs * 0.4}" stroke="var(--muted)" stroke-width="${1 / k}"/>`;
      s += `<text x="${L / 2}" y="${yd + fs * 1.25}" text-anchor="middle" style="font-size:${fs * 0.95}px;fill:var(--muted)">Comprimento total ${U.fmt(L, 0)} mm · Ø ${U.fmt(p.body.D, 0)} mm</text>`;
      svg.innerHTML = s;
      if (sel) {
        const go = sel.replace(/^tube-/, 'stage-').replace(/^motor-/, 'stage-').replace(/^lug-/, 'stage-');
        svg.querySelectorAll(`[data-go="${go}"]`).forEach((el) => el.classList.add('hl'));
      }
    };

    const cutaway = () => {
      const p = M.proj, D = M.dims, R = D.R;
      let c = cache.get(M);
      if (!c) {
        c = M.parts.map((pt) => ({ pt, loops: G.contours(pt.polys, 0.35).map((l) => l.map(([r, u]) => [r, pt.xAt(u)])) }));
        cache.set(M, c);
      }
      let s = '';
      for (const { pt, loops } of c) {
        // furos ficam corretos com fill-rule evenodd
        let d = '';
        for (const l of loops) {
          d += 'M' + l.map(([r, x]) => `${x.toFixed(1)} ${(-r).toFixed(1)}`).join('L') + 'Z';
          d += 'M' + l.map(([r, x]) => `${x.toFixed(1)} ${r.toFixed(1)}`).join('L') + 'Z';
        }
        s += `<path d="${d}" fill="${pt.id.startsWith('aletas') || pt.id.startsWith('tubo') ? '#9aa0a6' : '#7b8087'}" fill-opacity=".85" fill-rule="evenodd"/>`;
      }
      const fs = 11 / ((svg.clientWidth || 900) / (D.length * 1.08));
      p.stages.forEach((st, i) => {
        const mi = A.motorInfo(M, i);
        if (mi.m) {
          const P = D.pos[i], r = mi.m.D / 2;
          s += `<rect data-go="stage-${i}" x="${P.motorFwd}" y="${-r}" width="${mi.m.L}" height="${2 * r}" rx="${r * 0.15}" fill="#c8ccd2" stroke="#6b7280" stroke-width=".6"/>`;
          s += `<text x="${(P.motorFwd + P.motorAft) / 2}" y="${fs * 0.35}" text-anchor="middle" style="font-size:${fs}px;font-weight:700;fill:currentColor;opacity:.8">${B.esc(mi.m.name)}</text>`;
        }
        const P = D.pos[i];
        if (st.chute && st.chute.on) {
          const x = P.xTop + st.chute.pos, rr = R * 0.55;
          s += `<g data-go="chute-${i}"><path d="M${x - rr} 0A${rr} ${rr} 0 0 1 ${x + rr} 0Z" fill="var(--accent)" fill-opacity=".85"/><path d="M${x - rr} 0L${x} ${rr * 0.9}L${x + rr} 0" fill="none" stroke="var(--accent)" stroke-width=".8"/></g>`;
        }
        for (const [j, m] of st.masses.entries()) {
          const x = P.xTop + (+m.pos || 0);
          s += `<circle data-go="mass-${i}-${j}" cx="${x}" cy="0" r="${Math.max(2, Math.sqrt(m.g) * 0.9)}" fill="#ffc21a" stroke="#333" stroke-width=".5"><title>${B.esc(m.name)}: ${U.fmt(m.g, 0)} g</title></circle>`;
        }
      });
      if (p.nose.ballast > 0) s += `<circle data-go="ballast" cx="${p.nose.L * 0.42}" cy="0" r="${Math.max(2, Math.sqrt(p.nose.ballast) * 0.9)}" fill="#555"><title>Lastro ${p.nose.ballast} g</title></circle>`;
      return s;
    };

    svg.addEventListener('click', (e) => {
      const t = e.target.closest('[data-go]');
      if (t && onPick) onPick(t.getAttribute('data-go'));
    });
    const ro = new ResizeObserver(draw);
    ro.observe(svg);
    return { set(model, cutaway, selKey) { M = model; cut = !!cutaway; sel = selKey || null; draw(); }, onPick(f) { onPick = f; } };
  };
})(globalThis.DR = globalThis.DR || {});
