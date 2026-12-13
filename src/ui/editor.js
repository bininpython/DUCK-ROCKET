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

  const sec = (id, title, body, open, extra = '') => `<details class="sec" id="${id}" ${open ? 'open' : ''}><summary>${title}${extra}</summary><div class="body">${body}</div></details>`;

  E.render = (root, proj, openSet) => {
    const n = proj.stages.length;
    const motorOpts = [['', '— escolha —']].concat(proj.motors.map((m) => [m.id, `${m.name} · ${DR.Motors.designation(m)} · ${m.D}×${m.L} mm`]));
    let h = '';
    const b = proj.body;
    h += sec('sec-body', 'Corpo e acabamento', `<div class="fields">
      ${E.num('Diâmetro externo', 'body.D', b.D, 'mm', { min: 20, max: 160, help: 'Diâmetro de fora do tubo do foguete.' })}
      ${E.num('Parede', 'body.wall', b.wall, 'mm', { min: 0.8, max: 5, help: 'Espessura das paredes impressas. 1,6 mm = 4 perímetros de 0,4 mm.' })}
      ${E.sel('Acabamento', 'body.finish', b.finish, Object.entries(P.FINISH).map(([k, v]) => [k, v.name]), { help: 'Superfícies mais lisas têm menos atrito com o ar.' })}
      ${E.num('Folga dos encaixes', 'body.fit', b.fit, 'mm', { min: 0, max: 1.5, help: 'Folga no diâmetro entre ombro e tubo. 0,4 mm dá encaixe firme na maioria das impressoras.' })}
      ${E.num('Folga do interestágio', 'body.stageFit', b.stageFit, 'mm', { min: 0.2, max: 2, help: 'O booster precisa soltar sozinho: use folga maior (0,8 mm).' })}
      ${E.num('Densidade do material', 'body.density', b.density, 'g/cm³', { min: 0.5, max: 3, help: 'PLA ≈ 1,24, PETG ≈ 1,27, ABS ≈ 1,04.' })}
      ${E.num('Massa real impressa', 'body.fill', b.fill, '%', { min: 30, max: 120, help: 'Peças de parede fina saem praticamente maciças (100%). Pese uma peça impressa e ajuste.' })}
    </div>`, openSet.has('sec-body'));

    const nn = proj.nose;
    h += sec('sec-nose', 'Coifa', `<div class="fields">
      ${E.sel('Formato', 'nose.shape', nn.shape, Object.entries(DR.Geo.NOSE_SHAPES))}
      ${E.num('Comprimento', 'nose.L', nn.L, 'mm', { min: 20, help: 'De 2,5 a 4 vezes o diâmetro é um bom valor.' })}
      ${E.num('Ombro', 'nose.shoulder', nn.shoulder, 'mm', { min: 10, help: 'Parte que entra no tubo. Use pelo menos 0,6 × o diâmetro.' })}
      ${E.num('Lastro na ponta', 'nose.ballast', nn.ballast, 'g', { min: 0, help: 'Peso colado na ponta da coifa: puxa o CG para a frente e aumenta a estabilidade.' })}
      ${E.col('Cor', 'nose.color', nn.color)}
    </div>`, openSet.has('sec-nose'), `<span class="swatch" style="background:${B.esc(nn.color)}"></span>`);

    proj.stages.forEach((s, i) => {
      const pre = `stages.${i}`;
      const f = s.fins;
      const m = proj.motors.find((q) => q.id === s.motorId);
      let body = `<div class="sub">Geral</div><div class="fields">
        ${E.txt('Nome', pre + '.name', s.name)}
        ${E.num('Comprimento do corpo', pre + '.L', s.L, 'mm', { min: 40, help: i === 0 ? 'Tubo do estágio de cima, sem contar a coifa (inclui a faixa da baia).' : 'Corpo do estágio, sem contar o ombro que entra no estágio de cima.' })}
        ${E.col('Cor', pre + '.color', s.color || '#f4f4f2')}
        ${i > 0 ? E.num('Ombro do interestágio', pre + '.shoulder', s.shoulder, 'mm', { min: 10, help: 'Parte que entra na traseira do estágio de cima. 20–30 mm.' }) : ''}
      </div>
      <div class="sub">Motor</div><div class="fields">
        ${E.sel('Motor', pre + '.motorId', s.motorId || '', motorOpts, { struct: true })}
        ${i < n - 1 ? E.num('Atraso da ignição', pre + '.ignitionDelay', s.ignitionDelay, 's', { min: 0, max: 5, help: 'Tempo entre o fim da queima do estágio de baixo e a ignição deste.' }) : ''}
      </div>
      <p class="hint">${m ? `${B.esc(m.name)}: ${U.fmt(DR.Motors.totalImpulse(m), 1)} N·s em ${U.fmt(DR.Motors.burnTime(m), 2)} s, ${U.fmt(m.total, 0)} g.` : 'Escolha um motor.'} <a href="#motor">Projetar ou importar motor</a></p>
      <div class="sub">Aletas</div><div class="fields">
        ${E.num('Quantidade', pre + '.fins.n', f.n, '', { min: 2, max: 8, step: 1 })}
        ${E.num('Raiz', pre + '.fins.root', f.root, 'mm', { min: 10, help: 'Comprimento da aleta junto ao corpo.' })}
        ${E.num('Ponta', pre + '.fins.tip', f.tip, 'mm', { min: 0, help: 'Comprimento da aleta na ponta.' })}
        ${E.num('Envergadura', pre + '.fins.span', f.span, 'mm', { min: 5, help: 'Altura da aleta, do corpo até a ponta.' })}
        ${E.num('Varredura', pre + '.fins.sweep', f.sweep, 'mm', { min: -50, help: 'Quanto o bordo de ataque da ponta fica para trás do da raiz. Raiz − ponta deixa o bordo de fuga reto na mesa da impressora.' })}
        ${E.num('Espessura', pre + '.fins.t', f.t, 'mm', { min: 1, max: 8 })}
        ${E.sel('Perfil', pre + '.fins.profile', f.profile, Object.entries(P.FIN_PROFILES), { help: 'Lixar as bordas reduz o arrasto.' })}
        ${E.num('Distância da traseira', pre + '.fins.offset', f.offset, 'mm', { min: 0, help: '0 mm: aletas rentes à traseira (imprime sem suporte).' })}
      </div>
      ${E.chk('Guia de lançamento (para vareta de ' + U.fmt(proj.launch.rodD, 0) + ' mm)', pre + '.lug', s.lug)}`;
      if (i === 0) {
        const av = s.avbay;
        body += `<div class="sub">Baia eletrônica</div>${E.chk('Usar baia eletrônica (altímetro / timer)', pre + '.avbay.on', av.on, { struct: true })}`;
        if (av.on) body += `<div class="fields">
          ${E.num('Posição da faixa', pre + '.avbay.pos', av.pos, 'mm', { min: 20, help: 'Distância do topo do tubo até a faixa da baia. Acima dela fica o paraquedas.' })}
          ${E.num('Comprimento', pre + '.avbay.L', av.L, 'mm', { min: 30 })}
          ${E.num('Faixa visível', pre + '.avbay.band', av.band, 'mm', { min: 4 })}
        </div>`;
      }
      const ch = s.chute;
      body += `<div class="sub">Paraquedas</div>${E.chk(i === 0 ? 'Paraquedas neste estágio' : 'Paraquedas ou fita (streamer)', pre + '.chute.on', ch.on, { struct: true })}`;
      if (ch.on) {
        body += `<div class="fields">
          ${E.num('Diâmetro', pre + '.chute.D', ch.D, 'mm', { min: 100 })}
          ${E.num('Coeficiente (Cd)', pre + '.chute.cd', ch.cd, '', { min: 0.2, max: 2, help: 'Paraquedas comum: 0,75–0,8. Fita (streamer): 0,3.' })}
          ${E.num('Massa', pre + '.chute.mass', ch.mass, 'g', { min: 0 })}
          ${E.num('Posição', pre + '.chute.pos', ch.pos, 'mm', { min: 0, help: 'Distância do topo do estágio.' })}
          ${E.sel('Abertura', pre + '.chute.deploy', ch.deploy, [['apogeu', 'No apogeu (+ atraso)'], ['altitude', 'Numa altura na descida']], { struct: true })}
          ${ch.deploy === 'altitude' ? E.num('Altura de abertura', pre + '.chute.alt', ch.alt, 'm', { min: 10 }) : E.num('Atraso após o apogeu', pre + '.chute.delay', ch.delay, 's', { min: 0, max: 10 })}
        </div>`;
      }
      body += `<div class="sub">Massas internas <span class="chip">eletrônica, ferragens, cordão</span></div><div class="masses">`;
      s.masses.forEach((mm, j) => {
        body += `<div class="mrow">
          ${E.txt('Item', `${pre}.masses.${j}.name`, mm.name)}
          ${E.num('Massa', `${pre}.masses.${j}.g`, mm.g, 'g', { min: 0 })}
          ${E.num('Posição', `${pre}.masses.${j}.pos`, mm.pos, 'mm', { min: 0, help: 'Distância do topo do estágio.' })}
          <button class="btn small ghost" data-act="del-mass" data-i="${i}" data-j="${j}" aria-label="Remover ${B.esc(mm.name)}" title="Remover">✕</button>
        </div>`;
      });
      body += `<button class="btn small" data-act="add-mass" data-i="${i}">+ Adicionar massa</button></div>`;
      if (i > 0) body += `<div style="margin-top:14px"><button class="btn small" data-act="del-stage" data-i="${i}">Remover este estágio</button></div>`;
      const title = `<span class="swatch" style="background:${B.esc(s.color || '#f4f4f2')}"></span>${B.esc(s.name)}`;
      h += sec(`sec-stage-${i}`, title, body, openSet.has(`sec-stage-${i}`), ` <span class="chip">${B.esc(m ? m.name : 'sem motor')}</span>`);
    });
    if (n < 3) h += `<button class="btn" data-act="add-stage" style="width:100%">+ Adicionar estágio (booster embaixo)</button>`;
    root.innerHTML = h;
  };

  E.openSet = (root) => new Set(B.$$('details.sec[open]', root).map((d) => d.id));

  DR.Editor = E;
})(globalThis.DR = globalThis.DR || {});
