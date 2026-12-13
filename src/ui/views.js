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
    const { M, sim, checks } = S, p = M.proj, n = p.stages.length;
    const st = A.stability(M, n - 1, null);
    const lvl = C.stabilityLevel(st.cal);
    const noFins = p.stages.some((s) => s.fins.n === 0);
    B.$('#kpis').innerHTML =
      (noFins ? kpi('Estabilidade na decolagem', '—', '', '', 0, 'adicione aletas para calcular') : kpi('Estabilidade na decolagem', st.cal, 'cal', lvl, 2)) +
      kpi('Apogeu previsto', sim && sim.ok ? sim.apogee : '—', sim && sim.ok ? 'm' : '', '', 0, sim && sim.ok ? '' : p.stages.some((s) => !s.motorId) ? 'escolha um motor' : 'não decola') +
      kpi('Massa na decolagem', st.m, 'g') +
      kpi('Saída da vareta', sim && sim.rodV ? sim.rodV : '—', sim && sim.rodV ? 'm/s' : '', sim && sim.rodV ? (sim.rodV < 10 ? 'perigo' : sim.rodV < 14 ? 'atencao' : 'ok') : '', 1);
    // tabela de estabilidade
    let rows = '';
    for (let k = n - 1; k >= 0; k--) {
      const full = A.stability(M, k, null);
      const tmEmpty = p.stages.map((_, i) => (i === k ? 99 : null));
      const empty = A.stability(M, k, tmEmpty);
      const nm = k === n - 1 ? (n > 1 ? 'Completo' : 'Foguete') : `Só ${p.stages.slice(0, k + 1).map((s) => s.name).join(' + ')}`;
      rows += `<tr><td>${B.esc(nm)}<br><small>motor cheio</small></td><td class="n">${U.fmt(full.cg, 0)}</td><td class="n">${U.fmt(full.cp, 0)}</td><td class="n"><b style="color:var(--${C.stabilityLevel(full.cal) === 'ok' ? 'ok' : C.stabilityLevel(full.cal) === 'perigo' ? 'bad' : 'warn'})">${U.fmt(full.cal, 2)}</b></td></tr>`;
      rows += `<tr><td><small>${B.esc(nm)}, motor queimado</small></td><td class="n">${U.fmt(empty.cg, 0)}</td><td class="n">${U.fmt(empty.cp, 0)}</td><td class="n">${U.fmt(empty.cal, 2)}</td></tr>`;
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

  /* ================= MOTOR ================= */
  V.motorList = (S) => {
    const p = S.proj;
    if (!p.motors.some((m) => m.id === S.selMotor)) S.selMotor = (p.motors.find((m) => m.id === p.stages[0].motorId) || p.motors[0] || {}).id;
    const used = (id) => p.stages.filter((s) => s.motorId === id).map((s) => s.name);
    B.$('#mlist').innerHTML = p.motors.map((m) => {
      const u = used(m.id);
      return `<button class="mcard" data-motor="${B.esc(m.id)}" aria-pressed="${S.selMotor === m.id}">
        <span><b>${B.esc(m.name)}</b><br><small>${B.esc(m.maker)} · ${m.D} × ${m.L} mm · ${U.fmt(m.total, 0)} g</small></span>
        <span style="text-align:right"><span class="chip">${B.esc(Mo.designation(m))}</span><br><small>${U.fmt(Mo.totalImpulse(m), 1)} N·s · ${U.fmt(Mo.burnTime(m), 2)} s</small></span>
        <small style="grid-column:1/-1">${u.length ? 'Em uso: ' + B.esc(u.join(', ')) : B.esc(m.source || '')}</small>
      </button>`;
    }).join('') || '<p class="muted">Nenhum motor. Importe um .eng ou projete um.</p>';
  };

  V.motorSel = (S, chart) => {
    const p = S.proj, m = p.motors.find((q) => q.id === S.selMotor) || p.motors[0];
    const box = B.$('#mSel');
    if (!m) { box.innerHTML = '<p class="muted">Selecione um motor.</p>'; return; }
    S.selMotor = m.id;
    const inUse = p.stages.some((s) => s.motorId === m.id);
    box.innerHTML = `<div class="spread"><div><h3>${B.esc(m.name)}</h3><small class="muted">${B.esc(m.note || '')}</small></div><div class="cls">${B.esc(Mo.designation(m))}</div></div>
      <div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr))">
        ${kpi('Impulso total', Mo.totalImpulse(m), 'N·s', '', 1)}${kpi('Empuxo médio', Mo.avgThrust(m), 'N', '', 1)}${kpi('Empuxo máximo', Mo.maxThrust(m), 'N', '', 1)}${kpi('Queima', Mo.burnTime(m), 's', '', 2)}
      </div>
      <div class="chartbox"><svg class="chart" id="mChart" style="height:240px"></svg><div class="tip" id="mTip"></div></div>
      <div class="row" style="margin-top:10px">
        <select id="useStage" class="btn small" aria-label="Estágio">${p.stages.map((s, i) => `<option value="${i}">${B.esc(s.name)}</option>`).join('')}</select>
        <button class="btn small primary" data-mact="use">Usar neste estágio</button>
        <button class="btn small" data-mact="eng">Exportar .eng</button>
        ${m.design ? '<button class="btn small" data-mact="edit">Abrir no projetista</button>' : ''}
        <button class="btn small" data-mact="dup">Duplicar</button>
        <button class="btn small" data-mact="cloud" title="Guardar este motor na sua conta">Guardar na nuvem</button>
        <button class="btn small ghost" data-mact="del" ${inUse ? 'disabled title="Em uso num estágio"' : ''}>Excluir</button>
      </div>`;
    const c = DR.Chart(B.$('#mChart'), B.$('#mTip'));
    c.set({ xLabel: 'tempo (s)', series: [{ name: 'Empuxo', unit: 'N', color: 'var(--accent)', pts: [[0, 0], ...m.curve] }] });
  };

  const KF = [
    ['Nome', 'name', 'txt'], ['Propelente', 'propellant', 'sel'],
    ['Tubo: diâmetro externo', 'caseOD', 'mm', 'Diâmetro de fora do tubo de papelão (define o porta-motor).'],
    ['Tubo: diâmetro interno', 'caseID', 'mm'], ['Tubo: comprimento', 'caseL', 'mm'],
    ['Massa do tubo + bocal + tampa', 'caseMass', 'g', 'Pese o motor vazio montado.'],
    ['Quantidade de grãos', 'grains', ''], ['Diâmetro do grão', 'grainOD', 'mm'], ['Comprimento do grão', 'grainL', 'mm'],
    ['Furo central', 'core', 'mm', 'Furo do grão. Maior = mais área inicial e menos erosão.'],
    ['Garganta do bocal', 'throat', 'mm', 'Diâmetro mais estreito do bocal. Menor = mais pressão.'],
    ['Saída do bocal', 'exit', 'mm'],
    ['Densidade real', 'densityRatio', '%', 'Fração da densidade teórica que você consegue (prensado: 90–95%).'],
    ['Eficiência de combustão', 'effCstar', '%'], ['Eficiência do bocal', 'effNozzle', '%']
  ];
  V.knsuForm = (S) => {
    const d = S.kd;
    let h = '<div class="fields">';
    for (const [lab, key, unit, hp] of KF) {
      if (unit === 'txt') h += E.txt(lab, 'kd.' + key, d[key]);
      else if (unit === 'sel') h += E.sel(lab, 'kd.' + key, d[key], Object.entries(DR.KNSU.PROPELLANTS).map(([k, v]) => [k, v.name]));
      else if (unit === '%') h += E.num(lab, 'kd.' + key, Math.round(d[key] * 1000) / 10, '%', { help: hp, min: 30, max: 100 }).replace('data-kind="num"', 'data-kind="pct"');
      else h += E.num(lab, 'kd.' + key, d[key], unit, { help: hp, min: 0 });
    }
    h += '</div>' + E.chk('Inibir as pontas dos grãos (queima só pelo furo)', 'kd.inhibitEnds', d.inhibitEnds);
    B.$('#kForm').innerHTML = h;
  };

  V.knsuResult = (S) => {
    const r = DR.KNSU.simulate(S.kd);
    S.kres = r;
    const box = B.$('#kRes');
    if (!r.ok) { box.innerHTML = V.alerts(r.errors.map((e) => ({ lvl: 'perigo', area: 'Motor', msg: e }))); return; }
    box.innerHTML = `<div class="spread"><div><span class="muted">Classe estimada</span><div class="cls">${B.esc(r.cls + Math.round(r.Favg))}</div></div>
        <div class="row"><button class="btn primary" id="kSave">Salvar na biblioteca</button><button class="btn" id="kEng">Exportar .eng</button></div></div>
      <div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(118px,1fr))">
        ${kpi('Impulso total', r.impulse, 'N·s', '', 1)}${kpi('Empuxo médio', r.Favg, 'N', '', 1)}${kpi('Empuxo máximo', r.Fmax, 'N', '', 1)}
        ${kpi('Queima', r.burnTime, 's', '', 2)}${kpi('Pressão máxima', r.Pmax, 'MPa', r.Pmax > 4 ? 'perigo' : r.Pmax > 2 ? 'atencao' : 'ok', 2)}${kpi('Kn inicial', r.Kn0, '', '', 0)}
        ${kpi('Propelente', r.propMass, 'g', '', 1)}${kpi('Isp', r.isp, 's', '', 0)}
      </div>
      <div class="chartbox"><svg class="chart" id="kChart" style="height:220px"></svg><div class="tip" id="kTip"></div></div>
      <div class="chartbox"><svg class="chart" id="kChartP" style="height:170px"></svg><div class="tip" id="kTipP"></div></div>
      <div class="alerts" style="margin-top:10px">${V.alerts(r.warnings, 'Pressão e Kn dentro do esperado.')}</div>
      <p class="note" style="margin-top:12px">Estimativa para planejamento. A curva real depende da mistura, da prensagem e do bocal: faça teste estático atrás de proteção e importe a curva medida.</p>`;
    const s = r.series;
    DR.Chart(B.$('#kChart'), B.$('#kTip')).set({ xLabel: 'tempo (s)', series: [{ name: 'Empuxo', unit: 'N', color: 'var(--accent)', pts: s.t.map((t, i) => [t, s.F[i]]) }] });
    DR.Chart(B.$('#kChartP'), B.$('#kTipP')).set({ xLabel: 'tempo (s)', series: [{ name: 'Pressão na câmara', unit: 'MPa', dec: 2, color: 'var(--cg)', pts: s.t.map((t, i) => [t, s.P[i]]) }], tagSingle: true });
  };

  /* ================= SIMULAÇÃO ================= */
  V.SERIES = {
    y: ['Altitude', 'm', 'var(--accent)'], v: ['Velocidade', 'm/s', 'var(--cg)'], a: ['Aceleração', 'm/s²', '#8b5cf6'],
    F: ['Empuxo', 'N', '#d99a00'], stab: ['Estabilidade', 'cal', 'var(--ok)'], m: ['Massa', 'g', '#6b7280'], mach: ['Mach', '', '#0ea5e9']
  };
  V.launchForm = (S) => {
    const l = S.proj.launch;
    B.$('#launchForm').innerHTML =
      E.num('Vento médio', 'launch.wind', l.wind, 'm/s', { min: 0, max: 15, help: 'Vento medido a 10 m de altura.' }) +
      E.num('Comprimento da vareta', 'launch.rod', l.rod, 'm', { min: 0, max: 6 }) +
      E.num('Diâmetro da vareta', 'launch.rodD', l.rodD, 'mm', { min: 3, max: 20 }) +
      E.num('Inclinação da vareta', 'launch.angle', l.angle, '°', { min: -20, max: 20, help: 'Positivo = inclinada a favor do vento.' }) +
      E.num('Altitude do local', 'launch.alt', l.alt, 'm', { min: -100, max: 5000 }) +
      E.num('Temperatura', 'launch.temp', l.temp, '°C', { min: -20, max: 50 });
  };

  V.sim = (S, ctx) => {
    const r = S.sim, p = S.proj;
    if (!r) return;
    const kmh = r.maxV * 3.6;
    B.$('#simKpis').innerHTML = !r.ok ? kpi('Resultado', 'Não decola', '', 'perigo') :
      kpi('Apogeu', r.apogee, 'm') + kpi('Tempo até o apogeu', r.tApogee || 0, 's', '', 1) +
      kpi('Velocidade máxima', r.maxV, 'm/s', '', 1, `${U.fmt(kmh, 0)} km/h · Mach ${U.fmt(r.maxMach, 2)}`) + kpi('Aceleração máxima', r.maxA / U.G0, 'g', '', 1) +
      kpi('Saída da vareta', r.rodV || 0, 'm/s', r.rodV < 10 ? 'perigo' : r.rodV < 14 ? 'atencao' : 'ok', 1) +
      kpi('Descida no paraquedas', r.descentV || 0, 'm/s', !r.descentV ? '' : r.descentV > 9 ? 'perigo' : r.descentV > 7 ? 'atencao' : 'ok', 1) +
      kpi('Pouso a', Math.abs(r.landX), 'm') + kpi('Tempo de voo', r.flightTime, 's', '', 0);
    // gráfico
    const s = r.series;
    const picks = S.picks;
    B.$('#picks').innerHTML = Object.entries(V.SERIES).map(([k, [nm]]) => `<button class="pick" data-pick="${k}" aria-pressed="${picks.includes(k)}">${nm}</button>`).join('') +
      `<button class="pick" data-zoom="1" aria-pressed="${!S.zoomAscent}" style="margin-left:auto">Voo inteiro</button>`;
    const tEnd = S.zoomAscent && r.tApogee ? r.tApogee * 1.15 : null;
    const ser = picks.map((k) => {
      const [nm, unit, color] = V.SERIES[k];
      const pts = [];
      for (let i = 0; i < s.t.length; i++) { if (tEnd && s.t[i] > tEnd) break; if (k === 'stab' && s.v[i] < 8) continue; pts.push([s.t[i], s[k][i]]); }
      return { name: nm, unit, color, pts, dec: k === 'stab' || k === 'mach' ? 2 : 1 };
    });
    const markers = r.events.filter((e) => ['vareta', 'separacao', 'apogeu', 'paraquedas', 'queima'].includes(e.type) && (!tEnd || e.t <= tEnd))
      .map((e) => ({ x: e.t, label: { vareta: 'vareta', separacao: 'separação', apogeu: 'apogeu', paraquedas: 'paraquedas', queima: 'fim da queima' }[e.type] }));
    ctx.simChart.set({ xLabel: 'tempo (s)', series: ser, markers, yMin: picks.length === 1 && picks[0] === 'stab' ? 0 : undefined, tagSingle: true });
    // trajetória
    const tr = [{ name: 'Foguete', tag: false, color: 'var(--accent)', unit: 'm', pts: s.x.map((x, i) => [x, s.y[i]]) }];
    r.boosters.forEach((b) => tr.push({ name: b.name, color: '#6b7280', unit: 'm', dash: '5 4', pts: b.x.map((x, i) => [x, b.y[i]]) }));
    ctx.traj.set({
      xLabel: 'distância horizontal (m)', series: tr, equal: true, noTip: true, tagSingle: true,
      extra: ({ X, Y }) => {
        let e = '';
        if (r.tApogee) {
          const i = s.t.findIndex((t) => t >= r.tApogee);
          if (i >= 0) e += `<circle cx="${X(s.x[i])}" cy="${Y(s.y[i])}" r="5" fill="var(--accent)"/><text x="${X(s.x[i]) + 8}" y="${Y(s.y[i]) - 6}" style="font-weight:700;fill:var(--ink)">apogeu ${U.fmt(r.apogee, 0)} m</text>`;
        }
        e += `<circle id="rk" r="6" fill="var(--duck)" stroke="var(--ink)" stroke-width="1.5" style="display:none"/>`;
        return e;
      }
    });
    // eventos
    const evs = r.events.concat(r.boosters.filter((b) => b.landT).map((b) => ({ t: b.landT, text: `${b.name} toca o chão a ${U.fmt(b.landV, 0)} m/s (subiu até ${U.fmt(b.apogee, 0)} m)` })))
      .sort((a, b) => a.t - b.t);
    B.$('#events').innerHTML = `<table class="stack"><thead><tr><th class="n">Tempo (s)</th><th>Evento</th></tr></thead><tbody>${
      evs.map((e) => `<tr><td class="n">${U.fmt(e.t, 2)}</td><td>${B.esc(e.text)}</td></tr>`).join('')}</tbody></table>`;
    B.$('#simAlerts').innerHTML = V.alerts(C.flight(S.M, r), 'O voo simulado está dentro do recomendado.');
    B.$('#simTime').textContent = `${U.fmt(r.series.t.length, 0)} pontos calculados`;
  };

  V.windCompare = (S) => {
    const base = S.proj;
    const rows = [0, 2, 4, 6].map((w) => {
      const p = JSON.parse(JSON.stringify(base)); p.launch.wind = w;
      const r = DR.Sim.run(p, { model: Object.assign({}, S.M, { proj: p }) });
      return `<tr><td class="n">${w}</td><td class="n">${U.fmt(r.apogee, 0)}</td><td class="n">${U.fmt(Math.abs(r.landX), 0)}</td><td class="n">${U.fmt(r.rodV || 0, 1)}</td></tr>`;
    }).join('');
    B.$('#windCmp').innerHTML = `<table class="stack"><thead><tr><th class="n">Vento (m/s)</th><th class="n">Apogeu (m)</th><th class="n">Pouso a (m)</th><th class="n">Vareta (m/s)</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="hint">Lance com vento abaixo de 3–4 m/s. Com mais vento, o foguete se inclina contra o vento e o paraquedas deriva longe.</p>`;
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

  DR.Views = V;
})(globalThis.DR = globalThis.DR || {});
