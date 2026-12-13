/* Duck Rocket — motores: curva de empuxo, formato RASP (.eng), biblioteca */
(function (DR) {
  'use strict';
  const U = DR.U;
  const M = {};

  /* Motor: { id, name, maker, D (mm), L (mm), prop (g), total (g), delays, curve: [[t(s), F(N)], ...], note } */

  M.normalize = (m) => {
    const c = (m.curve || []).filter((p) => isFinite(p[0]) && isFinite(p[1]) && p[0] > 0)
      .sort((a, b) => a[0] - b[0]);
    // garante que termina em zero
    if (c.length && c[c.length - 1][1] !== 0) c.push([c[c.length - 1][0] + 0.02, 0]);
    m.curve = c;
    return m;
  };

  M.thrust = (m, t) => {
    if (!m || t < 0) return 0;
    const c = m.curve;
    if (!c.length || t >= c[c.length - 1][0]) return 0;
    return U.interp([[0, 0], ...c], t);
  };

  M.burnTime = (m) => (m && m.curve.length ? m.curve[m.curve.length - 1][0] : 0);

  /* Impulso acumulado até t (N·s), integração trapezoidal exata da curva linear por partes */
  M.impulseTo = (m, t) => {
    if (!m) return 0;
    const pts = [[0, 0], ...m.curve];
    let I = 0;
    for (let i = 1; i < pts.length; i++) {
      const [t0, f0] = pts[i - 1], [t1, f1] = pts[i];
      if (t <= t0) break;
      const te = Math.min(t, t1);
      const fe = f0 + (f1 - f0) * (te - t0) / (t1 - t0 || 1);
      I += (f0 + fe) / 2 * (te - t0);
    }
    return I;
  };

  M.totalImpulse = (m) => M.impulseTo(m, Infinity);
  M.maxThrust = (m) => (m ? Math.max(0, ...m.curve.map((p) => p[1])) : 0);
  M.avgThrust = (m) => { const tb = M.burnTime(m); return tb > 0 ? M.totalImpulse(m) / tb : 0; };

  /* massa do motor (g) no instante t: queima proporcional ao impulso */
  M.massAt = (m, t) => {
    if (!m) return 0;
    const It = M.totalImpulse(m);
    const f = It > 0 ? U.clamp(M.impulseTo(m, t) / It, 0, 1) : 0;
    return m.total - m.prop * f;
  };

  M.classOf = (I) => {
    const L = 'ABCDEFGHIJKLMNO';
    if (I <= 0) return '—';
    if (I <= 0.625) return '¼A';
    if (I <= 1.25) return '½A';
    let lim = 2.5;
    for (let i = 0; i < L.length; i++) { if (I <= lim) return L[i]; lim *= 2; }
    return 'O+';
  };

  M.designation = (m) => M.classOf(M.totalImpulse(m)) + Math.round(M.avgThrust(m));

  /* ---------- RASP .eng ---------- */
  M.parseEng = (text) => {
    const out = [];
    const lines = String(text).replace(/\r/g, '').split('\n');
    let cur = null;
    const notes = [];
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith(';')) {
        if (cur && cur.curve.length) { out.push(M.normalize(cur)); cur = null; }
        notes.push(line.replace(/^;+\s?/, ''));
        continue;
      }
      const tok = line.split(/\s+/);
      if (!cur && tok.length >= 7 && isNaN(parseFloat(tok[0]))) {
        cur = {
          id: U.uid(), name: tok[0], D: +tok[1], L: +tok[2], delays: tok[3],
          prop: +tok[4] * 1000, total: +tok[5] * 1000, maker: tok.slice(6).join(' '),
          curve: [], note: notes.join(' ').slice(0, 400), source: 'importado'
        };
        notes.length = 0;
        continue;
      }
      if (cur && tok.length >= 2 && !isNaN(parseFloat(tok[0]))) {
        cur.curve.push([parseFloat(tok[0]), parseFloat(tok[1])]);
      } else if (cur && cur.curve.length) {
        out.push(M.normalize(cur)); cur = null;
      }
    }
    if (cur && cur.curve.length) out.push(M.normalize(cur));
    return out.filter((m) => m.D > 0 && m.L > 0 && m.total > 0 && m.curve.length >= 2);
  };

  M.toEng = (m) => {
    const name = (m.name || 'MOTOR').replace(/\s+/g, '_');
    const maker = (m.maker || 'DIY').replace(/\s+/g, '_');
    const lines = [
      '; ' + (m.note || 'Motor gerado no Duck Rocket').replace(/\n/g, ' '),
      '; Formato RASP: nome diametro(mm) comprimento(mm) atrasos massa_prop(kg) massa_total(kg) fabricante',
      `${name} ${Math.round(m.D)} ${Math.round(m.L)} ${m.delays || 'P'} ${(m.prop / 1000).toFixed(4)} ${(m.total / 1000).toFixed(4)} ${maker}`
    ];
    // RASP aceita até ~32 pontos em alguns programas: reduz se necessário
    let c = m.curve;
    if (c.length > 32) {
      const step = (c.length - 1) / 31;
      const r = [];
      for (let i = 0; i < 32; i++) r.push(c[Math.round(i * step)]);
      c = r;
    }
    for (const [t, f] of c) lines.push(`   ${t.toFixed(3)} ${f.toFixed(2)}`);
    lines.push(';');
    return lines.join('\n') + '\n';
  };

  /* ---------- biblioteca inicial ---------- */
  M.builtin = () => [
    {
      id: 'knsu-e28', name: 'E28-KNSU', maker: 'DIY-KNSU', D: 25, L: 160, delays: 'P', prop: 48, total: 95,
      curve: [[0.05, 40], [0.10, 45], [0.20, 38], [0.40, 33], [0.70, 29], [1.00, 26], [1.20, 20], [1.30, 10], [1.40, 0]],
      note: 'KNSU caseiro em tubo de papelão OD 25 × 160 mm. Curva ESTIMADA: substitua pela curva medida em bancada.', source: 'exemplo'
    },
    {
      id: 'knsu-e21', name: 'E21-KNSU', maker: 'DIY-KNSU', D: 25, L: 110, delays: 'P', prop: 30, total: 62,
      curve: [[0.05, 30], [0.10, 33], [0.20, 28], [0.40, 24], [0.70, 21], [0.95, 18], [1.10, 9], [1.20, 0]],
      note: 'KNSU caseiro em tubo de papelão OD 25 × 110 mm. Curva ESTIMADA: substitua pela curva medida em bancada.', source: 'exemplo'
    }
  ];

  DR.Motors = M;
})(globalThis.DR = globalThis.DR || {});
