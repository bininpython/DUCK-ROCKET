/* Duck Rocket — circuitos: regras de ligação, verificação, ligação automática, lista de fios e código inicial */
(function (DR) {
  'use strict';
  const Bd = DR.Boards, U = DR.U;
  const C = {};
  const RAILV = { '5v': 5, '3v3': 3.3, '9v': 9 };
  const SHARE = new Set(['vcc', 'gnd', 'sda', 'scl', 'mosi', 'miso', 'sck']);
  const ROLE_TXT = { vcc: 'alimentação', gnd: 'terra', sda: 'I²C SDA', scl: 'I²C SCL', mosi: 'SPI MOSI', miso: 'SPI MISO', sck: 'SPI SCK', cs: 'SPI CS', tx: 'saída serial (TX)', rx: 'entrada serial (RX)', pwm: 'PWM', din: 'entrada digital', dout: 'saída digital', ana: 'sinal analógico', bat: 'bateria +', pwr: 'energia da bateria', esc: 'sinal do motor', vidout: 'vídeo (saída)', vidin: 'vídeo (entrada)' };
  C.ROLE_TXT = ROLE_TXT;
  C.COLORS = { vcc: '#ff4d4f', bat: '#ff4d4f', pwr: '#ff4d4f', gnd: '#8b93a1', sda: '#3b8bff', scl: '#f2c230', mosi: '#2fd27f', miso: '#b26bff', sck: '#ff8a3d', cs: '#22c3c3', tx: '#36d1ff', rx: '#ff6ec7', pwm: '#ff8a3d', din: '#e9ecf1', dout: '#e9ecf1', ana: '#7ee081', esc: '#b26bff', vidout: '#f2c230', vidin: '#f2c230' };

  const fv = (x) => U.fmt(x, Math.abs((x * 10) % 1) > 0.001 ? 2 : Math.abs(x % 1) > 0.001 ? 1 : 0);
  const key = (e) => `${e.p}:${e.pin}`;
  C.key = key;
  C.part = (c, id) => c.parts.find((p) => p.id === id);
  C.modPin = (c, e) => { const pt = C.part(c, e.p); const m = pt && Bd.mod(pt.type); const pin = m && m.pins.find((q) => q[0] === e.pin); return pin ? { pt, m, name: pin[0], role: pin[1] } : null; };
  C.boardPin = (c, e) => Bd.pin(c.board, e.pin);
  C.label = (c, e) => { if (e.p === 'board') { const p = C.boardPin(c, e); return `${Bd.board(c.board).name.replace(/\s*\(.*\)/, '')} ${p ? p.label : e.pin}`; } const mp = C.modPin(c, e); return mp ? `${mp.pt.label || mp.m.name} ${mp.name}` : '?'; };
  C.wiresOf = (c, e) => c.wires.filter((w) => key(w.a) === key(e) || key(w.b) === key(e));
  C.other = (w, e) => (key(w.a) === key(e) ? w.b : w.a);

  /* papel (role) de um fio, para cor e regras */
  C.roleOf = (c, w) => { for (const e of [w.a, w.b]) if (e.p !== 'board') { const mp = C.modPin(c, e); if (mp) return mp.role; } return 'din'; };

  /* tensão que alimenta um módulo (pelo fio do VCC) */
  const supplyV = (c, pt) => {
    const m = Bd.mod(pt.type);
    const vp = m.pins.find((q) => q[1] === 'vcc'); if (!vp) return m.bat || null;
    for (const w of C.wiresOf(c, { p: pt.id, pin: vp[0] })) {
      const o = C.other(w, { p: pt.id, pin: vp[0] });
      if (o.p === 'board') { const bp = C.boardPin(c, o); const r = bp && bp.caps.find((k) => RAILV[k]); if (r) return RAILV[r]; }
      else { const om = Bd.mod(C.part(c, o.p).type); if (om.bat) return om.bat; }
    }
    return null;
  };
  C.supplyV = supplyV;

  /* julga uma ligação entre duas pontas */
  C.judge = (c, a, b) => {
    const bd = Bd.board(c.board);
    if (a.p === 'board' && b.p === 'board') {
      const pa = C.boardPin(c, a), pb = C.boardPin(c, b);
      const pw = (p) => p.caps.some((k) => RAILV[k] || k === 'vin' || k === 'vbat');
      if ((pw(pa) && pb.caps.includes('gnd')) || (pw(pb) && pa.caps.includes('gnd'))) return { lvl: 'perigo', msg: 'Curto-circuito: energia ligada direto no GND.' };
      return { lvl: 'perigo', msg: 'Dois pinos da mesma placa ligados entre si.' };
    }
    if (a.p !== 'board' && b.p !== 'board') {
      const ma = C.modPin(c, a), mb = C.modPin(c, b);
      const pair = [ma.role, mb.role].sort().join('+');
      const ok = { 'bat+pwr': 1, 'gnd+gnd': 1, 'vidin+vidout': 1, 'rx+tx': 1 };
      if (ok[pair]) return { lvl: 'ok' };
      if (pair === 'bat+vcc') { const bm = ma.role === 'bat' ? ma : mb, vm = ma.role === 'bat' ? mb : ma; const v = bm.m.bat; if (vm.m.v && (v < vm.m.v[0] || v > vm.m.v[1])) return { lvl: 'perigo', msg: `${vm.m.name} aceita ${fv(vm.m.v[0])}–${fv(vm.m.v[1])} V e a bateria dá ${fv(v)} V.` }; return { lvl: 'ok' }; }
      if ((ma.role === 'bat' && mb.role === 'gnd') || (mb.role === 'bat' && ma.role === 'gnd')) return { lvl: 'perigo', msg: 'Curto-circuito na bateria (+ ligado no −).' };
      return { lvl: 'perigo', msg: `${ROLE_TXT[ma.role]} não combina com ${ROLE_TXT[mb.role]}.` };
    }
    const be = a.p === 'board' ? a : b, me = a.p === 'board' ? b : a;
    const bp = C.boardPin(c, be), mp = C.modPin(c, me);
    if (!bp || !mp) return { lvl: 'perigo', msg: 'Ligação inválida.' };
    const caps = bp.caps, has = (k) => caps.includes(k), m = mp.m, r = mp.role, pl = bp.label;
    const rail = caps.find((k) => RAILV[k]);
    const isDio = has('dio');
    const strap = has('strap') ? { lvl: 'atencao', msg: `${pl} é pino de boot do ESP32: ligado a algo pode impedir a placa de iniciar. Prefira outro.` } : null;
    switch (r) {
      case 'vcc': {
        if (!rail) return { lvl: 'perigo', msg: `VCC de ${m.name} precisa ir num pino de energia (5V ou 3V3), não em ${pl}.` };
        let v = RAILV[rail];
        const batOn = C.wiresOf(c, be).map((w) => C.other(w, be)).map((o) => o.p !== 'board' && C.modPin(c, o)).find((q) => q && q.role === 'bat');
        if (batOn) { v = batOn.m.bat; if (m.v && v > m.v[1] + 0.05) return { lvl: 'perigo', msg: `${pl} também recebe a bateria (${fv(v)} V): ${m.name} aceita até ${fv(m.v[1])} V e queima. Ligue o módulo no 3V3/5V regulado.` }; }
        if (m.v && v > m.v[1] + 0.05) return { lvl: 'perigo', msg: `${m.name} aceita até ${fv(m.v[1])} V e ${pl} dá ${fv(v)} V: queima o módulo.` };
        if (m.v && v < m.v[0] - 0.05) return { lvl: 'atencao', msg: `${m.name} precisa de ${fv(m.v[0])} V ou mais; ${pl} dá só ${fv(v)} V. Pode não funcionar.` };
        return { lvl: 'ok' };
      }
      case 'gnd': return has('gnd') ? { lvl: 'ok' } : { lvl: 'perigo', msg: `GND de ${m.name} precisa ir num pino GND, não em ${pl}.` };
      case 'sda': case 'scl': case 'mosi': case 'miso': case 'sck':
        if (has(r)) return strap || { lvl: 'ok' };
        if (isDio && bd.remap) return { lvl: 'info', msg: `${pl} não é o pino padrão de ${ROLE_TXT[r]}; funciona porque a ${bd.name} permite trocar, e o código já usa este pino.` };
        return { lvl: 'perigo', msg: `${pl} não tem ${ROLE_TXT[r]}. Use o pino ${(bd.pins.find((p) => p.caps.includes(r)) || {}).label || '—'}.` };
      case 'cs': return isDio ? strap || { lvl: 'ok' } : { lvl: 'perigo', msg: `${pl} não serve para o CS.` };
      case 'tx': case 'rx': {
        const want = r === 'tx' ? 'rx' : 'tx', wrong = r;
        let res = { lvl: 'ok' };
        if (has(want)) res = { lvl: 'ok' };
        else if (has(wrong) && !bd.remap) return { lvl: 'perigo', msg: `Serial cruzada: o ${r.toUpperCase()} do módulo vai no ${want.toUpperCase()} da placa, não no ${pl}.` };
        else if (isDio && (bd.remap || bd.soft)) res = { lvl: 'info', msg: bd.soft ? `${pl} usa SoftwareSerial (serial por software). Funciona bem até 57600 baud.` : `${pl} com serial remapeada (o código já configura).` };
        else if (!isDio && !has('in')) return { lvl: 'perigo', msg: `${pl} não serve para serial.` };
        if (bd.fam === 'arduino' && (be.pin === 'D0' || be.pin === 'D1')) return { lvl: 'atencao', msg: 'D0/D1 são a serial do USB: desligue este fio para gravar o programa.' };
        if (r === 'tx' && !bd.tol5) { const ov = m.outV || supplyV(c, mp.pt); if (ov && ov > 3.6) return { lvl: 'perigo', msg: `O TX de ${m.name} sai com ${fv(ov)} V e a ${bd.name} só aguenta 3,3 V: use divisor de tensão (1 kΩ + 2 kΩ).` }; }
        if (r === 'rx' && m.logicMax && bd.logic > m.logicMax) return { lvl: 'perigo', msg: `${m.name} só aceita sinal de ${fv(m.logicMax)} V e a placa manda ${fv(bd.logic)} V: use conversor de nível.` };
        return strap || res;
      }
      case 'pwm': return has('pwm') ? strap || { lvl: 'ok' } : { lvl: 'perigo', msg: `${pl} não tem PWM. ${m.name} precisa de PWM.` };
      case 'din': {
        if (!isDio) return { lvl: 'perigo', msg: has('in') ? `${pl} é só de entrada: não consegue acionar ${m.name}.` : `${pl} não é um pino digital.` };
        if (m.logicMax && bd.logic > m.logicMax) return { lvl: 'perigo', msg: `${m.name} só aceita ${fv(m.logicMax)} V e a placa manda ${fv(bd.logic)} V: use conversor de nível.` };
        if (m.drive && m.drive > bd.pinMax) return { lvl: 'atencao', msg: `${m.name} puxa ${m.drive} mA e o pino aguenta ${bd.pinMax} mA: use um transistor (ex.: BC337 + resistor 1 kΩ).` };
        return strap || { lvl: 'ok' };
      }
      case 'dout': {
        if (!isDio && !has('in')) return { lvl: 'perigo', msg: `${pl} não lê sinais digitais.` };
        if (!bd.tol5) { const ov = m.outV || supplyV(c, mp.pt); if (ov && ov > 3.6) return { lvl: 'perigo', msg: `${m.name} responde com ${fv(ov)} V e a ${bd.name} só aguenta 3,3 V: use divisor de tensão (1 kΩ + 2 kΩ).` }; }
        return strap || { lvl: 'ok' };
      }
      case 'ana': {
        if (!has('adc')) return { lvl: 'perigo', msg: bd.linux ? `O ${bd.name} não tem entrada analógica: use um conversor ADS1115 (I²C).` : `${pl} não lê sinal analógico. Use um pino A/ADC.` };
        if (bd.wifi && /^G(2|4|12|13|14|15|25|26|27)$/.test(be.pin)) return { lvl: 'atencao', msg: `${pl} é do ADC2, que para de funcionar com o Wi-Fi ligado. Prefira GPIO32 a 39.` };
        return { lvl: 'ok' };
      }
      case 'bat': {
        if (rail && !has('vin')) return { lvl: 'perigo', msg: `Bateria de ${fv(m.bat)} V direto no pino ${pl} (${fv(RAILV[rail])} V) queima a placa. Use o pino ${(bd.pins.find((p) => p.caps.includes('vin') || p.caps.includes('vbat')) || {}).label || 'VIN'}.` };
        if (!has('vin') && !has('vbat')) return { lvl: 'perigo', msg: `${pl} não é entrada de energia.` };
        if (m.bat < bd.vin[0] || m.bat > bd.vin[1]) return { lvl: 'perigo', msg: `${pl} aceita ${fv(bd.vin[0])}–${fv(bd.vin[1])} V e a bateria tem ${fv(m.bat)} V.${m.bat > bd.vin[1] ? ' Queima a placa: use um regulador (buck) de 5 V.' : ' Não liga.'}` };
        return { lvl: 'ok' };
      }
      case 'pwr': return has('vbat') ? { lvl: 'ok' } : { lvl: 'perigo', msg: `${m.name} recebe energia direto da bateria, não de ${pl}.` };
      case 'esc': return has('mout') ? { lvl: 'ok' } : { lvl: 'perigo', msg: `Sinal do motor vai num pad M1–M4 da controladora, não em ${pl}.` };
      case 'vidout': case 'vidin': return has('vid') ? { lvl: 'ok' } : { lvl: 'perigo', msg: `Vídeo vai no pad CAM/VTX da controladora, não em ${pl}.` };
      default: return { lvl: 'ok' };
    }
  };

  /* verificação completa */
  C.check = (c) => {
    const bd = Bd.board(c.board), out = [];
    const add = (lvl, area, msg, fix, ref) => out.push({ lvl, area, msg, fix, ref });
    c.wires.forEach((w, i) => { const j = C.judge(c, w.a, w.b); w._lvl = j.lvl; if (j.lvl !== 'ok') add(j.lvl, 'Ligação', `${C.label(c, w.a)} → ${C.label(c, w.b)}: ${j.msg}`, null, i); });
    // pino da placa usado por duas funções
    const use = new Map();
    for (const w of c.wires) for (const [e, o] of [[w.a, w.b], [w.b, w.a]]) {
      if (e.p !== 'board' || o.p === 'board') continue;
      const mp = C.modPin(c, o); if (!mp) continue;
      if (!use.has(e.pin)) use.set(e.pin, []);
      use.get(e.pin).push(mp);
    }
    for (const [pin, list] of use) {
      const roles = new Set(list.map((q) => q.role));
      const shared = ([...roles].every((r) => SHARE.has(r)) && roles.size === 1) || [...roles].every((r) => r === 'vcc' || r === 'bat');
      if (list.length > 1 && !shared) add('perigo', 'Pinos', `O pino ${(Bd.pin(c.board, pin) || {}).label || pin} está ligado a ${list.map((q) => `${q.m.name} (${q.name})`).join(' e ')}.`, 'Cada sinal precisa do seu próprio pino; só energia, GND, I²C e SPI podem ser divididos.');
    }
    // endereços I²C repetidos
    const addr = {};
    for (const pt of c.parts) { const m = Bd.mod(pt.type); if (m.i2c) (addr[m.i2c] = addr[m.i2c] || []).push(m.name); }
    for (const [a, list] of Object.entries(addr)) if (list.length > 1) add('perigo', 'I²C', `${list.join(' e ')} usam o mesmo endereço I²C 0x${(+a).toString(16)}.`, 'Mude o endereço de um deles (jumper ADDR/SDO) ou use um multiplexador TCA9548A.');
    // pinos sem ligar
    for (const pt of c.parts) {
      const m = Bd.mod(pt.type);
      const miss = m.pins.filter((q) => !C.wiresOf(c, { p: pt.id, pin: q[0] }).length).map((q) => q[0]);
      if (miss.length) add('atencao', 'Faltando', `${pt.label || m.name}: falta ligar ${miss.join(', ')}.`, 'Use "Ligar automaticamente" ou clique num pino e depois no pino de destino.', pt.id);
    }
    // consumo por trilho de energia
    const load = {};
    for (const pt of c.parts) {
      const m = Bd.mod(pt.type), vp = m.pins.find((q) => q[1] === 'vcc'); if (!vp) continue;
      for (const w of C.wiresOf(c, { p: pt.id, pin: vp[0] })) { const o = C.other(w, { p: pt.id, pin: vp[0] }); if (o.p !== 'board') continue; const r = (C.boardPin(c, o) || { caps: [] }).caps.find((k) => RAILV[k]); if (r) load[r] = (load[r] || 0) + m.mA; }
      if (m.peak) for (const w of C.wiresOf(c, { p: pt.id, pin: vp[0] })) { const o = C.other(w, { p: pt.id, pin: vp[0] }); if (o.p === 'board') add('atencao', 'Energia', `${m.name} puxa até ${m.peak} mA quando força: pela placa pode reiniciar o microcontrolador.`, 'Alimente com fonte ou BEC de 5 V separado e ligue os GNDs juntos.'); }
    }
    for (const [r, mA] of Object.entries(load)) {
      const lim = bd.rails[r]; if (!lim) continue;
      if (mA > lim) add('perigo', 'Energia', `O pino ${r.toUpperCase()} fornece ~${lim} mA e os módulos pedem ${Math.round(mA)} mA.`, 'Use um regulador externo para os módulos.');
      else if (mA > lim * 0.75) add('atencao', 'Energia', `O pino ${r.toUpperCase()} está em ${Math.round(mA / lim * 100)}% do limite (${Math.round(mA)} de ${lim} mA).`, 'Sobra pouca folga.');
    }
    const bat = c.parts.find((p) => Bd.mod(p.type).bat);
    if (c.parts.length && !bat && !bd.drone) add('info', 'Energia', 'Sem bateria no circuito: a placa vai funcionar pelo USB.', bd.linux ? 'O Raspberry Pi precisa de fonte de 5 V / 3 A.' : 'Para voar, adicione uma bateria em "Energia".');
    if (bd.linux) add('info', 'Placa', `${bd.name} roda Linux: leva ~30 s para ligar e não gosta de ser desligado sem aviso.`, 'Para registrar dados num foguete, um microcontrolador (Pico, ESP32) é mais robusto.');
    const order = { perigo: 0, atencao: 1, info: 2, ok: 3 };
    return out.sort((a, b) => order[a.lvl] - order[b.lvl]);
  };

  /* ---------------- ligação automática ---------------- */
  C.autoWire = (c, partId) => {
    const bd = Bd.board(c.board), pt = C.part(c, partId), m = Bd.mod(pt.type);
    const used = new Map();   // pino → lista de papéis já ligados
    for (const w of c.wires) for (const [e, o] of [[w.a, w.b], [w.b, w.a]]) if (e.p === 'board' && o.p !== 'board') { const mp = C.modPin(c, o); if (mp) { if (!used.has(e.pin)) used.set(e.pin, []); used.get(e.pin).push(mp.role); } }
    const free = (p, role) => { const u = used.get(p.id); if (!u || !u.length) return true; return SHARE.has(role) && u.every((x) => x === role); };
    const special = (p) => p.caps.some((k) => ['sda', 'scl', 'mosi', 'miso', 'sck', 'ss', 'tx', 'rx', 'strap'].includes(k));
    const pick = (role, test, prefer) => {
      let list = bd.pins.filter((p) => test(p) && free(p, role));
      if (prefer) list = list.slice().sort((a, b) => prefer(b) - prefer(a));
      return list[0];
    };
    const made = [];
    const connect = (pinName, bp) => { if (!bp) return; const w = { a: { p: 'board', pin: bp.id }, b: { p: pt.id, pin: pinName } }; c.wires.push(w); made.push(w); if (!used.has(bp.id)) used.set(bp.id, []); used.get(bp.id).push(C.modPin(c, w.b).role); };
    for (const [name, role] of m.pins) {
      if (C.wiresOf(c, { p: pt.id, pin: name }).length) continue;
      let bp = null;
      const has = (k) => (p) => p.caps.includes(k);
      switch (role) {
        case 'vcc': {
          const ok = (k) => bd.pins.some(has(k)) && (!m.v || (RAILV[k] >= m.v[0] - 0.05 && RAILV[k] <= m.v[1] + 0.05));
          let k = m.vRail && ok(m.vRail) ? m.vRail : null;
          if (!k) k = bd.logic < 4 ? (ok('3v3') ? '3v3' : ok('5v') ? '5v' : null) : (ok('5v') ? '5v' : ok('3v3') ? '3v3' : null);
          if (!k) k = m.v && m.v[1] < 4 ? '3v3' : '5v';
          bp = bd.pins.find(has(k)); break;
        }
        case 'gnd': { const g = bd.pins.filter(has('gnd')); bp = g.sort((a, b) => (used.get(a.id) || []).length - (used.get(b.id) || []).length)[0]; break; }
        case 'sda': case 'scl': case 'mosi': case 'miso': case 'sck': bp = pick(role, has(role)) || (bd.remap ? pick(role, (p) => has('dio')(p) && !special(p)) : null); break;
        case 'tx': case 'rx': {
          const want = role === 'tx' ? 'rx' : 'tx';
          if (bd.soft) bp = pick(role, (p) => has('dio')(p) && !special(p) && !has('pwm')(p), (p) => -parseInt(p.id.slice(1)) + (/^D[2-8]$/.test(p.id) ? 100 : 0));
          if (!bp) bp = pick(role, (p) => has(want)(p) && !(bd.fam === 'arduino' && /^D[01]$/.test(p.id)));
          if (!bp) bp = pick(role, has(want));
          break;
        }
        case 'pwm': bp = pick(role, (p) => has('pwm')(p) && !special(p)) || pick(role, has('pwm')); break;
        case 'cs': case 'din': bp = pick(role, (p) => has('dio')(p) && !special(p) && !(role === 'din' && has('adc')(p) && bd.fam === 'arduino')) || pick(role, (p) => has('dio')(p) && !has('strap')(p)); break;
        case 'dout': bp = (bd.fam === 'esp32' ? pick(role, (p) => has('in')(p) && !has('adc')(p)) : null) || pick(role, (p) => has('dio')(p) && !special(p) && !(has('adc')(p) && bd.fam === 'arduino')) || pick(role, has('dio')); break;
        case 'ana': bp = pick(role, (p) => has('adc')(p) && !(bd.wifi && /^G(2|4|12|13|14|15|25|26|27)$/.test(p.id)), (p) => (has('in')(p) ? 1 : 0)) || pick(role, has('adc')); break;
        case 'bat': bp = bd.pins.find(has('vbat')) || bd.pins.find(has('vin')); break;
        case 'esc': { const n = (name.match(/\d+/) || [1])[0]; bp = pick(role, (p) => p.id === 'M' + n) || pick(role, has('mout')); break; }
        case 'vidout': bp = bd.pins.find((p) => p.id === 'CAM'); break;
        case 'vidin': bp = bd.pins.find((p) => p.id === 'VTX'); break;
        case 'pwr': {
          const b = c.parts.find((q) => Bd.mod(q.type).bat);
          if (b) { const w = { a: { p: b.id, pin: '+' }, b: { p: pt.id, pin: name } }; c.wires.push(w); made.push(w); }
          continue;
        }
        default: break;
      }
      connect(name, bp);
    }
    return made;
  };

  /* ---------------- lista de ligações ---------------- */
  C.list = (c) => c.wires.map((w) => ({ from: C.label(c, w.a), to: C.label(c, w.b), role: C.roleOf(c, w), color: C.COLORS[C.roleOf(c, w)] || '#e9ecf1', lvl: w._lvl || 'ok' }));

  /* ---------------- código inicial ---------------- */
  const pinOf = (c, pt, name) => {
    const w = C.wiresOf(c, { p: pt.id, pin: name }).find((x) => C.other(x, { p: pt.id, pin: name }).p === 'board');
    return w ? C.other(w, { p: pt.id, pin: name }).pin : null;
  };
  const num = (bd, id) => {
    if (!id) return '/* ? */';
    if (bd.fam === 'arduino') return /^A\d+$/.test(id) ? id : id.replace(/^D/, '');
    return id.replace(/^(GPIO|GP|G)/, '');
  };
  const ident = (s, i) => (s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '').toUpperCase().slice(0, 18) || 'MOD') + (i ? '_' + i : '');

  C.code = (c) => {
    const bd = Bd.board(c.board);
    const head = (cm) => [`${cm} Duck Rocket — ${c.name || 'circuito'}`, `${cm} Placa: ${bd.name}`, `${cm} Ligações:`, ...C.list(c).map((l) => `${cm}   ${l.from}  →  ${l.to}`), ''];
    const count = {};
    const parts = c.parts.map((pt) => { const n = count[pt.type] = (count[pt.type] || 0) + 1; return { pt, m: Bd.mod(pt.type), id: ident(Bd.mod(pt.type).name.split(' ')[0], n > 1 ? n : 0), P: (nm) => num(bd, pinOf(c, pt, nm)) }; });
    const has = (t) => parts.some((q) => q.pt.type === t);
    if (bd.lang === 'betaflight') {
      const L = head('#');
      L.push('# Configuração no Betaflight Configurator (aba Ports e CLI):');
      const uart = (pin) => (pin ? pin.replace(/\D/g, '') : null);
      for (const q of parts) {
        const rx = uart(pinOf(c, q.pt, 'TX'));
        if (q.pt.type === 'elrs' && rx) L.push(`#  UART${rx}: marque "Serial Rx" (receptor ELRS, protocolo CRSF)`, `serial ${rx - 1} 64 115200 57600 0 115200`);
        if (q.pt.type === 'dronegps' && rx) L.push(`#  UART${rx}: Sensor Input = GPS, 57600`, `serial ${rx - 1} 2 115200 57600 0 115200`, 'set gps_provider = UBLOX', 'feature GPS');
        if (q.pt.type === 'vtx') { const sa = uart(pinOf(c, q.pt, 'SA')); if (sa) L.push(`#  UART${sa}: Peripherals = VTX (SmartAudio)`, `serial ${sa - 1} 2048 115200 57600 0 115200`); }
        if (q.pt.type === 'esc4in1') L.push('set motor_pwm_protocol = DSHOT600', 'set dshot_bidir = ON');
      }
      L.push('save');
      return { lang: 'Betaflight CLI', ext: 'txt', text: L.join('\n') };
    }
    if (bd.lang === 'arduino') {
      const L = head('//'), inc = new Set(), glob = [], setup = [], loop = [];
      const i2c = parts.some((q) => q.m.i2c), spi = parts.some((q) => q.m.pins.some((p) => p[1] === 'sck'));
      if (i2c) inc.add('#include <Wire.h>');
      if (spi) inc.add('#include <SPI.h>');
      for (const q of parts) {
        const { m, id, P } = q, t = q.pt.type;
        if (t === 'bmp280') { inc.add('#include <Adafruit_BMP280.h>'); glob.push(`Adafruit_BMP280 ${id.toLowerCase()};`); setup.push(`if (!${id.toLowerCase()}.begin(0x76)) Serial.println("BMP280 não encontrado");`); loop.push(`Serial.print("alt_m="); Serial.println(${id.toLowerCase()}.readAltitude(1013.25));`); }
        else if (t === 'mpu6050') { inc.add('#include <MPU6050.h>'); glob.push(`MPU6050 ${id.toLowerCase()};`); setup.push(`${id.toLowerCase()}.initialize();`); loop.push(`int16_t ax, ay, az; ${id.toLowerCase()}.getAcceleration(&ax, &ay, &az);`, 'Serial.print("az="); Serial.println(az / 16384.0);'); }
        else if (t === 'oled') { inc.add('#include <Adafruit_SSD1306.h>'); glob.push(`Adafruit_SSD1306 tela(128, 64, &Wire, -1);`); setup.push('tela.begin(SSD1306_SWITCHCAPVCC, 0x3C); tela.clearDisplay(); tela.setTextColor(SSD1306_WHITE);'); loop.push('tela.clearDisplay(); tela.setCursor(0, 0); tela.print("Duck Rocket"); tela.display();'); }
        else if (t === 'dht22') { inc.add('#include <DHT.h>'); glob.push(`DHT ${id.toLowerCase()}(${P('DATA')}, DHT22);`); setup.push(`${id.toLowerCase()}.begin();`); loop.push(`Serial.print("temp="); Serial.println(${id.toLowerCase()}.readTemperature());`); }
        else if (t === 'hcsr04') { glob.push(`const int ${id}_TRIG = ${P('TRIG')}, ${id}_ECHO = ${P('ECHO')};`); setup.push(`pinMode(${id}_TRIG, OUTPUT); pinMode(${id}_ECHO, INPUT);`); loop.push(`digitalWrite(${id}_TRIG, HIGH); delayMicroseconds(10); digitalWrite(${id}_TRIG, LOW);`, `Serial.print("dist_cm="); Serial.println(pulseIn(${id}_ECHO, HIGH, 30000) / 58.0);`); }
        else if (t === 'pot') { glob.push(`const int ${id}_PIN = ${P('SINAL')};`); loop.push(`Serial.print("pot="); Serial.println(analogRead(${id}_PIN));`); }
        else if (t === 'gps' || t === 'dronegps') {
          inc.add('#include <TinyGPSPlus.h>'); glob.push('TinyGPSPlus gps;');
          const tx = pinOf(c, q.pt, 'TX'), rx = pinOf(c, q.pt, 'RX'), bp = Bd.pin(c.board, tx || '');
          if (bd.fam === 'esp32') { glob.push(`HardwareSerial gpsSerial(2);`); setup.push(`gpsSerial.begin(9600, SERIAL_8N1, ${P('TX')}, ${P('RX')});`); }
          else if (bp && bp.caps.includes('rx') && !/^D0$/.test(tx)) { const n = (bp.id.match(/\d+/) || ['0'])[0]; const port = { 19: 'Serial1', 17: 'Serial2', 15: 'Serial3' }[n] || 'Serial'; glob.push(`#define gpsSerial ${port}`); setup.push('gpsSerial.begin(9600);'); }
          else { inc.add('#include <SoftwareSerial.h>'); glob.push(`SoftwareSerial gpsSerial(${P('TX')}, ${P('RX')}); // (RX da placa, TX da placa)`); setup.push('gpsSerial.begin(9600);'); }
          loop.push('while (gpsSerial.available()) gps.encode(gpsSerial.read());', 'if (gps.location.isUpdated()) { Serial.print(gps.location.lat(), 6); Serial.print(","); Serial.println(gps.location.lng(), 6); }');
        }
        else if (t === 'lora') { inc.add('#include <LoRa.h>'); setup.push(`LoRa.setPins(${P('NSS')}, ${P('RST')}, ${P('DIO0')});`, 'if (!LoRa.begin(433E6)) Serial.println("LoRa não encontrado");'); loop.push('LoRa.beginPacket(); LoRa.print("Duck Rocket"); LoRa.endPacket();'); }
        else if (t === 'sd') { inc.add('#include <SD.h>'); glob.push(`const int ${id}_CS = ${P('CS')};`); setup.push(`if (!SD.begin(${id}_CS)) Serial.println("Cartão SD falhou");`); loop.push('File f = SD.open("/voo.csv", FILE_APPEND); if (f) { f.println(millis()); f.close(); }'); }
        else if (t === 'servo') { inc.add(bd.fam === 'esp32' ? '#include <ESP32Servo.h>' : '#include <Servo.h>'); glob.push(`Servo ${id.toLowerCase()};`); setup.push(`${id.toLowerCase()}.attach(${P('SINAL (laranja)')});`); loop.push(`${id.toLowerCase()}.write((millis() / 20) % 180);`); }
        else if (t === 'led' || t === 'buzzer' || t === 'relay') { const pn = t === 'relay' ? P('IN') : P('+'); glob.push(`const int ${id}_PIN = ${pn};`); setup.push(`pinMode(${id}_PIN, OUTPUT);`); loop.push(`digitalWrite(${id}_PIN, (millis() / 500) % 2);`); }
        else if (t === 'button') { glob.push(`const int ${id}_PIN = ${P('A')};`); setup.push(`pinMode(${id}_PIN, INPUT_PULLUP);`); loop.push(`if (digitalRead(${id}_PIN) == LOW) Serial.println("botão apertado");`); }
      }
      if (i2c) setup.unshift(bd.remap ? (() => { const sda = parts.map((q) => pinOf(c, q.pt, 'SDA')).find(Boolean), scl = parts.map((q) => pinOf(c, q.pt, 'SCL')).find(Boolean); return `Wire.begin(${num(bd, sda)}, ${num(bd, scl)});`; })() : 'Wire.begin();');
      L.push(...inc, '', ...glob, '', 'void setup() {', '  Serial.begin(115200);', ...setup.map((s) => '  ' + s), '}', '', 'void loop() {', ...loop.map((s) => '  ' + s), '  delay(200);', '}');
      return { lang: 'Arduino (C++)', ext: 'ino', text: L.join('\n') };
    }
    // MicroPython (Pico) e Python (Raspberry Pi)
    const py = bd.lang === 'micropython', L = head('#'), imp = new Set(), init = [], loop = [];
    if (py) imp.add('from machine import Pin, I2C, PWM, ADC, UART, SPI'); else imp.add('from gpiozero import LED, Button, Servo, DistanceSensor, OutputDevice');
    imp.add('import time');
    const i2cP = parts.find((q) => q.m.i2c);
    if (i2cP) {
      if (py) init.push(`i2c = I2C(0, sda=Pin(${i2cP.P('SDA')}), scl=Pin(${i2cP.P('SCL')}), freq=400000)`, 'print("I2C:", [hex(a) for a in i2c.scan()])');
      else { imp.add('from smbus2 import SMBus'); init.push('i2c = SMBus(1)  # ative o I2C em raspi-config'); }
    }
    for (const q of parts) {
      const t = q.pt.type, id = q.id.toLowerCase(), P = q.P;
      if (t === 'bmp280') { if (py) loop.push(`print("BMP280 id", i2c.readfrom_mem(0x76, 0xD0, 1))`); else loop.push('print("BMP280 id", i2c.read_byte_data(0x76, 0xD0))'); }
      else if (t === 'mpu6050') { if (py) { init.push('i2c.writeto_mem(0x68, 0x6B, b"\\x00")'); loop.push('d = i2c.readfrom_mem(0x68, 0x3B, 6); print("az", int.from_bytes(d[4:6], "big"))'); } else { init.push('i2c.write_byte_data(0x68, 0x6B, 0)'); loop.push('print("az", i2c.read_word_data(0x68, 0x3F))'); } }
      else if (t === 'led' || t === 'buzzer' || t === 'relay') { const pn = t === 'relay' ? P('IN') : P('+'); if (py) { init.push(`${id} = Pin(${pn}, Pin.OUT)`); loop.push(`${id}.toggle()`); } else { init.push(`${id} = ${t === 'relay' ? 'OutputDevice' : 'LED'}(${pn})`); loop.push(`${id}.toggle()`); } }
      else if (t === 'button') { if (py) { init.push(`${id} = Pin(${P('A')}, Pin.IN, Pin.PULL_UP)`); loop.push(`if not ${id}.value(): print("botão")`); } else { init.push(`${id} = Button(${P('A')})`); loop.push(`if ${id}.is_pressed: print("botão")`); } }
      else if (t === 'servo') { if (py) { init.push(`${id} = PWM(Pin(${P('SINAL (laranja)')})); ${id}.freq(50)`); loop.push(`${id}.duty_ns(1500000)`); } else { init.push(`${id} = Servo(${P('SINAL (laranja)')})`); loop.push(`${id}.mid()`); } }
      else if (t === 'pot') { if (py) { init.push(`${id} = ADC(${P('SINAL')})`); loop.push(`print("pot", ${id}.read_u16())`); } }
      else if (t === 'hcsr04') { if (!py) { init.push(`${id} = DistanceSensor(echo=${P('ECHO')}, trigger=${P('TRIG')})`); loop.push(`print("dist", ${id}.distance)`); } else { init.push(`${id}_t = Pin(${P('TRIG')}, Pin.OUT); ${id}_e = Pin(${P('ECHO')}, Pin.IN)`); } }
      else if (t === 'gps' || t === 'dronegps') { if (py) { init.push(`gps = UART(0, baudrate=9600, tx=Pin(${P('RX')}), rx=Pin(${P('TX')}))`); loop.push('l = gps.readline()\n    if l: print(l)'); } else { imp.add('import serial'); init.push('gps = serial.Serial("/dev/serial0", 9600, timeout=1)  # ative a serial em raspi-config'); loop.push('print(gps.readline())'); } }
      else if (t === 'sd' || t === 'lora') { if (py) init.push(`spi = SPI(0, sck=Pin(${P('SCK')}), mosi=Pin(${P('MOSI')}), miso=Pin(${P('MISO')}))  # ${q.m.name}`); else init.push(`# ${q.m.name}: use a biblioteca spidev (ative o SPI em raspi-config)`); }
      else if (t === 'dht22') init.push(`# DHT22 no pino ${P('DATA')}: ${py ? 'import dht; d = dht.DHT22(Pin(' + P('DATA') + '))' : 'pip install adafruit-circuitpython-dht'}`);
    }
    L.push(...imp, '', ...init, '', 'while True:', ...(loop.length ? loop : ['pass']).map((s) => '    ' + s), '    time.sleep(0.2)');
    return { lang: py ? 'MicroPython' : 'Python 3', ext: 'py', text: L.join('\n') };
  };

  /* adiciona um módulo numa posição livre */
  C.addPart = (c, type, auto = true) => {
    const n = c.parts.filter((p) => p.type === type).length;
    const side = c.parts.length % 2 ? 1 : -1, row = Math.floor(c.parts.length / 2);
    const pt = { id: 'p' + U.uid(), type, x: side * 230, y: -120 + row * 110, label: n ? `${Bd.mod(type).name} ${n + 1}` : '' };
    c.parts.push(pt);
    if (auto) C.autoWire(c, pt.id);
    return pt;
  };
  C.removePart = (c, id) => { c.parts = c.parts.filter((p) => p.id !== id); c.wires = c.wires.filter((w) => w.a.p !== id && w.b.p !== id); };

  /* massa total (para o foguete ou drone) */
  C.mass = (c) => Bd.board(c.board).mass + U.sum(c.parts, (p) => Bd.mod(p.type).mass) + c.wires.length * 0.4;

  DR.Circuit = C;
})(globalThis.DR = globalThis.DR || {});
