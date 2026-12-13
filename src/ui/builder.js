/* Duck Rocket — construtor peça por peça: assistente (passos), montagem, paleta, propriedades e dicas */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, K = DR.Coach, E = DR.Editor, I = DR.Icons;
  const Bd = {};
  let api = null;

  const validKey = (S, key) => K.nodes(S.proj).some((n) => n.key === key);

  /* ---------- assistente ---------- */
  Bd.coach = (S) => {
    const steps = K.steps(S);
    const done = steps.filter((s) => s.done).length;
    const firstOpen = steps.findIndex((s) => !s.done);
    let cur = S.coachStep != null ? S.coachStep : firstOpen;
    if (cur < 0) cur = steps.length - 1;
    const st = steps[cur];
    const allDone = firstOpen < 0;
    const act = st.action ? (st.action.act === 'go'
      ? `<a class="btn primary" href="${st.action.href}">${B.esc(st.action.label)}</a>`
      : `<button class="btn primary" data-coach="${st.action.act}" ${st.action.kind ? `data-kind="${st.action.kind}"` : ''}>${I.wand}${B.esc(st.action.label)}</button>`) : '';
    B.$('#coach').innerHTML = `
      <div class="spread"><div class="stepper" role="list">${steps.map((s, k) => `<button role="listitem" class="st ${s.done ? 'done' : ''} ${k === cur ? 'cur' : ''}" data-step="${k}" title="${B.esc(s.text)}"><i>${s.done ? '✓' : k + 1}</i>${B.esc(s.title)}</button>`).join('')}</div>
      <span style="font-size:14px;color:#c6d0e2;font-weight:600">${done} de ${steps.length} passos</span></div>
      <div class="bar-p" aria-hidden="true"><i style="width:${done / steps.length * 100}%"></i></div>
      <div class="now"><p>${allDone && S.coachStep == null ? '<b>Projeto completo!</b> ' : `<b>Passo ${cur + 1} · ${B.esc(st.title)}:</b> `}${B.esc(st.text)}</p>${act}</div>`;
  };

  /* ---------- montagem (árvore) ---------- */
  Bd.tree = (S) => {
    const nodes = K.nodes(S.proj);
    if (!validKey(S, S.sel)) S.sel = nodes.find((n) => n.missing)?.key || 'nose';
    B.$('#tree').innerHTML = nodes.map((n) => `<div class="node ${n.depth ? 'd1' : ''} ${n.group ? 'group' : ''} ${n.missing ? 'missing' : ''}" role="option" tabindex="0" data-node="${n.key}" aria-selected="${S.sel === n.key}">
        <span class="ic">${I[n.icon] || ''}</span><span><b>${B.esc(n.label)}</b><small class="muted">${B.esc(n.sub)}</small></span>
        ${K.removable(n.key) && !n.missing ? `<button class="x" data-del="${n.key}" aria-label="Remover ${B.esc(n.label)}" title="Remover">✕</button>` : '<span></span>'}
      </div>`).join('');
  };

  /* ---------- paleta ---------- */
  Bd.palette = (S) => {
    const p = S.proj;
    if (S.addStage == null || S.addStage >= p.stages.length) S.addStage = 0;
    B.$('#addStageBox').innerHTML = p.stages.length > 1
      ? `<label for="addStage">Em:</label><select id="addStage">${p.stages.map((s, i) => `<option value="${i}" ${i === S.addStage ? 'selected' : ''}>${B.esc(s.name)}</option>`).join('')}</select>` : '';
    B.$('#palette').innerHTML = K.palette(p, S.addStage).map((o) => `<button class="pal" data-add="${o.kind}" ${o.why ? 'disabled' : ''} title="${B.esc(o.why || o.desc)}">${I[o.kind] || ''}<span>${B.esc(o.label)}</span></button>`).join('');
  };

  /* ---------- propriedades + dicas ---------- */
  Bd.props = (S) => {
    const c = E.component(S.proj, S.sel || 'nose');
    let rank = '';
    if (S.rank && S.sel === `motor-${S.rank.i}`) {
      rank = `<table class="stack" style="margin-top:6px"><thead><tr><th>Motor</th><th class="n">Apogeu</th><th class="n">Vareta</th><th class="n">Emp./peso</th><th></th></tr></thead><tbody>${
        S.rank.list.map((q) => q.fits ? `<tr><td data-l="Motor"><b>${B.esc(q.m.name)}</b></td><td class="n" data-l="Apogeu">${q.err ? '—' : U.fmt(q.apogee, 0) + ' m'}</td><td class="n" data-l="Vareta">${q.err ? '—' : U.fmt(q.rodV, 1) + ' m/s'}</td><td class="n" data-l="Emp./peso">${q.err ? '—' : U.fmt(q.tw, 1)}</td><td><button class="btn small" data-usemotor="${B.esc(q.m.id)}" data-i="${S.rank.i}">Usar</button></td></tr>`
          : `<tr><td data-l="Motor"><b>${B.esc(q.m.name)}</b></td><td colspan="4"><small class="muted">não cabe: ${q.m.D} mm</small></td></tr>`).join('')}</tbody></table>
        <p class="hint">Bom voo: vareta acima de 15 m/s e empuxo/peso acima de 5.</p>`;
    }
    B.$('#props').innerHTML = `<h3><span class="ic">${c.icon}</span>${B.esc(c.title)}</h3><div style="margin-top:12px">${c.html}</div>${c.foot ? `<div style="margin-top:12px">${c.foot}</div>` : ''}${rank}`;
  };
  Bd.tips = (S) => {
    const t = K.tips(S, S.sel || 'nose');
    B.$('#tips').innerHTML = `<h4>${I.tip} Dicas</h4><ul>${t.map((x) => `<li>${B.esc(x)}</li>`).join('')}</ul>`;
  };

  Bd.render = (S) => { Bd.coach(S); Bd.tree(S); Bd.palette(S); Bd.tips(S); };
  Bd.select = (S, key) => {
    S.sel = key; S.rank = null;
    Bd.tree(S); Bd.props(S); Bd.tips(S);
    api.redraw();
    const m = /^(?:\w+)-(\d+)/.exec(key);
    if (m && +m[1] !== S.addStage) { S.addStage = +m[1]; Bd.palette(S); }
  };

  /* ---------- ações ---------- */
  const nice = { fins: 'Aletas adicionadas com tamanho para o seu diâmetro.', motor: 'Escolhi o motor que dá o voo mais seguro.', chute: 'Paraquedas dimensionado para descer a 5 m/s.', streamer: 'Fita adicionada.', avbay: 'Baia eletrônica adicionada.', mass: 'Massa adicionada: ajuste o peso e a posição.', ballast: 'Lastro de 10 g na coifa.', lug: 'Guia de lançamento adicionada.', stage: 'Booster adicionado embaixo do foguete.' };

  Bd.coachAction = (S, el) => {
    const act = el.dataset.coach;
    const p = S.proj;
    if (act === 'add') { const k = K.add(p, el.dataset.kind, Math.max(0, p.stages.findIndex((s) => (el.dataset.kind === 'motor' ? !s.motorId : s.fins.n === 0)))); S.coachStep = null; api.commit(k); B.toast(nice[el.dataset.kind]); return; }
    if (act === 'auto-stab') {
      const r = K.autoStability(p);
      S.coachStep = null; api.commit(`fins-${p.stages.length - 1}`);
      B.toast(`Estabilidade ${U.fmt(r.cal, 2)} cal: ${r.msg}.`, 6000); return;
    }
    if (act === 'auto-chute') { const r = K.autoChute(p); S.coachStep = null; api.commit('chute-0'); B.toast(`Paraquedas de ${U.fmt(r.D / 10, 0)} cm para ${U.fmt(r.m, 0)} g.`, 4500); return; }
    if (act === 'best-motor') {
      const i = +el.dataset.i;
      B.toast('Testando os motores da biblioteca…');
      setTimeout(() => {
        const list = K.rankMotors(p, i);
        const best = list.find((q) => q.fits && !q.err);
        if (best) p.stages[i].motorId = best.m.id;
        S.rank = { i, list };
        api.commit(`motor-${i}`, true);
        B.toast(best ? `Melhor opção: ${best.m.name}` : 'Nenhum motor da biblioteca cabe neste foguete.');
      }, 20);
    }
  };

  Bd.bind = (S, a) => {
    api = a;
    B.$('#tree').addEventListener('click', (e) => {
      const d = e.target.closest('[data-del]');
      if (d) { e.stopPropagation(); const k = K.remove(S.proj, d.dataset.del); api.commit(k); B.toast('Peça removida. Use Desfazer (Ctrl+Z) se precisar.'); return; }
      const n = e.target.closest('[data-node]'); if (n) Bd.select(S, n.dataset.node);
    });
    B.$('#tree').addEventListener('keydown', (e) => {
      const n = e.target.closest('[data-node]'); if (!n) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Bd.select(S, n.dataset.node); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const all = B.$$('#tree [data-node]'), ix = all.indexOf(n) + (e.key === 'ArrowDown' ? 1 : -1);
        if (all[ix]) { Bd.select(S, all[ix].dataset.node); B.$(`#tree [data-node="${all[ix].dataset.node}"]`).focus(); }
      }
    });
    B.$('#palette').addEventListener('click', (e) => {
      const b = e.target.closest('[data-add]'); if (!b || b.disabled) return;
      const k = K.add(S.proj, b.dataset.add, b.dataset.add === 'stage' ? 0 : S.addStage);
      api.commit(k); B.toast(nice[b.dataset.add] || 'Peça adicionada.');
    });
    B.$('#addStageBox').addEventListener('change', (e) => { S.addStage = +e.target.value; Bd.palette(S); });
    B.$('#coach').addEventListener('click', (e) => {
      const s = e.target.closest('[data-step]');
      if (s) {
        const k = +s.dataset.step; const st = K.steps(S)[k];
        S.coachStep = S.coachStep === k ? null : k;
        Bd.coach(S);
        if (st.key && validKey(S, st.key)) Bd.select(S, st.key);
      }
    });
    document.addEventListener('click', (e) => {
      const c = e.target.closest('[data-coach]'); if (c) { Bd.coachAction(S, c); return; }
      const st = e.target.closest('#props [data-set]');
      if (st) { B.setPath(S.proj, st.dataset.set, +st.dataset.v); api.commit(S.sel); return; }
      const pr = e.target.closest('#props [data-preset]');
      if (pr) { const i = +pr.dataset.i; Object.assign(S.proj.stages[i].fins, DR.Project.FIN_PRESETS[pr.dataset.preset].f(S.proj.body.D)); api.commit(S.sel); B.toast('Formato aplicado: confira a estabilidade.'); return; }
      const ms = e.target.closest('#props [data-mass]');
      if (ms) { const [i, j] = ms.dataset.mass.split('-').map(Number); Object.assign(S.proj.stages[i].masses[j], { name: ms.dataset.name, g: +ms.dataset.g }); api.commit(S.sel); return; }
      const dl = e.target.closest('#props [data-del]');
      if (dl) { const k = K.remove(S.proj, dl.dataset.del); api.commit(k); return; }
      const um = e.target.closest('#props [data-usemotor]');
      if (um) { S.proj.stages[+um.dataset.i].motorId = um.dataset.usemotor; api.commit(S.sel, true); }
    });
  };

  DR.Builder = Bd;
})(globalThis.DR = globalThis.DR || {});
