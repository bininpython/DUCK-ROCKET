/* Duck Rocket — caixas e suportes para placas: caixa com tampa, suporte simples e trenó para a baia do foguete.
   Também monta o modelo 3D da placa (para ver as medidas reais). */
(function (DR) {
  'use strict';
  const Bd = DR.Boards, S = DR.Solid, U = DR.U;
  const E = {};
  const PILOT = { M3: 2.6, 'M2.5': 2.2, M2: 1.7, 'M1.6': 1.4 };
  const f0 = (v, d = 0) => U.fmt(v, d);

  E.TYPES = {
    caixa: { name: 'Caixa com tampa', desc: 'Caixa fechada com furos para os conectores e tampa de encaixe.' },
    suporte: { name: 'Base com espaçadores', desc: 'Placa plana com os espaçadores nos furos: para prender dentro de outra coisa.' },
    treno: { name: 'Trenó da baia do foguete', desc: 'Base que desliza dentro do tubo do foguete, com abas para parafusar nas tampas da baia.' }
  };
  E.defaults = () => ({ type: 'caixa', wall: 2, floor: 2, clear: 1, standoff: 5, headroom: 0, extra: 0, vents: true, lid: true, tubeD: 0 });

  const compH = (bd) => Math.max(3, ...bd.parts3d.map((p) => p[4]));

  /* modelo da placa (polígonos para a vista 3D), com a face de baixo em z0 */
  E.boardPolys = (bd, x0 = 0, y0 = 0, z0 = 0, part = 'board') => {
    const P = [];
    const t = bd.t, c = bd.color;
    P.push(...S.polys(S.boxes([[x0, y0, z0, x0 + bd.L, y0 + bd.W, z0 + t]], bd.holes.map(([hx, hy]) => [x0 + hx - bd.holeD / 2, y0 + hy - bd.holeD / 2, z0 - 1, x0 + hx + bd.holeD / 2, y0 + hy + bd.holeD / 2, z0 + t + 1])), c, part));
    for (const [x, y, w, d, h, col] of bd.parts3d) P.push(...S.viewBox(x0 + x, y0 + y, z0 + t, x0 + x + w, y0 + y + d, z0 + t + h, col, part));
    return P;
  };

  /* cabe a placa no tubo? acha a altura do trenó que dá mais folga */
  E.sledFit = (bd, o, Ri) => {
    const tp = 3, hs = o.standoff, top = hs + bd.t + compH(bd) + o.headroom;
    let best = null;
    for (let e = 0; e < Ri; e += 0.25) {
      // e = distância do eixo até o topo da base (base abaixo do eixo)
      const zb = -e, zPlateBot = zb - tp, zTop = zb + top;
      if (Math.abs(zPlateBot) >= Ri || Math.abs(zTop) >= Ri) continue;
      const half = (z) => Math.sqrt(Math.max(0, Ri * Ri - z * z));
      const wPlate = 2 * half(zPlateBot) - 1;
      const room = Math.min(half(zb + hs), half(zTop)) * 2 - 1;
      const margin = Math.min(room - bd.W, wPlate - Math.min(bd.W, wPlate));
      if (!best || margin > best.margin) best = { e, wPlate, room, margin, zTop };
    }
    return best;
  };

  /* peças para imprimir */
  E.build = (boardId, opts = {}) => {
    const bd = Bd.board(boardId), o = Object.assign(E.defaults(), opts);
    const parts = [], notes = [], view = [];
    const pilot = PILOT[bd.screw] || 2.2, so = Math.max(5, (bd.holeD || 2) + 3);
    const H0 = o.floor, zBoard = H0 + o.standoff;
    const headroom = Math.max(compH(bd) + 3, o.headroom);
    const grey = [214, 218, 224];
    const noHoles = !bd.holes.length;

    if (o.type === 'caixa' || o.type === 'suporte') {
      const c = o.clear, t = o.wall;
      const ix0 = -c, iy0 = -c, ix1 = bd.L + c, iy1 = bd.W + c + o.extra;
      const ox0 = ix0 - t, oy0 = iy0 - t, ox1 = ix1 + t, oy1 = iy1 + t;
      const Hin = zBoard + bd.t + headroom;
      const add = [], sub = [];
      if (o.type === 'caixa') {
        add.push([ox0, oy0, 0, ox1, oy1, Hin]);
        sub.push([ix0, iy0, H0, ix1, iy1, Hin + 1]);
      } else add.push([ox0, oy0, 0, ox1, oy1, H0]);
      for (const [hx, hy] of bd.holes) {
        add.push([hx - so / 2, hy - so / 2, H0 - 0.01, hx + so / 2, hy + so / 2, zBoard]);
        sub.push([hx - pilot / 2, hy - pilot / 2, H0, hx + pilot / 2, hy + pilot / 2, zBoard + 1]);
      }
      if (noHoles) { // apoios nas bordas e travas laterais
        for (const [y0, y1] of [[-c, 2.2], [bd.W - 2.2, bd.W + c]]) add.push([4, y0, H0 - 0.01, bd.L - 4, y1, zBoard]);
        notes.push(`A ${bd.name} não tem furos de fixação: ela apoia em dois trilhos. Prenda com fita dupla-face ou um ponto de cola quente.`);
      }
      if (o.type === 'caixa') {
        // aberturas dos conectores
        for (const p of bd.ports) {
          const z0 = zBoard + bd.t + p.z - 0.6, z1 = Math.min(Hin + 1, z0 + p.h + 1.2), w = p.w + 1;
          if (p.side === 'x0') sub.push([ox0 - 1, p.c - w / 2, z0, ix0 + 0.5, p.c + w / 2, z1]);
          if (p.side === 'x1') sub.push([ix1 - 0.5, p.c - w / 2, z0, ox1 + 1, p.c + w / 2, z1]);
          if (p.side === 'y0') sub.push([p.c - w / 2, oy0 - 1, z0, p.c + w / 2, iy0 + 0.5, z1]);
          if (p.side === 'y1') sub.push([p.c - w / 2, iy1 - 0.5, z0, p.c + w / 2, oy1 + 1, z1]);
        }
        // ventilação na parede de trás
        if (o.vents) {
          const n = Math.max(2, Math.floor((ix1 - ix0 - 10) / 6));
          for (let k = 0; k < n; k++) { const x = ix0 + 5 + k * 6 + 2; sub.push([x, iy1 - 0.5, Hin - 4 - Math.min(10, headroom - 2), x + 2, oy1 + 1, Hin - 4]); }
        }
        // furo para fios na parede oposta aos conectores
        sub.push([ix1 - 12, oy0 - 1, H0 + 2, ix1 - 4, iy0 + 0.5, H0 + 6]);
      }
      const body = S.boxes(add, sub);
      parts.push({ id: o.type === 'caixa' ? 'caixa' : 'base', name: o.type === 'caixa' ? 'Caixa' : 'Base com espaçadores', tris: body, color: grey, note: 'Imprime como está, com o fundo na mesa. Sem suporte.' });
      view.push(...S.polys(body, grey, 'case'));
      if (o.type === 'caixa' && o.lid) {
        const lt = 2, lip = 3, g = 0.25, lw = 1.6;
        const ladd = [[ox0, oy0, 0, ox1, oy1, lt], [ix0 + g, iy0 + g, lt - 0.01, ix1 - g, iy1 - g, lt + lip]];
        const lsub = [[ix0 + g + lw, iy0 + g + lw, lt, ix1 - g - lw, iy1 - g - lw, lt + lip + 1]];
        if (o.vents) { const cx = (ix0 + ix1) / 2, cy = (iy0 + iy1) / 2; for (let k = -2; k <= 2; k++) lsub.push([cx - 15, cy + k * 5 - 1, -1, cx + 15, cy + k * 5 + 1, lt + 1]); }
        const lid = S.boxes(ladd, lsub);
        parts.push({ id: 'tampa', name: 'Tampa', tris: lid, color: [253, 101, 2], note: 'Imprima com a face lisa na mesa. Encaixe por pressão (folga 0,25 mm).' });
        view.push(...S.polys(lid.map((tr) => tr.map((p) => [p[0], oy0 + oy1 - p[1], Hin + lt + 18 - p[2]])), [253, 101, 2], 'lid', 0.9));
      }
      view.push(...E.boardPolys(bd, 0, 0, zBoard + 0.01));
      const outer = { w: ox1 - ox0, d: oy1 - oy0, h: o.type === 'caixa' ? Hin : zBoard };
      notes.unshift(`Medida externa: ${f0(outer.w)} × ${f0(outer.d)} × ${f0(outer.h, 1)} mm. Parafusos ${bd.screw || '—'} autoatarraxantes (furo-piloto ${U.fmt(pilot, 1)} mm).`);
      return { parts, view, notes, outer, fit: true };
    }

    // ---------- trenó para a baia do foguete ----------
    const Ri = (o.tubeD || 50) / 2;
    const fit = E.sledFit(bd, o, Ri);
    const tp = 3, tab = 10, Ls = bd.L + 2 * 4;
    const ok = fit && fit.margin >= 0;
    const wPlate = fit ? Math.max(10, fit.wPlate) : bd.W + 4;
    const yc = bd.W / 2;
    const add = [[-4 - tab, yc - wPlate / 2, 0, Ls - 4 + tab, yc + wPlate / 2, tp]];
    const sub = [];
    for (const [hx, hy] of bd.holes) {
      add.push([hx - so / 2, hy - so / 2, tp - 0.01, hx + so / 2, hy + so / 2, tp + o.standoff]);
      sub.push([hx - pilot / 2, hy - pilot / 2, tp, hx + pilot / 2, hy + pilot / 2, tp + o.standoff + 1]);
    }
    if (noHoles) for (const [y0, y1] of [[0, 2.2], [bd.W - 2.2, bd.W]]) add.push([4, y0, tp - 0.01, bd.L - 4, y1, tp + o.standoff]);
    // nervuras nas bordas (rigidez) e furos M3 nas abas
    add.push([-4, yc - wPlate / 2, tp - 0.01, Ls - 4, yc - wPlate / 2 + 2, tp + 3], [-4, yc + wPlate / 2 - 2, tp - 0.01, Ls - 4, yc + wPlate / 2, tp + 3]);
    for (const x of [-4 - tab / 2, Ls - 4 + tab / 2]) sub.push([x - 1.7, yc - 1.7, -1, x + 1.7, yc + 1.7, tp + 1]);
    const sled = S.boxes(add, sub);
    parts.push({ id: 'treno', name: 'Trenó da baia', tris: sled, color: [214, 218, 224], note: 'Base na mesa, sem suporte. Prenda as abas nas tampas da baia com parafusos M3.' });
    // vista: trenó dentro do tubo (transparente), centrado no eixo
    const zAxis = tp + (fit ? fit.e : Ri / 2);
    view.push(...S.polys(sled, [214, 218, 224], 'sled'));
    view.push(...E.boardPolys(bd, 0, 0, tp + o.standoff + 0.01));
    const tubeP = [];
    const n = 40, x0 = -4 - tab - 6, x1 = Ls - 4 + tab + 6;
    for (let j = 0; j < n; j++) {
      const a0 = 2 * Math.PI * j / n, a1 = 2 * Math.PI * (j + 1) / n, R = Ri + 1.6;
      const P = (a, x) => [x, yc + R * Math.cos(a), zAxis + R * Math.sin(a)];
      tubeP.push({ pts: [P(a0, x0), P(a1, x0), P(a1, x1), P(a0, x1)], color: [240, 240, 240], part: 'tube', alpha: 0.13 });
    }
    view.push(...tubeP);
    notes.unshift(ok ? `Cabe no tubo de Ø interno ${f0(2 * Ri, 1)} mm com ${U.fmt(fit.margin, 1)} mm de folga. Base de ${f0(wPlate, 1)} mm de largura, ${f0(fit.e, 1)} mm abaixo do eixo.`
      : `Não cabe: a ${bd.name} (${f0(bd.W, 1)} mm de largura) é larga demais para um tubo de Ø ${f0(2 * Ri, 1)} mm. Use um foguete mais largo ou uma placa menor (Nano, Pico, ESP32).`);
    return { parts, view, notes, outer: { w: x1 - x0, d: wPlate, h: tp + o.standoff }, fit: ok };
  };

  E.fitsBed = (tris, print) => { const b = S.bounds(tris); return (b.w <= print.w && b.d <= print.d && b.h <= print.h) || (b.w <= print.d && b.d <= print.w && b.h <= print.h); };

  DR.Enclosure = E;
})(globalThis.DR = globalThis.DR || {});
