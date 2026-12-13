/* Duck Rocket — "Corrigir projeto": procura a melhor combinação de coifa, aletas, acabamento, tubo e motor.
   Busca por coordenadas (uma variável de cada vez, várias voltas), cada candidato com lastro corrigido e simulado.
   Roda em pedaços (gerador) para não travar a página. */
(function (DR) {
  'use strict';
  const U = DR.U, A = DR.Aero, G = DR.Geo, P = DR.Project, Ca = DR.Calc;
  const O = {};
  const f0 = (v, d = 0) => U.fmt(v, d);

  O.GOALS = {
    altura: { name: 'Máxima altura', desc: 'O mais alto possível, sem sair das margens de segurança.', cal: 1.45 },
    equilibrado: { name: 'Equilibrado', desc: 'Boa altura com folga de estabilidade e estrutura.', cal: 1.7 },
    seguro: { name: 'Mais seguro', desc: 'Sai rápido da vareta, estável e aletas bem rígidas.', cal: 2.0 }
  };
  O.GROUPS = { coifa: 'Coifa', aletas: 'Aletas', motor: 'Motor', corpo: 'Corpo', acabamento: 'Acabamento' };

  /* ---------- avaliação de um projeto ---------- */
  O.evaluate = (proj, goal = 'equilibrado', opts = {}) => {
    const g = O.GOALS[goal] || O.GOALS.equilibrado;
    const p = proj;
    const k = p.stages.length - 1, D = p.body.D;
    // corrige o lastro para a estabilidade-alvo (só lastro: rápido e previsível)
    let M = A.build(p), st = A.stability(M, k, null);
    if (opts.ballast !== false && p.stages[k].fins.n > 0) {
      const xb = p.nose.L * 0.42;
      if (st.cal < g.cal - 0.04) {
        const b = Ca.ballastFor(st.m, st.cg, st.cp, D, g.cal, xb);
        if (isFinite(b) && b > 0 && b < st.m * 1.5) { p.nose.ballast = Math.ceil((+p.nose.ballast || 0) + b); M = A.build(p); st = A.stability(M, k, null); }
      } else if (st.cal > g.cal + 0.35 && p.nose.ballast > 0) {
        // tira lastro até chegar perto do alvo (CG anda para trás)
        const m0 = st.m - p.nose.ballast, cg0 = (st.cg * st.m - xb * p.nose.ballast) / m0, cgT = st.cp - g.cal * D;
        const b = cgT >= cg0 ? 0 : m0 * (cg0 - cgT) / (cgT - xb);
        const nb = Math.max(0, Math.ceil(Math.min(p.nose.ballast, isFinite(b) ? b : p.nose.ballast)));
        if (nb !== p.nose.ballast) { p.nose.ballast = nb; M = A.build(p); st = A.stability(M, k, null); }
      }
    }
    const r = p.stages.every((s) => s.motorId) ? DR.Sim.run(p, { model: M }) : null;
    const plate = Math.min(p.print.w, p.print.d);
    let flm = Infinity, fitPen = 0;
    const mat = Ca.MATERIALS[opts.mat || 'pla'];
    p.stages.forEach((s) => {
      if (!(s.fins.n > 0)) return;
      const vf = Ca.flutter(s.fins, mat.G, p.launch.alt || 0);
      if (r && r.ok && r.maxV > 1) flm = Math.min(flm, vf / r.maxV);
      const need = D + 2 * s.fins.span;                    // a peça com aletas precisa caber na mesa
      if (need > plate - 4) fitPen += need - (plate - 4);
      if (s.fins.root > s.L - 5) fitPen += s.fins.root - s.L + 5;
    });
    const out = { cal: st.cal, m: st.m, ballast: p.nose.ballast, apogee: r && r.ok ? r.apogee : 0, rodV: r ? r.rodV || 0 : 0, maxV: r && r.ok ? r.maxV : 0, mach: r && r.ok ? r.maxMach : 0, flm, ok: !!(r && r.ok), fitPen, descentV: r ? r.descentV || 0 : 0 };
    out.score = O.score(out, goal);
    return out;
  };

  O.score = (e, goal) => {
    const g = O.GOALS[goal] || O.GOALS.equilibrado;
    if (!e.ok) return -1e6 + e.cal * 10;
    let pen = 0;
    if (e.cal < 1.2) pen += (1.2 - e.cal) * 4000;
    if (e.cal > 3) pen += (e.cal - 3) * 600;
    const rodMin = goal === 'seguro' ? 16 : 14;
    if (e.rodV < rodMin) pen += (rodMin - e.rodV) * 400;
    const flMin = goal === 'seguro' ? 2.2 : 1.6;
    if (e.flm < flMin) pen += (flMin - e.flm) * 3000;
    if (e.mach > 0.8) pen += (e.mach - 0.8) * 5000;
    pen += e.fitPen * 200;
    const fl = Math.min(e.flm, 4), rod = Math.min(e.rodV, 30);
    if (goal === 'altura') return e.apogee - pen - Math.abs(e.cal - g.cal) * 20;
    if (goal === 'seguro') return rod * 25 + fl * 40 - Math.abs(e.cal - g.cal) * 120 + e.apogee * 0.15 - pen;
    return e.apogee + rod * 6 + fl * 15 - Math.abs(e.cal - g.cal) * 60 - pen;
  };

  /* ---------- variáveis de projeto ---------- */
  O.vars = (proj, groups) => {
    const D = proj.body.D, V = [];
    const on = (g) => !groups || groups.includes(g);
    const k = proj.stages.length - 1;
    if (on('coifa')) {
      V.push({ id: 'noseShape', grp: 'coifa', label: 'Formato da coifa', opts: Object.keys(G.NOSE_SHAPES), get: (p) => p.nose.shape, set: (p, v) => { p.nose.shape = v; }, txt: (v) => G.NOSE_SHAPES[v] });
      const Ls = [2, 2.5, 3, 3.5, 4, 5].map((x) => Math.round(D * x / 5) * 5).filter((L) => L + proj.nose.shoulder <= proj.print.h - 2);
      V.push({ id: 'noseL', grp: 'coifa', label: 'Comprimento da coifa', opts: [...new Set([proj.nose.L, ...Ls])], get: (p) => p.nose.L, set: (p, v) => { p.nose.L = v; }, txt: (v) => `${f0(v)} mm (${U.fmt(v / D, 1)} × Ø)` });
    }
    proj.stages.forEach((s, i) => {
      const nm = proj.stages.length > 1 ? ` · ${s.name}` : '';
      if (on('aletas') && (s.fins.n > 0 || i === k)) {
        const base = { root: s.fins.root, tip: s.fins.tip, span: s.fins.span, sweep: s.fins.sweep };
        const geo = { atual: base };
        for (const [key, pr] of Object.entries(P.FIN_PRESETS)) geo[key] = pr.f(D);
        const scaled = (key, sc) => { const q = geo[key]; return { root: Math.round(q.root * sc), tip: Math.round(q.tip * sc), span: Math.round(q.span * sc), sweep: Math.round(q.sweep * sc) }; };
        const opts = [];
        for (const key of Object.keys(geo)) for (const sc of [0.85, 1, 1.2]) opts.push(`${key}@${sc}`);
        V.push({
          id: `finGeo-${i}`, grp: 'aletas', label: `Formato e tamanho das aletas${nm}`, opts, start: 'atual@1',
          get: (p) => p.stages[i]._geo || 'atual@1',
          set: (p, v) => { const [key, sc] = v.split('@'); const q = scaled(key, +sc); Object.assign(p.stages[i].fins, q); if (p.stages[i].fins.n === 0) p.stages[i].fins.n = 3; p.stages[i]._geo = v; },
          txt: (v) => { const [key, sc] = v.split('@'); const q = scaled(key, +sc); return `${key === 'atual' ? 'Atual' : P.FIN_PRESETS[key].name}${+sc !== 1 ? ` ${Math.round(+sc * 100)}%` : ''} · raiz ${q.root}, ponta ${q.tip}, envergadura ${q.span} mm`; }
        });
        V.push({ id: `finN-${i}`, grp: 'aletas', label: `Número de aletas${nm}`, opts: [3, 4], get: (p) => p.stages[i].fins.n || 3, set: (p, v) => { p.stages[i].fins.n = v; }, txt: (v) => `${v} aletas` });
        V.push({ id: `finT-${i}`, grp: 'aletas', label: `Espessura das aletas${nm}`, opts: [...new Set([s.fins.t, 2.4, 3, 4, 5])].sort((a, b) => a - b), get: (p) => p.stages[i].fins.t, set: (p, v) => { p.stages[i].fins.t = v; }, txt: (v) => `${U.fmt(v, 1)} mm` });
        V.push({ id: `finP-${i}`, grp: 'acabamento', label: `Bordas das aletas${nm}`, opts: Object.keys(P.FIN_PROFILES), get: (p) => p.stages[i].fins.profile, set: (p, v) => { p.stages[i].fins.profile = v; }, txt: (v) => P.FIN_PROFILES[v] });
      }
      if (on('motor')) {
        const Ri = D / 2 - proj.body.wall;
        const fit = proj.motors.filter((m) => (m.D + proj.print.foil + proj.print.motorClear) / 2 + proj.body.wall <= Ri - 0.5).map((m) => m.id);
        if (fit.length) V.push({ id: `motor-${i}`, grp: 'motor', label: `Motor${nm}`, opts: fit, get: (p) => p.stages[i].motorId, set: (p, v) => { p.stages[i].motorId = v; }, txt: (v) => (proj.motors.find((m) => m.id === v) || {}).name || '—' });
      }
    });
    if (on('corpo')) {
      const L0 = proj.stages[0].L;
      const Ls = [0.8, 0.9, 1, 1.15, 1.3, 1.5].map((x) => Math.round(L0 * x / 5) * 5);
      V.push({ id: 'tubeL', grp: 'corpo', label: `Comprimento do tubo${proj.stages.length > 1 ? ' · ' + proj.stages[0].name : ''}`, opts: [...new Set(Ls)], get: (p) => p.stages[0].L, set: (p, v) => { p.stages[0].L = v; }, txt: (v) => `${f0(v)} mm` });
    }
    if (on('acabamento')) V.push({ id: 'finish', grp: 'acabamento', label: 'Acabamento da superfície', opts: Object.keys(P.FINISH), get: (p) => p.body.finish, set: (p, v) => { p.body.finish = v; }, txt: (v) => P.FINISH[v].name });
    return V;
  };

  const prepare = (proj) => {
    const p = P.normalize(U.clone(proj));
    // sem motor: escolhe o melhor que cabe, para poder simular
    p.stages.forEach((s, i) => { if (!s.motorId) { const m = DR.Coach.bestMotor(p, i); if (m) s.motorId = m.id; } });
    const k = p.stages.length - 1;
    if (!(p.stages[k].fins.n > 0)) p.stages[k].fins = P.finDefaults(p.body.D);
    if (!p.stages[0].chute.on) DR.Coach.autoChute(p);
    return p;
  };
  const clean = (p) => { p.stages.forEach((s) => { delete s._geo; }); return p; };

  /* ---------- busca (gerador: cada yield = um candidato avaliado) ---------- */
  O.search = function* (proj, goal = 'equilibrado', opt = {}) {
    const groups = opt.groups || Object.keys(O.GROUPS);
    const orig = U.clone(proj);
    const base = prepare(proj);
    const auto = [];   // o que foi preciso completar antes de começar
    proj.stages.forEach((s, i) => { if (!s.motorId && base.stages[i].motorId) auto.push(`motor ${base.motors.find((m) => m.id === base.stages[i].motorId).name}`); });
    if (!(proj.stages[proj.stages.length - 1].fins.n > 0)) auto.push('aletas');
    if (!proj.stages[0].chute.on) auto.push('paraquedas');
    const V = O.vars(base, groups);
    const choice = {};
    for (const v of V) choice[v.id] = v.start || v.get(base);
    const make = (ch) => { const p = U.clone(base); for (const v of V) if (ch[v.id] !== (v.start || v.get(base))) v.set(p, ch[v.id]); return P.normalize(clean(p)); };
    const cache = new Map();
    let evals = 0;
    const evalCh = (ch) => {
      const key = JSON.stringify(ch);
      if (cache.has(key)) return cache.get(key);
      const p = make(ch);
      let e;
      try { e = O.evaluate(p, goal, opt); } catch (err) { e = { score: -1e9, err: true }; }
      const res = { ch: Object.assign({}, ch), p, e };
      cache.set(key, res); evals++;
      return res;
    };
    const origEval = (() => { try { const p = P.normalize(U.clone(orig)); return p.stages.every((s) => s.motorId) ? O.evaluate(p, goal, Object.assign({}, opt, { ballast: false })) : null; } catch (e) { return null; } })();
    let best = evalCh(choice);
    const start = best;
    const total = V.reduce((a, v) => a + v.opts.length, 0) * 2 + 12;
    yield { evals, total, best };
    // voltas de busca por coordenadas
    for (let round = 0; round < 2; round++) {
      let improved = false;
      for (const v of V) {
        for (const o of v.opts) {
          if (o === best.ch[v.id]) continue;
          const ch = Object.assign({}, best.ch, { [v.id]: o });
          const r = evalCh(ch);
          if (r.e.score > best.e.score + 0.5) { best = r; improved = true; }
          yield { evals, total, best };
        }
      }
      if (!improved) break;
    }
    // melhores combinações coifa × aletas (com o resto do melhor projeto)
    const combos = [];
    const vs = V.find((v) => v.id === 'noseShape'), k = base.stages.length - 1, vf = V.find((v) => v.id === `finGeo-${k}`);
    if (vs && vf) {
      const presets = ['atual', ...Object.keys(P.FIN_PRESETS)];
      for (const sh of vs.opts) for (const pr of presets) {
        // escolhe o melhor tamanho para este formato
        let bb = null;
        for (const sc of [0.85, 1, 1.2]) {
          const r = evalCh(Object.assign({}, best.ch, { noseShape: sh, [`finGeo-${k}`]: `${pr}@${sc}` }));
          if (!bb || r.e.score > bb.e.score) bb = r;
        }
        combos.push(bb);
        yield { evals, total, best };
      }
      combos.sort((a, b) => b.e.score - a.e.score);
    }
    // plano: cada mudança do melhor em relação ao começo, com o ganho isolado
    const plan = [];
    for (const v of V) {
      const from = start.ch[v.id], to = best.ch[v.id];
      if (from === to) continue;
      const solo = evalCh(Object.assign({}, start.ch, { [v.id]: to }));
      plan.push({ id: v.id, grp: v.grp, label: v.label, from: v.txt(from), to: v.txt(to), value: to, d: { apogee: solo.e.apogee - start.e.apogee, cal: solo.e.cal - start.e.cal, rodV: solo.e.rodV - start.e.rodV, score: solo.e.score - start.e.score } });
      yield { evals, total, best };
    }
    plan.sort((a, b) => b.d.score - a.d.score);
    const apply = (target, ids) => {   // aplica só algumas mudanças a um projeto qualquer
      const p = target;
      for (const v of V) if (ids.includes(v.id)) v.set(p, best.ch[v.id]);
      clean(p);
      return p;
    };
    return {
      goal, evals, auto, orig: origEval, start: start.e, best: best.e, proj: clean(U.clone(best.p)), plan,
      combos: combos.slice(0, 8).map((c) => ({ nose: vs.txt(c.ch.noseShape), fins: vf.txt(c.ch[`finGeo-${k}`]), e: c.e, proj: clean(U.clone(c.p)) })),
      apply, base: clean(U.clone(base))
    };
  };

  /* versão síncrona (testes) */
  O.runSync = (proj, goal, opt) => { const it = O.search(proj, goal, opt); let r; do { r = it.next(); } while (!r.done); return r.value; };

  /* versão assíncrona em pedaços: onProgress(frac), devolve Promise */
  O.run = (proj, goal, opt = {}) => new Promise((resolve, reject) => {
    const it = O.search(proj, goal, opt);
    let cancelled = false;
    const step = () => {
      if (cancelled) return;
      const t0 = performance.now();
      try {
        while (performance.now() - t0 < 45) {
          const r = it.next();
          if (r.done) { resolve(r.value); return; }
          if (opt.onProgress) opt.onProgress(Math.min(0.99, r.value.evals / r.value.total), r.value.best.e);
        }
      } catch (e) { reject(e); return; }
      setTimeout(step, 0);
    };
    setTimeout(step, 0);
    if (opt.signal) opt.signal.cancel = () => { cancelled = true; reject(new Error('cancelado')); };
  });

  DR.Opt = O;
})(globalThis.DR = globalThis.DR || {});
