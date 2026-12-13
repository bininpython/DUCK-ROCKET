/* Duck Rocket — sólidos para impressão 3D: grade de células (sólido único e fechado), tubos, cilindros e transformações.
   Uma peça é descrita por caixas que somam (add) e caixas que tiram (sub). A grade usa todas as coordenadas das caixas,
   então o resultado é uma malha fechada (manifold), sem sobreposição, pronta para o fatiador. */
(function (DR) {
  'use strict';
  const S = {};

  /* sólido a partir de caixas: add/sub = [[x0,y0,z0,x1,y1,z1], ...] */
  S.boxes = (add, sub = []) => {
    const uniq = (a) => [...new Set(a.map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
    const xs = uniq([...add, ...sub].flatMap((b) => [b[0], b[3]]));
    const ys = uniq([...add, ...sub].flatMap((b) => [b[1], b[4]]));
    const zs = uniq([...add, ...sub].flatMap((b) => [b[2], b[5]]));
    const nx = xs.length - 1, ny = ys.length - 1, nz = zs.length - 1;
    const inside = (b, x, y, z) => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5];
    const fill = new Uint8Array(Math.max(0, nx * ny * nz));
    const id = (i, j, k) => (k * ny + j) * nx + i;
    for (let k = 0; k < nz; k++) {
      const z = (zs[k] + zs[k + 1]) / 2;
      const A = add.filter((b) => z > b[2] && z < b[5]), Sb = sub.filter((b) => z > b[2] && z < b[5]);
      for (let j = 0; j < ny; j++) {
        const y = (ys[j] + ys[j + 1]) / 2;
        for (let i = 0; i < nx; i++) {
          const x = (xs[i] + xs[i + 1]) / 2;
          if (A.some((b) => inside(b, x, y, z)) && !Sb.some((b) => inside(b, x, y, z))) fill[id(i, j, k)] = 1;
        }
      }
    }
    const on = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && fill[id(i, j, k)] === 1;
    const V = (i, j, k) => [xs[i], ys[j], zs[k]];
    const tris = [];
    const quad = (a, b, c, d) => { tris.push([a, b, c], [a, c, d]); };
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (!on(i, j, k)) continue;
      if (!on(i - 1, j, k)) quad(V(i, j, k), V(i, j, k + 1), V(i, j + 1, k + 1), V(i, j + 1, k));
      if (!on(i + 1, j, k)) quad(V(i + 1, j, k), V(i + 1, j + 1, k), V(i + 1, j + 1, k + 1), V(i + 1, j, k + 1));
      if (!on(i, j - 1, k)) quad(V(i, j, k), V(i + 1, j, k), V(i + 1, j, k + 1), V(i, j, k + 1));
      if (!on(i, j + 1, k)) quad(V(i, j + 1, k), V(i, j + 1, k + 1), V(i + 1, j + 1, k + 1), V(i + 1, j + 1, k));
      if (!on(i, j, k - 1)) quad(V(i, j, k), V(i, j + 1, k), V(i + 1, j + 1, k), V(i + 1, j, k));
      if (!on(i, j, k + 1)) quad(V(i, j, k + 1), V(i + 1, j, k + 1), V(i + 1, j + 1, k + 1), V(i, j + 1, k + 1));
    }
    return tris;
  };

  /* tubo (anel) vertical: centro (cx, cy), raios externo/interno */
  S.tube = (cx, cy, z0, z1, R, r, n = 32) => {
    const t = [];
    const P = (rad, a, z) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a), z];
    for (let j = 0; j < n; j++) {
      const a0 = 2 * Math.PI * j / n, a1 = 2 * Math.PI * (j + 1) / n;
      t.push([P(R, a0, z0), P(R, a1, z0), P(R, a1, z1)], [P(R, a0, z0), P(R, a1, z1), P(R, a0, z1)]);
      if (r > 0) {
        t.push([P(r, a0, z0), P(r, a1, z1), P(r, a1, z0)], [P(r, a0, z0), P(r, a0, z1), P(r, a1, z1)]);
        t.push([P(R, a0, z1), P(R, a1, z1), P(r, a1, z1)], [P(R, a0, z1), P(r, a1, z1), P(r, a0, z1)]);
        t.push([P(R, a0, z0), P(r, a1, z0), P(R, a1, z0)], [P(R, a0, z0), P(r, a0, z0), P(r, a1, z0)]);
      } else {
        t.push([[cx, cy, z1], P(R, a0, z1), P(R, a1, z1)], [[cx, cy, z0], P(R, a1, z0), P(R, a0, z0)]);
      }
    }
    return t;
  };

  S.map = (tris, f) => tris.map((tr) => tr.map(f));
  S.move = (tris, dx, dy, dz) => S.map(tris, (p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
  S.rotZ = (tris, a, cx = 0, cy = 0) => { const c = Math.cos(a), s = Math.sin(a); return S.map(tris, (p) => [cx + (p[0] - cx) * c - (p[1] - cy) * s, cy + (p[0] - cx) * s + (p[1] - cy) * c, p[2]]); };
  S.flipZ = (tris, h) => tris.map(([a, b, c]) => [[a[0], -a[1], h - a[2]], [b[0], -b[1], h - b[2]], [c[0], -c[1], h - c[2]]]);
  S.volume = (tris) => { let v = 0; for (const [a, b, c] of tris) v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; return v; };
  S.bounds = (tris) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const t of tris) for (const p of t) for (let k = 0; k < 3; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; }
    return { mn, mx, w: mx[0] - mn[0], d: mx[1] - mn[1], h: mx[2] - mn[2] };
  };
  /* coloca na mesa: z mínimo = 0, centrado em XY */
  S.onBed = (tris) => { const b = S.bounds(tris); return S.move(tris, -(b.mn[0] + b.mx[0]) / 2, -(b.mn[1] + b.mx[1]) / 2, -b.mn[2]); };
  /* para a vista 3D */
  S.polys = (tris, color, part, alpha = 1) => tris.map((t) => ({ pts: t, color, part, alpha }));
  /* caixa colorida só para visualização (6 faces) */
  S.viewBox = (x0, y0, z0, x1, y1, z1, color, part, alpha = 1) => S.polys(S.boxes([[x0, y0, z0, x1, y1, z1]]), color, part, alpha);
  S.viewCyl = (cx, cy, z0, z1, r, color, part, alpha = 1, n = 24) => S.polys(S.tube(cx, cy, z0, z1, r, 0, n), color, part, alpha);

  DR.Solid = S;
})(globalThis.DR = globalThis.DR || {});
