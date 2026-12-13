/* Duck Rocket — painel "Corrigir e otimizar o projeto" */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, O = DR.Opt;
  const f = (v, d = 0) => U.fmt(v, d);
  const OV = {};
  let res = null, running = null, applied = new Set();

  const sgn = (v, d = 0, unit = '') => (Math.abs(v) < Math.pow(10, -d) / 2 ? '0' : (v > 0 ? '+' : '−') + f(Math.abs(v), d)) + unit;

  OV.form = (S) => {
    S.optGoal = S.optGoal || 'equilibrado';
    S.optGroups = S.optGroups || Object.keys(O.GROUPS);
    B.$('#optGoal').innerHTML = Object.entries(O.GOALS).map(([k, g]) => `<button role="radio" aria-checked="${k === S.optGoal}" data-goal="${k}" title="${B.esc(g.desc)}">${g.name}</button>`).join('');
    B.$('#optGroups').innerHTML = '<span class="hint">Pode mudar:</span>' + Object.entries(O.GROUPS).map(([k, n]) => `<label class="check"><input type="checkbox" data-ogrp="${k}" ${S.optGroups.includes(k) ? 'checked' : ''}> ${n}</label>`).join('');
  };

  const metric = (lab, a, b, d, unit, better) => {
    const dv = b - a, good = better === 'up' ? dv > 0 : better === 'down' ? dv < 0 : false;
    return `<div class="om"><span>${lab}</span><b>${a === null ? '—' : f(a, d)} <em>→</em> ${f(b, d)}<small>${unit}</small></b>${a === null ? '' : `<i class="${Math.abs(dv) < Math.pow(10, -d) || !better ? '' : good ? 'up' : 'dn'}">${sgn(dv, d)}</i>`}</div>`;
  };

  OV.render = (S) => {
    const out = B.$('#optOut');
    if (!res) { out.innerHTML = ''; return; }
    const a = res.orig || null, b = res.best;
    const fl = (x) => (isFinite(x) ? x : 9.9);
    let h = '';
    if (res.auto.length) h += `<p class="hint">Para conseguir simular, completei: <b>${B.esc(res.auto.join(', '))}</b>. Isso entra junto quando você aplicar.</p>`;
    h += `<div class="om-row">
      ${metric('Apogeu', a ? a.apogee : null, b.apogee, 0, 'm', 'up')}
      ${metric('Estabilidade', a ? a.cal : null, b.cal, 2, 'cal', '')}
      ${metric('Saída da vareta', a ? a.rodV : null, b.rodV, 1, 'm/s', 'up')}
      ${metric('Massa', a ? a.m : null, b.m, 0, 'g', 'down')}
      ${metric('Folga de flutter', a ? fl(a.flm) : null, fl(b.flm), 1, '×', 'up')}
      ${metric('Lastro', a ? a.ballast : null, b.ballast, 0, 'g', 'down')}
    </div>`;
    if (res.plan.length) {
      h += `<div class="spread" style="margin-top:14px"><h4 class="eyebrow">Plano de melhorias · ${O.GOALS[res.goal].name}</h4><button class="btn primary small" data-oapply="all">Aplicar todas</button></div>
      <div class="scroll"><table class="stack optplan"><thead><tr><th>O que mudar</th><th>Agora</th><th>Sugerido</th><th class="n">Sozinha</th><th></th></tr></thead><tbody>
      ${res.plan.map((q, i) => `<tr class="${applied.has(q.id) ? 'done' : ''}"><td data-l="O que mudar"><b>${B.esc(q.label)}</b><small>${B.esc(O.GROUPS[q.grp])}</small></td><td data-l="Agora">${B.esc(q.from)}</td><td data-l="Sugerido" class="to">${B.esc(q.to)}</td>
        <td data-l="Sozinha" class="n">${q.d.apogee >= 0.5 || q.d.apogee <= -0.5 ? `${sgn(q.d.apogee, 0)} m` : '—'}${q.d.score < 0 ? '<small>funciona junto com as outras</small>' : ''}</td>
        <td class="n">${applied.has(q.id) ? '<span class="yes">aplicado</span>' : `<button class="btn small" data-oapply="${i}">Aplicar</button>`}</td></tr>`).join('')}
      </tbody></table></div>`;
    } else h += '<div class="al ok"><div><b>Seu projeto já está na melhor combinação que encontrei.</b><div class="hint">Nada do que testei melhora o objetivo escolhido sem sair das margens de segurança.</div></div></div>';
    if (res.combos.length) {
      h += `<h4 class="eyebrow" style="margin-top:16px">Melhores combinações de coifa e aletas</h4>
      <div class="scroll"><table class="stack"><thead><tr><th>#</th><th>Coifa</th><th>Aletas</th><th class="n">Apogeu</th><th class="n">Estab.</th><th class="n">Vareta</th><th></th></tr></thead><tbody>
      ${res.combos.map((c, i) => `<tr><td data-l="#">${i + 1}</td><td data-l="Coifa">${B.esc(c.nose)}</td><td data-l="Aletas">${B.esc(c.fins)}</td><td data-l="Apogeu" class="n">${f(c.e.apogee)} m</td><td data-l="Estab." class="n">${f(c.e.cal, 2)}</td><td data-l="Vareta" class="n">${f(c.e.rodV, 1)} m/s</td><td class="n"><button class="btn small ghost" data-ocombo="${i}">Usar</button></td></tr>`).join('')}
      </tbody></table></div>`;
    }
    h += `<p class="hint" style="margin-top:10px">${res.evals} projetos simulados. Cada candidato tem o lastro corrigido para ${f(O.GOALS[res.goal].cal, 2)} cal, precisa sair da vareta a 14 m/s ou mais, ter aletas longe do flutter e caber na mesa da impressora. Tudo pode ser desfeito com Ctrl+Z.</p>`;
    out.innerHTML = h;
  };

  OV.bind = (S, api) => {
    OV.form(S);
    const card = B.$('#optCard');
    card.addEventListener('change', (e) => {
      const g = e.target.closest('[data-ogrp]');
      if (g) { S.optGroups = [...card.querySelectorAll('[data-ogrp]')].filter((x) => x.checked).map((x) => x.dataset.ogrp); }
    });
    card.addEventListener('click', async (e) => {
      const gb = e.target.closest('[data-goal]');
      if (gb) { S.optGoal = gb.dataset.goal; OV.form(S); return; }
      if (e.target.closest('#optRun')) {
        if (running) { running.cancel && running.cancel(); return; }
        if (!S.optGroups.length) { B.toast('Marque pelo menos uma parte que pode mudar.'); return; }
        const btn = B.$('#optRun'), prog = B.$('#optProg');
        btn.textContent = 'Parar'; prog.hidden = false; res = null; applied = new Set(); OV.render(S);
        running = {};
        try {
          res = await O.run(S.proj, S.optGoal, {
            groups: S.optGroups, signal: running,
            onProgress: (fr, e2) => { prog.querySelector('i').style.width = `${Math.round(fr * 100)}%`; prog.querySelector('span').textContent = `Testando combinações… ${Math.round(fr * 100)}% · melhor até agora: ${f(e2.apogee)} m, ${f(e2.cal, 2)} cal`; }
          });
          OV.render(S);
          B.$('#optOut').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } catch (err) {
          if (err.message !== 'cancelado') { console.error(err); B.toast('Não consegui otimizar: confira o projeto.'); }
        }
        running = null; btn.textContent = 'Corrigir projeto'; prog.hidden = true;
        return;
      }
      const ap = e.target.closest('[data-oapply]');
      if (ap && res) {
        const fill = () => { // completa o que faltava (motor, aletas, paraquedas)
          S.proj.stages.forEach((s, i) => {
            const b = res.base.stages[i]; if (!b) return;
            if (!s.motorId && b.motorId) s.motorId = b.motorId;
            if (!(s.fins.n > 0) && b.fins.n > 0) s.fins = U.clone(b.fins);
          });
          if (!S.proj.stages[0].chute.on && res.base.stages[0].chute.on) S.proj.stages[0].chute = U.clone(res.base.stages[0].chute);
        };
        if (ap.dataset.oapply === 'all') {
          const name = S.proj.name;
          S.proj = U.clone(res.proj); S.proj.name = name;
          res.plan.forEach((q) => applied.add(q.id));
          api.commit(); B.toast('Plano aplicado. Use Ctrl+Z para desfazer.'); B.$('#vp').scrollIntoView({ block: 'start', behavior: 'smooth' });
        } else {
          const q = res.plan[+ap.dataset.oapply];
          fill();
          res.apply(S.proj, [q.id]);
          try { O.evaluate(S.proj, res.goal); } catch (err) { /* só lastro */ }
          applied.add(q.id);
          api.commit(); B.toast(`${q.label}: ${q.to}`);
        }
        OV.render(S);
        return;
      }
      const cb = e.target.closest('[data-ocombo]');
      if (cb && res) {
        const name = S.proj.name;
        S.proj = U.clone(res.combos[+cb.dataset.ocombo].proj); S.proj.name = name;
        api.commit(); B.toast('Combinação aplicada. Use Ctrl+Z para desfazer.'); B.$('#vp').scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
  };
  OV.reset = () => { res = null; applied = new Set(); const o = B.$('#optOut'); if (o) o.innerHTML = ''; };

  DR.OptView = OV;
})(globalThis.DR = globalThis.DR || {});
