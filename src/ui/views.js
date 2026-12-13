/* Duck Rocket — telas (renderização a partir do estado calculado) */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, A = DR.Aero, Mo = DR.Motors, C = DR.Checks, G = DR.Geo, E = DR.Editor;
  const V = {};
  const lvlName = { perigo: 'Perigo', atencao: 'Atenção', ok: 'OK', info: 'Info' };

  V.alerts = (list, emptyMsg) => {
    if (!list.length) return `<div class="al ok"><p><b>Tudo certo.</b> <small>${B.esc(emptyMsg || 'Nenhum problema encontrado.')}</small></p></div>`;
    return list.map((a) => `<div class="al ${a.lvl}"><p><span class="tag">${lvlName[a.lvl]} · ${B.esc(a.area)}</span><br>${B.esc(a.msg)}${a.fix ? `<small>${B.esc(a.fix)}</small>` : ''}</p></div>`).join('');
  };
  const kpi = (label, val, unit, cls = '', d = 0, sub = '') => `<div class="kpi ${cls}"><span>${label}</span><b>${typeof val === 'string' ? B.esc(val) : U.fmt(val, d)}${unit ? `<span class="unit">${unit}</span>` : ''}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const gauge = (cal) => {
    const pct = (c) => U.clamp(c / 4 * 100, 0, 100);
    return `<div class="gauge" aria-hidden="true"><i style="left:${pct(cal)}%"></i>${[0, 1, 2, 3, 4].map((v) => `<em style="left:${pct(v)}%">${v}</em>`).join('')}</div>`;
  };

  /* ================= PROJETO ================= */
  V.project = (S) => {
    const { M, checks } = S, p = M.proj, n = p.stages.length;
    const st = A.stability(M, n - 1, null);
    const lvl = C.stabilityLevel(st.cal);
    const noFins = p.stages.some((s) => s.fins.n === 0);
    const st0 = V.partStats(S), allFit = st0.every((q) => q.fits);
    B.$('#kpis').innerHTML =
      (noFins ? kpi('Estabilidade', '—', '', '', 0, 'adicione aletas para calcular') : kpi('Estabilidade', st.cal, 'cal', lvl, 2)) +
      kpi('Massa total', st.m, 'g', '', 0, p.stages.some((s) => !s.motorId) ? 'sem motor' : 'com motor') +
      kpi('Comprimento', M.dims.length, 'mm', '', 0, `Ø ${U.fmt(2 * M.dims.R, 0)} mm`) +
      kpi('Peças para imprimir', st0.length, '', allFit ? 'ok' : 'atencao', 0, allFit ? 'todas cabem na mesa' : 'alguma não cabe na mesa');
    // tabela de estabilidade
    let rows = '';
    for (let k = n - 1; k >= 0; k--) {
      const full = A.stability(M, k, null);
      const tmEmpty = p.stages.map((_, i) => (i === k ? 99 : null));
      const empty = A.stability(M, k, tmEmpty);
      const nm = k === n - 1 ? (n > 1 ? 'Completo' : 'Foguete') : `Só ${p.stages.slice(0, k + 1).map((s) => s.name).join(' + ')}`;
      rows += `<tr><td>${B.esc(nm)}<br><small>motor cheio</small></td><td class="n">${U.fmt(full.cg, 0)}</td><td class="n">${U.fmt(full.cp, 0)}</td><td class="n"><b style="color:var(--${C.stabilityLevel(full.cal) === 'ok' ? 'ok' : C.stabilityLevel(full.cal) === 'perigo' ? 'bad' : 'warn'})">${U.fmt(full.cal, 2)}</b></td></tr>`;
      rows += `<tr><td><small>${B.esc(nm)}, motor vazio</small></td><td class="n">${U.fmt(empty.cg, 0)}</td><td class="n">${U.fmt(empty.cp, 0)}</td><td class="n">${U.fmt(empty.cal, 2)}</td></tr>`;
    }
    B.$('#stabTable').innerHTML = gauge(st.cal) + `<div class="scroll"><table><thead><tr><th>Configuração</th><th class="n">CG (mm)</th><th class="n">CP (mm)</th><th class="n">cal</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint">Medido a partir da ponta da coifa. Confira o CG real equilibrando o foguete pronto, com motores.</p>`;
    B.$('#alerts').innerHTML = V.alerts(checks.filter((c) => c.area !== 'Impressão' || true));
    // massas
    let mr = '';
    p.stages.forEach((s, i) => {
      const sm = M.stageMass[i];
      const list = sm.list.slice().sort((a, b) => a.x - b.x);
      const mi = A.motorInfo(M, i);
      mr += `<tr><th colspan="3" style="padding-top:12px">${B.esc(s.name)}</th></tr>`;
      for (const it of list) mr += `<tr><td>${B.esc(it.name)}</td><td class="n">${U.fmt(it.m, 1)}</td><td class="n">${U.fmt(it.x, 0)}</td></tr>`;
      if (mi.m) mr += `<tr><td>Motor ${B.esc(mi.m.name)}</td><td class="n">${U.fmt(mi.m.total, 1)}</td><td class="n">${U.fmt(mi.xc, 0)}</td></tr>`;
    });
    B.$('#massTable').innerHTML = `<table class="stack"><thead><tr><th>Item</th><th class="n">Massa (g)</th><th class="n">Posição (mm)</th></tr></thead><tbody>${mr}
      <tr><th>Total na decolagem</th><th class="n">${U.fmt(st.m, 1)}</th><th class="n">${U.fmt(st.cg, 0)}</th></tr></tbody></table>`;
  };

  /* ================= IMPRESSÃO ================= */
  V.printForm = (S) => {
    const pr = S.proj.print;
    B.$('#printForm').innerHTML =
      E.sel('Impressora', 'print.printer', pr.printer, Object.entries(DR.Project.PRINTERS).map(([k, v]) => [k, v.name]), { struct: true }) +
      E.num('Largura da mesa', 'print.w', pr.w, 'mm', { min: 50 }) + E.num('Profundidade', 'print.d', pr.d, 'mm', { min: 50 }) + E.num('Altura máxima', 'print.h', pr.h, 'mm', { min: 50 }) +
      E.num('Papel alumínio no motor', 'print.foil', pr.foil, 'mm', { min: 0, max: 2, help: 'Espessura total do alumínio enrolado no motor (3–5 voltas ≈ 0,2 mm).' }) +
      E.num('Folga do porta-motor', 'print.motorClear', pr.motorClear, 'mm', { min: 0, max: 2, help: 'Folga no diâmetro entre motor (com alumínio) e porta-motor.' });
  };

  V.partStats = (S) => S.M.parts.map((pt) => {
    const m = G.partMass(pt, S.proj.body);
    const e = G.partEnvelope(pt);
    const pr = S.proj.print;
    const fits = e.h <= pr.h && ((e.w <= pr.w && e.d <= pr.d) || (e.w <= pr.d && e.d <= pr.w));
    return { pt, m: m.m, e, fits, hours: m.m / pt.qty / 25 + 0.2 };
  });

  V.print = (S) => {
    const st = V.partStats(S);
    B.$('#partsTable').innerHTML = `<table class="stack"><thead><tr><th>Peça</th><th class="n">Qtd</th><th class="n">Tamanho (mm)</th><th class="n">Massa</th><th class="n">Tempo</th><th>Cabe?</th><th></th></tr></thead><tbody>${
      st.map(({ pt, m, e, fits, hours }) => `<tr data-part="${pt.id}" class="${S.selPart === pt.id ? 'sel' : ''}">
        <td><b>${B.esc(pt.name)}</b><br><small>${B.esc(pt.note || '')}</small></td><td class="n">${pt.qty}</td>
        <td class="n">${U.fmt(e.w, 0)} × ${U.fmt(e.d, 0)} × ${U.fmt(e.h, 0)}</td><td class="n">${U.fmt(m, 0)} g</td>
        <td class="n">${U.fmt(hours * pt.qty, 1)} h</td><td>${fits ? '<span class="yes">sim</span>' : '<span class="no">não</span>'}</td>
        <td><button class="btn small" data-stl="${pt.id}">STL</button></td></tr>`).join('')}</tbody></table>`;
    const tot = U.sum(st, (q) => q.m), h = U.sum(st, (q) => q.hours * q.pt.qty);
    B.$('#partsTotal').textContent = `Total: ${U.fmt(tot, 0)} g de filamento, cerca de ${U.fmt(h, 0)} h de impressão (estimativa).`;
    // ordem
    const parts = S.M.parts;
    const order = [];
    const top = parts.find((q) => q.id === 'aletas-0');
    if (top) order.push(`<b>${B.esc(top.name)}</b> primeiro: teste o motor (com papel alumínio) no porta-motor antes de imprimir o resto.`);
    parts.filter((q) => q.id.startsWith('aletas-') && q.id !== 'aletas-0').forEach((q) => order.push(`<b>${B.esc(q.name)}</b>: o ombro deve entrar no estágio de cima e soltar com o próprio peso.`));
    const tubes = parts.filter((q) => q.id.startsWith('tubo-'));
    if (tubes.length) order.push(`<b>Tubos</b>: ${tubes.map((q) => B.esc(q.name)).join(', ')}.`);
    const small = parts.filter((q) => /^(baia|tampa|retentor|acoplador)/.test(q.id) && q.id !== 'tampa-coifa');
    if (small.length) order.push(`<b>Peças pequenas juntas numa placa</b>: ${small.map((q) => B.esc(q.name) + (q.qty > 1 ? ` (×${q.qty})` : '')).join(', ')}.`);
    order.push('<b>Coifa e tampa da coifa</b> por último, com brim de 5 mm na coifa.');
    B.$('#printOrder').innerHTML = order.map((o) => `<li><div>${o}</div></li>`).join('');
    // ferragens
    const p = S.proj, n = p.stages.length;
    const hw = [];
    p.stages.forEach((s) => { const m = S.M.motorOf(s.motorId); if (m) hw.push(`Motor ${B.esc(m.name)} (${m.D} × ${m.L} mm) para o ${B.esc(s.name.toLowerCase())}`); });
    hw.push('Fita de alumínio (calha/HVAC) para forrar os porta-motores e papel alumínio para enrolar os motores');
    hw.push('2 parafusos M3 × 8 de cabeça chata no retentor (broca 2,5 mm)');
    if (p.stages[0].avbay.on) hw.push(`Barra roscada M4 de ${U.fmt(p.stages[0].avbay.L + 20, 0)} mm, 4 porcas e arruelas M4, 1 olhal M4 (baia)`);
    hw.push('1 olhal M4 com porca (tampa da coifa)');
    if (p.nose.ballast > 0) hw.push(`${U.fmt(p.nose.ballast, 0)} g de lastro (porcas ou chumbo) colado com epóxi na ponta da coifa`);
    const ch = p.stages[0].chute;
    if (ch.on) hw.push(`Paraquedas de ${U.fmt(ch.D / 10, 0)} cm, manta anti-chama e cordão de choque de ${U.fmt(S.M.dims.length * 2.5 / 1000, 1)} m (kevlar ou nylon)`);
    if (p.stages[0].avbay.on) hw.push('Altímetro ou timer de recuperação, bateria e chave de arme');
    if (n > 1) hw.push('Ignição do 2º estágio: timer eletrônico (recomendado) ou por gás quente (o poste do booster deixa o fogo passar)');
    hw.push('Epóxi 30 min, lixas 220/400, fita crepe e vareta de lançamento de ' + U.fmt(p.launch.rodD, 0) + ' mm × ' + U.fmt(p.launch.rod, 1) + ' m');
    B.$('#hardware').innerHTML = `<ul style="margin:0;padding-left:18px">${hw.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    return st;
  };

  V.kpi = kpi;
  DR.Views = V;
})(globalThis.DR = globalThis.DR || {});
