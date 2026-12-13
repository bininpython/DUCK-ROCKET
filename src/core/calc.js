/* Duck Rocket — calculadoras rápidas (fórmulas usadas nas dicas e na aba Calculadoras) */
(function (DR) {
  'use strict';
  const U = DR.U;
  const C = {};
  const RHO0 = 1.225;

  /* paraquedas: diâmetro (mm) para descer a v (m/s) com massa m (g) */
  C.chuteD = (mG, v, cd = 0.8, rho = RHO0) => 2000 * Math.sqrt((2 * (mG / 1000) * U.G0) / (rho * cd * v * v) / Math.PI);
  C.descentV = (mG, Dmm, cd = 0.8, rho = RHO0) => Math.sqrt((2 * (mG / 1000) * U.G0) / (rho * cd * Math.PI * (Dmm / 2000) ** 2));

  /* velocidade aproximada ao sair da vareta (empuxo constante, sem arrasto) */
  C.rodExit = (F, mG, rod) => { const a = F / (mG / 1000) - U.G0; return a > 0 ? Math.sqrt(2 * a * rod) : 0; };
  C.twr = (F, mG) => F / ((mG / 1000) * U.G0);

  /* classe do motor a partir do impulso total (N·s) */
  C.CLASSES = [['1/4A', 0.625], ['1/2A', 1.25], ['A', 2.5], ['B', 5], ['C', 10], ['D', 20], ['E', 40], ['F', 80], ['G', 160], ['H', 320], ['I', 640], ['J', 1280], ['K', 2560], ['L', 5120], ['M', 10240]];
  C.motorClass = (I) => {
    let lo = 0;
    for (const [c, hi] of C.CLASSES) { if (I <= hi) return { cls: c, lo, hi, pct: Math.round((I - lo) / (hi - lo) * 100) }; lo = hi; }
    return { cls: 'N+', lo, hi: Infinity, pct: 100 };
  };

  /* lastro (g) na posição xb (mm) para atingir "cal" calibres */
  C.ballastFor = (mG, cg, cp, D, cal, xb) => {
    const cgT = cp - cal * D;
    if (cgT >= cg) return 0;
    if (xb >= cgT) return Infinity;
    return mG * (cg - cgT) / (cgT - xb);
  };

  /* energia de impacto (J) */
  C.impact = (mG, v) => 0.5 * (mG / 1000) * v * v;

  /* flutter das aletas — NACA TN 4197 (forma usada pela Apogee).
     G: módulo de cisalhamento (Pa), alt: altitude (m). Retorna m/s */
  C.MATERIALS = {
    pla: { name: 'PLA impresso', G: 1.0e9 },
    petg: { name: 'PETG impresso', G: 0.75e9 },
    abs: { name: 'ABS / ASA impresso', G: 0.8e9 },
    compensado: { name: 'Compensado aeronáutico', G: 0.62e9 },
    balsa: { name: 'Balsa', G: 0.04e9 },
    g10: { name: 'Fibra de vidro G10', G: 2.9e9 },
    carbono: { name: 'Fibra de carbono', G: 5.0e9 }
  };
  C.flutter = (f, Gpa, alt = 0) => {
    const cr = f.root / 1000, ct = f.tip / 1000, b = f.span / 1000, t = f.t / 1000;
    const S = (cr + ct) / 2 * b;
    if (!(S > 0 && t > 0)) return Infinity;
    const AR = b * b / S, lam = ct / cr, c = (cr + ct) / 2;
    const atm = U.atmos(alt);
    const den = (1.337 * AR ** 3 * atm.P * (lam + 1)) / (2 * (AR + 2) * (t / c) ** 3);
    return atm.a * Math.sqrt(Gpa / den);
  };

  /* pressão dinâmica (Pa) */
  C.q = (v, rho = RHO0) => 0.5 * rho * v * v;

  DR.Calc = C;
})(globalThis.DR = globalThis.DR || {});
