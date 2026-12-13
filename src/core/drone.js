/* Duck Rocket — drones multirrotor: biblioteca de peças, geometria do frame (STL), massa, empuxo, tempo de voo,
   resistência dos braços, verificações, sugestões de combinação e correção automática. Medidas em mm e g. */
(function (DR) {
  'use strict';
  const U = DR.U, S = DR.Solid;
  const D = {};
  const f0 = (v, d = 0) => U.fmt(v, d);
  const RHO = 1.225, G0 = 9.80665;

  D.TYPES = { quadx: 'Quad X (4 motores)', quadh: 'Quad H (4 motores, corpo largo)', hexax: 'Hexa X (6 motores)' };
  D.PROPS = { 2.5: 1.5, 3: 2.5, 3.5: 3, 4: 3.5, 5: 4.5, 6: 6, 7: 8.5, 9: 12, 10: 15 };
  D.MOTORS = {
    m1103: { name: '1103 · 8000 KV', kv: 8000, mass: 5.5, mount: 9, screw: 'M2', bell: 14, h: 12, cells: [2, 3], props: [2, 3], ref: [2.5, 2], thrust: 170, amps: 7 },
    m1404: { name: '1404 · 4600 KV', kv: 4600, mass: 9, mount: 9, screw: 'M2', bell: 18, h: 14, cells: [3, 4], props: [3, 3.5], ref: [3, 4], thrust: 450, amps: 14 },
    m2004: { name: '2004 · 3000 KV', kv: 3000, mass: 21, mount: 12, screw: 'M2', bell: 24, h: 16, cells: [4, 4], props: [4, 4], ref: [4, 4], thrust: 800, amps: 22 },
    m2306: { name: '2306 · 2450 KV', kv: 2450, mass: 32, mount: 16, screw: 'M3', bell: 28, h: 19, cells: [4, 4], props: [5, 5.1], ref: [5, 4], thrust: 1350, amps: 40 },
    m2207: { name: '2207 · 1750 KV', kv: 1750, mass: 33, mount: 16, screw: 'M3', bell: 28, h: 20, cells: [6, 6], props: [5, 5.1], ref: [5, 6], thrust: 1500, amps: 40 },
    m2806: { name: '2806.5 · 1300 KV', kv: 1300, mass: 48, mount: 16, screw: 'M3', bell: 33, h: 20, cells: [6, 6], props: [6, 7], ref: [7, 6], thrust: 2100, amps: 45 },
    m2212: { name: '2212 · 920 KV', kv: 920, mass: 56, mount: 19, screw: 'M3', bell: 28, h: 26, cells: [3, 4], props: [9, 10], ref: [10, 3], thrust: 850, amps: 15 },
    m3115: { name: '3115 · 900 KV', kv: 900, mass: 95, mount: 19, screw: 'M3', bell: 37, h: 26, cells: [6, 6], props: [9, 10], ref: [10, 6], thrust: 3300, amps: 55 }
  };
  D.BATS = {
    b1s450: { name: 'LiPo 1S 450 mAh', cells: 1, mAh: 450, mass: 12, C: 80, dims: [40, 17, 7] },
    b2s450: { name: 'LiPo 2S 450 mAh', cells: 2, mAh: 450, mass: 28, C: 75, dims: [55, 17, 13] },
    b3s850: { name: 'LiPo 3S 850 mAh', cells: 3, mAh: 850, mass: 75, C: 75, dims: [62, 30, 20] },
    b4s850: { name: 'LiPo 4S 850 mAh', cells: 4, mAh: 850, mass: 100, C: 75, dims: [62, 30, 26] },
    b4s1500: { name: 'LiPo 4S 1500 mAh', cells: 4, mAh: 1500, mass: 185, C: 100, dims: [72, 35, 34] },
    b6s1100: { name: 'LiPo 6S 1100 mAh', cells: 6, mAh: 1100, mass: 185, C: 100, dims: [78, 35, 32] },
    b6s1300: { name: 'LiPo 6S 1300 mAh', cells: 6, mAh: 1300, mass: 215, C: 100, dims: [78, 35, 38] },
    b3s2200: { name: 'LiPo 3S 2200 mAh', cells: 3, mAh: 2200, mass: 185, C: 30, dims: [105, 34, 24] },
    b4s5000: { name: 'LiPo 4S 5000 mAh', cells: 4, mAh: 5000, mass: 520, C: 30, dims: [140, 45, 35] },
    b6s4000: { name: 'Li-ion 6S 4000 mAh (21700)', cells: 6, mAh: 4000, mass: 430, C: 11, dims: [125, 45, 24] }
  };
  D.ESCS = {
    e4in1_20: { name: '4 em 1 · 20 A (20×20)', amps: 20, mass: 6, mount: 20, cells: [2, 4] },
    e4in1_45: { name: '4 em 1 · 45 A (30,5×30,5)', amps: 45, mass: 13, mount: 30.5, cells: [3, 6] },
    e4in1_60: { name: '4 em 1 · 60 A (30,5×30,5)', amps: 60, mass: 17, mount: 30.5, cells: [3, 6] },
    e4x30: { name: 'ESCs separados · 30 A (1 por motor)', amps: 30, mass: 32, mount: 0, cells: [2, 4], each: true }
  };
  D.FCS = {
    f4_20: { name: 'F4 · Betaflight (20×20)', mass: 5, mount: 20 },
    f7_30: { name: 'F7 · Betaflight (30,5×30,5)', mass: 8, mount: 30.5 },
    h7_30: { name: 'H743 · ArduPilot / INAV, missões com GPS (30,5)', mass: 9, mount: 30.5 },
    esp32: { name: 'ESP32 (ESP-Drone, projeto próprio)', mass: 10, mount: 0 }
  };
  D.CAMS = { none: { name: 'Sem câmera', mass: 0, w: 0 }, nano: { name: 'FPV nano (14 mm)', mass: 3, w: 14 }, micro: { name: 'FPV micro (19 mm)', mass: 6, w: 19 }, action: { name: 'Câmera de ação sem carcaça', mass: 30, w: 30 } };
  D.VTXS = { none: { name: 'Sem vídeo', mass: 0, W: 0 }, analog: { name: 'VTX analógico 600 mW', mass: 4, W: 3 }, digital: { name: 'Digital (O3 / Walksnail)', mass: 36, W: 7 } };
  D.RXS = { none: { name: 'Sem receptor', mass: 0 }, elrs: { name: 'ELRS 2,4 GHz', mass: 1 }, crossfire: { name: 'Crossfire / ELRS 900 MHz', mass: 4 } };
  D.GPSS = { none: { name: 'Sem GPS', mass: 0 }, m10: { name: 'GPS M10 + bússola', mass: 8 } };
  D.MATS = {
    pla: { name: 'PLA', rho: 1.24, sigma: 50, color: [228, 230, 234], print: true },
    petg: { name: 'PETG', rho: 1.27, sigma: 45, color: [70, 160, 220], print: true },
    asa: { name: 'ASA / ABS', rho: 1.07, sigma: 40, color: [235, 235, 235], print: true },
    pacf: { name: 'Nylon com fibra (PA-CF)', rho: 1.2, sigma: 90, color: [52, 56, 62], print: true },
    cf: { name: 'Fibra de carbono (placa cortada)', rho: 1.6, sigma: 600, color: [36, 38, 44], print: false }
  };
  const SCREW = { M2: 2.2, M3: 3.2 };

  D.defaults = () => ({
    v: 1, name: 'Meu drone', type: 'quadx', prop: 5, wb: 0, armW: 0, armT: 5, plateT: 3, topT: 2.5, standoff: 25,
    style: 'bracos', mat: 'petg', motor: 'm2306', bat: 'b4s1500', esc: 'e4in1_45', fc: 'f7_30', cam: 'micro', vtx: 'analog', rx: 'elrs', gps: 'none', batPos: 'top'
  });
  D.normalize = (d) => {
    const o = Object.assign(D.defaults(), d || {});
    for (const [k, lib] of [['motor', D.MOTORS], ['bat', D.BATS], ['esc', D.ESCS], ['fc', D.FCS], ['cam', D.CAMS], ['vtx', D.VTXS], ['rx', D.RXS], ['gps', D.GPSS], ['mat', D.MATS]]) if (!lib[o[k]]) o[k] = D.defaults()[k];
    if (!D.TYPES[o.type]) o.type = 'quadx';
    if (!D.PROPS[o.prop]) o.prop = 5;
    for (const k of ['wb', 'armW', 'armT', 'plateT', 'topT', 'standoff']) o[k] = Math.max(0, +o[k] || 0);
    o.armT = U.clamp(o.armT || 5, 1.5, 20); o.plateT = U.clamp(o.plateT || 3, 1.5, 10); o.topT = U.clamp(o.topT || 2.5, 1.2, 8); o.standoff = U.clamp(o.standoff || 25, 10, 60);
    return o;
  };

  /* ---------------- geometria ---------------- */
  D.nMotors = (d) => (d.type === 'hexax' ? 6 : 4);
  D.minWB = (d) => {
    const pd = d.prop * 25.4, c = Math.max(6, pd * 0.05);
    if (d.type === 'hexax') return 2 * (pd + c);
    if (d.type === 'quadh') return Math.SQRT2 * (pd + c) * 1.05;
    return Math.SQRT2 * (pd + c);
  };
  D.geo = (dIn) => {
    const d = D.normalize(dIn), m = D.MOTORS[d.motor], n = D.nMotors(d);
    const pd = d.prop * 25.4, wb = d.wb > 0 ? d.wb : Math.ceil(D.minWB(d) * 1.1 / 5) * 5, r = wb / 2;
    const fc = D.FCS[d.fc], esc = D.ESCS[d.esc];
    const pattern = fc.mount || esc.mount || 30.5;
    const armW = d.armW > 0 ? d.armW : Math.max(10, m.mount + 7);
    const pad = Math.max(armW, m.mount + 9);
    let motors;
    if (d.type === 'hexax') motors = U.clone([0, 1, 2, 3, 4, 5]).map((k) => { const a = Math.PI / 6 + k * Math.PI / 3; return { x: r * Math.cos(a), y: r * Math.sin(a), a }; });
    else if (d.type === 'quadh') { const b = (pd + Math.max(6, pd * 0.05)) / 2 * 1.05, ax = Math.sqrt(Math.max(1, r * r - b * b)); motors = [[ax, b], [-ax, b], [-ax, -b], [ax, -b]].map(([x, y]) => ({ x, y, a: Math.atan2(y, x) })); }
    else motors = [0, 1, 2, 3].map((k) => { const a = Math.PI / 4 + k * Math.PI / 2; return { x: r * Math.cos(a), y: r * Math.sin(a), a }; });
    const bat = D.BATS[d.bat];
    let plateL, plateW;
    if (d.type === 'quadh') { plateL = 2 * Math.abs(motors[0].x) + pad; plateW = Math.max(pattern + 18, 42); }
    else { plateL = Math.max(pattern + 30, Math.min(bat.dims[0] * 0.9, r * 1.1), 50); plateW = Math.max(pattern + 16, 40, bat.dims[1] + 4); }
    plateL = Math.round(plateL); plateW = Math.round(plateW);
    const so = [[plateL / 2 - 5, plateW / 2 - 5], [-plateL / 2 + 5, plateW / 2 - 5], [-plateL / 2 + 5, -plateW / 2 + 5], [plateL / 2 - 5, -plateW / 2 + 5]];
    // distância entre motores vizinhos e folga das hélices
    let adj = Infinity;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) adj = Math.min(adj, Math.hypot(motors[i].x - motors[j].x, motors[i].y - motors[j].y));
    return { d, m, n, pd, wb, r, motors, pattern, armW, pad, plateL, plateW, so, adj, gap: adj - pd };
  };

  /* peças do frame: [{id, name, tris, qty, note}] e vista 3D */
  D.parts = (dIn) => {
    const g = D.geo(dIn), d = g.d, m = g.m, t = d.armT, tp = d.style === 'unibody' ? d.plateT : d.plateT;
    const hole = SCREW[m.screw] || 3.2, sh = d.fc === 'f4_20' || g.pattern === 20 ? 2.2 : 3.2;
    const P = g.pattern / 2, cam = D.CAMS[d.cam];
    const parts = [];
    const plateAdd = [[-g.plateL / 2, -g.plateW / 2, 0, g.plateL / 2, g.plateW / 2, tp]];
    const plateSub = [];
    if (g.pattern) for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) plateSub.push([sx * P - sh / 2, sy * P - sh / 2, -1, sx * P + sh / 2, sy * P + sh / 2, tp + 1]);
    for (const [x, y] of g.so) plateSub.push([x - 1.6, y - 1.6, -1, x + 1.6, y + 1.6, tp + 1]);
    // suportes da câmera (na frente, +x)
    if (cam.w) {
      const x1 = g.plateL / 2, x0 = x1 - 12, ch = Math.min(d.standoff, cam.w + 4);
      for (const sg of [1, -1]) {
        const y0 = sg > 0 ? cam.w / 2 + 0.3 : -cam.w / 2 - 0.3 - 2.5, y1 = y0 + 2.5;
        plateAdd.push([x0, y0, tp - 0.01, x1, y1, tp + ch]);
        plateSub.push([x0 + 4.5, y0 - 1, tp + ch / 2 - 1.1, x0 + 6.7, y1 + 1, tp + ch / 2 + 1.1]);
      }
    }
    // braços
    const armLocal = (x0) => {
      const x1 = g.r + g.pad / 2;
      const add = [[x0, -g.armW / 2, 0, x1, g.armW / 2, t], [g.r - g.pad / 2, -g.pad / 2, 0, g.r + g.pad / 2, g.pad / 2, t]];
      const sub = [[g.r - 3, -3, -1, g.r + 3, 3, t + 1]];
      for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const hx = g.r + sx * m.mount / 2, hy = sy * m.mount / 2; sub.push([hx - hole / 2, hy - hole / 2, -1, hx + hole / 2, hy + hole / 2, t + 1]); }
      return { add, sub };
    };
    const armRoot = d.style === 'unibody' ? 1.37 : Math.max(0, Math.min(g.plateL, g.plateW) / 2 - 24);
    const boltsAt = [armRoot + 6, armRoot + 18];
    const armTris = (mo) => {
      const L = armLocal(armRoot);
      if (d.style !== 'unibody') for (const bx of boltsAt) L.sub.push([bx - 1.6, -1.6, -1, bx + 1.6, 1.6, t + 1]);
      const local = S.boxes(L.add, L.sub);
      // escala o raio para a posição real do motor (quad H tem motores fora do círculo regular)
      return S.rotZ(local, mo.a);
    };
    if (d.style !== 'unibody') for (const mo of g.motors) for (const bx of boltsAt) { const x = bx * Math.cos(mo.a), y = bx * Math.sin(mo.a); if (Math.abs(x) < g.plateL / 2 - 2 && Math.abs(y) < g.plateW / 2 - 2) plateSub.push([x - 1.6, y - 1.6, -1, x + 1.6, y + 1.6, tp + 1]); }
    const plate = S.boxes(plateAdd, plateSub);
    if (d.style === 'unibody') {
      const all = plate.concat(...g.motors.map(armTris));
      parts.push({ id: 'frame', name: 'Frame inteiro (placa de baixo + braços)', tris: all, qty: 1, note: 'Peça única: o fatiador junta placa e braços. Imprima deitado, sem suporte.' });
    } else {
      parts.push({ id: 'placa', name: 'Placa de baixo', tris: plate, qty: 1, note: 'Os braços parafusam por baixo com 2 parafusos M3 cada.' });
      const arm = S.boxes(...(() => { const L = armLocal(armRoot); for (const bx of boltsAt) L.sub.push([bx - 1.6, -1.6, -1, bx + 1.6, 1.6, t + 1]); return [L.add, L.sub]; })());
      parts.push({ id: 'braco', name: 'Braço', tris: arm, qty: g.n, note: `Imprima ${g.n} iguais, deitados. Num tombo, troca só o braço.` });
    }
    // placa de cima: furos dos espaçadores, rasgos para a fita da bateria e acesso ao stack
    const topSub = g.so.map(([x, y]) => [x - 1.6, y - 1.6, -1, x + 1.6, y + 1.6, d.topT + 1]);
    for (const sx of [-1, 1]) topSub.push([sx * g.plateL / 4 - 1.5, -11, -1, sx * g.plateL / 4 + 1.5, 11, d.topT + 1]);
    topSub.push([-8, -8, -1, 8, 8, d.topT + 1]);
    const top = S.boxes([[-g.plateL / 2, -g.plateW / 2, 0, g.plateL / 2, g.plateW / 2, d.topT]], topSub);
    parts.push({ id: 'topo', name: 'Placa de cima', tris: top, qty: 1, note: `Presa por 4 espaçadores M3 de ${f0(d.standoff)} mm. Os rasgos passam a fita da bateria.` });
    return { g, parts };
  };

  /* polígonos para a vista 3D (z para cima, frente = +x) */
  D.view = (dIn) => {
    const { g, parts } = D.parts(dIn), d = g.d, m = g.m;
    const mat = D.MATS[d.mat], fc = mat.color, P = [];
    const tp = d.plateT;
    const frame = parts.filter((p) => p.id !== 'topo');
    for (const p of frame) {
      if (p.id === 'braco') for (const mo of g.motors) P.push(...S.polys(S.rotZ(p.tris, mo.a), fc, 'frame'));
      else P.push(...S.polys(p.tris, fc, 'frame'));
    }
    const zTop = (d.style === 'unibody' ? tp : tp) + d.standoff;
    P.push(...S.polys(S.move(parts.find((p) => p.id === 'topo').tris, 0, 0, zTop), fc, 'top'));
    for (const [x, y] of g.so) P.push(...S.viewCyl(x, y, tp, zTop, 2.5, [180, 186, 196], 'hw', 1, 8));
    // stack
    const st = g.pattern + 6;
    P.push(...S.viewBox(-st / 2, -st / 2, tp + 3, st / 2, st / 2, tp + 8, [20, 20, 24], 'esc'));
    P.push(...S.viewBox(-st / 2, -st / 2, tp + 12, st / 2, st / 2, tp + 14, [20, 24, 30], 'fc'));
    // motores e hélices
    const zm = d.armT;
    for (const mo of g.motors) {
      P.push(...S.viewCyl(mo.x, mo.y, zm, zm + m.h, m.bell / 2, [150, 156, 166], 'motor', 1, 20));
      P.push(...S.viewCyl(mo.x, mo.y, zm + m.h + 2, zm + m.h + 3, g.pd / 2, [253, 101, 2], 'prop', 0.22, 36));
      P.push(...S.viewCyl(mo.x, mo.y, zm + m.h, zm + m.h + 5, 2.5, [90, 94, 100], 'motor', 1, 8));
    }
    // bateria
    const b = D.BATS[d.bat], [bl, bw, bh] = b.dims;
    if (d.batPos === 'top') P.push(...S.viewBox(-bl / 2, -bw / 2, zTop + d.topT, bl / 2, bw / 2, zTop + d.topT + bh, [70, 74, 82], 'bat'));
    else P.push(...S.viewBox(-bl / 2, -bw / 2, -bh, bl / 2, bw / 2, 0, [70, 74, 82], 'bat'));
    const cam = D.CAMS[d.cam];
    if (cam.w) { const x1 = g.plateL / 2 - 1; P.push(...S.viewBox(x1 - 14, -cam.w / 2 + 0.3, tp + 2, x1, cam.w / 2 - 0.3, tp + 2 + cam.w, [24, 24, 28], 'cam')); P.push(...S.viewCyl(x1 + 2, 0, tp + 2 + cam.w * 0.35, tp + 2 + cam.w * 0.65, cam.w * 0.3, [10, 10, 12], 'cam', 1, 12).map((q) => ({ ...q, pts: q.pts.map(([x, y, z]) => [x1 + (z - (tp + 2 + cam.w * 0.5)), y, tp + 2 + cam.w * 0.5 + (x - x1 - 2)]) }))); }
    if (d.gps !== 'none') P.push(...S.viewBox(-g.plateL / 2 + 2, -10, zTop + d.topT, -g.plateL / 2 + 22, 10, zTop + d.topT + 7, [30, 30, 34], 'gps'));
    return { polys: P, lines: [], world: true, g };
  };

  /* ---------------- cálculos ---------------- */
  D.calc = (dIn) => {
    const { g, parts } = D.parts(dIn), d = g.d, m = g.m, n = g.n;
    const mat = D.MATS[d.mat], b = D.BATS[d.bat], esc = D.ESCS[d.esc], fc = D.FCS[d.fc], cam = D.CAMS[d.cam], vtx = D.VTXS[d.vtx], rx = D.RXS[d.rx], gps = D.GPSS[d.gps];
    const vol = U.sum(parts, (p) => S.volume(p.tris) * (p.qty || 1)) / 1000;           // cm³
    const frameMass = vol * mat.rho * (mat.print ? 0.92 : 1);
    const items = [
      ['Frame (' + mat.name + ')', frameMass], [`Motores (${n}×)`, m.mass * n], [`Hélices (${n}×)`, D.PROPS[d.prop] * n], ['Bateria', b.mass],
      ['ESC' + (esc.each ? ` (${n}×)` : ''), esc.each ? 8 * n : esc.mass * (n > 4 ? 2 : 1)], ['Controladora', fc.mass], ['Câmera', cam.mass], ['Vídeo (VTX)', vtx.mass], ['Receptor', rx.mass], ['GPS', gps.mass],
      ['Parafusos, espaçadores e fios', 14 + n * 4]
    ].filter((q) => q[1] > 0);
    const mass = U.sum(items, (q) => q[1]);
    // empuxo e corrente estimados (escala a partir do ponto de referência do motor)
    const V = b.cells * 3.7, Vref = m.ref[1] * 3.7, Dr = d.prop / m.ref[0];
    const kT = U.clamp(Math.pow(V / Vref, 1.5) * Math.pow(Dr, 2), 0.25, 1.8);
    const thrust = m.thrust * kT;                                  // g por motor
    const ampsMax = m.amps * U.clamp(Math.pow(V / Vref, 2) * Math.pow(Dr, 3), 0.2, 2.5);
    const tw = thrust * n / mass;
    const hoverThr = Math.sqrt(1 / Math.max(tw, 0.01));
    // potência de pairar (teoria do momento, FoM 0,5, motor+ESC 75%)
    const A = Math.PI * (g.pd / 2000) ** 2, Th = mass / 1000 * G0 / n;
    const Pideal = Math.pow(Th, 1.5) / Math.sqrt(2 * RHO * A);
    const Pmotors = n * Pideal / (0.45 * 0.7);
    const Pav = 1 + vtx.W + (cam.mass ? 1 : 0) + (gps.mass ? 0.3 : 0);
    const Wh = V * b.mAh / 1000;
    const tHover = 0.8 * Wh / (Pmotors + Pav) * 60;
    const iHover = (Pmotors + Pav) / V;
    const batMaxA = b.C * b.mAh / 1000, needA = ampsMax * n;
    // ponta da hélice
    const rpm = m.kv * V * 0.82, tip = Math.PI * g.pd / 1000 * rpm / 60, tipMach = tip / 343;
    // braço: flexão na raiz com o empuxo máximo
    const armFree = Math.max(10, g.r - Math.min(g.plateL, g.plateW) / 2) / 1000;
    const M = thrust / 1000 * G0 * armFree;
    const sigma = 6 * M / ((g.armW / 1000) * (d.armT / 1000) ** 2) / 1e6;   // MPa
    const sf = mat.sigma / sigma;
    const sfWant = mat.print ? 4 : 2.5;
    const tNeed = Math.sqrt(6 * M * sfWant / ((g.armW / 1000) * mat.sigma * 1e6)) * 1000;
    // centro de gravidade
    const zTop = d.plateT + d.standoff;
    const cgItems = [
      [frameMass, 0, 0, d.plateT * 0.6], [m.mass * n, 0, 0, d.armT + m.h / 2], [esc.mass + fc.mass, 0, 0, d.plateT + 9],
      [b.mass, 0, 0, d.batPos === 'top' ? zTop + d.topT + b.dims[2] / 2 : -b.dims[2] / 2], [cam.mass, g.plateL / 2 - 7, 0, d.plateT + 12],
      [gps.mass, -g.plateL / 2 + 12, 0, zTop + 6], [vtx.mass + rx.mass, -g.plateL / 4, 0, d.plateT + 16]
    ];
    const cgm = U.sum(cgItems, (q) => q[0]);
    const cg = [U.sum(cgItems, (q) => q[0] * q[1]) / cgm, U.sum(cgItems, (q) => q[0] * q[2]) / cgm, U.sum(cgItems, (q) => q[0] * q[3]) / cgm];
    const cls = tw < 1.6 ? 'Não voa com segurança' : tw < 2.5 ? 'Estável / carga (voo calmo)' : tw < 4.5 ? 'Cinematográfico / longo alcance' : tw < 8 ? 'Freestyle' : 'Corrida';
    return { g, d, items, mass, frameMass, vol, thrust, ampsMax, tw, hoverThr, tHover, tMix: tHover * 0.55, iHover, Pmotors, Wh, batMaxA, needA, rpm, tipMach, sigma, sf, sfWant, tNeed, cg, cls, V };
  };

  /* ---------------- verificações ---------------- */
  D.checks = (dIn, print) => {
    const c = D.calc(dIn), d = c.d, g = c.g, m = g.m, b = D.BATS[d.bat], esc = D.ESCS[d.esc], fc = D.FCS[d.fc];
    const out = [], add = (lvl, area, msg, fix) => out.push({ lvl, area, msg, fix });
    if (g.gap < 2) add('perigo', 'Hélices', `As hélices se tocam: os motores vizinhos estão a ${f0(g.adj)} mm e as hélices têm ${f0(g.pd)} mm.`, `Aumente a distância entre motores para pelo menos ${f0(D.minWB(d))} mm (diagonal) ou use hélice menor.`);
    else if (g.gap < g.pd * 0.04) add('atencao', 'Hélices', `Só ${f0(g.gap, 1)} mm entre as pontas das hélices.`, 'Deixe pelo menos 5 mm: o ar de uma hélice atrapalha a outra.');
    if (c.tw < 1.6) add('perigo', 'Empuxo', `Empuxo/peso de ${U.fmt(c.tw, 2)}: o drone mal sai do chão e não consegue se corrigir.`, 'Use motores maiores, mais células na bateria ou deixe mais leve. Mínimo 2.');
    else if (c.tw < 2.2) add('atencao', 'Empuxo', `Empuxo/peso de ${U.fmt(c.tw, 2)}: voa, mas com pouca reserva para vento.`, 'Para voo tranquilo, 2,5 ou mais.');
    if (b.cells < m.cells[0] || b.cells > m.cells[1]) add(b.cells > m.cells[1] ? 'perigo' : 'atencao', 'Motor', `${m.name} é feito para ${m.cells[0] === m.cells[1] ? m.cells[0] : m.cells[0] + '–' + m.cells[1]}S e a bateria é ${b.cells}S.`, b.cells > m.cells[1] ? 'Tensão alta demais: o motor esquenta e pode queimar.' : 'Vai ficar fraco.');
    if (d.prop < m.props[0] - 0.01 || d.prop > m.props[1] + 0.01) add(d.prop > m.props[1] ? 'perigo' : 'atencao', 'Motor', `${m.name} usa hélices de ${m.props[0]}–${m.props[1]}" e você escolheu ${d.prop}".`, d.prop > m.props[1] ? 'Hélice grande demais: o motor puxa corrente demais e esquenta.' : 'Hélice pequena: perde empuxo.');
    if (c.ampsMax > esc.amps) add('perigo', 'ESC', `Cada motor pode puxar ~${f0(c.ampsMax)} A e o ESC aguenta ${esc.amps} A.`, 'Use um ESC mais forte.');
    if (g.n > 4 && !esc.each) add('info', 'ESC', `${g.n} motores: use dois ESCs 4 em 1 (já contei a massa) ou ESCs separados.`, null);
    if (b.cells < esc.cells[0] || b.cells > esc.cells[1]) add('perigo', 'ESC', `O ESC aceita ${esc.cells[0]}–${esc.cells[1]}S e a bateria é ${b.cells}S.`, 'Troque o ESC ou a bateria.');
    if (c.needA > c.batMaxA) add('atencao', 'Bateria', `Em aceleração total os motores pedem ~${f0(c.needA)} A e a bateria entrega ${f0(c.batMaxA)} A (${b.C}C).`, 'Bateria com mais C ou mais mAh. Li-ion não aguenta voo agressivo.');
    if (fc.mount && esc.mount && fc.mount !== esc.mount) add('atencao', 'Stack', `Controladora (${fc.mount} mm) e ESC (${esc.mount} mm) têm furação diferente.`, 'Use as duas com a mesma furação para montar em pilha.');
    if (c.tipMach > 0.72) add('atencao', 'Hélices', `A ponta da hélice chega a Mach ${U.fmt(c.tipMach, 2)}: barulho e perda de eficiência.`, 'Use motor com menos KV ou hélice menor.');
    if (c.sf < c.sfWant * 0.6) add('perigo', 'Estrutura', `Os braços aguentam só ${U.fmt(c.sf, 1)}× o empuxo máximo (${D.MATS[d.mat].name}, ${U.fmt(d.armT, 1)} mm).`, `Use braços de ${U.fmt(Math.ceil(c.tNeed * 2) / 2, 1)} mm de espessura, mais largos ou outro material.`);
    else if (c.sf < c.sfWant) add('atencao', 'Estrutura', `Margem dos braços de ${U.fmt(c.sf, 1)}× (o ideal para peça impressa é ${c.sfWant}×).`, `Braços de ${U.fmt(Math.ceil(c.tNeed * 2) / 2, 1)} mm resolvem.`);
    if (g.armW < m.mount + 6) add('atencao', 'Estrutura', `Braço de ${f0(g.armW)} mm é estreito para a furação de ${m.mount} mm do motor.`, `Use pelo menos ${m.mount + 7} mm.`);
    const off = Math.hypot(c.cg[0], c.cg[1]);
    if (off > g.wb * 0.03) add('atencao', 'Equilíbrio', `O CG está ${f0(off, 1)} mm fora do centro (${c.cg[0] > 0 ? 'para a frente' : 'para trás'}).`, 'Mova a bateria até o CG ficar no centro dos motores.');
    if (d.batPos === 'top' && D.BATS[d.bat].dims[0] / 2 > g.r - g.pd / 2 && g.motors.some((mo) => Math.abs(mo.x) - g.pd / 2 < D.BATS[d.bat].dims[0] / 2)) add('info', 'Hélices', 'A bateria em cima fica sob o disco das hélices.', 'Confira se a altura dos espaçadores deixa as hélices passarem por cima da bateria.');
    if (print) for (const p of D.parts(d).parts) { const bb = S.bounds(p.tris); if (!((bb.w <= print.w && bb.d <= print.d) || (bb.w <= print.d && bb.d <= print.w))) add('atencao', 'Impressão', `${p.name}: ${f0(bb.w)} × ${f0(bb.d)} mm, maior que a mesa (${print.w} × ${print.d} mm).`, d.style === 'unibody' ? 'Mude o estilo para "braços separados".' : 'Diminua a distância entre motores.'); }
    if (!D.MATS[d.mat].print) add('info', 'Material', 'Fibra de carbono não é impressa: baixe as placas e mande cortar (ou use como gabarito).', null);
    else if (d.prop >= 5) add('info', 'Material', `Braços impressos em ${D.MATS[d.mat].name} quebram em tombos fortes. Tenha braços de reserva.`, 'PETG e PA-CF aguentam mais pancada que PLA.');
    add('info', 'Regras', c.mass < 250 ? `Com ${f0(c.mass)} g está abaixo de 250 g: no Brasil, uso recreativo dispensa cadastro no SISANT (siga as regras do DECEA).` : `Com ${f0(c.mass)} g passa de 250 g: no Brasil precisa de cadastro no SISANT (ANAC) e seguir as regras do DECEA.`, null);
    const order = { perigo: 0, atencao: 1, info: 2 };
    return { c, list: out.sort((a, b2) => order[a.lvl] - order[b2.lvl]) };
  };

  /* ---------------- sugestões e correção ---------------- */
  D.combos = (dIn) => {
    const base = D.normalize(dIn), out = [];
    for (const [mk, m] of Object.entries(D.MOTORS)) {
      if (base.prop < m.props[0] - 0.01 || base.prop > m.props[1] + 0.01) continue;
      for (const [bk, b] of Object.entries(D.BATS)) {
        if (b.cells < m.cells[0] || b.cells > m.cells[1]) continue;
        const esc = Object.entries(D.ESCS).find(([, e]) => !e.each && b.cells >= e.cells[0] && b.cells <= e.cells[1] && e.amps >= m.amps * 1.05) || Object.entries(D.ESCS).find(([, e]) => b.cells >= e.cells[0] && b.cells <= e.cells[1]);
        if (!esc) continue;
        const d = Object.assign({}, base, { motor: mk, bat: bk, esc: esc[0] });
        const c = D.calc(d);
        if (c.tw < 2) continue;
        out.push({ d, c, motor: m.name, bat: b.name, esc: esc[1].name });
      }
    }
    const pick = (key, f, label) => out.slice().sort(f).slice(0, 3).map((o) => Object.assign({ goal: label, key }, o));
    return {
      tempo: pick('tempo', (a, b) => b.c.tHover - a.c.tHover, 'Mais tempo de voo'),
      agil: pick('agil', (a, b) => b.c.tw - a.c.tw, 'Mais agilidade'),
      leve: pick('leve', (a, b) => a.c.mass - b.c.mass, 'Mais leve')
    };
  };

  D.autofix = (dIn, print) => {
    const d = D.normalize(U.clone(dIn)), msgs = [];
    const m0 = D.MOTORS[d.motor];
    if (d.prop < m0.props[0] - 0.01 || d.prop > m0.props[1] + 0.01) {
      const mk = Object.keys(D.MOTORS).find((k) => d.prop >= D.MOTORS[k].props[0] - 0.01 && d.prop <= D.MOTORS[k].props[1] + 0.01);
      if (mk) { d.motor = mk; msgs.push(`motor → ${D.MOTORS[mk].name}`); }
    }
    const m = D.MOTORS[d.motor];
    const b0 = D.BATS[d.bat];
    if (b0.cells < m.cells[0] || b0.cells > m.cells[1]) {
      const bk = Object.keys(D.BATS).filter((k) => D.BATS[k].cells >= m.cells[0] && D.BATS[k].cells <= m.cells[1]).sort((a, b) => Math.abs(D.BATS[a].mass - b0.mass) - Math.abs(D.BATS[b].mass - b0.mass))[0];
      if (bk) { d.bat = bk; msgs.push(`bateria → ${D.BATS[bk].name}`); }
    }
    const b = D.BATS[d.bat];
    let c = D.calc(d);
    const e0 = D.ESCS[d.esc];
    if (c.ampsMax > e0.amps || b.cells < e0.cells[0] || b.cells > e0.cells[1]) {
      const ek = Object.keys(D.ESCS).find((k) => !D.ESCS[k].each && D.ESCS[k].amps >= c.ampsMax && b.cells >= D.ESCS[k].cells[0] && b.cells <= D.ESCS[k].cells[1]);
      if (ek) { d.esc = ek; msgs.push(`ESC → ${D.ESCS[ek].name}`); }
    }
    const g = D.geo(d);
    if (g.gap < g.pd * 0.04 || d.wb === 0) { const wb = Math.ceil(D.minWB(d) * 1.1 / 5) * 5; if (wb !== g.wb) { d.wb = wb; msgs.push(`distância entre motores → ${wb} mm`); } }
    c = D.calc(d);
    if (c.sf < c.sfWant) { const t = Math.ceil(c.tNeed * 2) / 2; if (t <= 12) { msgs.push(`braços ${U.fmt(d.armT, 1)} → ${U.fmt(t, 1)} mm`); d.armT = t; } else { d.armW = Math.ceil(D.geo(d).armW * 1.4); msgs.push(`braços mais largos (${d.armW} mm)`); } }
    const fc = D.FCS[d.fc], esc = D.ESCS[d.esc];
    if (fc.mount && esc.mount && fc.mount !== esc.mount) { const fk = Object.keys(D.FCS).find((k) => D.FCS[k].mount === esc.mount); if (fk) { d.fc = fk; msgs.push(`controladora → ${D.FCS[fk].name}`); } }
    if (print && d.style === 'unibody') { const p = D.parts(d).parts[0]; const bb = S.bounds(p.tris); if (!((bb.w <= print.w && bb.d <= print.d) || (bb.w <= print.d && bb.d <= print.w))) { d.style = 'bracos'; msgs.push('estilo → braços separados (cabe na mesa)'); } }
    return { d, msg: msgs.length ? msgs.join(', ') : 'nada precisou mudar' };
  };

  DR.Drone = D;
})(globalThis.DR = globalThis.DR || {});
