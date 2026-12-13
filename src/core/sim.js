/* Duck Rocket — simulação de voo 2D (vertical + alcance) com estágios, vareta, vento e paraquedas.
   Modelo de ponto material com "cata-vento" instantâneo: o foguete aponta para o vento relativo
   depois de sair da vareta. Integração RK4 com passo adaptado à fase do voo. */
(function (DR) {
  'use strict';
  const U = DR.U, A = DR.Aero, Mo = DR.Motors;
  const S = {};

  S.run = (proj, opt = {}) => {
    const M = opt.model || A.build(proj);
    const L = proj.launch;
    const n = proj.stages.length;
    const g = U.G0;
    const dT = (L.temp ?? 15) - 15;
    const rodLen = Math.max(0, +L.rod || 0);
    const ang = (+L.angle || 0) * Math.PI / 180;      // positivo = inclinado a favor do vento
    const wind = +L.wind || 0;
    const ev = [];
    const addEv = (t, type, text, body = 'main') => ev.push({ t, type, text, body });

    // estado dos motores: tempo de ignição (null = não aceso)
    const ign = new Array(n).fill(null);
    ign[n - 1] = 0;
    const tm = (i, t) => (ign[i] === null ? null : t - ign[i]);
    const motorOf = (i) => A.motorInfo(M, i).m;

    // corpo principal
    let k = n - 1;                          // configuração atual (estágios 0..k presos)
    let st = { x: 0, y: 0, vx: 0, vy: 0 };
    let t = 0, phase = 'pad';               // pad → rod → flight → chute → landed
    let chuteOpen = false, apogee = null, maxV = 0, maxA = 0, maxMach = 0, rodV = null, deployV = null;
    let pendingSep = null;                   // tempo da separação programada
    let deployAt = null;
    const boosters = [];
    const series = { t: [], y: [], x: [], v: [], vy: [], a: [], F: [], m: [], mach: [], cd: [], stab: [], cfg: [] };
    const chute = proj.stages[0].chute;
    const chuteArea = chute && chute.on ? Math.PI * (chute.D / 2000) ** 2 : 0;
    let stageEvt = [];

    const thrustNow = (tt) => { const m = motorOf(k); const tt0 = tm(k, tt); return m && tt0 !== null ? Mo.thrust(m, tt0) : 0; };
    const massNow = (tt) => A.massCG(M, k, proj.stages.map((_, i) => (i <= k ? tm(i, tt) : null))).m / 1000;
    const windAt = (y) => (y < 0.5 ? 0 : wind * Math.pow(Math.max(y, 2) / 10, 1 / 7));

    /* acelerações para o corpo principal */
    const accel = (s, tt, ph) => {
      const atm = U.atmos((L.alt || 0) + Math.max(0, s.y), dT);
      const F = thrustNow(tt);
      const m = massNow(tt);
      const w = windAt(s.y);
      const rx = s.vx - w, ry = s.vy;
      const vr = Math.hypot(rx, ry);
      const thrusting = F > 0;
      const c = A.cd(M, k, vr, atm, thrusting);
      let D = 0.5 * atm.rho * vr * vr * c.cd * c.Aref;
      if (ph === 'chute') D += 0.5 * atm.rho * vr * vr * (chute.cd || 0.8) * chuteArea;
      if (ph === 'pad') return { ax: 0, ay: 0, F, m, D: 0, cd: c.cd, mach: 0 };
      if (ph === 'rod') {
        const ux = Math.sin(ang), uy = Math.cos(ang);
        const along = s.vx * ux + s.vy * uy;
        const aAlong = (F - Math.sign(along || 1) * D) / m - g * uy;
        return { ax: aAlong * ux, ay: aAlong * uy, F, m, D, cd: c.cd, mach: vr / atm.a };
      }
      // voo livre: empuxo e arrasto alinhados ao vento relativo
      const ux = vr > 1e-6 ? rx / vr : Math.sin(ang), uy = vr > 1e-6 ? ry / vr : Math.cos(ang);
      const tx = ph === 'chute' ? 0 : F * ux, ty = ph === 'chute' ? 0 : F * uy;
      return { ax: (tx - D * ux) / m, ay: (ty - D * uy) / m - g, F, m, D, cd: c.cd, mach: vr / atm.a };
    };

    const rk4 = (s, tt, dt, ph) => {
      const f = (q, t2) => { const a = accel(q, t2, ph); return [q.vx, q.vy, a.ax, a.ay]; };
      const add = (q, d, h) => ({ x: q.x + d[0] * h, y: q.y + d[1] * h, vx: q.vx + d[2] * h, vy: q.vy + d[3] * h });
      const k1 = f(s, tt), k2 = f(add(s, k1, dt / 2), tt + dt / 2), k3 = f(add(s, k2, dt / 2), tt + dt / 2), k4 = f(add(s, k3, dt), tt + dt);
      return {
        x: s.x + dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), y: s.y + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
        vx: s.vx + dt / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]), vy: s.vy + dt / 6 * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3])
      };
    };

    const record = (tt) => {
      const a = accel(st, tt, phase);
      const v = Math.hypot(st.vx, st.vy);
      const acc = phase === 'pad' ? 0 : Math.hypot(a.ax, a.ay + (phase === 'rod' ? 0 : 0));
      series.t.push(tt); series.y.push(st.y); series.x.push(st.x); series.v.push(v); series.vy.push(st.vy);
      series.a.push(acc); series.F.push(a.F); series.m.push(a.m * 1000); series.mach.push(a.mach); series.cd.push(a.cd);
      const sb = A.stability(M, k, proj.stages.map((_, i) => (i <= k ? tm(i, tt) : null)), Math.min(0.8, a.mach));
      series.stab.push(sb.cal); series.cfg.push(k);
      maxV = Math.max(maxV, v); maxMach = Math.max(maxMach, a.mach);
      if (phase !== 'pad') maxA = Math.max(maxA, Math.hypot(a.ax, a.ay + g));
    };

    // -------- laço principal --------
    const m0 = massNow(0);
    const T0 = Mo.avgThrust(motorOf(k));
    addEv(0, 'ignicao', `Ignição do motor do ${proj.stages[n - 1].name.toLowerCase()}`);
    let lastRec = -1;
    const tMax = opt.tMax || 600;
    let liftoff = false;

    while (t < tMax) {
      const F = thrustNow(t);
      let dt = 0.01;
      if (F > 0 || phase === 'rod' || phase === 'pad') dt = 0.004;
      else if (phase === 'chute') dt = 0.05;
      else if (st.vy < 3 && st.vy > -3 && apogee === null) dt = 0.005;

      // decolagem
      if (phase === 'pad') {
        const m = massNow(t);
        if (F > m * g * Math.cos(ang) * 1.0001) { phase = rodLen > 0 ? 'rod' : 'flight'; liftoff = true; addEv(t, 'decolagem', 'Decolagem'); }
        else {
          const tb = Mo.burnTime(motorOf(k) || { curve: [] });
          if (t > tb + 0.5) { addEv(t, 'erro', 'O empuxo não vence o peso: o foguete não decola.'); break; }
          record(t); t += dt; continue;
        }
      }

      const prev = st;
      st = rk4(st, t, dt, phase);
      t += dt;

      // vareta
      if (phase === 'rod') {
        const s = st.x * Math.sin(ang) + st.y * Math.cos(ang);
        if (st.y < 0) { st = { x: 0, y: 0, vx: 0, vy: 0 }; }
        if (s >= rodLen) {
          phase = 'flight'; rodV = Math.hypot(st.vx, st.vy);
          addEv(t, 'vareta', `Saída da vareta a ${U.fmt(rodV, 1)} m/s`);
        }
      }

      // fim de queima e separação de estágios
      const mk = motorOf(k);
      if (mk && ign[k] !== null) {
        const tb = Mo.burnTime(mk);
        if (t - ign[k] >= tb && !stageEvt.includes('burn' + k)) {
          stageEvt.push('burn' + k);
          addEv(ign[k] + tb, 'queima', `Fim da queima do ${proj.stages[k].name.toLowerCase()}`);
          if (k > 0) pendingSep = ign[k] + tb + Math.max(0, +proj.stages[k - 1].ignitionDelay || 0);
        }
      }
      if (pendingSep !== null && t >= pendingSep && k > 0) {
        // separa o estágio k
        const sm = M.stageMass[k];
        const mb = (sm.m + (motorOf(k) ? Mo.massAt(motorOf(k), t - ign[k]) : 0)) / 1000;
        boosters.push(S.ballistic(M, k, { ...st }, t, mb, proj, windAt, dT));
        addEv(t, 'separacao', `Separação do ${proj.stages[k].name.toLowerCase()} a ${U.fmt(st.y, 0)} m`);
        k -= 1; pendingSep = null;
        if (motorOf(k)) { ign[k] = t; addEv(t, 'ignicao', `Ignição do motor do ${proj.stages[k].name.toLowerCase()}`); }
      }

      // apogeu
      if (apogee === null && phase !== 'rod' && prev.vy > 0 && st.vy <= 0 && t > 0.3) {
        const fr = prev.vy / (prev.vy - st.vy);
        apogee = { t: t - dt + fr * dt, y: prev.y + (st.y - prev.y) * fr, x: prev.x + (st.x - prev.x) * fr };
        addEv(apogee.t, 'apogeu', `Apogeu: ${U.fmt(apogee.y, 0)} m`);
        if (chuteArea > 0) {
          if (chute.deploy === 'apogeu') deployAt = apogee.t + Math.max(0, +chute.delay || 0);
        }
      }
      if (chuteArea > 0 && !chuteOpen) {
        if (deployAt !== null && t >= deployAt) { chuteOpen = true; }
        if (chute.deploy === 'altitude' && apogee !== null && st.y <= (+chute.alt || 100)) chuteOpen = true;
        if (chuteOpen) {
          phase = 'chute'; deployV = Math.hypot(st.vx, st.vy);
          addEv(t, 'paraquedas', `Paraquedas abre a ${U.fmt(st.y, 0)} m e ${U.fmt(deployV, 1)} m/s`);
        }
      }

      if (t - lastRec >= (phase === 'chute' ? 0.1 : 0.02) - 1e-9) { record(t); lastRec = t; }

      // chão
      if (liftoff && st.y <= 0 && t > 0.2 && phase !== 'rod') {
        const fr = prev.y / (prev.y - st.y || 1);
        const vImp = Math.hypot(prev.vx + (st.vx - prev.vx) * fr, prev.vy + (st.vy - prev.vy) * fr);
        st = { x: prev.x + (st.x - prev.x) * fr, y: 0, vx: 0, vy: 0 };
        record(t);
        addEv(t, 'pouso', `Pouso a ${U.fmt(vImp, 1)} m/s, ${U.fmt(Math.abs(st.x), 0)} m da base`);
        phase = 'landed';
        series.landV = vImp;
        break;
      }
    }

    const res = {
      ok: liftoff, events: ev.sort((a, b) => a.t - b.t), series, boosters,
      apogee: apogee ? apogee.y : Math.max(0, ...series.y), tApogee: apogee ? apogee.t : null,
      maxV, maxMach, maxA, rodV, deployV, landV: series.landV ?? null, landX: st.x, flightTime: t,
      liftoffMass: m0 * 1000, T0
    };
    // descida estável (média dos últimos segundos sob paraquedas)
    if (chuteOpen) {
      const idx = series.t.map((tt, i) => i).filter((i) => series.t[i] > t - 3 && series.y[i] > 0);
      res.descentV = idx.length ? U.sum(idx, (i) => -series.vy[i]) / idx.length : null;
    }
    res.stabilityMin = (() => {
      let mn = Infinity;
      for (let i = 0; i < series.t.length; i++) if (series.v[i] > 10 && (apogee === null || series.t[i] < apogee.t)) mn = Math.min(mn, series.stab[i]);
      return isFinite(mn) ? mn : null;
    })();
    return res;
  };

  /* trajetória do estágio separado (sem paraquedas: cai tombando) */
  S.ballistic = (M, k, s0, t0, mass, proj, windAt, dT) => {
    const g = U.G0, out = { name: proj.stages[k].name, stage: k, t: [], x: [], y: [], v: [] };
    const R = M.dims.R / 1000, Aref = Math.PI * R * R;
    const st = proj.stages[k];
    const hasChute = st.chute && st.chute.on;
    const cArea = hasChute ? Math.PI * (st.chute.D / 2000) ** 2 : 0;
    let s = { ...s0 }, t = t0, apo = null, open = false;
    // tombando: arrasto lateral do corpo + aletas (área projetada média)
    const side = (st.L / 1000) * 2 * R * 0.6 + st.fins.n * (st.fins.root + st.fins.tip) / 2 * st.fins.span * 1e-6 * 0.5;
    const CdA_tumble = 1.0 * side;
    for (let i = 0; i < 20000 && t < t0 + 400; i++) {
      const atm = U.atmos((proj.launch.alt || 0) + Math.max(0, s.y), dT);
      const w = windAt(s.y);
      const rx = s.vx - w, ry = s.vy, vr = Math.hypot(rx, ry) || 1e-6;
      const tAfter = t - t0;
      const CdA = tAfter < 0.4 ? 0.9 * Aref : CdA_tumble + (open ? (st.chute.cd || 0.8) * cArea : 0);
      const D = 0.5 * atm.rho * vr * vr * CdA;
      const ax = -D * rx / vr / mass, ay = -D * ry / vr / mass - g;
      const dt = 0.02;
      const prevVy = s.vy;
      s = { x: s.x + s.vx * dt + 0.5 * ax * dt * dt, y: s.y + s.vy * dt + 0.5 * ay * dt * dt, vx: s.vx + ax * dt, vy: s.vy + ay * dt };
      t += dt;
      if (apo === null && prevVy > 0 && s.vy <= 0) { apo = s.y; if (hasChute) open = true; }
      if (i % 3 === 0) { out.t.push(t); out.x.push(s.x); out.y.push(Math.max(0, s.y)); out.v.push(Math.hypot(s.vx, s.vy)); }
      if (s.y <= 0) { out.landV = Math.hypot(s.vx, s.vy); out.landX = s.x; out.landT = t; break; }
    }
    out.apogee = apo ?? Math.max(...out.y);
    return out;
  };

  DR.Sim = S;
})(globalThis.DR = globalThis.DR || {});
