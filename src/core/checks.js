/* Duck Rocket — verificações de projeto ("semáforo"): estabilidade, voo, motor e impressão */
(function (DR) {
  'use strict';
  const U = DR.U, A = DR.Aero, G = DR.Geo, Mo = DR.Motors;
  const C = {};

  /* nível: 'perigo' (vermelho), 'atencao' (amarelo), 'ok' (verde), 'info' */
  C.stabilityLevel = (cal) => (cal < 1 ? 'perigo' : cal < 1.3 ? 'atencao' : cal <= 3 ? 'ok' : 'atencao');

  C.design = (M) => {
    const p = M.proj, out = [];
    const add = (lvl, area, msg, fix) => out.push({ lvl, area, msg, fix });
    const n = p.stages.length, D = M.dims;

    // estabilidade em cada configuração, com o motor cheio daquele estágio
    for (let k = n - 1; k >= 0; k--) {
      const tm = p.stages.map((_, i) => (i < k ? null : i === k ? null : null));
      const st = A.stability(M, k, tm);
      const nm = k === n - 1 ? (n > 1 ? 'Foguete completo' : 'Foguete') : `Depois da separação (${p.stages[k].name})`;
      const lvl = C.stabilityLevel(st.cal);
      if (p.stages.slice(0, k + 1).every((s) => s.fins.n === 0)) { add('perigo', 'Estabilidade', `${nm}: sem aletas o foguete gira no ar.`, 'Clique em Aletas, em "Adicionar peça".'); continue; }
      if (lvl === 'perigo') add('perigo', 'Estabilidade', `${nm}: ${U.fmt(st.cal, 2)} cal. Instável: o foguete pode girar e voar em direção imprevisível.`,
        'Use o botão "Ajustar estabilidade" ou aumente as aletas, ponha lastro na coifa ou alongue o corpo.');
      else if (st.cal < 1.3) add('atencao', 'Estabilidade', `${nm}: ${U.fmt(st.cal, 2)} cal, margem pequena.`, 'Tente chegar a 1,3–2 cal: aletas um pouco maiores ou 5–10 g de lastro na coifa.');
      else if (st.cal > 3) add('atencao', 'Estabilidade', `${nm}: ${U.fmt(st.cal, 2)} cal (sobre-estável): com vento, ele vira contra o vento.`, 'Aletas menores ou menos lastro.');
    }

    // motores
    p.stages.forEach((s, i) => {
      const mi = A.motorInfo(M, i);
      if (!mi.m) { add('perigo', 'Motor', `${s.name}: nenhum motor escolhido.`, 'Clique em Motor, em "Adicionar peça": eu escolho o melhor da biblioteca.'); return; }
      const d = D.st[i];
      if (d.mo > D.Ri - 1.5) add('perigo', 'Motor', `${s.name}: o motor de ${mi.m.D} mm é largo demais para um corpo de ${p.body.D} mm.`, 'Aumente o diâmetro do corpo.');
      if (i === 0 && s.avbay.on) {
        const bandBot = s.L - s.avbay.pos - s.avbay.band;
        const cplBot = bandBot - (s.avbay.L - s.avbay.band) / 2;
        if (cplBot < d.mount1 - 0.01) add('perigo', 'Montagem', `A baia eletrônica bate no anel do porta-motor (faltam ${U.fmt(d.mount1 - cplBot, 0)} mm).`,
          `Aumente o comprimento do ${s.name.toLowerCase()} ou suba a baia.`);
        if (s.avbay.pos < p.nose.shoulder + 40) add('atencao', 'Montagem', 'Pouco espaço para o paraquedas entre a coifa e a baia.', 'Aumente a posição da baia (mais tubo acima dela).');
      }
      if (i > 0 && d.mount1 > s.L + D.st[i - 1].cav - 3) add('perigo', 'Montagem', `${s.name}: o motor é comprido demais para o estágio (o porta-motor invade o estágio de cima).`, 'Aumente o comprimento do estágio.');
      if (i === 0 && !s.avbay.on && d.mount1 + 5 > s.L - p.nose.shoulder - 60) add('atencao', 'Montagem', 'Pouco espaço livre para paraquedas acima do motor.', 'Aumente o comprimento do estágio.');
    });

    // recuperação
    const ch = p.stages[0].chute;
    if (!ch || !ch.on) add('perigo', 'Recuperação', 'O estágio de cima não tem paraquedas: ele cai como um projétil.', 'Clique em Paraquedas, em "Adicionar peça": já vem no tamanho certo.');
    for (let i = 1; i < n; i++) if (!(p.stages[i].chute && p.stages[i].chute.on)) {
      add('info', 'Recuperação', `${p.stages[i].name} cai sem paraquedas, tombando.`, 'Uma fita (streamer) de 1 m reduz a velocidade de queda.');
    }

    // aletas e impressão
    p.stages.forEach((s, i) => {
      const f = s.fins;
      if (f.t < 2.4) add('atencao', 'Impressão', `${s.name}: aletas de ${U.fmt(f.t, 1)} mm ficam frágeis em PLA.`, 'Use 3 mm ou mais.');
      const rise = f.root - f.sweep - f.tip;            // quanto a ponta do bordo de fuga sobe em relação à raiz
      if (f.offset <= 0.01 && rise < -0.5) add('atencao', 'Impressão', `${s.name}: a ponta da aleta passa da traseira do tubo (${U.fmt(-rise, 0)} mm) e precisaria de suporte.`,
        `Ajuste a varredura para ${U.fmt(f.root - f.tip, 0)} mm (raiz − ponta) para a aleta apoiar na mesa.`);
      if (f.offset <= 0.01 && rise > 0.5 && rise < f.span * 0.9) add('atencao', 'Impressão', `${s.name}: o bordo de fuga da aleta fica inclinado e pendurado na impressão.`,
        `Varredura de ${U.fmt(f.root - f.tip, 0)} mm deixa o bordo de fuga reto na mesa.`);
      if (f.offset > 0.01) add('atencao', 'Impressão', `${s.name}: aletas recuadas da traseira (${U.fmt(f.offset, 0)} mm) precisam de suporte na impressão.`, 'Use deslocamento 0 mm.');
      if (f.span > p.body.D * 1.6) add('info', 'Estrutura', `${s.name}: aletas muito longas em relação ao corpo podem quebrar no pouso.`, 'Considere mais aletas menores.');
    });
    return out;
  };

  C.flight = (M, r) => {
    const out = [], p = M.proj;
    const add = (lvl, area, msg, fix) => out.push({ lvl, area, msg, fix });
    if (!r.ok && p.stages.some((s) => !s.motorId)) return out;
    if (!r.ok) { add('perigo', 'Voo', 'O foguete não decola: o empuxo é menor que o peso.', 'Use um motor mais forte ou reduza a massa.'); return out; }
    if (r.rodV !== null) {
      if (r.rodV < 10) add('perigo', 'Voo', `Sai da vareta a só ${U.fmt(r.rodV, 1)} m/s: as aletas ainda não seguram o foguete.`, 'Vareta mais longa, motor com mais empuxo inicial ou menos massa (ideal ≥ 15 m/s).');
      else if (r.rodV < 14) add('atencao', 'Voo', `Saída da vareta a ${U.fmt(r.rodV, 1)} m/s (ideal ≥ 15 m/s).`, 'Use vareta mais longa e só lance com pouco vento.');
    }
    const tw = r.T0 / (r.liftoffMass / 1000 * U.G0);   // empuxo médio do primeiro motor / peso
    if (tw < 3) add('perigo', 'Voo', `Empuxo inicial só ${U.fmt(tw, 1)}× o peso.`, 'Motor mais forte ou foguete mais leve (ideal ≥ 5×).');
    else if (tw < 5) add('atencao', 'Voo', `Empuxo inicial ${U.fmt(tw, 1)}× o peso (ideal ≥ 5×).`, 'Motor mais forte no início da queima.');
    if (r.descentV) {
      if (r.descentV > 9) add('perigo', 'Recuperação', `Desce a ${U.fmt(r.descentV, 1)} m/s: vai quebrar no pouso.`, 'Paraquedas maior.');
      else if (r.descentV > 7) add('atencao', 'Recuperação', `Desce a ${U.fmt(r.descentV, 1)} m/s: pouso duro para PLA.`, 'Paraquedas um pouco maior (alvo 4–6 m/s).');
      else if (r.descentV < 3) add('info', 'Recuperação', `Desce bem devagar (${U.fmt(r.descentV, 1)} m/s): vai derivar longe com vento.`, 'Paraquedas menor se o campo for pequeno.');
    }
    if (r.deployV && r.deployV > 25) add('atencao', 'Recuperação', `O paraquedas abre a ${U.fmt(r.deployV, 0)} m/s: tranco forte.`, 'Abra mais perto do apogeu.');
    if (r.maxMach > 0.8) add('atencao', 'Voo', `Velocidade máxima Mach ${U.fmt(r.maxMach, 2)}: fora da faixa deste simulador.`, 'Os resultados perdem precisão perto do som.');
    if (Math.abs(r.landX) > 400) add('atencao', 'Campo', `Pousa a ${U.fmt(Math.abs(r.landX), 0)} m da base.`, 'Precisa de um campo grande ou paraquedas menor.');
    r.boosters.forEach((b) => {
      if (b.landV > 25) add('atencao', 'Recuperação', `${b.name} cai a ${U.fmt(b.landV, 0)} m/s.`, 'Adicione uma fita (streamer) ou paraquedas.');
    });
    if (r.stabilityMin !== null && r.stabilityMin < 1) add('perigo', 'Estabilidade', `Durante o voo a estabilidade cai para ${U.fmt(r.stabilityMin, 2)} cal.`, 'Aletas maiores ou lastro na coifa.');
    for (let i = 0; i < p.stages.length - 1; i++) {
      if ((+p.stages[i].ignitionDelay || 0) > 1) add('atencao', 'Estágios', `O ${p.stages[i].name.toLowerCase()} acende ${U.fmt(p.stages[i].ignitionDelay, 1)} s depois da queima anterior: perde velocidade e estabilidade.`, 'Use atraso de 0 a 0,5 s.');
    }
    return out;
  };

  C.print = (M) => {
    const p = M.proj, out = [];
    for (const part of M.parts) {
      const e = G.partEnvelope(part);
      const fitsXY = (e.w <= p.print.w && e.d <= p.print.d) || (e.w <= p.print.d && e.d <= p.print.w);
      if (e.h > p.print.h) out.push({ lvl: 'perigo', area: 'Impressão', msg: `${part.name}: ${U.fmt(e.h, 0)} mm de altura, maior que a impressora (${p.print.h} mm).`, fix: 'Diminua o comprimento do estágio ou do motor.' });
      if (!fitsXY) out.push({ lvl: 'perigo', area: 'Impressão', msg: `${part.name}: ${U.fmt(e.w, 0)} × ${U.fmt(e.d, 0)} mm não cabe na mesa.`, fix: 'Aletas mais curtas (envergadura) ou impressora maior.' });
    }
    return out;
  };

  C.all = (M, simRes) => {
    const list = C.design(M).concat(C.print(M), simRes ? C.flight(M, simRes) : []);
    const rank = { perigo: 0, atencao: 1, info: 2, ok: 3 };
    return list.sort((a, b) => rank[a.lvl] - rank[b.lvl]);
  };

  DR.Checks = C;
})(globalThis.DR = globalThis.DR || {});
