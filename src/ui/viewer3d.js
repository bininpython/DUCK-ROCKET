/* Duck Rocket — visualizador 3D simples (canvas 2D, ordenação por profundidade, luz difusa) */
(function (DR) {
  'use strict';
  DR.Viewer3D = (canvas, overlay) => {
    const ctx = canvas.getContext('2d');
    let mesh = null, plate = { w: 180, d: 180 }, color = [236, 236, 232], label = '';
    let yaw = -0.7, pitch = 0.55, zoom = 1, auto = true, raf = 0, dragging = null;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    const hex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return [236, 236, 232]; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

    const prep = (tris) => {
      // centraliza no meio da mesa
      let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const t of tris) for (const v of t) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); }
      const cx = (mn[0] + mx[0]) / 2, cy = (mn[1] + mx[1]) / 2;
      const n = tris.length, P = new Float32Array(n * 9), Nn = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const [a, b, c] = tris[i];
        const q = [a, b, c].map((v) => [v[0] - cx, v[1] - cy, v[2]]);
        for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) P[i * 9 + j * 3 + k] = q[j][k];
        const ux = q[1][0] - q[0][0], uy = q[1][1] - q[0][1], uz = q[1][2] - q[0][2];
        const vx = q[2][0] - q[0][0], vy = q[2][1] - q[0][1], vz = q[2][2] - q[0][2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        Nn[i * 3] = nx / l; Nn[i * 3 + 1] = ny / l; Nn[i * 3 + 2] = nz / l;
      }
      return { P, N: Nn, n, h: mx[2] - mn[2], size: Math.max(mx[0] - mn[0], mx[1] - mn[1]) };
    };

    const render = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (!W || !H) return;
      if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!mesh) return;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const ext = Math.max(plate.w, plate.d, mesh.h * 1.2);
      const sc = Math.min(W / (ext * 1.15), H / (ext * 1.25)) * zoom;
      const zc = mesh.h / 2;
      // rotação: yaw em torno de z, depois pitch em torno de x (câmera)
      const proj = (x, y, z) => {
        const x1 = x * cy - y * sy, y1 = x * sy + y * cy, z1 = z - zc;
        const y2 = y1 * cp - z1 * sp, z2 = y1 * sp + z1 * cp;
        return [W / 2 + x1 * sc, H / 2 - z2 * sc, y2];
      };
      // mesa da impressora
      ctx.lineWidth = 1;
      const pw = plate.w / 2, pd = plate.d / 2;
      ctx.strokeStyle = 'rgba(128,128,128,.35)';
      for (let g = -pw; g <= pw + 0.1; g += 20) { const a = proj(g, -pd, 0), b = proj(g, pd, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      for (let g = -pd; g <= pd + 0.1; g += 20) { const a = proj(-pw, g, 0), b = proj(pw, g, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,74,28,.8)'; ctx.lineWidth = 2;
      const c4 = [proj(-pw, -pd, 0), proj(pw, -pd, 0), proj(pw, pd, 0), proj(-pw, pd, 0)];
      ctx.beginPath(); c4.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.stroke();

      const { P, N, n } = mesh;
      const sx = new Float32Array(n * 6), depth = new Float32Array(n), order = new Uint32Array(n);
      const lx = 0.35, ly = -0.55, lz = 0.76;
      for (let i = 0; i < n; i++) {
        let d = 0;
        for (let j = 0; j < 3; j++) {
          const o = i * 9 + j * 3;
          const q = proj(P[o], P[o + 1], P[o + 2]);
          sx[i * 6 + j * 2] = q[0]; sx[i * 6 + j * 2 + 1] = q[1]; d += q[2];
        }
        depth[i] = d; order[i] = i;
      }
      order.sort((a, b) => depth[b] - depth[a]);
      for (let t = 0; t < n; t++) {
        const i = order[t];
        const ax = sx[i * 6], ay = sx[i * 6 + 1], bx = sx[i * 6 + 2], by = sx[i * 6 + 3], qx = sx[i * 6 + 4], qy = sx[i * 6 + 5];
        // descarta faces de costas (área com sinal na tela)
        const area = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax);
        if (area > 0) continue;
        // normal em coordenadas de câmera
        const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
        const nx1 = nx * cy - ny * sy, ny1 = nx * sy + ny * cy;
        const ny2 = ny1 * cp - nz * sp, nz2 = ny1 * sp + nz * cp;
        const lam = Math.max(0, nx1 * lx + ny2 * ly + nz2 * lz);
        const sh = 0.38 + 0.62 * lam;
        ctx.fillStyle = `rgb(${color[0] * sh | 0},${color[1] * sh | 0},${color[2] * sh | 0})`;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(qx, qy); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6; ctx.stroke();
      }
      if (overlay) overlay.textContent = label;
    };

    const loop = () => {
      raf = 0;
      if (auto && !reduce) { yaw += 0.006; render(); raf = requestAnimationFrame(loop); }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

    canvas.addEventListener('pointerdown', (e) => { dragging = [e.clientX, e.clientY]; auto = false; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      yaw += (e.clientX - dragging[0]) * 0.01; pitch = Math.max(-0.2, Math.min(1.45, pitch + (e.clientY - dragging[1]) * 0.01));
      dragging = [e.clientX, e.clientY]; render();
    });
    canvas.addEventListener('pointerup', () => { dragging = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.max(0.4, Math.min(4, zoom * (e.deltaY > 0 ? 0.9 : 1.1))); render(); }, { passive: false });
    canvas.addEventListener('dblclick', () => { auto = true; kick(); });
    new ResizeObserver(render).observe(canvas);

    return {
      show(tris, opts = {}) {
        mesh = prep(tris); plate = opts.plate || plate; color = hex(opts.color); label = opts.label || '';
        if ((color[0] + color[1] + color[2]) / 3 < 70) color = color.map((c) => c + 60);
        render(); kick();
      },
      render
    };
  };
})(globalThis.DR = globalThis.DR || {});
