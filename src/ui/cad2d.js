/* Duck Rocket — desenho técnico cotado (estilo CAD): vista lateral, vista traseira, cotas e carimbo. */
(function (DR) {
  'use strict';
  const U = DR.U, G = DR.Geo, A = DR.Aero, B = DR.UI;
  const f0 = (v) => U.fmt(v, 0), f1 = (v) => U.fmt(v, 1);

  DR.CadDraw = (svg) => {
    let M = null, sel = null, onPick = null;

    const draw = () => {
      if (!M || !svg.isConnected) return;
      const p = M.proj, D = M.dims, R = D.R, L = D.length;
      const spans = p.stages.map((s) => (s.fins.n > 0 ? s.fins.span : 0));
      const maxSpan = Math.max(R * 0.4, ...spans);
      const Rt = R + maxSpan;                        // raio total com aletas
      const pxW = svg.clientWidth || 900;
      const gap = Math.max(L * 0.06, Rt * 0.9), endW = 2 * Rt;
      const pad = L * 0.025;
      const vbW = L + gap + endW + 2 * pad + Rt * 0.6;
      const k = pxW / vbW;                          // px por mm
      const fs = 10.5 / k, sw = 1 / k, thin = 0.6 / k;
      const ink = 'var(--ink)', dim = 'var(--dim, #8fa3bf)', ctr = 'var(--accent)';
      const T = (x, y, t, o = {}) => `<text x="${x}" y="${y}" text-anchor="${o.a || 'middle'}" ${o.rot ? `transform="rotate(${o.rot} ${x} ${y})"` : ''} style="font:${o.w || 500} ${(o.s || 1) * fs}px var(--mono);fill:${o.c || dim};letter-spacing:.02em">${t}</text>`;
      const arrow = (x, y, dx, dy) => {
        const a = 7 / k, b = 2.2 / k;
        const ux = dx, uy = dy, px = -uy, py = ux;
        return `<path d="M${x} ${y}L${x + ux * a + px * b} ${y + uy * a + py * b}L${x + ux * a - px * b} ${y + uy * a - py * b}Z" fill="${dim}"/>`;
      };
      /* cota horizontal: de x1 a x2 na altura y, com linhas de chamada desde ya (borda do objeto) */
      const dimH = (x1, x2, y, txt, ya1, ya2, below) => {
        if (Math.abs(x2 - x1) < 0.5) return '';
        const o = 3 / k, sg = y < (ya1 ?? y) ? -1 : 1;
        let s = '';
        if (ya1 !== undefined) s += `<line x1="${x1}" x2="${x1}" y1="${ya1 + sg * o}" y2="${y + sg * o * 1.6}" stroke="${dim}" stroke-width="${thin}"/>`;
        if (ya2 !== undefined) s += `<line x1="${x2}" x2="${x2}" y1="${ya2 + sg * o}" y2="${y + sg * o * 1.6}" stroke="${dim}" stroke-width="${thin}"/>`;
        s += `<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" stroke="${dim}" stroke-width="${thin}"/>`;
        const narrow = Math.abs(x2 - x1) * k < 26;
        s += narrow ? arrow(x1, y, -1, 0) + arrow(x2, y, 1, 0) : arrow(x1, y, 1, 0) + arrow(x2, y, -1, 0);
        const tw = txt.length * fs * 0.6;
        const tx = Math.abs(x2 - x1) * k < tw * k + 10 ? Math.max(x1, x2) + 4 / k + tw / 2 : (x1 + x2) / 2;
        s += T(tx, below ? y + fs * 1.15 : y - fs * 0.4, txt);
        return s;
      };
      const dimV = (y1, y2, x, txt, xa) => {
        const o = 3 / k, sg = x > (xa ?? x) ? 1 : -1;
        let s = '';
        if (xa !== undefined) { s += `<line x1="${xa + sg * o}" x2="${x + sg * o * 1.6}" y1="${y1}" y2="${y1}" stroke="${dim}" stroke-width="${thin}"/>`; s += `<line x1="${xa + sg * o}" x2="${x + sg * o * 1.6}" y1="${y2}" y2="${y2}" stroke="${dim}" stroke-width="${thin}"/>`; }
        s += `<line x1="${x}" x2="${x}" y1="${y1}" y2="${y2}" stroke="${dim}" stroke-width="${thin}"/>`;
        s += arrow(x, Math.min(y1, y2), 0, 1) + arrow(x, Math.max(y1, y2), 0, -1);
        s += T(x - fs * 0.45, (y1 + y2) / 2, txt, { rot: -90 });
        return s;
      };

      let s = '';
      // linha de centro
      s += `<line x1="${-pad * 0.6}" x2="${L + pad * 0.6}" y1="0" y2="0" stroke="${ctr}" stroke-width="${thin}" stroke-dasharray="${14 / k} ${3 / k} ${2 / k} ${3 / k}" opacity=".8"/>`;

      // aletas (projeção lateral)
      p.stages.forEach((st, i) => {
        const f = st.fins, P = D.pos[i];
        if (!(f.n > 0)) return;
        const te = P.xBot - f.offset, le = te - f.root, tle = le + f.sweep, tte = tle + f.tip;
        for (let q = 0; q < f.n; q++) {
          const c = Math.cos(2 * Math.PI * q / f.n);
          if (Math.abs(c) < 0.12) { // aleta de frente: só a espessura
            const t = f.t / 2;
            s += `<rect data-go="fins-${i}" x="${le}" y="${-t}" width="${f.root}" height="${2 * t}" fill="none" stroke="${ink}" stroke-width="${thin}" stroke-dasharray="${4 / k} ${2 / k}"/>`;
            continue;
          }
          const sg = c > 0 ? -1 : 1, h = f.span * Math.abs(c);
          s += `<path data-go="fins-${i}" d="M${te} ${sg * R}L${le} ${sg * R}L${tle} ${sg * (R + h)}L${tte} ${sg * (R + h)}Z" fill="rgba(253,101,2,.06)" stroke="${ink}" stroke-width="${sw}"/>`;
        }
      });
      // coifa
      const N = 60;
      let up = '', dn = '';
      for (let j = 0; j <= N; j++) {
        const x = p.nose.L * (1 - Math.cos(Math.PI / 2 * j / N)), r = G.noseRadius(p.nose.shape, p.nose.L, R, x);
        up += (j ? 'L' : 'M') + x.toFixed(2) + ' ' + (-r).toFixed(2);
        dn = 'L' + x.toFixed(2) + ' ' + r.toFixed(2) + dn;
      }
      s += `<path data-go="nose" d="${up}${dn}Z" fill="rgba(253,101,2,.06)" stroke="${ink}" stroke-width="${sw}"/>`;
      // ombro da coifa (oculto)
      const sh = p.nose.shoulder, Rc = D.Rc || R - 1.5;
      if (sh > 0) s += `<path d="M${p.nose.L} ${-Rc}H${p.nose.L + sh}V${Rc}H${p.nose.L}" fill="none" stroke="${ink}" stroke-width="${thin}" stroke-dasharray="${4 / k} ${2 / k}" opacity=".6"/>`;
      // tubos
      p.stages.forEach((st, i) => {
        const P = D.pos[i];
        s += `<rect data-go="stage-${i}" x="${P.xTop}" y="${-R}" width="${st.L}" height="${2 * R}" fill="rgba(255,255,255,.025)" stroke="${ink}" stroke-width="${sw}"/>`;
        if (st.avbay && st.avbay.on && i === 0) {
          const a = P.xTop + st.avbay.pos;
          s += `<rect data-go="avbay-0" x="${a}" y="${-R}" width="${st.avbay.band}" height="${2 * R}" fill="rgba(255,255,255,.1)" stroke="${ink}" stroke-width="${thin}"/>`;
        }
        // motor (oculto)
        const mi = A.motorInfo(M, i);
        if (mi.m) {
          const r = mi.m.D / 2;
          s += `<rect data-go="motor-${i}" x="${P.motorFwd}" y="${-r}" width="${mi.m.L}" height="${2 * r}" fill="none" stroke="${ink}" stroke-width="${thin}" stroke-dasharray="${4 / k} ${2 / k}" opacity=".7"/>`;
        }
        if (st.lug) {
          const yl = R + 2.5;
          s += `<rect data-go="lug-${i}" x="${P.xBot - 34}" y="${-yl - 2.5}" width="30" height="5" fill="none" stroke="${ink}" stroke-width="${thin}"/>`;
        }
      });

      // CG / CP
      const kk = p.stages.length - 1;
      const stb = A.stability(M, kk, null);
      const rr = Math.max(R * 0.32, 6 / k), cg = stb.cg, cp = stb.cp;
      s += `<circle cx="${cg}" cy="0" r="${rr}" fill="none" stroke="var(--cg)" stroke-width="${1.4 / k}"/><path d="M${cg} 0L${cg} ${-rr}A${rr} ${rr} 0 0 1 ${cg + rr} 0ZM${cg} 0L${cg} ${rr}A${rr} ${rr} 0 0 1 ${cg - rr} 0Z" fill="var(--cg)"/>`;
      s += `<circle cx="${cp}" cy="0" r="${rr}" fill="none" stroke="var(--cp)" stroke-width="${1.6 / k}"/><circle cx="${cp}" cy="0" r="${rr * 0.35}" fill="var(--cp)"/>`;

      // ---- cotas acima: aletas e CG/CP ----
      const topF = -Rt;
      p.stages.forEach((st, i) => {
        const f = st.fins, P = D.pos[i];
        if (!(f.n > 0)) return;
        const te = P.xBot - f.offset, le = te - f.root, tle = le + f.sweep, tte = tle + f.tip, yT = -(R + f.span);
        s += dimH(tle, tte, yT - fs * 1.6, f0(f.tip), yT, yT);
        if (f.sweep > 0.5) s += dimH(le, tle, yT - fs * 1.6, f0(f.sweep), -R, yT);
        s += dimH(le, te, yT - fs * 3.4, f0(f.root), -R, -R);
        s += dimV(-R, yT, te + Math.max(fs * 1.6, 10 / k) + (f.offset > 0 ? 0 : 0), f0(f.span), tte);
      });
      const yCP = topF - fs * 6.2, yCG = yCP - fs * 2.4;
      s += `<line x1="${cg}" x2="${cg}" y1="${-rr}" y2="${yCG - fs * 0.2}" stroke="var(--cg)" stroke-width="${thin}" stroke-dasharray="${3 / k} ${2 / k}"/>`;
      s += `<line x1="${cp}" x2="${cp}" y1="${-rr}" y2="${yCP - fs * 0.2}" stroke="var(--cp)" stroke-width="${thin}" stroke-dasharray="${3 / k} ${2 / k}"/>`;
      s += dimH(0, cg, yCG, `CG ${f0(cg)}`, -0.01, undefined).replace(/fill:var\(--dim, #8fa3bf\)/, 'fill:var(--cg)');
      s += dimH(0, cp, yCP, `CP ${f0(cp)}`, undefined, undefined).replace(/fill:var\(--dim, #8fa3bf\)/, 'fill:var(--cp)');
      s += T(cp + fs * 0.8, yCP + fs * 0.35, `MARGEM ${U.fmt(stb.cal, 2)} cal`, { a: 'start', c: stb.cal >= 1 && stb.cal <= 2.5 ? 'var(--ok, #4cd07d)' : 'var(--cp)', w: 700 });

      // ---- cotas abaixo: cadeia de comprimentos e total ----
      const y1 = Rt + fs * 2.2, y2 = y1 + fs * 3.8;
      s += dimH(0, p.nose.L, y1, f0(p.nose.L), R * 0.05, R, true);
      p.stages.forEach((st, i) => { const P = D.pos[i]; s += dimH(P.xTop, P.xBot, y1, f0(st.L), R, R, true); });
      s += dimH(0, L, y2, `${f0(L)}`, 0, R, true);
      // nomes das peças (etiquetas)
      s += `<g data-go="nose" style="cursor:pointer">${T(p.nose.L / 2, y1 + fs * 2.3, 'COIFA', { s: 0.8, c: ink, w: 600 })}</g>`;
      p.stages.forEach((st, i) => { const P = D.pos[i]; s += `<g data-go="stage-${i}" style="cursor:pointer">${T((P.xTop + P.xBot) / 2, y1 + fs * 2.3, B.esc(String(st.name).toUpperCase().replace(/\s*\(.*\)/, '')), { s: 0.8, c: ink, w: 600 })}</g>`; });

      // ---- vista traseira (A) ----
      const ex = L + gap + Rt, ey = 0;
      s += `<circle data-go="stage-${kk}" cx="${ex}" cy="${ey}" r="${R}" fill="rgba(255,255,255,.025)" stroke="${ink}" stroke-width="${sw}"/>`;
      const mi = A.motorInfo(M, kk);
      if (mi.m) s += `<circle cx="${ex}" cy="${ey}" r="${mi.m.D / 2}" fill="none" stroke="${ink}" stroke-width="${thin}"/>`;
      if (D.Ri) s += `<circle cx="${ex}" cy="${ey}" r="${D.Ri}" fill="none" stroke="${ink}" stroke-width="${thin}" opacity=".6"/>`;
      const fl = p.stages[kk].fins;
      for (let q = 0; q < (fl.n || 0); q++) {
        const th = 2 * Math.PI * q / fl.n - Math.PI / 2, c = Math.cos(th), sn = Math.sin(th), t = fl.t / 2;
        const px = -sn * t, py = c * t;
        const a = [ex + c * R, ey + sn * R], b = [ex + c * (R + fl.span), ey + sn * (R + fl.span)];
        s += `<path data-go="fins-${kk}" d="M${a[0] + px} ${a[1] + py}L${b[0] + px} ${b[1] + py}L${b[0] - px} ${b[1] - py}L${a[0] - px} ${a[1] - py}Z" fill="rgba(253,101,2,.06)" stroke="${ink}" stroke-width="${sw}"/>`;
      }
      s += `<line x1="${ex - Rt - 4 / k}" x2="${ex + Rt + 4 / k}" y1="${ey}" y2="${ey}" stroke="${ctr}" stroke-width="${thin}" stroke-dasharray="${10 / k} ${3 / k} ${2 / k} ${3 / k}" opacity=".7"/>`;
      s += `<line x1="${ex}" x2="${ex}" y1="${ey - Rt - 4 / k}" y2="${ey + Rt + 4 / k}" stroke="${ctr}" stroke-width="${thin}" stroke-dasharray="${10 / k} ${3 / k} ${2 / k} ${3 / k}" opacity=".7"/>`;
      s += dimH(ex - R, ex + R, y1, `Ø${f0(p.body.D)}`, ey + R * 0.2, ey + R * 0.2, true);
      if (fl.n > 0) s += dimH(ex - (R + fl.span), ex + (R + fl.span), y2, `Ø${f0(2 * (R + fl.span))}`, undefined, undefined, true);
      s += T(ex, -Rt - fs * 1.4, 'VISTA A (TRASEIRA)', { s: 0.85, c: ink, w: 600 });
      if (fl.n > 0) s += T(ex, -Rt - fs * 0.3, `${fl.n} ALETAS · e=${f1(fl.t)}`, { s: 0.8 });

      // ---- carimbo ----
      const tw = Math.min(vbW * 0.62, 420 / k), th = fs * 6.6;
      const tx = L + gap + endW + pad + Rt * 0.6 - tw, ty = y2 + fs * 3.2;
      const cells = [
        ['PROJETO', B.esc(p.name || 'Sem nome'), 0, 0, 0.55],
        ['ESCALA', `1:${Math.max(1, Math.round(1 / (k * 0.2646)))}`, 0.55, 0, 0.2],
        ['UNID.', 'mm', 0.75, 0, 0.25],
        ['MASSA', `${f0(stb.m)} g`, 0, 1, 0.25],
        ['ESTAB.', `${U.fmt(stb.cal, 2)} cal`, 0.25, 1, 0.25],
        ['Ø × C', `${f0(p.body.D)} × ${f0(L)}`, 0.5, 1, 0.25],
        ['DATA', new Date().toLocaleDateString('pt-BR'), 0.75, 1, 0.25]
      ];
      s += `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" fill="none" stroke="${ink}" stroke-width="${sw}"/>`;
      s += `<line x1="${tx}" x2="${tx + tw}" y1="${ty + th / 2}" y2="${ty + th / 2}" stroke="${ink}" stroke-width="${thin}"/>`;
      for (const [lab, val, cx, row, w] of cells) {
        const x = tx + cx * tw, y = ty + row * th / 2;
        if (cx > 0) s += `<line x1="${x}" x2="${x}" y1="${y}" y2="${y + th / 2}" stroke="${ink}" stroke-width="${thin}"/>`;
        s += T(x + fs * 0.5, y + fs * 1.1, lab, { a: 'start', s: 0.72 });
        s += T(x + fs * 0.5, y + fs * 2.6, val, { a: 'start', c: ink, w: 600, s: lab === 'PROJETO' ? 1.15 : 0.95 });
      }
      s += `<g transform="translate(${tx - fs * 9} ${ty})">${T(0, fs * 1.4, 'DUCK ROCKET', { a: 'start', c: ink, w: 700 })}${T(0, fs * 2.7, 'DESENHO TÉCNICO', { a: 'start', s: 0.75 })}${T(0, fs * 3.9, 'FOLHA 1/1', { a: 'start', s: 0.75 })}</g>`;

      const top = yCG - fs * 2.2, bot = ty + th + fs;
      svg.setAttribute('viewBox', `${-pad} ${top} ${vbW} ${bot - top}`);
      svg.innerHTML = s;
      if (sel) {
        const go = sel.replace(/^tube-/, 'stage-');
        svg.querySelectorAll(`[data-go="${go}"]`).forEach((el) => el.classList.add('hl'));
      }
    };

    svg.addEventListener('click', (e) => { const t = e.target.closest('[data-go]'); if (t && onPick) onPick(t.getAttribute('data-go')); });
    new ResizeObserver(draw).observe(svg);
    return { set(model, selKey) { M = model; sel = selKey || null; draw(); }, onPick(f) { onPick = f; } };
  };
})(globalThis.DR = globalThis.DR || {});
