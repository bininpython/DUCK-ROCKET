/* Duck Rocket — aba Aerodinâmica: CP por peça, arrasto por componente, Cd × velocidade, CG/CP na queima, flutter e sugestões */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, A = DR.Aero, Ca = DR.Calc, Mo = DR.Motors, E = DR.Editor;
  const AV = {};
  const f = U.fmt;
  const kpi = (label, val, unit, cls = '', d = 0, sub = '') => `<div class="kpi ${cls}"><span>${label}</span><b>${typeof val === 'string' ? B.esc(val) : f(val, d)}${unit ? `<span class="unit">${unit}</span>` : ''}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const bars = (rows, fmtv) => {
    const mx = Math.max(1e-9, ...rows.map((r) => Math.abs(r.v)));
    return `<div class="hbars">${rows.map((r) => `<div class="hb"><span>${B.esc(r.name)}</span><span class="tr"><i style="width:${Math.abs(r.v) / mx * 100}%;${r.color ? 'background:' + r.color : ''}"></i></span><em>${fmtv(r)}</em></div>`).join('')}</div>`;
  };

  AV.render = (S, ctx) => {
    const M = S.M, p = S.proj, r = S.sim, n = p.stages.length, k = n - 1;
    if (!M) return;
    const atm0 = U.atmos(p.launch.alt || 0, (p.launch.temp ?? 15) - 15);
    const vmax = r && r.ok ? r.maxV : 50;
    if (!S.dragV) S.dragV = Math.max(10, Math.round(vmax));
    const cp = A.cp(M, k, Math.min(0.8, vmax / atm0.a));
    const st = A.stability(M, k, null);
    // pressão dinâmica máxima
    let qmax = 0;
    if (r && r.ok) for (let i = 0; i < r.series.t.length; i++) { const a = U.atmos((p.launch.alt || 0) + r.series.y[i]); qmax = Math.max(qmax, 0.5 * a.rho * r.series.v[i] ** 2); }
    const cdv = A.cd(M, k, S.dragV, atm0, false);
    B.$('#aeroKpis').innerHTML =
      kpi('Estabilidade', st.cal, 'cal', DR.Checks.stabilityLevel(st.cal), 2, `CP ${f(st.cp, 0)} mm · CG ${f(st.cg, 0)} mm`) +
      kpi('CNα total', cp.cn, '/rad', '', 2, 'força lateral por ângulo de ataque') +
      kpi(`Cd a ${f(S.dragV, 0)} m/s`, cdv.cd, '', '', 3, 'coeficiente de arrasto') +
      kpi('Pressão dinâmica máx.', qmax / 1000, 'kPa', '', 2, 'força do ar no ponto mais rápido') +
      kpi('Mach máximo', r && r.ok ? r.maxMach : 0, '', r && r.maxMach > 0.8 ? 'perigo' : '', 2) +
      kpi('Esbeltez', M.dims.length / p.body.D, '× Ø', '', 1, 'comprimento ÷ diâmetro');

    // ----- CP por peça
    const rows = cp.terms.map((t) => ({ name: t.name.replace(/^Aletas (\d+)$/, (_, i) => 'Aletas · ' + (p.stages[+i]?.name || '')), v: t.cn, x: t.x }));
    B.$('#cpBox').innerHTML = bars(rows, (q) => `${f(q.v / cp.cn * 100, 0)}%`) +
      `<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Peça</th><th class="n">CNα</th><th class="n">Posição do CP (mm)</th></tr></thead><tbody>${
        rows.map((q) => `<tr><td>${B.esc(q.name)}</td><td class="n">${f(q.v, 2)}</td><td class="n">${f(q.x, 0)}</td></tr>`).join('')}
        <tr><th>Foguete inteiro</th><th class="n">${f(cp.cn, 2)}</th><th class="n">${f(cp.x, 0)}</th></tr></tbody></table></div>
      <p class="hint">O CP do foguete é a média das posições ponderada pela força (CNα) de cada peça. A coifa puxa o CP para a frente; as aletas puxam para trás. Por isso aletas maiores ou mais para trás deixam o foguete mais estável.</p>`;

    // ----- arrasto
    if (!B.$('#dragV')) B.$('#dragVBox').innerHTML = `<label class="stage-pick" style="margin:0">a <input id="dragV" type="number" min="5" max="400" step="5" value="${S.dragV}" style="width:80px;border:1px solid var(--line);border-radius:8px;background:var(--field);padding:5px 8px"> m/s</label>`;
    const names = { atrito: 'Atrito na superfície', aletas: 'Bordas das aletas', base: 'Base (traseira)', coifa: 'Coifa', guias: 'Guias de lançamento' };
    const drows = Object.entries(cdv.parts).filter(([, v]) => v > 1e-5).map(([kk, v]) => ({ name: names[kk] || kk, v }));
    const q = 0.5 * atm0.rho * S.dragV ** 2, Fd = q * cdv.cd * cdv.Aref;
    B.$('#dragBox').innerHTML = bars(drows, (q2) => `${f(q2.v / cdv.cd * 100, 0)}%`) +
      `<div class="result" style="margin-top:12px"><span class="muted">Cd total ${f(cdv.cd, 3)} · força de arrasto a ${f(S.dragV, 0)} m/s</span><b class="big">${f(Fd, 2)} N <small class="muted" style="font-size:14px">(${f(Fd / U.G0 * 1000, 0)} gf)</small></b></div>`;

    // ----- Cd × velocidade
    const vTop = Math.max(60, vmax * 1.25), pts = [], ptsT = [];
    for (let v = 5; v <= vTop; v += vTop / 60) { pts.push([v, A.cd(M, k, v, atm0, false).cd]); ptsT.push([v, A.cd(M, k, v, atm0, true).cd]); }
    ctx.cdChart.set({ xLabel: 'velocidade (m/s)', series: [
      { name: 'Planando', unit: '', dec: 3, color: 'var(--accent)', pts },
      { name: 'Motor ligado', unit: '', dec: 3, color: 'var(--cg)', dash: '5 4', pts: ptsT }], markers: r && r.ok ? [{ x: vmax, label: 'vel. máxima' }] : [] });

    // ----- CG e CP durante a queima
    const mot = A.motorInfo(M, k).m;
    if (mot) {
      const tb = Mo.burnTime(mot), cg = [], cps = [];
      for (let i = 0; i <= 30; i++) {
        const t = tb * i / 30, tm = p.stages.map((_, j) => (j === k ? t : null));
        const s = A.stability(M, k, tm); cg.push([t, s.cg]); cps.push([t, s.cp]);
      }
      ctx.cgcpChart.set({ xLabel: 'tempo de queima (s)', series: [
        { name: 'CP', unit: 'mm', color: 'var(--cp)', pts: cps }, { name: 'CG', unit: 'mm', color: 'var(--cg)', pts: cg }] });
    } else B.$('#cgcpChart').innerHTML = '<text x="20" y="40">Escolha um motor para ver o CG durante a queima.</text>';

    // ----- estabilidade e Mach no voo
    if (r && r.ok) {
      const s = r.series, tEnd = (r.tApogee || s.t[s.t.length - 1]) * 1.02, stb = [], mach = [];
      for (let i = 0; i < s.t.length && s.t[i] <= tEnd; i++) { if (s.v[i] >= 8) stb.push([s.t[i], s.stab[i]]); mach.push([s.t[i], s.mach[i]]); }
      ctx.stabChart.set({ xLabel: 'tempo (s)', yMin: 0, series: [{ name: 'Estabilidade', unit: 'cal', dec: 2, color: 'var(--ok)', pts: stb }, { name: 'Mach × 10', unit: '', dec: 2, color: '#0ea5e9', pts: mach.map(([t, m]) => [t, m * 10]) }] });
    } else B.$('#stabChart').innerHTML = '';

    // ----- flutter
    if (!S.flMat) S.flMat = 'pla';
    if (!B.$('#flMat')) B.$('#flMatBox').innerHTML = `<select id="flMat" class="btn small" aria-label="Material das aletas">${Object.entries(Ca.MATERIALS).map(([kk, m]) => `<option value="${kk}" ${kk === S.flMat ? 'selected' : ''}>${B.esc(m.name)}</option>`).join('')}</select>`;
    const G = Ca.MATERIALS[S.flMat].G;
    const fr = p.stages.map((s) => (s.fins.n > 0 ? { s, vf: Ca.flutter(s.fins, G, p.launch.alt || 0) } : null)).filter(Boolean);
    B.$('#flutterBox').innerHTML = fr.length ? fr.map(({ s, vf }) => {
      const ratio = vf / Math.max(1, vmax);
      const lvl = ratio > 1.5 ? 'ok' : ratio > 1.2 ? 'atencao' : 'perigo';
      return `<div class="result ${lvl}" style="margin-top:8px"><span class="muted">${B.esc(s.name)} · aletas de ${f(s.fins.t, 1)} mm</span><b class="big">${isFinite(vf) ? f(vf, 0) + ' m/s' : '—'}</b>
        <small>${lvl === 'ok' ? 'Margem boa' : lvl === 'atencao' ? 'Margem pequena' : 'Perigo: a aleta pode vibrar e quebrar'}: o foguete chega a ${f(vmax, 0)} m/s (${f(ratio, 1)}×).${lvl !== 'ok' ? ' Aumente a espessura ou diminua a envergadura.' : ''}</small></div>`;
    }).join('') + '<p class="hint">Flutter é a vibração que aparece quando o ar passa rápido demais pela aleta. Fórmula da NACA (TN 4197) com o módulo de cisalhamento do material.</p>' : '<p class="muted">Sem aletas no projeto.</p>';

    AV.suggest(S);
  };

  /* sugestões com ganho calculado (roda a simulação com cada mudança) */
  let sugKey = '';
  AV.suggest = (S) => {
    const p = S.proj, r = S.sim;
    const key = JSON.stringify(p);
    if (key === sugKey) return;
    sugKey = key;
    if (!r || !r.ok) { B.$('#aeroTips').innerHTML = DR.Views.alerts([{ lvl: 'info', area: 'Aerodinâmica', msg: 'Escolha um motor para eu comparar melhorias pela simulação.' }]); return; }
    const base = r.apogee, out = [];
    const tryv = (label, fix, mut) => {
      const q = U.clone(p); mut(q);
      try {
        const M = A.build(q), rr = DR.Sim.run(q, { model: M }), stb = A.stability(M, q.stages.length - 1, null).cal;
        const gain = rr.apogee - base;
        if (gain > 0.5) out.push({ lvl: 'ok', area: `+${f(gain, 0)} m (${f(gain / base * 100, 0)}%)`, msg: label, fix: fix + (stb < 1.3 ? ` Atenção: a estabilidade cairia para ${f(stb, 2)} cal.` : ''), gain });
      } catch (e) { /* ignora */ }
    };
    if (p.body.finish !== 'pintado') tryv('Lixar e pintar o foguete', 'Superfície lisa tem menos atrito com o ar.', (q) => { q.body.finish = 'pintado'; });
    if (p.stages.some((s) => s.fins.n > 0 && s.fins.profile !== 'aerofolio')) tryv('Afinar as bordas das aletas (aerofólio)', 'Lixe os bordos de ataque e de fuga até ficarem finos.', (q) => q.stages.forEach((s) => { s.fins.profile = 'aerofolio'; }));
    if (p.nose.shape === 'cone' || p.nose.shape === 'eliptica') tryv('Coifa em ogiva', 'Ogiva tem menos arrasto que cone ou elipse em voos subsônicos.', (q) => { q.nose.shape = 'ogiva'; });
    if (p.nose.L < p.body.D * 3) tryv('Coifa mais longa (3 × diâmetro)', 'Coifa curta empurra mais ar.', (q) => { q.nose.L = Math.round(p.body.D * 3); });
    if (p.stages.some((s) => s.lug)) tryv('Trocar a guia por trilho ou botões', 'Botões de trilho têm muito menos arrasto que um tubinho.', (q) => q.stages.forEach((s) => { s.lug = false; }));
    if (p.stages.some((s) => s.fins.t > 2.4)) tryv('Aletas 0,5 mm mais finas', 'Menos área frontal. Confira o flutter ao lado.', (q) => q.stages.forEach((s) => { if (s.fins.t > 2.4) s.fins.t -= 0.5; }));
    if (p.nose.ballast > 0) tryv('Menos 25% de lastro', 'Lastro pesa: use só o necessário para 1,3–1,6 calibre.', (q) => { q.nose.ballast = Math.round(p.nose.ballast * 0.75); });
    out.sort((a, b) => b.gain - a.gain);
    B.$('#aeroTips').innerHTML = DR.Views.alerts(out.slice(0, 6), 'Não achei melhoria simples: o projeto já está bem otimizado.');
  };

  AV.bind = (S, ctx, rerender) => {
    B.$('#v-aerodinamica').addEventListener('input', (e) => {
      if (e.target.id === 'dragV') { const v = parseFloat(e.target.value); if (v >= 5) { S.dragV = v; rerender(); } }
    });
    B.$('#v-aerodinamica').addEventListener('change', (e) => { if (e.target.id === 'flMat') { S.flMat = e.target.value; rerender(); } });
  };

  DR.AeroView = AV;
})(globalThis.DR = globalThis.DR || {});
