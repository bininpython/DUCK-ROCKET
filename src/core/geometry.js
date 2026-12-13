/* Duck Rocket — geometria: posições, peças imprimíveis, massas e malhas STL.
   Peças axissimétricas são descritas por polígonos no plano (r, u) e giradas em torno do eixo.
   Aletas e guias são sólidos separados que se sobrepõem 0,6–0,8 mm ao tubo (o fatiador une tudo). */
(function (DR) {
  'use strict';
  const U = DR.U;
  const G = {};

  /* ---------------- perfil da coifa ---------------- */
  G.NOSE_SHAPES = {
    ogiva: 'Ogiva tangente', cone: 'Cônica', eliptica: 'Elíptica', parabolica: 'Parabólica', haack: 'Von Kármán'
  };
  /* raio externo da coifa a uma distância x da ponta (0..L) */
  G.noseRadius = (shape, L, R, x) => {
    const t = U.clamp(x / L, 0, 1);
    switch (shape) {
      case 'cone': return R * t;
      case 'eliptica': return R * Math.sqrt(Math.max(0, 1 - (1 - t) ** 2));
      case 'parabolica': return R * (2 * t - t * t);
      case 'haack': { const th = Math.acos(1 - 2 * t); return R / Math.sqrt(Math.PI) * Math.sqrt(Math.max(0, th - Math.sin(2 * th) / 2)); }
      default: { // ogiva tangente
        const rho = (R * R + L * L) / (2 * R);
        const xx = L - x; // distância da base
        return Math.max(0, Math.sqrt(Math.max(0, rho * rho - xx * xx)) + R - rho);
      }
    }
  };
  /* posição do CP da coifa (fração de L) — Barrowman */
  G.noseCpFrac = { cone: 0.666, ogiva: 0.466, eliptica: 0.333, parabolica: 0.5, haack: 0.5 };

  /* ---------------- dimensões derivadas ---------------- */
  G.dims = (p, motorOf) => {
    const b = p.body;
    const R = b.D / 2, w = b.wall, Ri = R - w;
    const Rc = (b.D - 2 * w - b.fit) / 2;          // acopladores e ombro da coifa
    const Rs = Ri - b.stageFit / 2;                  // ombro do interestágio
    const st = p.stages.map((s, i) => {
      const m = motorOf(s.motorId);
      const mD = m ? m.D : 25, mL = m ? m.L : 100;
      const mi = (mD + p.print.foil + p.print.motorClear) / 2;
      const mo = mi + w;
      const Lm = mL + 4 + 1;                          // anel batente 4 mm + 1 mm de folga
      const rStop = Math.min(mD * 0.36, mi - 2.5);         // furo do anel batente (passa os gases)
      return { i, m, mD, mL, mi, mo, Lm, rStop };
    });
    // cavidade do interestágio (na traseira do estágio i, se houver estágio abaixo)
    st.forEach((d, i) => {
      const below = p.stages[i + 1];
      d.cav = below ? below.shoulder + (Ri - d.mi) + 0.5 : 0;
      d.mount0 = d.cav;                              // u da base do porta-motor (u medido da traseira)
      d.mount1 = d.cav + d.Lm;
    });
    // posições no eixo (x a partir da ponta da coifa, em mm)
    let x = p.nose.L;
    const pos = p.stages.map((s, i) => {
      const r = { xTop: x, xBot: x + s.L };
      x += s.L;
      const d = st[i];
      r.motorAft = r.xBot - d.cav;                   // traseira do motor
      r.motorFwd = r.motorAft - d.mL;
      const f = s.fins;
      r.finRootLE = r.xBot - f.offset - f.root;
      return r;
    });
    return { R, w, Ri, Rc, Rs, st, pos, length: x };
  };

  /* ---------------- primitivas 2D ---------------- */
  const rect = (r0, r1, u0, u1) => [[r0, u0], [r1, u0], [r1, u1], [r0, u1]];
  /* anel com face inferior a 45° pendurado na parede externa (imprime sem suporte) */
  const coneRing = (rIn, rOut, uTop, flat) => {
    const dr = rOut - rIn;
    return [[rOut, uTop - flat - dr], [rOut, uTop], [rIn, uTop], [rIn, uTop - flat]];
  };

  const ptInPoly = (poly, r, u) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > u) !== (yj > u) && r < (xj - xi) * (u - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const sdPoly = (poly, r, u) => {
    let d = Infinity;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, ay] = poly[j], [bx, by] = poly[i];
      const ex = bx - ax, ey = by - ay, wx = r - ax, wy = u - ay;
      const t = U.clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1);
      const dx = wx - ex * t, dy = wy - ey * t;
      d = Math.min(d, dx * dx + dy * dy);
    }
    d = Math.sqrt(d);
    return ptInPoly(poly, r, u) ? -d : d;
  };
  const bbox = (polys) => {
    let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
    for (const p of polys) for (const [r, u] of p) { r0 = Math.min(r0, r); r1 = Math.max(r1, r); u0 = Math.min(u0, u); u1 = Math.max(u1, u); }
    return { r0, r1, u0, u1 };
  };

  /* ---------------- peças ---------------- */
  /* Cada peça: { id, name, stage, qty, polys:[...], extras:[{type:'fin'|'lug', ...}],
                 xAt:(u)=>x (posição no foguete), printFlip, glue, note } */
  G.parts = (p, motorOf) => {
    const D = G.dims(p, motorOf);
    const { R, w, Ri, Rc, Rs } = D;
    const ph = p.print.h - 2;                         // altura útil da impressora
    const parts = [];
    const nose = p.nose;
    const s0 = p.stages[0];

    /* --- coifa (u = distância a partir da ponta; impressa com a ponta para cima) --- */
    {
      const N = 64, L = nose.L, sh = nose.shoulder;
      const outer = [], inner = [];
      for (let k = 0; k <= N; k++) {
        const x = L * (1 - Math.cos(Math.PI / 2 * k / N)); // mais pontos perto da ponta
        outer.push([G.noseRadius(nose.shape, L, R, x), x]);
      }
      let tipSolid = 0;
      for (let k = N; k >= 0; k--) {
        const x = outer[k][1], rIn = outer[k][0] - w;
        if (rIn <= 0.6) { tipSolid = x; break; }
        inner.push([rIn, x]);
      }
      const poly = [[0, 0], ...outer.slice(1), [R, L], [Rc, L], [Rc, L + sh], [Rc - w, L + sh], [Rc - w, L + 0.01],
        ...inner.filter((q) => q[1] < L - 0.01).map((q) => [Math.min(q[0], Rc - w), q[1]]),
        [0, Math.max(tipSolid, 1)]];
      parts.push({
        id: 'coifa', name: 'Coifa', stage: 0, qty: 1, polys: [poly], extras: [],
        xAt: (u) => u, flip: true, color: nose.color || '#e8432f',
        note: 'Ponta para cima. O lastro é colado na ponta, por dentro, antes de fechar com a tampa.'
      });
      const hole = 2.4;  // furo para olhal M4
      parts.push({
        id: 'tampa-coifa', name: 'Tampa da coifa', stage: 0, qty: 1,
        polys: [rect(hole, Rc - w - 0.15, L + sh - 4, L + sh), rect(hole, Rc, L + sh, L + sh + 1.6)],
        extras: [], xAt: (u) => u, flip: true, color: '#555',
        note: 'Aba para baixo na mesa. Cola dentro do ombro da coifa. Furo central para olhal M4.'
      });
    }

    /* --- corpo de cada estágio --- */
    p.stages.forEach((s, i) => {
      const d = D.st[i], P = D.pos[i];
      const xAtAft = (u) => P.xBot - u;               // u a partir da traseira do estágio
      const hasUpper = i > 0, hasLower = i < p.stages.length - 1;
      const last = !hasLower;
      const fins = s.fins;
      const sName = s.name || `Estágio ${p.stages.length - i}`;

      // limite superior da "seção de aletas/motor" (u)
      let uFc;
      if (hasUpper) uFc = s.L;                         // estágios inferiores: corpo inteiro numa peça
      else {
        const need = Math.max(d.mount1 + 2, fins.offset + fins.root + 3);
        uFc = need;
        if (s.avbay && s.avbay.on) {
          const bandBot = s.L - s.avbay.pos - s.avbay.band;   // u da base da faixa
          uFc = bandBot;                                       // peça de aletas termina na faixa da baia
        }
        uFc = Math.min(uFc, s.L);
      }
      // se a seção do motor for mais alta que a impressora, corta em tubo extra acima
      let uFcPart = uFc;
      if (!hasUpper && uFc > ph) uFcPart = Math.max(Math.max(d.mount1 + 2, fins.offset + fins.root + 3), Math.min(ph, uFc));

      const polys = [rect(Ri, R, 0, uFcPart)];
      // porta-motor
      polys.push(rect(d.mi, d.mo, d.mount0, d.mount1));
      // anel batente (topo do porta-motor, por dentro)
      polys.push(coneRing(d.rStop, d.mi + 0.3, d.mount1, 3));
      // anel dianteiro: da parede (ou do ombro) até o porta-motor
      const wallAt = (u) => (hasUpper && u > s.L ? Rs - w : Ri);
      polys.push(coneRing(d.mo - 0.3, wallAt(d.mount1) + 0.3, d.mount1, 3));
      // anel traseiro
      if (hasLower) polys.push(coneRing(d.mi, Ri + 0.3, d.mount0 + 5, 5));
      else polys.push(rect(d.mi, Ri + 0.3, 0, 5));
      // ombro do interestágio + poste que segura o motor de cima
      if (hasUpper) {
        const sh = s.shoulder;
        polys.push(rect(Rs - w, Rs, s.L - 3, s.L + sh));
        polys.push(coneRing(Rs - w, Ri + 0.3, s.L, 3));
        const up = D.st[i - 1];
        const postTop = s.L + up.cav - 0.6;
        const rPostOut = Math.min(up.mi, up.mD / 2) - 0.4, rPostIn = d.rStop;
        if (postTop > d.mount1 + 0.5 && rPostOut - rPostIn > 1.2) polys.push(rect(rPostIn, rPostOut, d.mount1 - 1, postTop));
      }
      const extras = [];
      for (let k = 0; k < fins.n; k++) {
        extras.push({ type: 'fin', ang: 2 * Math.PI * k / fins.n, f: fins, r0: R - w / 2, uAft: fins.offset });
      }
      if (s.lug) extras.push({ type: 'lug', ang: Math.PI / (fins.n || 4), rod: p.launch.rodD || 8, u0: 2, len: Math.min(30, uFcPart - 4), R });

      parts.push({
        id: `aletas-${i}`, name: `${sName}: aletas e motor`, stage: i, qty: 1, polys, extras,
        xAt: xAtAft, flip: false, color: s.color || '#f2f2f2', main: true,
        note: hasUpper
          ? `Traseira para baixo. O ombro de ${s.shoulder} mm entra no estágio de cima e precisa soltar com o próprio peso.`
          : 'Traseira para baixo, aletas apoiadas na mesa. Use brim de 5 mm.'
      });
      // retentor (só no estágio mais baixo: os de cima ficam presos pelo poste do estágio inferior)
      if (last) {
        const rIn = Math.max(d.mD * 0.4, 6), rOut = Ri - 0.4;
        const rs = (d.mo + Ri) / 2;
        parts.push({
          id: `retentor-${i}`, name: `${sName}: retentor do motor`, stage: i, qty: 1,
          polys: [rect(rIn, rOut, -3, -0.6), rect(rIn, rs - 0.8, -0.6, 0), rect(rs + 0.8, rOut, -0.6, 0)],
          extras: [], xAt: xAtAft, flip: false, color: '#333',
          note: `Fura 2 × 2,5 mm no sulco-guia (lados opostos), usa a peça como gabarito no anel traseiro e prende com 2 parafusos M3 × 8.`
        });
      }

      // tubos acima da seção do motor (só no estágio de cima, que tem tubos e baia)
      if (!hasUpper) {
        const segs = [];        // [u0, u1, tipo]
        let uA = uFcPart;
        const bandBot = s.avbay && s.avbay.on ? s.L - s.avbay.pos - s.avbay.band : null;
        const pushTubes = (a, b, label) => {
          if (b - a < 0.5) return;
          const n = Math.ceil((b - a) / ph);
          for (let k = 0; k < n; k++) segs.push([a + (b - a) * k / n, a + (b - a) * (k + 1) / n, label]);
        };
        if (bandBot !== null) {
          pushTubes(uA, bandBot, 'Tubo do motor');
          uA = bandBot + s.avbay.band;
          pushTubes(uA, s.L, 'Tubo do paraquedas');
        } else pushTubes(uA, s.L, 'Tubo superior');
        segs.forEach(([a, b, label], k) => {
          parts.push({
            id: `tubo-${i}-${k}`, name: `${sName}: ${label.toLowerCase()}${segs.filter((q) => q[2] === label).length > 1 ? ' ' + (k + 1) : ''}`,
            stage: i, qty: 1, polys: [rect(Ri, R, a, b)], extras: [], xAt: xAtAft, flip: false, color: s.color || '#f2f2f2',
            note: 'Tubo simples. Imprime em pé, sem suporte.'
          });
        });
        // acopladores colados em cada emenda que não é a baia
        const joints = [];
        const allSegs = [[0, uFcPart, 'fc'], ...segs];
        for (let k = 0; k < allSegs.length - 1; k++) {
          const top = allSegs[k][1], nextBot = allSegs[k + 1][0];
          if (Math.abs(top - nextBot) < 0.01) joints.push(top);
        }
        joints.forEach((uj, k) => {
          const h = 20;
          parts.push({
            id: `acoplador-${i}-${k}`, name: `${sName}: luva de emenda ${k + 1}`, stage: i, qty: 1,
            polys: [rect(Rc - w, Rc, uj - h, uj + h)], extras: [], xAt: xAtAft, flip: false, color: '#999', glue: true,
            note: 'Entra 20 mm em cada tubo. Esta emenda é colada com epóxi.'
          });
        });
        // baia eletrônica
        if (bandBot !== null) {
          const av = s.avbay, uc = bandBot + av.band / 2, h = av.L / 2;
          parts.push({
            id: `baia-${i}`, name: 'Baia eletrônica', stage: i, qty: 1,
            polys: [rect(Rc - w, Rc, uc - h, uc + h), rect(Rc - w, R, bandBot, bandBot + av.band)],
            extras: [], xAt: xAtAft, flip: false, color: '#2b2b2b',
            note: 'Metade entra no tubo de cima e metade no de baixo. Fure 3 × 2 mm na faixa (pressão do altímetro).'
          });
          const hole = 2.4;
          parts.push({
            id: `tampa-baia-${i}`, name: 'Tampa da baia', stage: i, qty: 2,
            polys: [rect(hole, Rc - w - 0.15, uc + h - 4, uc + h), rect(hole, Rc, uc + h, uc + h + 1.6)],
            extras: [], xAt: xAtAft, flip: true, color: '#555',
            note: 'Imprima 2. Furo central para barra roscada M4 com olhal.'
          });
        }
      }
    });
    return { parts, dims: D };
  };

  /* ---------------- volume e centroide ---------------- */
  /* Rasteriza a união dos polígonos (célula h, mm) e soma 2πr·dA.  Retorna mm³ e u médio. */
  G.revolveVolume = (polys, h = 0.1) => {
    // por linhas: une os intervalos [r1, r2] de todos os polígonos e soma π(r2² − r1²)·h
    const bb = bbox(polys);
    let V = 0, Vu = 0;
    const nu = Math.ceil((bb.u1 - bb.u0) / h);
    for (let j = 0; j < nu; j++) {
      const u = bb.u0 + (j + 0.5) * h;
      const iv = [];
      for (const poly of polys) {
        const xs = [];
        for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
          const [xi, yi] = poly[i], [xk, yk] = poly[k];
          if ((yi > u) !== (yk > u)) xs.push((xk - xi) * (u - yi) / (yk - yi) + xi);
        }
        xs.sort((a, b) => a - b);
        for (let q = 0; q + 1 < xs.length; q += 2) iv.push([Math.max(0, xs[q]), Math.max(0, xs[q + 1])]);
      }
      if (!iv.length) continue;
      iv.sort((a, b) => a[0] - b[0]);
      let [a, b] = iv[0], dv = 0;
      for (let q = 1; q < iv.length; q++) {
        if (iv[q][0] <= b) b = Math.max(b, iv[q][1]);
        else { dv += Math.PI * (b * b - a * a) * h; [a, b] = iv[q]; }
      }
      dv += Math.PI * (b * b - a * a) * h;
      V += dv; Vu += dv * u;
    }
    return { V, u: V > 0 ? Vu / V : 0 };
  };

  const finShape = (f) => {      // trapézio (u a partir da traseira da aleta, r a partir da raiz)
    const LEroot = f.root, LEtip = f.root - f.sweep, TEtip = LEtip - f.tip;
    return [[0, 0], [f.root, 0], [LEtip, f.span], [TEtip, f.span]];  // [u, h]
  };
  G.finArea = (f) => (f.root + f.tip) / 2 * f.span;
  G.finCentroidU = (f) => {      // centroide em u (da traseira da raiz)
    const pts = finShape(f);
    let A = 0, cx = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      const c = x0 * y1 - x1 * y0; A += c; cx += (x0 + x1) * c;
    }
    return cx / (3 * A);
  };

  /* massa (g) e centroide (x, mm no foguete) de cada peça */
  G.partMass = (part, body) => {
    const rho = body.density / 1000 * body.fill / 100;   // g/mm³
    const vr = G.revolveVolume(part.polys);
    let m = vr.V * rho, mx = m * part.xAt(vr.u);
    for (const e of part.extras) {
      if (e.type === 'fin') {
        const f = e.f, emb = 0.8;
        const A = G.finArea(f) + f.root * emb;
        const mm = A * f.t * rho;
        m += mm; mx += mm * part.xAt(f.offset + G.finCentroidU(f));
      } else if (e.type === 'lug') {
        const ri = e.rod / 2 + 0.5, ro = ri + 1.4;
        const mm = Math.PI * (ro * ro - ri * ri) * e.len * rho;
        m += mm; mx += mm * part.xAt(e.u0 + e.len / 2);
      }
    }
    return { m: m * part.qty, x: m > 0 ? mx / m : 0 };
  };

  /* ---------------- malhas ---------------- */
  /* marching squares sobre o SDF da união; devolve laços fechados [[r,u],...] */
  G.contours = (polys, h = 0.1) => {
    const bb = bbox(polys);
    // grade deslocada por uma fração irracional: nenhuma aresta cai exatamente sobre a grade
    const r0 = Math.min(0, bb.r0) - 2 * h - 0.3183 * h, u0 = bb.u0 - 2 * h - 0.2718 * h;
    const nr = Math.ceil((bb.r1 - r0) / h) + 3, nu = Math.ceil((bb.u1 - u0) / h) + 3;
    const val = new Float64Array(nr * nu);
    const pbb = polys.map((p) => bbox([p]));
    // 1) dentro/fora por varredura de linhas (rápido e exato)
    const ins = new Uint8Array(nr * nu);
    for (let j = 0; j < nu; j++) {
      const u = u0 + j * h;
      for (const poly of polys) {
        const xs = [];
        for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
          const [xi, yi] = poly[i], [xk, yk] = poly[k];
          if ((yi > u) !== (yk > u)) xs.push((xk - xi) * (u - yi) / (yk - yi) + xi);
        }
        xs.sort((a, b) => a - b);
        for (let q = 0; q + 1 < xs.length; q += 2) {
          const ka = Math.max(0, Math.ceil((xs[q] - r0) / h)), kb = Math.min(nr - 1, Math.floor((xs[q + 1] - r0) / h));
          for (let k = ka; k <= kb; k++) ins[j * nr + k] = 1;
        }
      }
    }
    // 2) distância exata só nos pontos de fronteira (vizinho com estado diferente)
    for (let j = 0; j < nu; j++) {
      for (let k = 0; k < nr; k++) {
        const id = j * nr + k, me = ins[id];
        const border = (k > 0 && ins[id - 1] !== me) || (k < nr - 1 && ins[id + 1] !== me) ||
          (j > 0 && ins[id - nr] !== me) || (j < nu - 1 && ins[id + nr] !== me) ||
          (k > 0 && j > 0 && ins[id - nr - 1] !== me) || (k < nr - 1 && j < nu - 1 && ins[id + nr + 1] !== me) ||
          (k > 0 && j < nu - 1 && ins[id + nr - 1] !== me) || (k < nr - 1 && j > 0 && ins[id - nr + 1] !== me);
        if (!border) { val[id] = me ? -10 * h : 10 * h; continue; }
        const r = r0 + k * h, u = u0 + j * h;
        let dOut = Infinity, dIn = 0;
        for (let q = 0; q < polys.length; q++) {
          const b = pbb[q];
          const ox = Math.max(b.r0 - r, 0, r - b.r1), oy = Math.max(b.u0 - u, 0, u - b.u1);
          if (ox > 3 * h || oy > 3 * h) continue;
          const sd = sdPoly(polys[q], r, u);
          if (sd < 0) dIn = Math.max(dIn, -sd); else dOut = Math.min(dOut, sd);
        }
        // sinal vem da varredura (coerente entre vizinhos); módulo da distância exata
        const mag = me ? Math.max(dIn, 1e-9) : Math.min(dOut, 10 * h);
        val[id] = me ? -mag : Math.max(mag, 1e-9);
      }
    }
    const V = (k, j) => val[j * nr + k];
    const P = new Map();         // id da aresta -> ponto
    const edgePt = (k, j, horiz) => {
      const id = horiz ? `h${k},${j}` : `v${k},${j}`;
      if (!P.has(id)) {
        const a = V(k, j), b = horiz ? V(k + 1, j) : V(k, j + 1);
        const t = a / (a - b);
        const r = r0 + (k + (horiz ? t : 0)) * h, u = u0 + (j + (horiz ? 0 : t)) * h;
        P.set(id, [r, u]);
      }
      return id;
    };
    const adj = new Map();
    const link = (a, b) => {
      if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push(b); adj.get(b).push(a);
    };
    for (let j = 0; j < nu - 1; j++) {
      for (let k = 0; k < nr - 1; k++) {
        const a = V(k, j) < 0, b = V(k + 1, j) < 0, c = V(k + 1, j + 1) < 0, dd = V(k, j + 1) < 0;
        const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (dd ? 8 : 0);
        if (code === 0 || code === 15) continue;
        const B = () => edgePt(k, j, true), Rr = () => edgePt(k + 1, j, false), T = () => edgePt(k, j + 1, true), L = () => edgePt(k, j, false);
        switch (code) {
          case 1: case 14: link(L(), B()); break;
          case 2: case 13: link(B(), Rr()); break;
          case 3: case 12: link(L(), Rr()); break;
          case 4: case 11: link(T(), Rr()); break;
          case 6: case 9: link(B(), T()); break;
          case 7: case 8: link(L(), T()); break;
          case 5: case 10: {
            const center = (V(k, j) + V(k + 1, j) + V(k + 1, j + 1) + V(k, j + 1)) / 4 < 0;
            if ((code === 5) === center) { link(L(), T()); link(B(), Rr()); } else { link(L(), B()); link(T(), Rr()); }
            break;
          }
        }
      }
    }
    // percorre os laços
    const loops = [], seen = new Set();
    for (const start of adj.keys()) {
      if (seen.has(start)) continue;
      const loop = [];
      let prev = null, cur = start;
      while (cur && !seen.has(cur)) {
        seen.add(cur); loop.push(P.get(cur));
        const nb = adj.get(cur);
        const nxt = nb[0] !== prev ? nb[0] : nb[1];
        prev = cur; cur = nxt;
      }
      if (loop.length >= 3) loops.push(loop);
    }
    return loops.map((l) => simplify(l, h * 0.08)).map((l) => l.map(([r, u]) => [Math.max(0, r), u]));
  };

  /* Douglas–Peucker para laço fechado */
  const simplify = (pts, tol) => {
    if (pts.length < 8) return pts;
    const dp = (a, b, out) => {
      let md = -1, mi = -1;
      const [ax, ay] = pts[a], [bx, by] = pts[b];
      const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey || 1e-12;
      for (let i = a + 1; i < b; i++) {
        const wx = pts[i][0] - ax, wy = pts[i][1] - ay;
        const t = U.clamp((wx * ex + wy * ey) / L2, 0, 1);
        const d = Math.hypot(wx - ex * t, wy - ey * t);
        if (d > md) { md = d; mi = i; }
      }
      if (md > tol) { dp(a, mi, out); out.push(pts[mi]); dp(mi, b, out); }
    };
    // divide no ponto mais distante do primeiro
    let far = 0, fd = -1;
    for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
    const loopPts = pts.concat([pts[0]]);
    const out1 = [loopPts[0]];
    const ptsBak = pts;
    // primeira metade
    pts = loopPts;
    dp(0, far, out1); out1.push(loopPts[far]);
    dp(far, loopPts.length - 1, out1);
    pts = ptsBak;
    return out1;
  };

  const loopArea = (l) => { let a = 0; for (let i = 0; i < l.length; i++) { const [x0, y0] = l[i], [x1, y1] = l[(i + 1) % l.length]; a += x0 * y1 - x1 * y0; } return a / 2; };

  /* gira laços em torno do eixo; z = u (ou -u se flip). Retorna array de triângulos [x,y,z]*3 */
  G.revolveMesh = (loops, seg = 128) => {
    // orienta: profundidade par = anti-horário, ímpar = horário
    const oriented = loops.map((l) => {
      const [pr, pu] = l[0];
      let depth = 0;
      for (const o of loops) if (o !== l && ptInPoly(o, pr, pu)) depth++;
      const ccw = loopArea(l) > 0;
      const want = depth % 2 === 0;
      return ccw === want ? l : l.slice().reverse();
    });
    const tris = [];
    const cs = [], sn = [];
    for (let s = 0; s <= seg; s++) { const a = 2 * Math.PI * (s % seg) / seg; cs.push(Math.cos(a)); sn.push(Math.sin(a)); }
    const P = (r, u, s) => [r * cs[s], r * sn[s], u];
    for (const l of oriented) {
      for (let i = 0; i < l.length; i++) {
        const A = l[i], B = l[(i + 1) % l.length];
        if (A[0] === 0 && B[0] === 0) continue;
        for (let s = 0; s < seg; s++) {
          const A0 = P(A[0], A[1], s), A1 = P(A[0], A[1], s + 1), B0 = P(B[0], B[1], s), B1 = P(B[0], B[1], s + 1);
          if (B[0] > 0) tris.push([A0, B1, B0]);
          if (A[0] > 0) tris.push([A0, A1, B1]);
        }
      }
    }
    return tris;
  };

  /* prisma de aleta: plano (u, h) → 3D girado pelo ângulo */
  const finMesh = (e) => {
    const f = e.f, emb = 0.8;
    const sh = finShape(f).map(([uu, hh]) => [uu + e.uAft, hh]);
    // estende a raiz para dentro da parede
    const pts = [[sh[0][0], -emb], [sh[1][0], -emb], sh[2], sh[3]];
    const t2 = f.t / 2, c = Math.cos(e.ang), s = Math.sin(e.ang);
    const to3 = ([uu, hh], side) => {
      const r = e.r0 + hh, y = side * t2;
      return [r * c - y * s, r * s + y * c, uu];
    };
    const top = pts.map((q) => to3(q, 1)), bot = pts.map((q) => to3(q, -1));
    return prism(top, bot);
  };
  /* prisma a partir de duas faces paralelas (mesma ordem) */
  const prism = (top, bot) => {
    const n = top.length, tris = [];
    for (let i = 1; i < n - 1; i++) { tris.push([top[0], top[i], top[i + 1]]); tris.push([bot[0], bot[i + 1], bot[i]]); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tris.push([top[i], bot[i], bot[j]]); tris.push([top[i], bot[j], top[j]]);
    }
    // corrige orientação pelo volume
    return orientOutward(tris);
  };
  const signedVol = (tris) => { let v = 0; for (const [a, b, c] of tris) v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; return v; };
  const orientOutward = (tris) => (signedVol(tris) < 0 ? tris.map(([a, b, c]) => [a, c, b]) : tris);
  G.signedVolume = signedVol;

  const lugMesh = (e) => {
    const ri = e.rod / 2 + 0.5, ro = ri + 1.4;
    const rc = e.R + ro - 0.7;
    const loops = [[[ri, e.u0], [ro, e.u0], [ro, e.u0 + e.len], [ri, e.u0 + e.len]]];
    const t = G.revolveMesh(loops, 32);
    const c = Math.cos(e.ang), s = Math.sin(e.ang);
    return t.map((tri) => tri.map(([x, y, z]) => [x + rc * c, y + rc * s, z]));
  };

  /* malha completa de uma peça, já na orientação de impressão (z ≥ 0) */
  G.partMesh = (part, opt = {}) => {
    const h = opt.res || 0.1, seg = opt.seg || 144;
    let tris = G.revolveMesh(G.contours(part.polys, h), seg);
    for (const e of part.extras) tris = tris.concat(e.type === 'fin' ? finMesh(e) : lugMesh(e));
    if (part.flip) tris = tris.map(([a, b, c]) => [[a[0], -a[1], -a[2]], [b[0], -b[1], -b[2]], [c[0], -c[1], -c[2]]]);
    let zmin = Infinity;
    for (const t of tris) for (const v of t) zmin = Math.min(zmin, v[2]);
    tris = tris.map((t) => t.map(([x, y, z]) => [x, y, z - zmin]));
    return tris;
  };

  G.meshBounds = (tris) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const t of tris) for (const v of t) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); }
    return { min: mn, max: mx, size: mx.map((v, k) => v - mn[k]) };
  };

  /* tamanho de impressão rápido (sem malha): diâmetro máximo e altura */
  G.partEnvelope = (part) => {
    const bb = bbox(part.polys);
    let rMax = bb.r1, u0 = bb.u0, u1 = bb.u1;
    let extent = 2 * rMax, ext2 = 2 * rMax;
    const fins = part.extras.filter((e) => e.type === 'fin');
    if (fins.length) {
      const f = fins[0].f, n = fins.length, reach = fins[0].r0 + f.span;
      // caixa envolvente das aletas
      let xs = [], ys = [];
      for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n; xs.push(reach * Math.cos(a)); ys.push(reach * Math.sin(a)); }
      xs.push(rMax, -rMax); ys.push(rMax, -rMax);
      extent = Math.max(...xs) - Math.min(...xs); ext2 = Math.max(...ys) - Math.min(...ys);
      u0 = Math.min(u0, fins[0].uAft); u1 = Math.max(u1, fins[0].uAft + f.root);
    }
    return { w: extent, d: ext2, h: u1 - u0 };
  };

  /* ---------------- STL binário ---------------- */
  G.toSTL = (tris, name = 'duck-rocket') => {
    const buf = new ArrayBuffer(84 + tris.length * 50);
    const dv = new DataView(buf);
    const hdr = ('Duck Rocket STL ' + name).slice(0, 79);
    for (let i = 0; i < hdr.length; i++) dv.setUint8(i, hdr.charCodeAt(i) & 0x7f);
    dv.setUint32(80, tris.length, true);
    let o = 84;
    for (const [a, b, c] of tris) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      for (const v of [nx, ny, nz]) { dv.setFloat32(o, v, true); o += 4; }
      for (const p of [a, b, c]) for (const v of p) { dv.setFloat32(o, v, true); o += 4; }
      dv.setUint16(o, 0, true); o += 2;
    }
    return new Uint8Array(buf);
  };

  G._internal = { rect, coneRing, ptInPoly, sdPoly, simplify, loopArea, finShape };
  DR.Geo = G;
})(globalThis.DR = globalThis.DR || {});
