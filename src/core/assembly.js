/* Duck Rocket — modelo 3D do foguete montado (para o visualizador CAD).
   Eixo do foguete em X (0 = ponta da coifa), Z para cima. Devolve polígonos com cor e linhas de contorno. */
(function (DR) {
  'use strict';
  const G = DR.Geo, A = DR.Aero;
  const Asm = {};

  const hex = (h, def) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return def; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

  Asm.build = (M, opt = {}) => {
    const p = M.proj, D = M.dims, R = D.R;
    const SEG = opt.seg || 40;
    const polys = [], lines = [];
    const noseC = hex(p.nose.color, [253, 101, 2]);
    const ang = (j) => 2 * Math.PI * j / SEG;
    const ring = (x, r, j) => [x, r * Math.cos(ang(j)), r * Math.sin(ang(j))];

    /* superfície de revolução a partir de um perfil [[x, r], …] */
    const revolve = (prof, color, part, alpha = 1) => {
      for (let i = 0; i < prof.length - 1; i++) {
        const [x0, r0] = prof[i], [x1, r1] = prof[i + 1];
        for (let j = 0; j < SEG; j++) {
          const pts = [ring(x0, r0, j), ring(x1, r1, j), ring(x1, r1, j + 1), ring(x0, r0, j + 1)];
          if (r0 < 1e-6) pts.splice(0, 1); else if (r1 < 1e-6) pts.splice(1, 1);
          polys.push({ pts, color, part, alpha, shell: true });
        }
      }
    };
    const circle = (x, r, color = 'edge') => { for (let j = 0; j < SEG; j++) lines.push({ a: ring(x, r, j), b: ring(x, r, j + 1), color }); };
    const disc = (x, r, color, part, facingAft) => {
      for (let j = 0; j < SEG; j++) {
        const pts = [[x, 0, 0], ring(x, r, j), ring(x, r, j + 1)];
        if (!facingAft) pts.reverse();
        polys.push({ pts, color, part, alpha: 1 });
      }
    };
    const tube = (x0, x1, r, color, part, alpha = 1, step = 18) => {
      const n = Math.max(1, Math.ceil((x1 - x0) / step)), prof = [];
      for (let i = 0; i <= n; i++) prof.push([x0 + (x1 - x0) * i / n, r]);
      revolve(prof, color, part, alpha);
    };

    /* coifa */
    const Ln = p.nose.L, prof = [];
    const N = 30;
    for (let i = 0; i <= N; i++) { const x = Ln * (1 - Math.cos(Math.PI / 2 * i / N)); prof.push([x, Math.max(0, G.noseRadius(p.nose.shape, Ln, R, x))]); }
    prof[0][1] = 0;
    const xr = opt.xray ? 0.22 : 1;
    revolve(prof, noseC, 'nose', xr);
    circle(Ln, R);

    /* estágios */
    p.stages.forEach((s, i) => {
      const P = D.pos[i], col = hex(s.color, [244, 244, 242]);
      tube(P.xTop, P.xBot, R, col, `stage-${i}`, xr);
      circle(P.xTop, R); circle(P.xBot, R);
      if (i === 0 && s.avbay && s.avbay.on) {
        const a = P.xTop + s.avbay.pos, b = a + s.avbay.band;
        tube(a, b, R + 0.25, [24, 28, 36], 'avbay-0', 1, 50);
        circle(a, R + 0.25); circle(b, R + 0.25);
      }
      if (i === p.stages.length - 1) disc(P.xBot, R, [60, 64, 72], `stage-${i}`, true);

      /* aletas: prisma do trapézio, subdividido para ordenar bem a profundidade */
      const f = s.fins;
      if (f.n > 0) {
        const te = P.xBot - f.offset, le = te - f.root;
        const r0 = R - 0.4, t = f.t / 2;
        const Q = [[le, r0], [le + f.sweep, R + f.span], [le + f.sweep + f.tip, R + f.span], [te, r0]];
        const bil = (u, v) => { // u ao longo da corda, v ao longo da envergadura
          const a = [Q[0][0] + (Q[3][0] - Q[0][0]) * u, Q[0][1]], b = [Q[1][0] + (Q[2][0] - Q[1][0]) * u, Q[1][1]];
          return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
        };
        for (let k = 0; k < f.n; k++) {
          const th = 2 * Math.PI * k / f.n + Math.PI / 2;
          const er = [0, Math.cos(th), Math.sin(th)], et = [0, -Math.sin(th), Math.cos(th)];
          const P3 = ([x, r], side) => [x, r * er[1] + side * t * et[1], r * er[2] + side * t * et[2]];
          const NU = 5, NV = 5;
          for (const side of [1, -1]) {
            for (let a = 0; a < NU; a++) for (let b = 0; b < NV; b++) {
              const pts = [bil(a / NU, b / NV), bil((a + 1) / NU, b / NV), bil((a + 1) / NU, (b + 1) / NV), bil(a / NU, (b + 1) / NV)].map((q) => P3(q, side));
              if (side < 0) pts.reverse();
              polys.push({ pts, color: noseC, part: `fins-${i}`, alpha: 1 });
            }
            for (let q = 0; q < 4; q++) lines.push({ a: P3(Q[q], side), b: P3(Q[(q + 1) % 4], side), color: 'fin' });
          }
          // bordas (espessura)
          for (let q = 0; q < 3; q++) {
            const a = Q[q], b = Q[q + 1];
            const pts = [P3(a, 1), P3(a, -1), P3(b, -1), P3(b, 1)];
            polys.push({ pts, color: noseC.map((c) => c * 0.85), part: `fins-${i}`, alpha: 1 });
          }
        }
      }
      /* guia de lançamento */
      if (s.lug) {
        const th = Math.PI / (f.n || 4) + Math.PI / 2, rl = (p.launch.rodD || 8) / 2 + 1.4, rc = R + rl;
        const cx = rc * Math.cos(th), cz = rc * Math.sin(th);
        const x1 = P.xBot - 4, x0 = x1 - 30;
        for (let j = 0; j < 16; j++) {
          const a0 = 2 * Math.PI * j / 16, a1 = 2 * Math.PI * (j + 1) / 16;
          const pt = (x, a) => [x, cx + rl * Math.cos(a), cz + rl * Math.sin(a)];
          polys.push({ pts: [pt(x0, a0), pt(x1, a0), pt(x1, a1), pt(x0, a1)], color: [200, 204, 210], part: `lug-${i}`, alpha: 1 });
        }
      }
      /* interior (modo raio-X) */
      if (opt.xray) {
        const mi = A.motorInfo(M, i);
        if (mi.m) { const r = mi.m.D / 2; tube(P.motorFwd, P.motorAft, r, [150, 156, 166], `motor-${i}`, 1, 25); disc(P.motorFwd, r, [150, 156, 166], `motor-${i}`, false); }
        if (s.chute && s.chute.on) { const x = P.xTop + s.chute.pos; tube(x - R * 0.5, x + R * 0.5, R * 0.62, [253, 101, 2], `chute-${i}`, 1, 30); }
        s.masses.forEach((m, j) => {
          const x = P.xTop + (+m.pos || 0), h = Math.max(4, 3.2 * Math.cbrt(+m.g || 1)) / 2;
          box(polys, x, h, [255, 210, 63], `mass-${i}-${j}`);
        });
      }
    });
    if (opt.xray && p.nose.ballast > 0) box(polys, p.nose.L * 0.42, Math.max(3, 3 * Math.cbrt(p.nose.ballast)) / 2, [120, 124, 132], 'ballast');
    const span = Math.max(0, ...p.stages.map((s) => (s.fins.n ? s.fins.span : 0)));
    return { polys, lines, L: D.length, R, rmax: R + span };
  };

  function box(polys, x, h, color, part) {
    const v = (a, b, c) => [x + a * h, b * h, c * h];
    const F = [[[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]], [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]],
      [[-1, -1, -1], [-1, -1, 1], [1, -1, 1], [1, -1, -1]], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]],
      [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, 1], [-1, 1, 1], [1, 1, 1], [1, -1, 1]]];
    for (const f of F) polys.push({ pts: f.map((q) => v(...q)), color, part, alpha: 1 });
  }

  DR.Asm = Asm;
})(globalThis.DR = globalThis.DR || {});
