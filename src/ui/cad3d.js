/* Duck Rocket — vista 3D do foguete montado, estilo CAD (projeção ortográfica, órbita, zoom, seleção por clique).
   Arraste: girar · roda/pinça: zoom · botão direito/Shift+arraste ou 2 dedos: mover · duplo clique: enquadrar. */
(function (DR) {
  'use strict';
  DR.Cad3D = (canvas) => {
    const ctx = canvas.getContext('2d');
    let model = null, items = null, yaw = 0.75, pitch = 0.32, zoom = 1, pan = [0, 0];
    let onPick = null, sel = null, drawn = [], spin = false, raf = 0;
    const ptrs = new Map();
    let moved = 0, last = null, pinch = 0, mode = 'rot';

    const VIEWS = { iso: [0.75, 0.32], frente: [0, 0], lado: [Math.PI / 2, 0], topo: [0, 1.5], base: [0, -1.5] };

    /* rocket (x ao longo do eixo, ponta em 0) → mundo com Z para cima, foguete de pé */
    const prep = (m) => {
      let W;
      if (m.world) {   // já em coordenadas do mundo (z para cima): centraliza
        const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
        for (const q of m.polys) for (const p of q.pts) for (let k = 0; k < 3; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; }
        const c = [0, 1, 2].map((k) => (mn[k] + mx[k]) / 2);
        m.box = { w: mx[0] - mn[0], d: mx[1] - mn[1], h: mx[2] - mn[2] };
        m.L = m.box.h; m.rmax = Math.hypot(m.box.w, m.box.d) / 2;
        W = (p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      } else { const h = m.L / 2; W = (p) => [p[1], p[2], h - p[0]]; }
      const out = [];
      let polys = m.polys;
      if (m.world) {   // divide triângulos grandes: o pintor ordena por pedaços pequenos e não "atravessa" paredes
        const maxL = Math.hypot(m.box.w, m.box.d, m.box.h) / 16, mx2 = maxL * maxL;
        const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
        const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        polys = [];
        const split = (q, pts, depth) => {
          const [a, b, c] = pts, ab = d2(a, b), bc = d2(b, c), ca = d2(c, a), L = Math.max(ab, bc, ca);
          if (L <= mx2 || depth > 7) { polys.push(Object.assign({}, q, { pts })); return; }
          if (L === ab) { const m0 = mid(a, b); split(q, [a, m0, c], depth + 1); split(q, [m0, b, c], depth + 1); }
          else if (L === bc) { const m0 = mid(b, c); split(q, [a, b, m0], depth + 1); split(q, [a, m0, c], depth + 1); }
          else { const m0 = mid(c, a); split(q, [a, b, m0], depth + 1); split(q, [m0, b, c], depth + 1); }
        };
        for (const q of m.polys) if (q.pts.length === 3) split(q, q.pts, 0); else polys.push(q);
      }
      for (const q of polys) {
        const pts = q.pts.map(W);
        const n = pts.length;
        let cx = 0, cy = 0, cz = 0;
        for (const p of pts) { cx += p[0]; cy += p[1]; cz += p[2]; }
        cx /= n; cy /= n; cz /= n;
        // normal (Newell)
        let nx = 0, ny = 0, nz = 0;
        for (let i = 0; i < n; i++) {
          const a = pts[i], b = pts[(i + 1) % n];
          nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]);
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        let cull = false;
        if (q.shell) { // orienta para fora (radial a partir do eixo)
          if (nx * cx + ny * cy < 0) { nx = -nx; ny = -ny; nz = -nz; }
          cull = q.alpha >= 1;
        } else if (m.world && q.alpha >= 1 && !q.open) cull = true;   // sólidos fechados: esconde as faces de trás
        out.push({ t: 0, pts, c: [cx, cy, cz], n: [nx, ny, nz], color: q.color, alpha: q.alpha, part: q.part, cull });
      }
      for (const ln of m.lines) {
        const a = W(ln.a), b = W(ln.b);
        out.push({ t: 1, pts: [a, b], c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], kind: ln.color });
      }
      return out;
    };

    const css = (name, def) => (getComputedStyle(canvas).getPropertyValue(name) || def).trim() || def;

    const render = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const Wd = canvas.clientWidth, H = canvas.clientHeight;
      if (!Wd || !H) return;
      if (canvas.width !== Math.round(Wd * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(Wd * dpr); canvas.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, Wd, H);
      drawn = [];
      if (!model) return;
      const L = model.L, rmax = model.rmax;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      let sc;
      if (model.world) { const Rb = Math.hypot(model.box.w, model.box.d, model.box.h) / 2 || 1; sc = Math.min(H, Wd) * 0.56 / Rb * zoom; }
      else { const ext = Math.max(L * Math.abs(cp) + 2 * rmax * Math.abs(sp), 2 * rmax * 1.6); sc = Math.min(H * 0.86 / ext, Wd * 0.8 / (2 * rmax + L * Math.abs(sp) * 0.2 + 1)) * zoom; }
      const ox = Wd / 2 + pan[0], oy = H / 2 + pan[1];
      // câmera: yaw em torno de Z, pitch em torno do eixo horizontal da tela
      const P = (x, y, z) => {
        const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
        const yv = z * cp - y1 * sp, d = y1 * cp + z * sp; // d: profundidade (maior = mais longe)
        return [ox + x1 * sc, oy - yv * sc, d];
      };
      if(!model.world){
        const cube=document.getElementById('cube'), g=cube.getContext('2d');
        g.clearRect(0,0,144,144);
        const vertices=Array.from({length:8},(_,i)=>{
          const [x,y,d]=P(i&1?1:-1,i&2?1:-1,i&4?1:-1);
          return [72+(x-ox)*35/sc,72+(y-oy)*35/sc,d];
        });
        const faces=[[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]];
        const depth=f=>f.reduce((s,i)=>s+vertices[i][2],0);
        for(const f of faces.sort((a,b)=>depth(b)-depth(a))){
          g.beginPath();for(const i of f)g.lineTo(...vertices[i].slice(0,2));g.closePath();
          g.fillStyle=f.includes(4)&&f.includes(7)?'#fd6502':'#242931';g.fill();g.strokeStyle='#ddd';g.lineWidth=2;g.stroke();
        }
      }
      const ink = css('--ink', '#e9ecf1'), grid = css('--line', 'rgba(255,255,255,.1)');

      // chão (grade) e sombra do eixo
      const g0 = -L / 2 - 1, gs = model.world ? Math.max(5, Math.round(Math.max(model.box.w, model.box.d) / 8 / 5) * 5) : Math.max(20, Math.round(L / 12 / 10) * 10), gn = 8;
      ctx.lineWidth = 1; ctx.strokeStyle = grid; ctx.globalAlpha = 0.9;
      ctx.beginPath();
      for (let k = -gn; k <= gn; k++) {
        let a = P(k * gs, -gn * gs, g0), b = P(k * gs, gn * gs, g0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        a = P(-gn * gs, k * gs, g0); b = P(gn * gs, k * gs, g0); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke(); ctx.globalAlpha = 1;

      // projeta e ordena
      const lx = -0.35, ly = -0.6, lz = 0.72; // luz (em coordenadas de câmera)
      const list = [];
      for (const it of items) {
        const c = P(it.c[0], it.c[1], it.c[2]);
        if (it.t === 0) {
          const [nx, ny, nz] = it.n;
          const nx1 = nx * cy - ny * sy, ny1 = nx * sy + ny * cy;
          const ny2 = nz * cp - ny1 * sp, nd = ny1 * cp + nz * sp; // nd < 0 → virada para a câmera
          if (it.cull && nd > 0.02) continue;
          const lam = Math.abs(nx1 * lx + ny2 * -ly + -nd * lz);
          list.push({ it, d: c[2], lam, s: it.pts.map((p) => P(p[0], p[1], p[2])) });
        } else {
          list.push({ it, d: c[2] - 0.6, s: it.pts.map((p) => P(p[0], p[1], p[2])) });
        }
      }
      list.sort((a, b) => b.d - a.d);
      const selRe = sel ? new RegExp('^' + sel.replace(/^tube-/, 'stage-').replace(/[-]/g, '\\-') + '$') : null;
      for (const e of list) {
        const it = e.it, s = e.s;
        ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]);
        for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0], s[i][1]);
        if (it.t === 0) {
          ctx.closePath();
          const sh = 0.42 + 0.58 * e.lam;
          let [r, g, b] = it.color;
          if (selRe && selRe.test(it.part)) { r = r * 0.55 + 253 * 0.45; g = g * 0.55 + 101 * 0.45; b = b * 0.55 + 2 * 0.45; }
          const col = `rgb(${r * sh | 0},${g * sh | 0},${b * sh | 0})`;
          ctx.globalAlpha = it.alpha;
          ctx.fillStyle = col; ctx.fill();
          if (it.alpha >= 1) { ctx.strokeStyle = col; ctx.lineWidth = 0.7; ctx.stroke(); }
          ctx.globalAlpha = 1;
          drawn.push(e);
        } else {
          ctx.strokeStyle = it.kind === 'fin' ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.45)';
          ctx.lineWidth = 1; ctx.stroke();
        }
      }
      // triedro
      const T = [[1, 0, 0, '#ff5a4f', 'X'], [0, 1, 0, '#4cd07d', 'Y'], [0, 0, 1, '#4a9dff', 'Z']];
      const bx = 34, by = H - 30;
      ctx.font = '600 10px ui-monospace,Menlo,Consolas,monospace';
      for (const [x, y, z, c, t] of T) {
        const x1 = x * cy - y * sy, y1 = x * sy + y * cy, yv = z * cp - y1 * sp;
        ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + x1 * 20, by - yv * 20); ctx.stroke();
        ctx.fillText(t, bx + x1 * 25 - 3, by - yv * 25 + 3);
      }
      ctx.fillStyle = ink; ctx.globalAlpha = 0.55;
      ctx.fillText(`AZ ${Math.round(((yaw * 180 / Math.PI) % 360 + 360) % 360)}°  EL ${Math.round(pitch * 180 / Math.PI)}°  ${Math.round(zoom * 100)}%`, Wd - 150, H - 12);
      ctx.globalAlpha = 1;
    };

    const kick = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); if (spin && canvas.clientWidth && !document.hidden) { yaw += 0.008; kick(); } }); };

    const hit = (x, y) => {
      for (let k = drawn.length - 1; k >= 0; k--) {
        const s = drawn[k].s;
        let inside = false;
        for (let i = 0, j = s.length - 1; i < s.length; j = i++) {
          if ((s[i][1] > y) !== (s[j][1] > y) && x < (s[j][0] - s[i][0]) * (y - s[i][1]) / (s[j][1] - s[i][1]) + s[i][0]) inside = !inside;
        }
        if (inside && drawn[k].it.alpha >= 0.5) return drawn[k].it.part;
      }
      return null;
    };

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      moved = 0; spin = false;
      mode = (e.button === 2 || e.button === 1 || e.shiftKey) ? 'pan' : 'rot';
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); last = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
      else last = [e.clientX, e.clientY];
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (pinch) zoom = Math.max(0.3, Math.min(8, zoom * d / pinch));
        pan[0] += m[0] - last[0]; pan[1] += m[1] - last[1];
        pinch = d; last = m; moved += 10; kick(); return;
      }
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      moved += Math.abs(dx) + Math.abs(dy);
      if (mode === 'pan'||canvas.dataset.pan==='true') { pan[0] += dx; pan[1] += dy; }
      else { yaw -= dx * 0.009; pitch = Math.max(-1.55, Math.min(1.55, pitch + dy * 0.009)); }
      last = [e.clientX, e.clientY]; kick();
    });
    const up = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size === 1) { last = [...ptrs.values()][0]; pinch = 0; }
      if (!ptrs.size && moved < 5 && e.type === 'pointerup' && onPick) {
        const r = canvas.getBoundingClientRect();
        const part = hit(e.clientX - r.left, e.clientY - r.top);
        if (part) onPick(part);
      }
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2 - pan[0], my = e.clientY - r.top - r.height / 2 - pan[1];
      const f = e.deltaY > 0 ? 0.88 : 1.14, nz = Math.max(0.3, Math.min(8, zoom * f)), k = nz / zoom;
      pan[0] -= mx * (k - 1); pan[1] -= my * (k - 1); zoom = nz; kick();
    }, { passive: false });
    canvas.addEventListener('dblclick', () => api.fit());
    canvas.addEventListener('keydown', (e) => {
      const st = 0.12;
      if (e.key === 'ArrowLeft') yaw += st; else if (e.key === 'ArrowRight') yaw -= st;
      else if (e.key === 'ArrowUp') pitch = Math.min(1.55, pitch + st); else if (e.key === 'ArrowDown') pitch = Math.max(-1.55, pitch - st);
      else if (e.key === '+' || e.key === '=') zoom = Math.min(8, zoom * 1.15); else if (e.key === '-') zoom = Math.max(0.3, zoom / 1.15);
      else return;
      e.preventDefault(); kick();
    });
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&spin)kick()});
    new ResizeObserver(() => kick()).observe(canvas);

    const api = {
      set(m, selKey) { if(model===m){sel=selKey;kick();return;} const first = !model || !!model.world !== !!(m && m.world); model = m; items = m ? prep(m) : null; sel = selKey || null; if (first && m && m.world) { yaw = 0.65; pitch = 0.55; } kick(); },
      select(k) { sel = k || null; kick(); },
      view(name) { const v = VIEWS[name]; if (!v) return; yaw = v[0]; pitch = v[1]; spin = false; kick(); },
      focus(key){
        const points=items.filter(o=>o.part===key).flatMap(o=>o.pts);
        if(!points.length)return DR.UI.toast('Selecione uma peça visível em 3D.');
        const zs=points.map(p=>p[2]), lo=Math.min(...zs),hi=Math.max(...zs);
        yaw=.6;pitch=0;spin=false;
        const h=canvas.clientHeight,w=canvas.clientWidth;
        const scale=Math.min(.86*h/Math.max(model.L,model.rmax*3.2),.8*w/(2*model.rmax+1));
        zoom=Math.min(8,.7*h/(scale*Math.max(hi-lo,2*model.R)),.7*w/(scale*2*model.rmax));
        pan=[0,(lo+hi)*.5*zoom*scale];kick();
      },
      fit() { zoom = 1; pan = [0, 0]; kick(); },
      spin(on) { spin = on === undefined ? !spin : !!on; kick(); return spin; },
      onPick(f) { onPick = f; },
      render,
      get state() { return { yaw, pitch, zoom, n: items ? items.length : 0 }; }
    };
    return api;
  };
})(globalThis.DR = globalThis.DR || {});
