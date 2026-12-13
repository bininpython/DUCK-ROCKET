/* Duck Rocket — projetista de motor de propelente "candy" (KNSU, KNDX, KNSB)
   Modelo de equilíbrio quase-estacionário para grãos BATES (cilindros com furo central).
   Taxa de queima r = a · P^n  (r em mm/s, P em MPa absolutos), coeficientes de R. Nakka.
   ESTIMATIVA EDUCATIVA: sempre valide com teste estático em bancada. */
(function (DR) {
  'use strict';
  const U = DR.U;
  const K = {};

  K.PROPELLANTS = {
    KNSU: {
      name: 'KNSU (65% KNO₃ / 35% sacarose)', rho: 1.889, k: 1.1361, T: 1720, Mw: 39.86,
      rate: [[0.103, 0.807, 10.708, 0.625], [0.807, 1.503, 8.763, -0.314], [1.503, 3.792, 7.852, -0.013],
             [3.792, 7.033, 3.907, 0.535], [7.033, 10.67, 9.653, 0.064]]
    },
    KNDX: {
      name: 'KNDX (65% KNO₃ / 35% dextrose)', rho: 1.879, k: 1.1308, T: 1710, Mw: 42.39,
      rate: [[0.103, 0.779, 8.875, 0.619], [0.779, 2.572, 7.553, -0.009], [2.572, 5.930, 3.841, 0.688],
             [5.930, 8.502, 17.20, -0.148], [8.502, 11.20, 4.775, 0.442]]
    },
    KNSB: {
      name: 'KNSB (65% KNO₃ / 35% sorbitol)', rho: 1.841, k: 1.1361, T: 1600, Mw: 39.90,
      rate: [[0.103, 11.0, 8.26, 0.319]]
    }
  };

  K.rate = (prop, Pmpa) => {
    const t = prop.rate;
    let row = t[0];
    for (const r of t) { if (Pmpa >= r[0]) row = r; }
    if (Pmpa > t[t.length - 1][1]) row = t[t.length - 1];
    return row[2] * Math.pow(Math.max(Pmpa, 0.101), row[3]); // mm/s
  };

  /* c* ideal (m/s) */
  K.cstar = (prop) => {
    const k = prop.k, R = 8314.46 / prop.Mw;
    const G = Math.sqrt(k) * Math.pow(2 / (k + 1), (k + 1) / (2 * (k - 1)));
    return Math.sqrt(R * prop.T) / G;
  };

  /* Mach de saída supersônico para razão de áreas eps */
  K.exitMach = (eps, k) => {
    if (eps <= 1.0001) return 1;
    let lo = 1.0001, hi = 20;
    const f = (M) => (1 / M) * Math.pow((2 / (k + 1)) * (1 + (k - 1) / 2 * M * M), (k + 1) / (2 * (k - 1))) - eps;
    for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  };

  /* coeficiente de empuxo ideal com expansão para Pa */
  K.thrustCoef = (Pc, Pa, eps, k) => {
    if (Pc <= Pa * 1.2) return 0;
    const Me = K.exitMach(eps, k);
    const pr = Math.pow(1 + (k - 1) / 2 * Me * Me, -k / (k - 1)); // Pe/Pc
    const Pe = pr * Pc;
    const mom = Math.sqrt((2 * k * k / (k - 1)) * Math.pow(2 / (k + 1), (k + 1) / (k - 1)) * (1 - Math.pow(pr, (k - 1) / k)));
    return Math.max(0, mom + (Pe - Pa) / Pc * eps);
  };

  K.defaults = () => ({
    name: 'KNSU-novo', propellant: 'KNSU',
    caseOD: 25, caseID: 19.5, caseL: 110, caseMass: 30,      // mm, mm, mm, g (tubo + bocal + tampas)
    grains: 2, grainOD: 19, grainL: 34, core: 8, inhibitEnds: false,
    throat: 5.5, exit: 12,                                  // mm
    densityRatio: 0.92, effCstar: 0.90, effNozzle: 0.85,    // fração da densidade ideal e eficiências
    Pa: 0.101325                                            // MPa ambiente
  });

  /* Simula a queima. Retorna curva, pressão, Kn e indicadores. */
  K.simulate = (d) => {
    const prop = K.PROPELLANTS[d.propellant] || K.PROPELLANTS.KNSU;
    const errors = [];
    const D = d.grainOD, d0 = d.core, L0 = d.grainL, n = Math.max(1, Math.round(d.grains));
    if (!(D > 0 && L0 > 0 && n > 0)) errors.push('Dimensões do grão inválidas.');
    if (!(d0 >= 0 && d0 < D)) errors.push('O furo do grão precisa ser menor que o diâmetro do grão.');
    if (!(d.throat > 0)) errors.push('Garganta do bocal inválida.');
    if (d.grainOD > d.caseID) errors.push('O grão é mais largo que o interior do tubo.');
    if (n * L0 > d.caseL) errors.push('Os grãos não cabem no comprimento do tubo.');
    if (errors.length) return { ok: false, errors };

    const rhoP = prop.rho * 1000 * d.densityRatio;            // kg/m³
    const cs = K.cstar(prop) * d.effCstar;                    // m/s
    const At = Math.PI / 4 * (d.throat / 1000) ** 2;          // m²
    const eps = Math.max(1, (d.exit / d.throat) ** 2);
    const Pa = d.Pa * 1e6;
    const kN = prop.k;

    const grainVol = (x) => {               // volume (m³) de um grão após regressão x (mm)
      const dd = d0 + 2 * x, L = d.inhibitEnds ? L0 : L0 - 2 * x;
      if (dd >= D || L <= 0) return 0;
      return Math.PI / 4 * (D * D - dd * dd) * L * 1e-9;
    };
    const burnArea = (x) => {               // área de queima total (m²)
      const dd = d0 + 2 * x, L = d.inhibitEnds ? L0 : L0 - 2 * x;
      if (dd >= D || L <= 0) return 0;
      let A = Math.PI * dd * L;
      if (!d.inhibitEnds) A += 2 * Math.PI / 4 * (D * D - dd * dd);
      return A * 1e-6 * n;
    };

    const solveP = (Ab) => {                // equilíbrio: geração = vazão pelo bocal
      const f = (P) => rhoP * Ab * K.rate(prop, P / 1e6) / 1000 - P * At / cs;
      let lo = Pa, hi = 30e6;
      if (f(lo) <= 0) return Pa;
      for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    };

    const web = d.inhibitEnds ? (D - d0) / 2 : Math.min((D - d0) / 2, L0 / 2);
    const steps = 240;
    const dx = web / steps;
    const propMass = grainVol(0) * n * rhoP * 1000;           // g
    const out = { t: [], F: [], P: [], Kn: [] };
    let t = 0, I = 0, Pmax = 0, Fmax = 0, KnMax = 0, KnMin = Infinity;
    const Kn0 = burnArea(0) / At;
    const portRatio = (Math.PI / 4 * (d0 / 1000) ** 2) / At;
    let maxFlux = 0;

    for (let i = 0; i <= steps; i++) {
      const x = Math.min(i * dx, web * 0.999);
      const Ab = burnArea(x);
      if (Ab <= 0) break;
      const P = solveP(Ab);
      const r = K.rate(prop, P / 1e6) / 1000;                  // m/s
      const Cf = K.thrustCoef(P, Pa, eps, kN);
      const F = Cf * P * At * d.effNozzle;
      const Kn = Ab / At;
      // fluxo de massa no fim do último grão (kg/m²/s)
      const portA = Math.PI / 4 * ((d0 + 2 * x) / 1000) ** 2;
      const mdot = rhoP * Ab * r;
      if (portA > 0) maxFlux = Math.max(maxFlux, mdot / portA);
      out.t.push(t); out.F.push(F); out.P.push(P / 1e6); out.Kn.push(Kn);
      Pmax = Math.max(Pmax, P); Fmax = Math.max(Fmax, F); KnMax = Math.max(KnMax, Kn); KnMin = Math.min(KnMin, Kn);
      if (i < steps) {
        const dt = (dx / 1000) / r;
        const Ab2 = burnArea(Math.min((i + 1) * dx, web * 0.999));
        const P2 = Ab2 > 0 ? solveP(Ab2) : Pa;
        const F2 = Ab2 > 0 ? K.thrustCoef(P2, Pa, eps, kN) * P2 * At * d.effNozzle : 0;
        I += (F + F2) / 2 * dt;
        t += dt;
      }
    }
    // cauda: despressurização rápida (~60 ms)
    const tail = 0.06, lastF = out.F[out.F.length - 1] || 0;
    for (let j = 1; j <= 6; j++) {
      const tt = t + tail * j / 6;
      const ff = lastF * Math.exp(-4 * j / 6) * (1 - j / 6);
      out.t.push(tt); out.F.push(ff); out.P.push(d.Pa + (out.P[out.P.length - 1] - d.Pa) * Math.exp(-4 * j / 6)); out.Kn.push(0);
    }
    I += lastF * tail * 0.25;
    const burn = out.t[out.t.length - 1];

    // curva compacta (até ~30 pontos) para o motor
    const curve = [];
    const N = 28;
    for (let j = 1; j <= N; j++) {
      const tt = burn * j / N;
      curve.push([+tt.toFixed(4), +U.interp(out.t.map((v, i) => [v, out.F[i]]), tt).toFixed(3)]);
    }
    curve[curve.length - 1][1] = 0;

    const warnings = [];
    const Pm = Pmax / 1e6;
    if (Pm > 4) warnings.push({ area: 'Motor', lvl: 'perigo', msg: `Pressão máxima de ${U.fmt(Pm, 1)} MPa: alta demais para um tubo de papelão. Aumente a garganta do bocal ou reduza o Kn.` });
    else if (Pm > 2) warnings.push({ area: 'Motor', lvl: 'atencao', msg: `Pressão máxima de ${U.fmt(Pm, 1)} MPa: elevada para papelão. Faça teste estático atrás de proteção.` });
    if (Pm < 0.35) warnings.push({ area: 'Motor', lvl: 'atencao', msg: 'Pressão muito baixa: a queima fica irregular e o empuxo fraco. Diminua a garganta ou aumente o Kn.' });
    if (portRatio < 2) warnings.push({ area: 'Motor', lvl: 'atencao', msg: `Relação porta/garganta de ${U.fmt(portRatio, 1)} (ideal ≥ 2): risco de queima erosiva e pico de pressão. Aumente o furo do grão.` });
    if (maxFlux > 900) warnings.push({ area: 'Motor', lvl: 'atencao', msg: `Fluxo de massa de ${U.fmt(maxFlux)} kg/m²·s: risco de queima erosiva.` });
    if (d.exit < d.throat) warnings.push({ area: 'Motor', lvl: 'atencao', msg: 'A saída do bocal é menor que a garganta.' });
    if (n * L0 > d.caseL - 10) warnings.push({ area: 'Motor', lvl: 'info', msg: 'Sobra menos de 10 mm no tubo para bocal e tampa.' });

    const total = propMass + d.caseMass;
    return {
      ok: true, errors: [], warnings, series: out, curve,
      burnTime: burn, impulse: I, Fmax, Favg: I / burn, Pmax: Pm, Kn0, KnMax, KnMin,
      propMass, totalMass: total, isp: I / (propMass / 1000 * U.G0), portRatio, maxFlux,
      cls: DR.Motors.classOf(I)
    };
  };

  /* Constrói um objeto de motor da biblioteca a partir do projeto do motor */
  K.toMotor = (d, res, id) => ({
    id: id || 'knsu-' + U.uid(),
    name: (d.name || (res.cls + Math.round(res.Favg) + '-' + d.propellant)).replace(/\s+/g, '-'),
    maker: 'DIY-' + d.propellant, D: d.caseOD, L: d.caseL, delays: 'P',
    prop: +res.propMass.toFixed(1), total: +res.totalMass.toFixed(1),
    curve: res.curve.map((p) => p.slice()),
    note: `Projetado no Duck Rocket: ${d.grains} grão(s) ${d.grainOD}×${d.grainL} mm, furo ${d.core} mm, garganta ${d.throat} mm. ESTIMATIVA: valide com teste estático.`,
    source: 'projetado', design: U.clone(d)
  });

  DR.KNSU = K;
})(globalThis.DR = globalThis.DR || {});
