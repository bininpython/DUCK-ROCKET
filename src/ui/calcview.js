/* Duck Rocket — aba Calculadoras */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI, Ca = DR.Calc, A = DR.Aero, Mo = DR.Motors;
  const CV = {};
  const f = U.fmt;

  // definição: campos [id, rótulo, unidade, ajuda] e função que devolve {lvl, big, text}
  const CALCS = [
    { id: 'chute', title: 'Tamanho do paraquedas', icon: 'chute', desc: 'Qual paraquedas faz o foguete descer devagar o bastante.',
      fields: [['m', 'Massa sem motor (ou com motor vazio)', 'g'], ['v', 'Velocidade de descida desejada', 'm/s', '4 a 6 m/s para foguetes impressos'], ['cd', 'Cd do paraquedas', '', 'Redondo: 0,75–0,8 · cruz: 0,6 · fita: 0,3']],
      run: (x) => { const D = Ca.chuteD(x.m, x.v, x.cd); return { lvl: 'ok', big: `${f(D / 10, 0)} cm de diâmetro`, text: `Área de ${f(Math.PI * (D / 2000) ** 2, 2)} m². Energia no pouso: ${f(Ca.impact(x.m, x.v), 1)} J.` }; } },
    { id: 'desc', title: 'Velocidade de descida', icon: 'chute', desc: 'Já tem um paraquedas? Veja a que velocidade ele desce.',
      fields: [['m', 'Massa sem motor', 'g'], ['D', 'Diâmetro do paraquedas', 'cm'], ['cd', 'Cd do paraquedas', '']],
      run: (x) => { const v = Ca.descentV(x.m, x.D * 10, x.cd); return { lvl: v > 7 ? 'perigo' : v < 3 ? 'atencao' : 'ok', big: `${f(v, 1)} m/s`, text: v > 7 ? 'Rápido demais: pode quebrar as aletas.' : v < 3 ? 'Muito lento: o vento leva longe.' : 'Boa velocidade de pouso.' }; } },
    { id: 'motor', title: 'O motor aguenta o foguete?', icon: 'motor', desc: 'Empuxo/peso e velocidade na saída da vareta.',
      fields: [['m', 'Massa na decolagem (com motor)', 'g'], ['F', 'Empuxo médio do motor', 'N'], ['rod', 'Comprimento da vareta', 'm']],
      run: (x) => { const tw = Ca.twr(x.F, x.m), v = Ca.rodExit(x.F, x.m, x.rod); return { lvl: tw < 3 || v < 10 ? 'perigo' : tw < 5 || v < 14 ? 'atencao' : 'ok', big: `${f(tw, 1)} : 1 · ${f(v, 1)} m/s`, text: `Empuxo/peso ${f(tw, 1)} (mínimo 5) e cerca de ${f(v, 1)} m/s ao sair da vareta (mínimo 15). Massa máxima recomendada: ${f(x.F / (5 * U.G0) * 1000, 0)} g.` }; } },
    { id: 'classe', title: 'Classe do motor', icon: 'motor', desc: 'Converte impulso total na letra do motor.',
      fields: [['I', 'Impulso total', 'N·s'], ['F', 'Empuxo médio', 'N']],
      run: (x) => { const c = Ca.motorClass(x.I); return { lvl: 'ok', big: `${c.cls}${f(x.F, 0)}`, text: `Classe ${c.cls}: de ${f(c.lo, 1)} a ${f(c.hi, 0)} N·s. Seu motor está a ${c.pct}% da faixa. Queima de cerca de ${f(x.I / Math.max(0.1, x.F), 2)} s.` }; } },
    { id: 'estab', title: 'Estabilidade rápida', icon: 'fins', desc: 'Com o CG medido no foguete pronto e o CP do projeto.',
      fields: [['cg', 'CG (da ponta da coifa)', 'mm', 'Equilibre o foguete com motor num dedo'], ['cp', 'CP (da ponta da coifa)', 'mm'], ['D', 'Diâmetro', 'mm']],
      run: (x) => { const c = (x.cp - x.cg) / x.D; const l = DR.Checks.stabilityLevel(c); return { lvl: l, big: `${f(c, 2)} calibres`, text: l === 'ok' ? 'Estável. Pode voar.' : c < 1 ? 'Instável: NÃO lance. Adicione lastro ou aumente as aletas.' : c < 1.3 ? 'Pouca margem. O ideal é entre 1,3 e 2,5.' : 'Estável demais: vira contra o vento.' }; } },
    { id: 'lastro', title: 'Lastro necessário', icon: 'ballast', desc: 'Quanto peso pôr na coifa para chegar na estabilidade desejada.',
      fields: [['m', 'Massa do foguete com motor', 'g'], ['cg', 'CG atual', 'mm'], ['cp', 'CP', 'mm'], ['D', 'Diâmetro', 'mm'], ['cal', 'Estabilidade desejada', 'cal'], ['xb', 'Posição do lastro', 'mm', 'Da ponta da coifa: uns 40% do comprimento dela']],
      run: (x) => { const b = Ca.ballastFor(x.m, x.cg, x.cp, x.D, x.cal, x.xb); return !isFinite(b) ? { lvl: 'perigo', big: 'impossível', text: 'O lastro está atrás do CG desejado: mova-o para a ponta.' } : { lvl: b > x.m * 0.25 ? 'atencao' : 'ok', big: `${f(b, 0)} g`, text: b === 0 ? 'Já está estável o bastante: não precisa de lastro.' : `O foguete fica com ${f(x.m + b, 0)} g.${b > x.m * 0.25 ? ' É muito peso: prefira aletas maiores ou tubo mais longo.' : ''}` }; } },
    { id: 'flutter', title: 'Flutter das aletas', icon: 'fins', desc: 'Velocidade em que a aleta começa a vibrar.',
      fields: [['root', 'Raiz', 'mm'], ['tip', 'Ponta', 'mm'], ['span', 'Envergadura', 'mm'], ['t', 'Espessura', 'mm'], ['G', 'Módulo de cisalhamento', 'GPa', 'PLA impresso ≈ 1,0 · PETG ≈ 0,75 · G10 ≈ 2,9'], ['vmax', 'Velocidade máxima do voo', 'm/s']],
      run: (x) => { const vf = Ca.flutter(x, x.G * 1e9, 0), r = vf / Math.max(1, x.vmax); return { lvl: r > 1.5 ? 'ok' : r > 1.2 ? 'atencao' : 'perigo', big: `${f(vf, 0)} m/s`, text: `${f(r, 1)} × a velocidade máxima. ${r > 1.5 ? 'Margem boa.' : 'Aumente a espessura ou diminua a envergadura.'}` }; } },
    { id: 'cord', title: 'Cordão de choque e paraquedas', icon: 'chute', desc: 'Comprimentos recomendados para a recuperação.',
      fields: [['L', 'Comprimento do foguete', 'mm'], ['m', 'Massa sem motor', 'g']],
      run: (x) => ({ lvl: 'ok', big: `${f(x.L * 2.5 / 1000, 1)} m de cordão`, text: `Use 2 a 3 vezes o comprimento do foguete. Cordão de kevlar ou nylon que aguente pelo menos ${f(x.m / 1000 * U.G0 * 20, 0)} N (20 g de tranco). Manta anti-chama de ${f(Math.max(20, x.L / 20), 0)} × ${f(Math.max(20, x.L / 20), 0)} cm.` }) },
    { id: 'energia', title: 'Energia no pouso', icon: 'mass', desc: 'Para saber se a descida é segura.',
      fields: [['m', 'Massa', 'g'], ['v', 'Velocidade de impacto', 'm/s']],
      run: (x) => { const e = Ca.impact(x.m, x.v); return { lvl: e > 75 ? 'perigo' : e > 30 ? 'atencao' : 'ok', big: `${f(e, 1)} J`, text: e > 75 ? 'Perigoso para pessoas e quebra peças.' : e > 30 ? 'Pode quebrar aletas impressas.' : 'Pouso suave.' }; } },
    { id: 'conv', title: 'Conversor de unidades', icon: 'body', desc: 'Para catálogos e projetos em polegadas, libras e onças.',
      fields: [['in', 'Polegadas', 'in'], ['oz', 'Onças', 'oz'], ['lbf', 'Libras-força', 'lbf'], ['ft', 'Pés', 'ft']],
      run: (x) => ({ lvl: 'ok', big: `${f(x.in * 25.4, 1)} mm`, text: `${f(x.oz * 28.3495, 1)} g · ${f(x.lbf * 4.44822, 1)} N · ${f(x.ft * 0.3048, 1)} m` }) }
  ];

  /* valores iniciais tirados do projeto */
  CV.defaults = (S) => {
    const M = S.M, p = S.proj, r = S.sim, n = p.stages.length, k = n - 1;
    const st = M ? A.stability(M, k, null) : { cg: 300, cp: 360, m: 400 };
    const mEmpty = M ? A.massCG(M, 0, p.stages.map(() => 99)).m : 350;
    const mot = M ? A.motorInfo(M, k).m : null;
    const fin = (p.stages.find((s) => s.fins.n > 0) || { fins: DR.Project.finDefaults(p.body.D) }).fins;
    const D = p.body.D, L = M ? M.dims.length : 500;
    return {
      chute: { m: Math.round(mEmpty), v: 5, cd: 0.8 },
      desc: { m: Math.round(mEmpty), D: Math.round((p.stages[0].chute.D || 500) / 10), cd: p.stages[0].chute.cd || 0.8 },
      motor: { m: Math.round(st.m), F: mot ? +Mo.avgThrust(mot).toFixed(1) : 20, rod: p.launch.rod },
      classe: { I: mot ? +Mo.totalImpulse(mot).toFixed(1) : 30, F: mot ? +Mo.avgThrust(mot).toFixed(1) : 20 },
      estab: { cg: Math.round(st.cg), cp: Math.round(st.cp), D },
      lastro: { m: Math.round(st.m), cg: Math.round(st.cg), cp: Math.round(st.cp), D, cal: 1.5, xb: Math.round(p.nose.L * 0.42) },
      flutter: { root: fin.root, tip: fin.tip, span: fin.span, t: fin.t, G: 1.0, vmax: r && r.ok ? Math.round(r.maxV) : 80 },
      cord: { L: Math.round(L), m: Math.round(mEmpty) },
      energia: { m: Math.round(mEmpty), v: r && r.descentV ? +r.descentV.toFixed(1) : 5 },
      conv: { in: 1, oz: 1, lbf: 1, ft: 1 }
    };
  };

  const result = (c, x) => {
    try {
      if (Object.values(x).some((v) => !isFinite(v))) return '<div class="result"><span class="muted">Preencha todos os campos.</span></div>';
      const r = c.run(x);
      return `<div class="result ${r.lvl}"><b class="big">${B.esc(r.big)}</b><small>${B.esc(r.text)}</small></div>`;
    } catch (e) { return '<div class="result perigo"><small>Valores fora do esperado.</small></div>'; }
  };

  CV.render = (S) => {
    if (!S.calc) S.calc = CV.defaults(S);
    B.$('#calcs').innerHTML = CALCS.map((c) => {
      const x = S.calc[c.id];
      return `<div class="card" data-calc="${c.id}"><div class="props"><h3><span class="ic">${DR.Icons[c.icon] || ''}</span>${B.esc(c.title)}</h3></div>
        <p class="hint" style="margin:6px 0 10px">${B.esc(c.desc)}</p>
        <div class="fields">${c.fields.map(([id, lab, unit, hp]) => DR.Editor.num(lab, `calc.${c.id}.${id}`, x[id], unit, { help: hp }).replace(/data-path=/, 'data-calcf=')).join('')}</div>
        <div class="out">${result(c, x)}</div></div>`;
    }).join('');
  };

  CV.bind = (S) => {
    B.$('#calcs').addEventListener('input', (e) => {
      const el = e.target.closest('[data-calcf]'); if (!el) return;
      const [, id, key] = el.dataset.calcf.split('.');
      S.calc[id][key] = parseFloat(String(el.value).replace(',', '.'));
      const c = CALCS.find((q) => q.id === id);
      el.closest('[data-calc]').querySelector('.out').innerHTML = result(c, S.calc[id]);
    });
    B.$('#calcReset').addEventListener('click', () => { S.calc = CV.defaults(S); CV.render(S); B.toast('Valores do projeto carregados.'); });
  };

  DR.CalcView = CV;
})(globalThis.DR = globalThis.DR || {});
