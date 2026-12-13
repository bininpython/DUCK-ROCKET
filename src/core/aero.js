/* Duck Rocket — aerodinâmica: CP (Barrowman), massas/CG por configuração e arrasto.
   Configuração k = estágios 0..k ainda presos (0 = só o estágio de cima). */
(function (DR) {
  'use strict';
  const U = DR.U, G = DR.Geo;
  const A = {};

  /* --------- modelo físico (cacheado por versão do projeto) --------- */
  A.build = (proj) => {
    const motorOf = DR.Project.motorOf(proj);
    const { parts, dims } = G.parts(proj, motorOf);
    const D = dims;
    const n = proj.stages.length;
    const stageParts = proj.stages.map(() => []);
    const items = [];      // massas pontuais por estágio (exceto motor)
    for (const p of parts) {
      const m = G.partMass(p, proj.body);
      stageParts[p.stage].push({ name: p.name, m: m.m, x: m.x, part: p });
    }
    proj.stages.forEach((s, i) => {
      const P = D.pos[i];
      for (const it of s.masses) items.push({ stage: i, name: it.name, m: +it.g || 0, x: P.xTop + (+it.pos || 0) });
      if (s.chute && s.chute.on) items.push({ stage: i, name: 'Paraquedas', m: +s.chute.mass || 0, x: P.xTop + (+s.chute.pos || 0) });
    });
    if (proj.nose.ballast > 0) items.push({ stage: 0, name: 'Lastro da coifa', m: +proj.nose.ballast, x: proj.nose.L * 0.42 });
    const stageMass = proj.stages.map((s, i) => {
      const list = stageParts[i].concat(items.filter((it) => it.stage === i));
      const m = U.sum(list, (q) => q.m);
      const x = m > 0 ? U.sum(list, (q) => q.m * q.x) / m : 0;
      return { m, x, list };
    });
    return { proj, parts, dims: D, stageMass, motorOf, n };
  };

  /* motor de um estágio (objeto) e sua posição central */
  A.motorInfo = (M, i) => {
    const s = M.proj.stages[i], m = M.motorOf(s.motorId);
    const P = M.dims.pos[i];
    return { m, xc: m ? P.motorAft - m.L / 2 : P.xBot };
  };

  /* massa e CG de uma configuração (estágios 0..k). tMotor[i] = tempo desde a ignição do motor i (null = cheio) */
  A.massCG = (M, k, tMotor) => {
    let m = 0, mx = 0;
    for (let i = 0; i <= k; i++) {
      const sm = M.stageMass[i];
      m += sm.m; mx += sm.m * sm.x;
      const mi = A.motorInfo(M, i);
      if (mi.m) {
        const t = tMotor ? tMotor[i] : null;
        const mm = t === null || t === undefined ? mi.m.total : DR.Motors.massAt(mi.m, t);
        m += mm; mx += mm * mi.xc;
      }
    }
    return { m, x: m > 0 ? mx / m : 0 };
  };

  /* --------- CP pelo método de Barrowman --------- */
  A.finCNa = (f, R, Mach = 0) => {
    const s = f.span, cr = f.root, ct = f.tip, d = 2 * R;
    const xt = f.sweep;
    const lm = Math.sqrt(s * s + (xt + ct / 2 - cr / 2) ** 2);
    const base = (4 * f.n * (s / d) ** 2) / (1 + Math.sqrt(1 + (2 * lm / (cr + ct)) ** 2));
    const interf = 1 + R / (s + R);
    const beta = Math.sqrt(Math.max(0.2, 1 - Mach * Mach));
    return base * interf / beta;
  };
  A.finXcp = (f) => {   // a partir do bordo de ataque da raiz
    const cr = f.root, ct = f.tip, xt = f.sweep;
    return xt * (cr + 2 * ct) / (3 * (cr + ct)) + (1 / 6) * (cr + ct - cr * ct / (cr + ct));
  };

  A.cp = (M, k, Mach = 0.3) => {
    const p = M.proj, R = M.dims.R;
    const terms = [];
    terms.push({ name: 'Coifa', cn: 2, x: p.nose.L * (G.noseCpFrac[p.nose.shape] || 0.466) });
    for (let i = 0; i <= k; i++) {
      const f = p.stages[i].fins;
      if (f.n > 0 && f.span > 0) terms.push({ name: `Aletas ${i}`, cn: A.finCNa(f, R, Mach), x: M.dims.pos[i].finRootLE + A.finXcp(f) });
    }
    const cn = U.sum(terms, (t) => t.cn);
    return { x: U.sum(terms, (t) => t.cn * t.x) / cn, cn, terms };
  };

  A.configLength = (M, k) => M.dims.pos[k].xBot;

  /* estabilidade (calibres) da configuração k com os motores no estado tMotor */
  A.stability = (M, k, tMotor, Mach = 0.3) => {
    const cg = A.massCG(M, k, tMotor), cp = A.cp(M, k, Mach);
    return { cg: cg.x, cp: cp.x, m: cg.m, cal: (cp.x - cg.x) / (2 * M.dims.R) };
  };

  /* --------- arrasto --------- */
  /* Cd referenciado à área frontal do corpo. thrusting: motor de baixo queimando (reduz arrasto de base) */
  A.cd = (M, k, v, atm, thrusting, opts = {}) => {
    const p = M.proj, R = M.dims.R / 1000, Aref = Math.PI * R * R;
    const L = A.configLength(M, k) / 1000;
    const Mach = v / atm.a;
    const Re = Math.max(1e4, atm.rho * Math.max(v, 0.5) * L / atm.mu);
    const rough = (DR.Project.FINISH[p.body.finish] || DR.Project.FINISH.impresso).rough * 1e-6;
    const cfT = 1 / (1.5 * Math.log(Re) - 5.6) ** 2;
    const cfR = 0.032 * Math.pow(rough / L, 0.2);
    let cf = Math.max(cfT, cfR) * (1 - 0.1 * Mach * Mach);
    // área molhada do corpo
    const nL = p.nose.L / 1000;
    if (M._noseWet === undefined) {
      let w = 0; const N = 30; let prev = [0, 0];
      for (let j = 1; j <= N; j++) { const x = nL * j / N, r = G.noseRadius(p.nose.shape, nL, R, x); w += Math.PI * (r + prev[1]) * Math.hypot(x - prev[0], r - prev[1]); prev = [x, r]; }
      M._noseWet = w;
    }
    const Awb = M._noseWet + 2 * Math.PI * R * (L - nL);
    const fB = L / (2 * R);
    const cdBodyF = cf * (1 + 1 / (2 * fB)) * Awb / Aref;
    // aletas
    let cdFins = 0, cdFinPress = 0, cdLug = 0;
    const qStag = 0.85 * (1 + Mach * Mach / 4 + Mach ** 4 / 40);
    const cdBase = 0.12 + 0.13 * Mach * Mach;
    for (let i = 0; i <= k; i++) {
      const s = p.stages[i], f = s.fins;
      if (f.n > 0 && f.span > 0) {
        const Af = G.finArea(f) * 1e-6, t = f.t / 1000, mac = (f.root + f.tip) / 2 / 1000;
        cdFins += cf * (1 + 2 * t / mac) * 2 * f.n * Af / Aref;
        const front = f.n * t * f.span / 1000 / Aref;
        if (f.profile === 'quadrado') cdFinPress += front * (qStag + cdBase);
        else if (f.profile === 'arredondado') cdFinPress += front * ((Math.pow(Math.max(0.2, 1 - Mach * Mach), -0.417) - 1) + cdBase);
        else cdFinPress += front * 0.02;
      }
      if (s.lug) { const ri = (p.launch.rodD / 2 + 0.5) / 1000, ro = ri + 0.0014; cdLug += 1.2 * Math.PI * (ro * ro - ri * ri) / Aref + cf * 2 * Math.PI * ro * 0.03 / Aref; }
    }
    // coifa (pressão): só a cônica tem valor relevante em subsônico
    let cdNose = 0;
    if (p.nose.shape === 'cone') { const phi = Math.atan(R / nL); cdNose = 0.8 * Math.sin(phi) ** 2; }
    // base
    let baseFrac = 1;
    if (thrusting) { const mi = A.motorInfo(M, k); if (mi.m) baseFrac = Math.max(0, 1 - (mi.m.D / 2000) ** 2 / (R * R)); }
    const cdB = cdBase * baseFrac;
    const cd = (cdBodyF + cdFins + cdFinPress + cdLug + cdNose + cdB) * (opts.factor || 1);
    return { cd, parts: { atrito: cdBodyF + cdFins, aletas: cdFinPress, base: cdB, coifa: cdNose, guias: cdLug }, Aref, Mach };
  };

  DR.Aero = A;
})(globalThis.DR = globalThis.DR || {});
