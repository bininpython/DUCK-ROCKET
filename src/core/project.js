/* Duck Rocket — modelo de projeto, modelos prontos e migração de arquivos */
(function (DR) {
  'use strict';
  const U = DR.U;
  const P = {};
  P.VERSION = 1;

  P.PRINTERS = {
    a1mini: { name: 'Bambu Lab A1 mini', w: 180, d: 180, h: 180 },
    a1: { name: 'Bambu Lab A1', w: 256, d: 256, h: 256 },
    p1s: { name: 'Bambu Lab P1S / X1C', w: 256, d: 256, h: 256 },
    ender3: { name: 'Ender 3 (V2 / S1)', w: 220, d: 220, h: 250 },
    mk4: { name: 'Prusa MK4', w: 250, d: 210, h: 220 },
    custom: { name: 'Personalizada', w: 200, d: 200, h: 200 }
  };

  P.FINISH = {
    impresso: { name: 'Impresso, sem lixar', rough: 150 },
    lixado: { name: 'Lixado', rough: 60 },
    pintado: { name: 'Lixado e pintado', rough: 20 }
  };

  P.FIN_PROFILES = {
    quadrado: 'Reto (como sai da impressora)',
    arredondado: 'Borda de ataque arredondada',
    aerofolio: 'Aerofólio (bordas afinadas)'
  };

  const stage = (o) => Object.assign({
    id: U.uid(), name: 'Estágio', L: 200, motorId: null, ignitionDelay: 0, shoulder: 24, lug: true, color: '#f4f4f2',
    fins: { n: 3, root: 80, tip: 35, span: 50, sweep: 45, t: 3, profile: 'arredondado', offset: 0 },
    avbay: { on: false, pos: 150, L: 60, band: 10 },
    chute: { on: false, D: 450, cd: 0.8, mass: 20, pos: 60, deploy: 'apogeu', delay: 0, alt: 150 },
    masses: []
  }, o);

  P.templates = {
    duck2: {
      title: 'Foguete de 2 estágios KNSU',
      desc: 'O seu projeto: PLA na A1 mini, motores KNSU em tubo de papelão de 25 mm.',
      make: () => ({
        version: P.VERSION, name: 'Foguete 2 estágios KNSU',
        body: { D: 50, wall: 1.6, fit: 0.4, stageFit: 0.8, finish: 'impresso', density: 1.24, fill: 100 },
        nose: { shape: 'ogiva', L: 130, shoulder: 30, ballast: 20, color: '#fd6502' },
        stages: [
          stage({
            name: 'Estágio 2 (sustentador)', L: 355, motorId: 'knsu-e21', color: '#f4f4f2',
            fins: { n: 3, root: 90, tip: 40, span: 55, sweep: 50, t: 3, profile: 'arredondado', offset: 0 },
            avbay: { on: true, pos: 170, L: 60, band: 10 },
            chute: { on: true, D: 500, cd: 0.8, mass: 22, pos: 70, deploy: 'apogeu', delay: 0, alt: 150 },
            masses: [
              { id: U.uid(), name: 'Altímetro / timer e bateria', g: 35, pos: 175 },
              { id: U.uid(), name: 'Olhais, barra roscada e porcas', g: 15, pos: 145 },
              { id: U.uid(), name: 'Cordão de choque e manta', g: 12, pos: 110 }
            ]
          }),
          stage({
            name: 'Estágio 1 (booster)', L: 140, motorId: 'knsu-e28', shoulder: 24, color: '#f4f4f2',
            fins: { n: 3, root: 100, tip: 50, span: 60, sweep: 50, t: 3, profile: 'arredondado', offset: 0 },
            masses: [{ id: U.uid(), name: 'Parafusos do retentor', g: 4, pos: 135 }]
          })
        ],
        motors: DR.Motors.builtin(),
        launch: { rod: 2, rodD: 8, angle: 5, wind: 0, alt: 0, temp: 20 },
        print: { printer: 'a1mini', w: 180, d: 180, h: 180, foil: 0.2, motorClear: 0.6 }
      })
    },
    simples: {
      title: 'Foguete de 1 estágio',
      desc: 'Ponto de partida para o primeiro voo: um motor KNSU de 25 × 110 mm e paraquedas.',
      make: () => ({
        version: P.VERSION, name: 'Meu primeiro foguete',
        body: { D: 50, wall: 1.6, fit: 0.4, stageFit: 0.8, finish: 'impresso', density: 1.24, fill: 100 },
        nose: { shape: 'ogiva', L: 130, shoulder: 30, ballast: 25, color: '#fd6502' },
        stages: [
          stage({
            name: 'Foguete', L: 350, motorId: 'knsu-e21',
            fins: { n: 4, root: 90, tip: 40, span: 55, sweep: 50, t: 3, profile: 'arredondado', offset: 0 },
            avbay: { on: true, pos: 170, L: 60, band: 10 },
            chute: { on: true, D: 550, cd: 0.8, mass: 24, pos: 70, deploy: 'apogeu', delay: 0, alt: 150 },
            masses: [
              { id: U.uid(), name: 'Altímetro / timer e bateria', g: 35, pos: 175 },
              { id: U.uid(), name: 'Olhais e ferragens', g: 15, pos: 145 },
              { id: U.uid(), name: 'Cordão de choque e manta', g: 12, pos: 110 }
            ]
          })
        ],
        motors: DR.Motors.builtin(),
        launch: { rod: 2, rodD: 8, angle: 5, wind: 0, alt: 0, temp: 20 },
        print: { printer: 'a1mini', w: 180, d: 180, h: 180, foil: 0.2, motorClear: 0.6 }
      })
    }
  };

  /* projeto em branco: só coifa e tubo — o resto é adicionado peça por peça */
  P.templates.branco = {
    title: 'Começar do zero',
    desc: 'Coifa e tubo vazios. O assistente mostra o próximo passo e explica cada peça.',
    make: () => ({
      version: P.VERSION, name: 'Meu foguete',
      body: { D: 50, wall: 1.6, fit: 0.4, stageFit: 0.8, finish: 'impresso', density: 1.24, fill: 100 },
      nose: { shape: 'ogiva', L: 150, shoulder: 30, ballast: 0, color: '#fd6502' },
      stages: [stage({
        name: 'Foguete', L: 400, motorId: null, lug: false,
        fins: { n: 0, root: 90, tip: 40, span: 55, sweep: 50, t: 3, profile: 'arredondado', offset: 0 },
        avbay: { on: false, pos: 160, L: 60, band: 10 },
        chute: { on: false, D: 500, cd: 0.8, mass: 20, pos: 60, deploy: 'apogeu', delay: 0, alt: 150 },
        masses: []
      })],
      motors: DR.Motors.builtin(),
      launch: { rod: 2, rodD: 8, angle: 5, wind: 0, alt: 0, temp: 20 },
      print: { printer: 'a1mini', w: 180, d: 180, h: 180, foil: 0.2, motorClear: 0.6 }
    })
  };
  // ordem em que os modelos aparecem
  P.templateOrder = ['branco', 'simples', 'duck2'];

  /* aletas com proporções boas para um diâmetro D (trapezoidal clássica) */
  P.finDefaults = (D, n = 3) => {
    const root = Math.round(D * 1.8), tip = Math.round(D * 0.8), span = Math.round(D * 1.1);
    return { n, root, tip, span, sweep: root - tip, t: D >= 60 ? 4 : 3, profile: 'arredondado', offset: 0 };
  };
  P.FIN_PRESETS = {
    trapezio: { name: 'Trapezoidal', f: (D) => P.finDefaults(D) },
    delta: { name: 'Delta (triangular)', f: (D) => ({ root: Math.round(D * 2), tip: 0, span: Math.round(D * 1.2), sweep: Math.round(D * 2) }) },
    retangular: { name: 'Retangular', f: (D) => ({ root: Math.round(D * 1.4), tip: Math.round(D * 1.4), span: Math.round(D * 0.9), sweep: 0 }) },
    enflechada: { name: 'Enflechada', f: (D) => ({ root: Math.round(D * 1.6), tip: Math.round(D * 0.7), span: Math.round(D * 1.1), sweep: Math.round(D * 1.6) }) }
  };

  P.newStage = (proj) => {
    // novo booster: copia aletas um pouco maiores do estágio de baixo
    const last = proj.stages[proj.stages.length - 1];
    const s = stage({ name: 'Novo booster', L: 140, motorId: last.motorId, shoulder: 24 });
    const lf = last.fins.n > 0 ? last.fins : P.finDefaults(proj.body.D);
    s.fins = Object.assign({}, lf, { root: lf.root + 10, tip: lf.tip + 10, span: lf.span + 5 });
    s.fins.sweep = Math.max(0, s.fins.root - s.fins.tip);
    return s;
  };

  /* Completa campos faltantes (arquivos antigos ou editados à mão) */
  P.normalize = (raw) => {
    const base = P.templates.duck2.make();
    const p = Object.assign({}, base, raw || {});
    p.body = Object.assign({}, base.body, p.body);
    p.nose = Object.assign({}, base.nose, p.nose);
    p.launch = Object.assign({}, base.launch, p.launch);
    p.print = Object.assign({}, base.print, p.print);
    if (!Array.isArray(p.stages) || !p.stages.length) p.stages = base.stages;
    p.stages = p.stages.map((s) => {
      const d = stage({});
      const o = Object.assign(d, s);
      o.fins = Object.assign({}, d.fins, s.fins);
      o.avbay = Object.assign({}, d.avbay, s.avbay);
      o.chute = Object.assign({}, d.chute, s.chute);
      o.masses = Array.isArray(s.masses) ? s.masses.map((m) => Object.assign({ id: U.uid(), name: 'Massa', g: 0, pos: 0 }, m)) : [];
      if (!o.id) o.id = U.uid();
      return o;
    });
    if (!Array.isArray(p.motors)) p.motors = DR.Motors.builtin();
    p.motors = p.motors.map((m) => DR.Motors.normalize(Object.assign({}, m)));
    p.version = P.VERSION;
    return p;
  };

  P.motorOf = (proj) => (id) => proj.motors.find((m) => m.id === id) || null;

  DR.Project = P;
})(globalThis.DR = globalThis.DR || {});
