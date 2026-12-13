/* Duck Rocket — editor do projeto (formulários) */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, P = DR.Project;
  const E = {};

  const help = (t) => (t ? ` <span class="help" title="${B.esc(t)}" aria-label="${B.esc(t)}">?</span>` : '');
  E.num = (label, path, val, unit, o = {}) => `<div class="f"><label for="f-${path}">${label}${help(o.help)}</label>
    <div class="in"><input id="f-${path}" type="number" inputmode="decimal" data-path="${path}" data-kind="num" value="${B.esc(val)}" step="${o.step ?? 'any'}" ${o.min !== undefined ? `min="${o.min}"` : ''} ${o.max !== undefined ? `max="${o.max}"` : ''}>${unit ? `<span class="u">${unit}</span>` : ''}</div></div>`;
  E.txt = (label, path, val, o = {}) => `<div class="f"><label for="f-${path}">${label}${help(o.help)}</label>
    <div class="in"><input id="f-${path}" type="text" data-path="${path}" data-kind="txt" value="${B.esc(val)}" maxlength="60"></div></div>`;
  E.sel = (label, path, val, opts, o = {}) => `<div class="f"><label for="f-${path}">${label}${help(o.help)}</label>
    <div class="in"><select id="f-${path}" data-path="${path}" data-kind="${o.kind || 'txt'}" ${o.struct ? 'data-struct="1"' : ''}>${opts.map(([v, t]) => `<option value="${B.esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${B.esc(t)}</option>`).join('')}</select></div></div>`;
  E.chk = (label, path, val, o = {}) => `<label class="check"><input type="checkbox" data-path="${path}" data-kind="bool" ${val ? 'checked' : ''} ${o.struct ? 'data-struct="1"' : ''}> ${label}${help(o.help)}</label>`;
  E.col = (label, path, val) => `<div class="f"><label for="f-${path}">${label}</label><div class="in"><input id="f-${path}" type="color" data-path="${path}" data-kind="txt" value="${B.esc(val)}"></div></div>`;

  /* ---------- editor de UMA peça (painel Propriedades) ---------- */
  const motorOpts = (proj) => [['', '— sem porta-motor —']].concat(proj.motors.map((m) => [m.id, `${m.name} · ${U.fmt(m.D, 1)} × ${U.fmt(m.L, 0)} mm · ${U.fmt(m.total, 0)} g`]));
  const fields = (x) => `<div class="fields">${x}</div>`;

  E.component = (proj, key) => {
    const [kind, a, b2] = key.split('-'); const i = +a || 0, j = +b2 || 0;
    const s = proj.stages[i], pre = `stages.${i}`, n = proj.stages.length;
    const I = DR.Icons;
    const out = (title, icon, html, foot = '') => ({ title, icon, html, foot });
    switch (kind) {
      case 'body': {
        const b = proj.body;
        return out('Material e diâmetro', I.body, fields(
          E.num('Diâmetro externo', 'body.D', b.D, 'mm', { min: 20, max: 160, help: 'Diâmetro de fora do tubo do foguete.' }) +
          E.num('Parede', 'body.wall', b.wall, 'mm', { min: 0.8, max: 5, help: 'Espessura das paredes impressas. 1,6 mm = 4 perímetros de 0,4 mm.' }) +
          E.sel('Acabamento', 'body.finish', b.finish, Object.entries(P.FINISH).map(([k, v]) => [k, v.name]), { help: 'Superfícies mais lisas têm menos atrito com o ar.' }) +
          E.num('Densidade do material', 'body.density', b.density, 'g/cm³', { min: 0.5, max: 3, help: 'PLA ≈ 1,24, PETG ≈ 1,27, ABS ≈ 1,04.' }) +
          E.num('Massa real impressa', 'body.fill', b.fill, '%', { min: 30, max: 120, help: 'Peças de parede fina saem praticamente maciças (100%). Pese uma peça impressa e ajuste.' }) +
          E.num('Folga dos encaixes', 'body.fit', b.fit, 'mm', { min: 0, max: 1.5, help: 'Folga no diâmetro entre ombro e tubo. 0,4 mm dá encaixe firme.' }) +
          E.num('Folga do interestágio', 'body.stageFit', b.stageFit, 'mm', { min: 0.2, max: 2, help: 'O booster precisa soltar sozinho: use folga maior (0,8 mm).' })));
      }
      case 'nose': {
        const nn = proj.nose, D = proj.body.D;
        return out('Coifa', I.nose, fields(
          E.sel('Formato', 'nose.shape', nn.shape, Object.entries(DR.Geo.NOSE_SHAPES)) +
          E.num('Comprimento', 'nose.L', nn.L, 'mm', { min: 20, help: 'De 3 a 4 vezes o diâmetro é um bom valor.' }) +
          E.num('Ombro', 'nose.shoulder', nn.shoulder, 'mm', { min: 10, help: 'Parte que entra no tubo. Use pelo menos 0,6 × o diâmetro.' }) +
          E.col('Cor da coifa e das aletas', 'nose.color', nn.color)) +
          `<div class="presets"><span class="muted" style="font-size:13.5px;align-self:center">Comprimento rápido:</span>${[2.5, 3, 4, 5].map((k) => `<button class="btn small" data-set="nose.L" data-v="${Math.round(D * k)}">${U.fmt(k, 1)} × Ø</button>`).join('')}</div>`);
      }
      case 'ballast':
        return out('Lastro na coifa', I.ballast, fields(E.num('Massa do lastro', 'nose.ballast', proj.nose.ballast, 'g', { min: 0, help: 'Peso colado na ponta da coifa.' })),
          '<button class="btn small" data-coach="auto-stab">Calcular o lastro para mim</button>');
      case 'tube':
        return out(s.name, I.tube, fields(
          E.txt('Nome', pre + '.name', s.name) +
          E.num('Comprimento do tubo', pre + '.L', s.L, 'mm', { min: 40, help: i === 0 ? 'Tubo do estágio de cima, sem contar a coifa.' : 'Corpo do estágio, sem o ombro que entra no estágio de cima.' }) +
          (i > 0 ? E.num('Ombro do interestágio', pre + '.shoulder', s.shoulder, 'mm', { min: 10, help: 'Parte que entra na traseira do estágio de cima. 20–30 mm.' }) : '') +
          (i < n - 1 ? E.num('Atraso da ignição', pre + '.ignitionDelay', s.ignitionDelay, 's', { min: 0, max: 5, help: 'Tempo entre o fim da queima do estágio de baixo e a ignição deste.' }) : '') +
          E.col('Cor do tubo', pre + '.color', s.color || '#f4f4f2')),
          i > 0 ? `<button class="btn small" data-del="tube-${i}">Remover este booster</button>` : '');
      case 'motor': {
        const mi = proj.motors.findIndex((q) => q.id === s.motorId), m = proj.motors[mi];
        return out('Porta-motor' + (n > 1 ? ' · ' + s.name : ''), I.motor, fields(E.sel('Motor', pre + '.motorId', s.motorId || '', motorOpts(proj), { struct: true, help: 'Escolha um da lista ou "Personalizado" e digite as medidas do seu motor.' })) +
          (m ? fields(E.num('Diâmetro do motor', `motors.${mi}.D`, m.D, 'mm', { min: 6, max: 200, help: 'O tubo interno é desenhado com esta medida mais a folga.' }) +
            E.num('Comprimento do motor', `motors.${mi}.L`, m.L, 'mm', { min: 10, max: 2000 }) +
            E.num('Massa do motor cheio', `motors.${mi}.total`, m.total, 'g', { min: 0, help: 'Pese o seu motor: muda o CG e a estabilidade.' })) : '<p class="hint">Sem porta-motor neste estágio.</p>'),
          `<div class="row"><button class="btn small primary" data-coach="best-motor" data-i="${i}">Maior que cabe no tubo</button><button class="btn small" data-coach="custom-motor" data-i="${i}">Personalizado</button></div>`);
      }
      case 'fins': {
        const f = s.fins;
        return out(`Aletas${n > 1 ? ' · ' + s.name : ''}`, I.fins,
          `<div class="presets">${Object.entries(P.FIN_PRESETS).map(([k, v]) => `<button class="btn small" data-preset="${k}" data-i="${i}">${v.name}</button>`).join('')}</div>` + fields(
          E.num('Quantidade', pre + '.fins.n', f.n, '', { min: 2, max: 8, step: 1 }) +
          E.num('Raiz', pre + '.fins.root', f.root, 'mm', { min: 10, help: 'Comprimento da aleta junto ao corpo.' }) +
          E.num('Ponta', pre + '.fins.tip', f.tip, 'mm', { min: 0, help: 'Comprimento da aleta na ponta.' }) +
          E.num('Envergadura', pre + '.fins.span', f.span, 'mm', { min: 5, help: 'Altura da aleta, do corpo até a ponta.' }) +
          E.num('Varredura', pre + '.fins.sweep', f.sweep, 'mm', { min: -50, help: 'Quanto a ponta fica para trás. Raiz − ponta deixa o bordo de fuga reto na mesa da impressora.' }) +
          E.num('Espessura', pre + '.fins.t', f.t, 'mm', { min: 1, max: 8 }) +
          E.sel('Perfil', pre + '.fins.profile', f.profile, Object.entries(P.FIN_PROFILES), { help: 'Lixar as bordas reduz o arrasto.' }) +
          E.num('Distância da traseira', pre + '.fins.offset', f.offset, 'mm', { min: 0, help: '0 mm: aletas rentes à traseira (imprime sem suporte).' })),
          `<button class="btn small" data-set="${pre}.fins.sweep" data-v="${Math.max(0, f.root - f.tip)}">Bordo de fuga reto (imprime sem suporte)</button>`);
      }
      case 'avbay': {
        const av = s.avbay;
        return out('Baia eletrônica', I.avbay, fields(
          E.num('Posição da faixa', pre + '.avbay.pos', av.pos, 'mm', { min: 20, help: 'Distância do topo do tubo até a faixa da baia. Acima dela fica o paraquedas.' }) +
          E.num('Comprimento', pre + '.avbay.L', av.L, 'mm', { min: 30 }) +
          E.num('Faixa visível', pre + '.avbay.band', av.band, 'mm', { min: 4 })));
      }
      case 'chute': {
        const ch = s.chute;
        return out(ch.cd < 0.5 ? 'Fita (streamer)' : 'Paraquedas', ch.cd < 0.5 ? I.streamer : I.chute, fields(
          E.num('Diâmetro', pre + '.chute.D', ch.D, 'mm', { min: 100 }) +
          E.num('Coeficiente (Cd)', pre + '.chute.cd', ch.cd, '', { min: 0.2, max: 2, help: 'Paraquedas comum: 0,75–0,8. Fita (streamer): 0,3.' }) +
          E.num('Massa', pre + '.chute.mass', ch.mass, 'g', { min: 0 }) +
          E.num('Posição', pre + '.chute.pos', ch.pos, 'mm', { min: 0, help: 'Distância do topo do estágio.' }) +
          E.sel('Abertura', pre + '.chute.deploy', ch.deploy, [['apogeu', 'No apogeu (+ atraso)'], ['altitude', 'Numa altura na descida']], { struct: true }) +
          (ch.deploy === 'altitude' ? E.num('Altura de abertura', pre + '.chute.alt', ch.alt, 'm', { min: 10 }) : E.num('Atraso após o apogeu', pre + '.chute.delay', ch.delay, 's', { min: 0, max: 10 }))),
          i === 0 ? '<button class="btn small primary" data-coach="auto-chute">Dimensionar para 5 m/s</button>' : '');
      }
      case 'mass': {
        const m = s.masses[j] || {};
        return out(m.name || 'Massa', I.mass, fields(
          E.txt('Item', `${pre}.masses.${j}.name`, m.name) +
          E.num('Massa', `${pre}.masses.${j}.g`, m.g, 'g', { min: 0 }) +
          E.num('Posição', `${pre}.masses.${j}.pos`, m.pos, 'mm', { min: 0, help: 'Distância do topo do estágio.' })) +
          `<div class="presets"><span class="muted" style="font-size:13.5px;align-self:center">Itens comuns:</span>${[['Altímetro + bateria', 35], ['Câmera pequena', 25], ['Olhais e ferragens', 15], ['Cordão de choque', 12], ['Timer de recuperação', 20]].map(([t, g]) => `<button class="btn small" data-mass="${i}-${j}" data-name="${B.esc(t)}" data-g="${g}">${B.esc(t)} · ${g} g</button>`).join('')}</div>`);
      }
      case 'lug':
        return out('Guia de lançamento', I.lug, fields(
          E.num('Diâmetro da vareta', 'launch.rodD', proj.launch.rodD, 'mm', { min: 3, max: 20 }) +
          E.num('Comprimento da vareta', 'launch.rod', proj.launch.rod, 'm', { min: 0, max: 6 })));
    }
    return out('Peça', '', '<p class="muted">Selecione uma peça na lista.</p>');
  };

  DR.Editor = E;
})(globalThis.DR = globalThis.DR || {});
