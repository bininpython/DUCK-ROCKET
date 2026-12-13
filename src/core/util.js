/* Duck Rocket — utilidades compartilhadas (sem dependências) */
(function (DR) {
  'use strict';
  const U = {};

  U.G0 = 9.80665;
  U.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.clone = (o) => JSON.parse(JSON.stringify(o));
  U.uid = () => Math.random().toString(36).slice(2, 9);
  U.sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + f(x), 0);

  /* Interpola linearmente numa tabela [[x,y],...] ordenada por x. Fora da faixa: extremos. */
  U.interp = (tab, x) => {
    if (!tab.length) return 0;
    if (x <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) {
      if (x <= tab[i][0]) {
        const [x0, y0] = tab[i - 1], [x1, y1] = tab[i];
        return x1 === x0 ? y1 : y0 + (y1 - y0) * (x - x0) / (x1 - x0);
      }
    }
    return tab[tab.length - 1][1];
  };

  /* Números no formato brasileiro */
  U.fmt = (v, d = 0) => {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  };

  /* Atmosfera padrão (ISA) — h em m acima do nível do mar, deltaT em K em relação à ISA */
  U.atmos = (h, deltaT = 0) => {
    const hh = Math.max(-500, Math.min(h, 11000));
    const Tisa = 288.15 - 0.0065 * hh;
    const P = 101325 * Math.pow(Tisa / 288.15, 5.25588);
    const T = Tisa + deltaT;
    const rho = P / (287.05 * T);
    const a = Math.sqrt(1.4 * 287.05 * T);
    const mu = 1.458e-6 * Math.pow(T, 1.5) / (T + 110.4);
    return { T, P, rho, a, mu };
  };

  DR.U = U;
})(globalThis.DR = globalThis.DR || {});
