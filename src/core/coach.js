/* Duck Rocket — assistente: árvore de peças, adicionar/remover, passos do projeto, dicas e ajustes automáticos */
(function (DR) {
  'use strict';
  const U = DR.U, P = DR.Project, A = DR.Aero, Ca = DR.Calc;
  const K = {};
  const f1 = (v, d = 0) => U.fmt(v, d);

  /* ---------------- árvore de peças ---------------- */
  K.nodes = (proj) => {
    const out = [];
    const mo = P.motorOf(proj);
    out.push({ key: 'body', icon: 'body', label: 'Material e diâmetro', sub: `Ø ${f1(proj.body.D)} mm · ${P.FINISH[proj.body.finish]?.name || ''}`, depth: 0 });
    out.push({ key: 'nose', icon: 'nose', label: 'Coifa', sub: `${DR.Geo.NOSE_SHAPES[proj.nose.shape] || proj.nose.shape} · ${f1(proj.nose.L)} mm`, depth: 0 });
    if (proj.nose.ballast > 0) out.push({ key: 'ballast', icon: 'ballast', label: 'Lastro na coifa', sub: `${f1(proj.nose.ballast)} g`, depth: 1 });
    proj.stages.forEach((s, i) => {
      out.push({ key: `tube-${i}`, icon: 'tube', label: s.name, sub: `Tubo de ${f1(s.L)} mm`, depth: 0, stage: i, group: true });
      if (i === 0 && s.avbay.on) out.push({ key: 'avbay-0', icon: 'avbay', label: 'Baia eletrônica', sub: `${f1(s.avbay.L)} mm`, depth: 1, stage: i });
      if (s.chute.on) out.push({ key: `chute-${i}`, icon: 'chute', label: s.chute.cd < 0.5 ? 'Fita (streamer)' : 'Paraquedas', sub: `Ø ${f1(s.chute.D / 10)} cm · ${f1(s.chute.mass)} g`, depth: 1, stage: i });
      s.masses.forEach((m, j) => out.push({ key: `mass-${i}-${j}`, icon: 'mass', label: m.name || 'Massa', sub: `${f1(m.g)} g a ${f1(m.pos)} mm`, depth: 1, stage: i }));
      const m = mo(s.motorId);
      out.push(m ? { key: `motor-${i}`, icon: 'motor', label: `Motor ${m.name}`, sub: `${DR.Motors.designation(m)} · ${m.D} × ${m.L} mm`, depth: 1, stage: i }
        : { key: `motor-${i}`, icon: 'motor', label: 'Motor', sub: 'falta escolher', depth: 1, stage: i, missing: true });
      if (s.fins.n > 0) out.push({ key: `fins-${i}`, icon: 'fins', label: `${s.fins.n} aletas`, sub: `${f1(s.fins.root)} × ${f1(s.fins.span)} mm`, depth: 1, stage: i });
      if (s.lug) out.push({ key: `lug-${i}`, icon: 'lug', label: 'Guia de lançamento', sub: `vareta de ${f1(proj.launch.rodD)} mm`, depth: 1, stage: i });
    });
    return out;
  };

  /* peças que podem ser adicionadas no estágio i */
  K.palette = (proj, i) => {
    const s = proj.stages[i];
    const why = (ok, msg) => (ok ? '' : msg);
    return [
      { kind: 'fins', label: 'Aletas', desc: 'Dão estabilidade: puxam o CP para trás.', why: why(s.fins.n === 0, 'Este estágio já tem aletas.') },
      { kind: 'motor', label: 'Motor', desc: 'Escolha da biblioteca ou projete um KNSU.', why: why(!s.motorId, 'Este estágio já tem motor (clique nele para trocar).') },
      { kind: 'chute', label: 'Paraquedas', desc: 'Traz o foguete de volta inteiro.', why: why(!s.chute.on, 'Este estágio já tem recuperação.') },
      { kind: 'streamer', label: 'Fita (streamer)', desc: 'Recuperação simples para estágios leves.', why: why(!s.chute.on, 'Este estágio já tem recuperação.') },
      { kind: 'avbay', label: 'Baia eletrônica', desc: 'Espaço para altímetro ou timer.', why: i === 0 ? why(!s.avbay.on, 'Já existe uma baia.') : 'A baia fica no estágio de cima.' },
      { kind: 'mass', label: 'Massa / carga', desc: 'Altímetro, câmera, ferragens…', why: '' },
      { kind: 'ballast', label: 'Lastro', desc: 'Peso na coifa para estabilizar.', why: why(!(proj.nose.ballast > 0), 'Já existe lastro (edite o valor).') },
      { kind: 'lug', label: 'Guia de lançamento', desc: 'Tubinho que corre na vareta.', why: why(!s.lug, 'Este estágio já tem guia.') },
      { kind: 'stage', label: 'Booster (estágio)', desc: 'Estágio extra embaixo: voa mais alto.', why: why(proj.stages.length < 3, 'Máximo de 3 estágios.') }
    ];
  };

  /* adiciona uma peça; devolve a chave da peça nova (para selecionar) */
  K.add = (proj, kind, i) => {
    const s = proj.stages[i], D = proj.body.D;
    switch (kind) {
      case 'fins': s.fins = P.finDefaults(D, D >= 70 ? 4 : 3); return `fins-${i}`;
      case 'motor': {
        const m = K.bestMotor(proj, i);
        s.motorId = m ? m.id : (proj.motors[0] || {}).id || null;
        return `motor-${i}`;
      }
      case 'chute': case 'streamer': {
        const st = kind === 'streamer';
        s.chute.on = true; s.chute.cd = st ? 0.3 : 0.8; s.chute.mass = st ? 8 : 20;
        s.chute.pos = Math.round(Math.max(proj.nose.shoulder + 20, Math.min(s.L * 0.25, 90)));
        // tamanho para ~5 m/s (6 m/s para fita) com a massa sem motor
        const M = A.build(proj); const mEmpty = A.massCG(M, i, proj.stages.map(() => 99)).m;
        s.chute.D = Math.round(Ca.chuteD(mEmpty, st ? 9 : 5, s.chute.cd) / 10) * 10;
        return `chute-${i}`;
      }
      case 'avbay': s.avbay.on = true; s.avbay.L = Math.round(Math.max(50, D * 1.2)); s.avbay.pos = Math.round(Math.min(s.L * 0.5, proj.nose.shoulder + 120)); return 'avbay-0';
      case 'mass': s.masses.push({ id: U.uid(), name: 'Nova carga', g: 20, pos: Math.round(s.L * 0.4) }); return `mass-${i}-${s.masses.length - 1}`;
      case 'ballast': proj.nose.ballast = 10; return 'ballast';
      case 'lug': s.lug = true; return `lug-${i}`;
      case 'stage': {
        const ns = P.newStage(proj);
        ns.name = proj.stages.length === 1 ? 'Booster' : 'Booster ' + proj.stages.length;
        if (proj.stages.length === 1 && proj.stages[0].name === 'Foguete') proj.stages[0].name = 'Estágio de cima';
        proj.stages.push(ns);
        return `tube-${proj.stages.length - 1}`;
      }
    }
    return null;
  };

  /* remove a peça; devolve a chave para selecionar depois */
  K.remove = (proj, key) => {
    const [kind, a, b] = key.split('-');
    const i = +a, s = proj.stages[i];
    if (kind === 'fins') s.fins.n = 0;
    else if (kind === 'motor') s.motorId = null;
    else if (kind === 'chute') s.chute.on = false;
    else if (kind === 'avbay') s.avbay.on = false;
    else if (kind === 'mass') s.masses.splice(+b, 1);
    else if (kind === 'ballast') proj.nose.ballast = 0;
    else if (kind === 'lug') s.lug = false;
    else if (kind === 'tube' && i > 0) { proj.stages.splice(i, 1); return `tube-${i - 1}`; }
    else return key;
    return `tube-${Number.isFinite(i) ? i : 0}`;
  };
  K.removable = (key) => !['body', 'nose', 'tube-0'].includes(key);

  /* ---------------- motor recomendado ---------------- */
  /* testa os motores da biblioteca que cabem e devolve o que dá voo seguro com melhor apogeu */
  K.rankMotors = (proj, i = proj.stages.length - 1) => {
    const Ri = proj.body.D / 2 - proj.body.wall;
    const out = [];
    for (const m of proj.motors) {
      const fits = (m.D + proj.print.foil + proj.print.motorClear) / 2 + proj.body.wall <= Ri - 0.5;
      if (!fits) { out.push({ m, fits: false }); continue; }
      const p = U.clone(proj); p.stages[i].motorId = m.id;
      if (p.stages.some((s) => !s.motorId)) p.stages.forEach((s) => { if (!s.motorId) s.motorId = m.id; });
      try {
        const M = A.build(p), r = DR.Sim.run(p, { model: M });
        const mass = A.massCG(M, p.stages.length - 1, null).m;
        const tw = Ca.twr(DR.Motors.avgThrust(m), mass);
        const stab = A.stability(M, p.stages.length - 1, null).cal;
        const score = (r.ok ? 1 : 0) * ((r.rodV || 0) >= 14 ? 2 : (r.rodV || 0) >= 10 ? 1 : 0) + (tw >= 5 ? 1 : 0);
        out.push({ m, fits: true, r, tw, stab, score, apogee: r.ok ? r.apogee : 0, rodV: r.rodV || 0 });
      } catch (e) { out.push({ m, fits: true, err: true, score: -1 }); }
    }
    return out.sort((a, b) => (b.fits - a.fits) || ((b.score || 0) - (a.score || 0)) || ((b.apogee || 0) - (a.apogee || 0)));
  };
  K.bestMotor = (proj, i) => { const r = K.rankMotors(proj, i).find((q) => q.fits && !q.err); return r ? r.m : null; };

  /* ---------------- ajustes automáticos ---------------- */
  const calOf = (proj) => { const M = A.build(proj); return A.stability(M, proj.stages.length - 1, null).cal; };

  /* deixa o foguete completo com ~target calibres: ajusta a envergadura das aletas do estágio de baixo;
     se não bastar, usa lastro. Devolve texto explicando o que mudou. */
  K.autoStability = (proj, target = 1.6) => {
    const k = proj.stages.length - 1, s = proj.stages[k], D = proj.body.D;
    const msgs = [];
    if (s.fins.n === 0) { s.fins = P.finDefaults(D); msgs.push(`adicionei ${s.fins.n} aletas`); }
    // resolve f(x) = cal - target por bisseção num intervalo; devolve x
    const solve = (set, lo, hi) => {
      const at = (x) => { set(x); return calOf(proj) - target; };
      if (at(lo) >= 0) return lo;
      if (at(hi) <= 0) return hi;
      for (let it = 0; it < 20; it++) { const mid = (lo + hi) / 2; if (at(mid) < 0) lo = mid; else hi = mid; }
      return hi;
    };
    // 1) envergadura das aletas, sem passar da mesa da impressora nem de 1,5 diâmetro
    const plate = Math.min(proj.print.w, proj.print.d);
    const spanMax = Math.max(D * 0.6, Math.min(D * 1.5, (plate - D) / 2 - 3));
    const sp0 = s.fins.span;
    s.fins.span = Math.round(solve((x) => { s.fins.span = x; }, Math.max(10, D * 0.5), spanMax));
    if (s.fins.span !== sp0) msgs.push(`envergadura das aletas ${f1(sp0)} → ${f1(s.fins.span)} mm`);
    // 2) tubo do estágio de cima mais comprido (até +70%): leva as aletas para trás e dá espaço ao paraquedas
    let cal = calOf(proj);
    if (cal < target - 0.03) {
      const t = proj.stages[0], L0 = t.L;
      t.L = Math.round(solve((x) => { t.L = x; }, L0, L0 * 1.7) / 5) * 5;
      if (t.L !== L0) msgs.push(`tubo ${f1(L0)} → ${f1(t.L)} mm`);
      cal = calOf(proj);
    }
    // 3) lastro na coifa
    if (cal < target - 0.03) {
      const M = A.build(proj), st = A.stability(M, k, null);
      const b = Ca.ballastFor(st.m, st.cg, st.cp, D, target, proj.nose.L * 0.42);
      if (isFinite(b) && b > 0) { proj.nose.ballast = Math.ceil((+proj.nose.ballast || 0) + b); msgs.push(`lastro na coifa → ${f1(proj.nose.ballast)} g`); }
      cal = calOf(proj);
    }
    // estável demais com lastro: tira o lastro que sobra
    if (cal > 2.6 && proj.nose.ballast > 0) {
      const b0 = proj.nose.ballast;
      proj.nose.ballast = Math.round(solve((x) => { proj.nose.ballast = b0 - x; }, 0, b0) === 0 ? b0 : proj.nose.ballast);
      if (proj.nose.ballast !== b0) msgs.push(`lastro ${f1(b0)} → ${f1(proj.nose.ballast)} g`);
      cal = calOf(proj);
    }
    return { cal, msg: msgs.length ? msgs.join(', ') : 'nada precisou mudar' };
  };

  K.autoChute = (proj, v = 5) => {
    const s = proj.stages[0];
    if (!s.chute.on) K.add(proj, 'chute', 0);
    const M = A.build(proj);
    const mEmpty = A.massCG(M, 0, proj.stages.map(() => 99)).m;
    s.chute.D = Math.round(Ca.chuteD(mEmpty, v, s.chute.cd) / 10) * 10;
    return { D: s.chute.D, m: mEmpty };
  };

  /* ---------------- passos do projeto ---------------- */
  K.steps = (S) => {
    const p = S.proj, M = S.M, r = S.sim, n = p.stages.length;
    const st = M ? A.stability(M, n - 1, null) : { cal: 0 };
    const flightBad = r && M ? DR.Checks.flight(M, r).some((c) => c.lvl === 'perigo') : true;
    const allFit = M ? M.parts.every((pt) => { const e = DR.Geo.partEnvelope(pt); return e.h <= p.print.h && ((e.w <= p.print.w && e.d <= p.print.d) || (e.w <= p.print.d && e.d <= p.print.w)); }) : false;
    const hasMotor = p.stages.every((s) => s.motorId);
    const hasFins = p.stages.every((s) => s.fins.n > 0);
    const lvl = DR.Checks.stabilityLevel(st.cal);
    return [
      { id: 'forma', title: 'Corpo e coifa', done: true, key: 'body',
        text: `Diâmetro ${f1(p.body.D)} mm e coifa de ${f1(p.nose.L)} mm. Uma coifa de 3 a 4 diâmetros de comprimento tem pouco arrasto.` },
      { id: 'motor', title: 'Motor', done: hasMotor, key: `motor-${p.stages.findIndex((s) => !s.motorId) >= 0 ? p.stages.findIndex((s) => !s.motorId) : 0}`,
        text: hasMotor ? 'Motor escolhido. Veja a curva de empuxo na aba Motor.' : 'Sem motor o foguete não sai do chão. Adicione um motor: eu escolho o que dá o voo mais seguro.',
        action: hasMotor ? null : { act: 'add', kind: 'motor', label: 'Escolher motor para mim' } },
      { id: 'aletas', title: 'Aletas', done: hasFins, key: `fins-${Math.max(0, p.stages.findIndex((s) => s.fins.n === 0))}`,
        text: hasFins ? 'As aletas puxam o centro de pressão para trás do centro de gravidade.' : 'Sem aletas o foguete gira no ar. Adicione 3 ou 4 aletas.',
        action: hasFins ? null : { act: 'add', kind: 'fins', label: 'Adicionar aletas' } },
      { id: 'estab', title: 'Estabilidade', done: hasMotor && hasFins && lvl === 'ok', key: `fins-${n - 1}`,
        text: !hasMotor || !hasFins ? 'Precisa de motor e aletas para calcular a estabilidade.' :
          lvl === 'ok' ? `${f1(st.cal, 2)} calibres: o CP está ${f1(st.cp - st.cg)} mm atrás do CG. Ótimo.` :
          st.cal < 1.3 ? `${f1(st.cal, 2)} calibres: pouco estável. O ideal é entre 1,3 e 2,5.` : `${f1(st.cal, 2)} calibres: estável demais, vira muito contra o vento.`,
        action: hasMotor && hasFins && lvl !== 'ok' ? { act: 'auto-stab', label: 'Ajustar automaticamente' } : null },
      { id: 'recup', title: 'Paraquedas', done: p.stages[0].chute.on && (!r || !r.descentV || r.descentV <= 7.5), key: 'chute-0',
        text: !p.stages[0].chute.on ? 'Sem paraquedas o foguete cai a mais de 20 m/s e quebra. Adicione um.' :
          r && r.descentV ? `Desce a ${f1(r.descentV, 1)} m/s. Bom: entre 4 e 6 m/s.` : 'Paraquedas no estágio de cima.',
        action: !p.stages[0].chute.on || (r && r.descentV > 7.5) ? { act: 'auto-chute', label: p.stages[0].chute.on ? 'Redimensionar paraquedas' : 'Adicionar paraquedas do tamanho certo' } : null },
      { id: 'voo', title: 'Voo seguro', done: hasMotor && r && r.ok && !flightBad, key: null,
        text: !hasMotor ? 'Escolha o motor primeiro.' : !r || !r.ok ? 'Na simulação o foguete não decola: o motor é fraco para a massa.' :
          flightBad ? 'A simulação achou um problema sério. Veja os alertas na aba Simulação.' : `Sobe ${f1(r.apogee)} m e sai da vareta a ${f1(r.rodV, 1)} m/s.`,
        action: hasMotor ? { act: 'go', href: '#simulacao', label: 'Ver simulação' } : null },
      { id: 'print', title: 'Imprimir', done: allFit && hasMotor, key: null,
        text: allFit ? `${M ? M.parts.length : 0} peças cabem na sua impressora.` : 'Alguma peça não cabe na impressora. Veja a aba Impressão 3D.',
        action: { act: 'go', href: '#impressao', label: 'Ver peças' } }
    ];
  };

  /* ---------------- dicas por peça (com os números do projeto) ---------------- */
  K.tips = (S, key) => {
    const p = S.proj, M = S.M, r = S.sim, D = p.body.D;
    const [kind, a] = (key || '').split('-'); const i = +a || 0;
    const s = p.stages[i];
    const st = M ? A.stability(M, p.stages.length - 1, null) : null;
    const T = [];
    if (kind === 'body') {
      T.push(`Foguetes maiores voam mais estáveis e cabem mais coisas, mas pesam mais. ${D <= 40 ? 'Com ' + f1(D) + ' mm, sobra pouco espaço para eletrônica.' : D >= 80 ? 'Com ' + f1(D) + ' mm, precisa de motor forte (F ou maior).' : 'Entre 40 e 75 mm é um ótimo tamanho para motores de 25 mm.'}`);
      T.push('Parede de 1,6 mm (4 perímetros de 0,4 mm) é forte e leve. Abaixo de 1,2 mm as peças racham no pouso.');
      T.push('Lixar e pintar o foguete reduz o arrasto e pode dar 5 a 10% mais altura.');
    } else if (kind === 'nose') {
      const ld = p.nose.L / D;
      T.push(`Sua coifa tem ${f1(ld, 1)} diâmetros de comprimento. ${ld < 2.5 ? 'Curta: aumenta o arrasto. Tente 3 a 4.' : ld > 5 ? 'Longa: pesa mais sem ganhar muito.' : 'Boa proporção.'}`);
      T.push('Ogiva e Von Kármán (Haack) são as melhores para voos abaixo do som. O cone é fácil de fazer, mas tem mais arrasto.');
      T.push(`O ombro deve ter pelo menos ${f1(D * 0.6)} mm (0,6 × diâmetro) para a coifa não entortar ao sair.`);
    } else if (kind === 'ballast') {
      T.push('Lastro na ponta puxa o CG para a frente: é o jeito mais fácil de ganhar estabilidade, mas cada grama custa altura.');
      if (st) T.push(`Agora: ${f1(st.cal, 2)} calibres. Use o botão "Ajustar estabilidade" para eu calcular o lastro mínimo.`);
      T.push('Use porcas ou chumbinho de pesca colados com epóxi bem na ponta da coifa.');
    } else if (kind === 'tube') {
      T.push(`Comprimento total de ${f1(M ? M.dims.length : 0)} mm (${f1(M ? M.dims.length / D : 0, 1)} diâmetros). Entre 10 e 20 diâmetros é o mais comum.`);
      T.push('Tubos mais longos deixam o foguete mais estável (o CP vai para trás junto com as aletas), mas pesam mais.');
      if (i > 0) T.push('No booster, o ombro entra no estágio de cima com folga para soltar sozinho quando o motor de cima acender.');
    } else if (kind === 'fins') {
      const f = s.fins;
      T.push(`Aletas com envergadura de ${f1(f.span / D, 1)} × o diâmetro. ${f.span < D * 0.7 ? 'Pequenas: talvez não estabilizem.' : f.span > D * 2 ? 'Grandes: muito arrasto e quebram fácil no pouso.' : 'Tamanho bom.'}`);
      T.push('Bordo de fuga reto (varredura = raiz − ponta) deixa as aletas rentes à mesa: imprime sem suporte.');
      if (r && r.maxV) { const vf = Ca.flutter(f, Ca.MATERIALS.pla.G, p.launch.alt); T.push(`Flutter (vibração que quebra a aleta) em PLA: ${f1(vf)} m/s. Seu foguete chega a ${f1(r.maxV)} m/s → ${vf > r.maxV * 1.5 ? 'margem boa' : 'margem pequena, use aleta mais grossa'}.`); }
      T.push('3 aletas pesam menos; 4 aletas dão mais estabilidade com aletas menores.');
    } else if (kind === 'motor') {
      const m = M && M.motorOf(s.motorId);
      if (m && st) {
        const tw = Ca.twr(DR.Motors.avgThrust(m), st.m);
        T.push(`Empuxo/peso de ${f1(tw, 1)}. ${tw < 5 ? 'Abaixo de 5 o foguete sai devagar da vareta: use motor mais forte ou deixe o foguete mais leve.' : 'Acima de 5: saída firme da vareta.'}`);
        T.push(`Classe ${DR.Motors.designation(m)}: ${f1(DR.Motors.totalImpulse(m), 1)} N·s. Cada letra acima tem o dobro do impulso.`);
      } else T.push('Clique em "Escolher motor para mim": eu testo todos os motores da biblioteca e escolho o melhor.');
      T.push('Motores KNSU caseiros: faça sempre um teste estático antes de voar e confira a pressão no projetista.');
    } else if (kind === 'chute') {
      const ch = s.chute;
      if (r && r.descentV && i === 0) T.push(`Desce a ${f1(r.descentV, 1)} m/s. ${r.descentV > 7 ? 'Rápido: pode quebrar aletas.' : r.descentV < 3.5 ? 'Muito lento: o vento leva longe.' : 'Velocidade boa.'}`);
      if (M) { const mE = A.massCG(M, i, p.stages.map(() => 99)).m; T.push(`Para ${f1(mE)} g descendo a 5 m/s, o ideal é um paraquedas de ${f1(Ca.chuteD(mE, 5, ch.cd) / 10)} cm.`); }
      T.push('Proteja o paraquedas com manta anti-chama e use cordão de choque com 2 a 3 vezes o comprimento do foguete.');
    } else if (kind === 'avbay') {
      T.push('A baia fica no meio do tubo: acima dela, o paraquedas; abaixo, o motor. O altímetro precisa de furinhos para medir a pressão do ar.');
      T.push('Use 3 furos de 1,5 mm na faixa da baia para foguetes de 50 mm.');
    } else if (kind === 'mass') {
      T.push('Coloque cada peça pesada na posição real (medida do topo do estágio). Isso muda o CG e a estabilidade.');
      T.push('Pese tudo numa balança de cozinha: altímetro, bateria, câmera, cordão.');
    } else if (kind === 'lug') {
      T.push(`A guia corre na vareta de ${f1(p.launch.rodD)} mm. Use vareta de pelo menos 1,5 m para o foguete ganhar velocidade antes de soltar.`);
      T.push('A guia deve ficar perto do CG ou perto das aletas, alinhada com o eixo.');
    }
    return T;
  };

  DR.Coach = K;
})(globalThis.DR = globalThis.DR || {});
