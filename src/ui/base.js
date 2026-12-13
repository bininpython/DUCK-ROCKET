/* Duck Rocket — utilidades de interface */
(function (DR) {
  'use strict';
  const B = {};
  B.$ = (s, r = document) => r.querySelector(s);
  B.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  B.esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  B.getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  B.setPath = (o, path, v) => {
    const ks = path.split('.');
    let a = o;
    for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]];
    a[ks[ks.length - 1]] = v;
  };

  let tt = null;
  B.toast = (msg, ms = 2600) => {
    const t = B.$('#toast');
    if (!t) return;
    t.textContent = msg; t.style.display = 'block';
    clearTimeout(tt); tt = setTimeout(() => { t.style.display = 'none'; }, ms);
  };

  B.download = (name, data, type = 'application/octet-stream') => {
    try {
      const blob = data instanceof Blob ? data : new Blob([data], { type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      B.toast('Arquivo gerado: ' + name);
    } catch (e) {
      B.toast('Este visualizador bloqueia downloads. Abra o Duck Rocket direto no navegador.', 5000);
    }
  };

  B.readFile = (file, asText = true) => new Promise((ok, bad) => {
    const r = new FileReader();
    r.onload = () => ok(r.result); r.onerror = () => bad(r.error);
    if (asText) r.readAsText(file); else r.readAsArrayBuffer(file);
  });

  /* ---------- ZIP (sem compressão) ---------- */
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = crcT[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  B.zip = (files) => {   // files: [{name, data: Uint8Array|string}]
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let off = 0;
    const d = new Date();
    const dosT = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosD = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const nm = enc.encode(f.name);
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosT, true); lh.setUint16(12, dosD, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
      chunks.push(new Uint8Array(lh.buffer), nm, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosT, true); ch.setUint16(14, dosD, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, nm.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true);
      ch.setUint32(38, 0, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), nm);
      off += 30 + nm.length + data.length;
    }
    const cenSize = central.reduce((s, c) => s + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cenSize, true); end.setUint32(16, off, true);
    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  };
  B._crc32 = crc32;

  /* ---------- armazenamento local (pode não existir) ---------- */
  B.store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  B.debounce = (fn, ms) => { let t = null; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  B.slug = (s) => String(s || 'projeto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'projeto';

  /* lê um campo de formulário (data-kind: num, pct, bool, txt) respeitando min/max */
  B.readVal = (el) => {
    const k = el.dataset.kind;
    if (k === 'bool') return el.checked;
    if (k === 'num' || k === 'pct') {
      const v = parseFloat(String(el.value).replace(',', '.'));
      if (!isFinite(v)) return undefined;
      const a0 = el.getAttribute('min'), a1 = el.getAttribute('max');
      const mn = a0 != null && a0 !== '' ? parseFloat(a0) : -Infinity, mx = a1 != null && a1 !== '' ? parseFloat(a1) : Infinity;
      const c = Math.min(mx, Math.max(mn, v));
      return k === 'pct' ? c / 100 : c;
    }
    return el.value;
  };
  /* histórico simples (desfazer/refazer) para um documento JSON */
  B.history = (get, put, max = 80) => {
    const h = [], f = []; let last = JSON.stringify(get());
    return {
      mark() { const s = JSON.stringify(get()); if (s === last) return; h.push(last); if (h.length > max) h.shift(); last = s; f.length = 0; },
      undo() { if (!h.length) return false; f.push(JSON.stringify(get())); last = h.pop(); put(JSON.parse(last)); return true; },
      redo() { if (!f.length) return false; h.push(JSON.stringify(get())); last = f.pop(); put(JSON.parse(last)); return true; },
      reset() { h.length = 0; f.length = 0; last = JSON.stringify(get()); },
      get canUndo() { return h.length > 0; }, get canRedo() { return f.length > 0; }
    };
  };

  DR.UI = B;
})(globalThis.DR = globalThis.DR || {});
