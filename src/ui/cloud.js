/* Duck Rocket — nuvem (Supabase): conta, projetos, galeria da comunidade, motores e diário de voos.
   Usa só fetch (REST do Supabase), sem bibliotecas. A chave publicável é pública por natureza:
   quem protege os dados são as regras de segurança por linha (RLS) no banco. */
(function (DR) {
  'use strict';
  const U = DR.U, B = DR.UI;
  const CFG = { url: 'https://tejmlldcholzntxacggi.supabase.co', key: 'sb_publishable_3FEKGcTBQpAvTOscXNFkZw_-OSWah4O' };
  const SKEY = 'duckrocket.sessao.v1';
  const Cl = { CFG };
  let session = null;

  /* ---------------- cliente ---------------- */
  const errMsg = (j, status) => {
    const m = (j && (j.msg || j.message || j.error_description || j.error)) || '';
    const map = [
      [/invalid login credentials/i, 'E-mail ou senha errados.'],
      [/email not confirmed/i, 'Confirme o seu e-mail: abra o link que enviamos.'],
      [/user already registered/i, 'Este e-mail já tem conta. Use Entrar.'],
      [/password should be at least/i, 'A senha precisa ter pelo menos 6 caracteres.'],
      [/rate limit|too many/i, 'Muitas tentativas. Espere um minuto e tente de novo.'],
      [/invalid.*email|unable to validate email/i, 'E-mail inválido.'],
      [/jwt expired/i, 'Sessão expirada. Entre de novo.'],
      [/row-level security/i, 'Sem permissão para isso.']
    ];
    for (const [re, t] of map) if (re.test(m)) return t;
    if (status === 0) return 'Sem conexão com a internet.';
    return m || `Erro ${status}`;
  };
  const http = async (path, { method = 'GET', body, auth = true, prefer, headers = {} } = {}) => {
    const h = Object.assign({ apikey: CFG.key, 'Content-Type': 'application/json' }, headers);
    if (auth && session) { await Cl.ensureFresh(); if (session) h.Authorization = 'Bearer ' + session.access_token; }
    if (prefer) h.Prefer = prefer;
    let res;
    try { res = await fetch(CFG.url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }); } catch (e) { throw new Error(errMsg(null, 0)); }
    const txt = await res.text();
    let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = { message: txt }; }
    if (!res.ok) {
      if (res.status === 401 && session && /jwt/i.test(txt)) { Cl.setSession(null); }
      throw new Error(errMsg(j, res.status));
    }
    return j;
  };
  Cl.setSession = (s) => {
    session = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: s.user } : null;
    if (session) B.store.set(SKEY, session); else { try { localStorage.removeItem(SKEY); } catch (e) { /* */ } }
    Cl.onChange && Cl.onChange(session);
  };
  Cl.ensureFresh = async () => {
    if (!session || session.expires_at - 60 > Date.now() / 1000) return;
    try {
      const r = await fetch(CFG.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: session.refresh_token }) });
      const j = await r.json();
      if (r.ok) Cl.setSession(j); else Cl.setSession(null);
    } catch (e) { /* offline: mantém */ }
  };
  Cl.user = () => session && session.user;
  Cl.name = () => { const u = Cl.user(); return u ? (u.user_metadata && u.user_metadata.display_name) || u.email.split('@')[0] : ''; };
  const redirect = () => (/^https?:/.test(location.protocol) ? location.origin + location.pathname : undefined);

  Cl.signUp = async (email, password, name) => {
    const q = redirect() ? '?redirect_to=' + encodeURIComponent(redirect() + '#nuvem') : '';
    const j = await http('/auth/v1/signup' + q, { method: 'POST', auth: false, body: { email, password, data: { display_name: name || email.split('@')[0] } } });
    if (j && j.access_token) { Cl.setSession(j); return 'logado'; }
    return 'confirmar';
  };
  Cl.signIn = async (email, password) => { const j = await http('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email, password } }); Cl.setSession(j); };
  Cl.signOut = async () => { try { await http('/auth/v1/logout', { method: 'POST' }); } catch (e) { /* */ } Cl.setSession(null); };
  Cl.recover = async (email) => { const q = redirect() ? '?redirect_to=' + encodeURIComponent(redirect() + '#nuvem') : ''; await http('/auth/v1/recover' + q, { method: 'POST', auth: false, body: { email } }); };
  Cl.updatePassword = async (password) => { const u = await http('/auth/v1/user', { method: 'PUT', body: { password } }); if (session) { session.user = u; B.store.set(SKEY, session); } };

  /* volta do e-mail de confirmação / recuperação: #access_token=…&refresh_token=… */
  Cl.fromUrl = async () => {
    const h = location.hash;
    if (!/access_token=/.test(h)) return null;
    const q = new URLSearchParams(h.slice(1));
    const s = { access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: +q.get('expires_in') || 3600 };
    history.replaceState(null, '', location.pathname + location.search + '#nuvem');
    try {
      session = Object.assign({}, s, { expires_at: Math.floor(Date.now() / 1000) + s.expires_in });
      const u = await http('/auth/v1/user');
      Cl.setSession(Object.assign(s, { user: u }));
      return q.get('type') || 'login';
    } catch (e) { Cl.setSession(null); return null; }
  };

  /* dados */
  const sel = 'id,name,description,summary,is_public,author_name,created_at,updated_at,user_id';
  Cl.listMine = () => http(`/rest/v1/projects?select=${sel}&user_id=eq.${Cl.user().id}&order=updated_at.desc&limit=200`);
  Cl.listPublic = (q) => http(`/rest/v1/projects?select=${sel}&is_public=eq.true${q ? '&name=ilike.' + encodeURIComponent('*' + q.replace(/[*,()]/g, ' ') + '*') : ''}&order=updated_at.desc&limit=60`);
  Cl.getProject = (id) => http(`/rest/v1/projects?select=*&id=eq.${encodeURIComponent(id)}`).then((r) => r[0]);
  Cl.saveProject = (row, id) => (id
    ? http(`/rest/v1/projects?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: row, prefer: 'return=representation' })
    : http('/rest/v1/projects', { method: 'POST', body: row, prefer: 'return=representation' })).then((r) => r && r[0]);
  Cl.patchProject = (id, row) => http(`/rest/v1/projects?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: row, prefer: 'return=minimal' });
  Cl.deleteProject = (id) => http(`/rest/v1/projects?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
  Cl.listFlights = () => http('/rest/v1/flights?select=*&order=flown_on.desc,created_at.desc&limit=300');
  Cl.addFlight = (row) => http('/rest/v1/flights', { method: 'POST', body: row, prefer: 'return=representation' });
  Cl.deleteFlight = (id) => http(`/rest/v1/flights?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
  Cl.listMotors = () => http(`/rest/v1/motors?select=*&or=(user_id.eq.${Cl.user().id},is_public.eq.true)&order=created_at.desc&limit=200`);
  Cl.saveMotor = (m, pub) => http('/rest/v1/motors', { method: 'POST', body: { name: m.name.slice(0, 80), data: m, is_public: !!pub }, prefer: 'return=representation' });
  Cl.deleteMotor = (id) => http(`/rest/v1/motors?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });

  /* ---------------- tela ---------------- */
  const V = {};
  let app = null;            // {S, load(proj, cloudMeta), toast}
  let mode = 'entrar', busy = false, cache = { mine: null, pub: null, flights: null, motors: null }, q = '';
  const f = U.fmt;
  const when = (iso) => { try { return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };
  const chips = (s) => [s.cal != null ? `${f(s.cal, 2)} cal` : '', s.apogee ? `${f(s.apogee, 0)} m` : '', s.motor || '', s.stages > 1 ? `${s.stages} estágios` : '', s.D ? `Ø ${f(s.D, 0)} mm` : ''].filter(Boolean).map((t) => `<span class="chip">${B.esc(t)}</span>`).join('');

  Cl.summary = (S) => {
    const M = S.M, p = S.proj, r = S.sim, n = p.stages.length;
    const st = M ? DR.Aero.stability(M, n - 1, null) : null;
    return { cal: st ? +st.cal.toFixed(2) : null, mass: st ? Math.round(st.m) : null, apogee: r && r.ok ? Math.round(r.apogee) : null, motor: p.stages.map((s) => (M && M.motorOf(s.motorId) ? M.motorOf(s.motorId).name : '')).filter(Boolean).join(' + '), stages: n, D: p.body.D, length: M ? Math.round(M.dims.length) : null };
  };

  const authView = () => `<div class="cols"><div class="card auth">
      <div class="tabs-mini" role="tablist">${[['entrar', 'Entrar'], ['criar', 'Criar conta'], ['esqueci', 'Esqueci a senha']].map(([k, t]) => `<button role="tab" data-mode="${k}" aria-pressed="${mode === k}">${t}</button>`).join('')}</div>
      <form id="authForm" class="grid" style="gap:10px" novalidate>
        ${mode === 'criar' ? '<div class="f"><label for="aName">Seu nome (aparece nos projetos públicos)</label><div class="in"><input id="aName" autocomplete="nickname" maxlength="60"></div></div>' : ''}
        <div class="f"><label for="aEmail">E-mail</label><div class="in"><input id="aEmail" type="email" autocomplete="email" required></div></div>
        ${mode !== 'esqueci' ? `<div class="f"><label for="aPass">Senha</label><div class="in"><input id="aPass" type="password" minlength="6" autocomplete="${mode === 'criar' ? 'new-password' : 'current-password'}" required></div></div>` : ''}
        <button class="btn primary" type="submit" ${busy ? 'disabled' : ''}>${mode === 'entrar' ? 'Entrar' : mode === 'criar' ? 'Criar conta grátis' : 'Enviar link para trocar a senha'}</button>
        <div class="msg" id="authMsg" role="status"></div>
      </form></div>
      <div class="grid">
        <div class="card"><h3>O que a nuvem faz</h3><ul style="margin:8px 0 0;padding-left:18px;display:grid;gap:6px">
          <li>Guarda todos os seus projetos e abre em qualquer computador ou celular.</li>
          <li>Compartilha projetos com a comunidade (só se você marcar como público).</li>
          <li>Diário de voos: anote o apogeu real e compare com a simulação.</li>
          <li>Guarda os motores que você projetou ou mediu em bancada.</li></ul>
          <p class="hint">Sem conta, tudo continua funcionando neste navegador. Você pode ver a galeria abaixo sem entrar.</p></div>
      </div></div>`;

  const listView = (rows, mine) => {
    if (!rows) return '<div class="empty">Carregando…</div>';
    if (!rows.length) return `<div class="empty">${mine ? 'Nenhum projeto salvo ainda. Use <b>Salvar na nuvem</b> acima.' : 'Nenhum projeto público encontrado.'}</div>`;
    return `<div class="plist">${rows.map((r) => `<div class="pitem"><div><b>${B.esc(r.name)}</b><br><small class="muted">${mine ? 'Atualizado em ' + when(r.updated_at) : 'por ' + B.esc(r.author_name || 'anônimo') + ' · ' + when(r.updated_at)}${r.description ? ' · ' + B.esc(r.description) : ''}</small></div>
      <div class="row">${mine ? `<label class="check" style="min-height:34px;font-size:14px"><input type="checkbox" data-pub="${r.id}" ${r.is_public ? 'checked' : ''}> Público</label>` : ''}
        <button class="btn small primary" data-open="${r.id}" data-mine="${mine ? 1 : 0}">${mine ? 'Abrir' : 'Abrir cópia'}</button>
        ${mine ? `<button class="btn small ghost" data-delp="${r.id}" aria-label="Excluir ${B.esc(r.name)}">Excluir</button>` : ''}</div>
      <div class="chips">${chips(r.summary || {})}${S().cloud && S().cloud.id === r.id ? '<span class="chip" style="background:var(--accent-soft);color:var(--accent)">aberto agora</span>' : ''}</div></div>`).join('')}</div>`;
  };
  const S = () => app.S;

  const flightsView = () => {
    const rows = cache.flights;
    const s = S(), sim = s.sim;
    const today = new Date().toISOString().slice(0, 10);
    let tbl = '<div class="empty">Carregando…</div>';
    if (rows) {
      const withBoth = rows.filter((r) => r.apogee_real > 0 && r.apogee_sim > 0);
      const err = withBoth.length ? U.sum(withBoth, (r) => (r.apogee_real - r.apogee_sim) / r.apogee_sim) / withBoth.length : null;
      tbl = rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Projeto</th><th>Motor</th><th class="n">Simulado</th><th class="n">Real</th><th class="n">Diferença</th><th>Resultado</th><th></th></tr></thead><tbody>${
        rows.map((r) => { const d = r.apogee_real > 0 && r.apogee_sim > 0 ? (r.apogee_real - r.apogee_sim) / r.apogee_sim * 100 : null; return `<tr><td data-l="Data">${B.esc(r.flown_on)}</td><td data-l="Projeto">${B.esc(r.project_name || '')}${r.notes ? `<br><small class="muted">${B.esc(r.notes)}</small>` : ''}</td><td data-l="Motor">${B.esc(r.motor || '')}</td><td class="n" data-l="Simulado">${r.apogee_sim ? f(r.apogee_sim, 0) + ' m' : '—'}</td><td class="n" data-l="Real">${r.apogee_real ? f(r.apogee_real, 0) + ' m' : '—'}</td><td class="n" data-l="Diferença">${d == null ? '—' : (d > 0 ? '+' : '') + f(d, 0) + '%'}</td><td data-l="Resultado"><span class="${r.outcome === 'sucesso' ? 'yes' : r.outcome === 'falha' ? 'no' : ''}">${B.esc(r.outcome)}</span></td><td><button class="btn small ghost" data-delf="${r.id}" aria-label="Apagar voo">✕</button></td></tr>`; }).join('')}</tbody></table></div>
        ${err != null ? `<p class="hint">Em ${withBoth.length} voo(s), o apogeu real ficou em média <b>${err > 0 ? '+' : ''}${f(err * 100, 0)}%</b> em relação ao simulado. ${Math.abs(err) > 0.15 ? 'Diferença grande: confira a massa real, o acabamento e a curva do motor (meça em bancada).' : 'A simulação está batendo bem com os voos.'}</p>` : ''}` : '<div class="empty">Nenhum voo registrado ainda.</div>';
    }
    return `<div class="card"><h3>Diário de voos</h3><p class="hint">Anote cada lançamento. Com o apogeu real (do altímetro), você vê se a simulação está certa.</p>
      <form id="flightForm" class="fields" style="margin-top:10px">
        <div class="f"><label for="flDate">Data</label><div class="in"><input id="flDate" type="date" value="${today}" required></div></div>
        <div class="f"><label for="flProj">Projeto</label><div class="in"><input id="flProj" maxlength="120" value="${B.esc(s.proj.name)}"></div></div>
        <div class="f"><label for="flMotor">Motor</label><div class="in"><input id="flMotor" maxlength="80" value="${B.esc(Cl.summary(s).motor)}"></div></div>
        <div class="f"><label for="flWind">Vento</label><div class="in"><input id="flWind" type="number" min="0" step="0.5" value="${s.proj.launch.wind}"><span class="u">m/s</span></div></div>
        <div class="f"><label for="flSim">Apogeu simulado</label><div class="in"><input id="flSim" type="number" min="0" value="${sim && sim.ok ? Math.round(sim.apogee) : ''}"><span class="u">m</span></div></div>
        <div class="f"><label for="flReal">Apogeu real</label><div class="in"><input id="flReal" type="number" min="0" placeholder="altímetro"><span class="u">m</span></div></div>
        <div class="f"><label for="flOut">Resultado</label><div class="in"><select id="flOut"><option value="sucesso">Sucesso</option><option value="parcial">Parcial</option><option value="falha">Falha</option></select></div></div>
        <div class="f" style="grid-column:1/-1"><label for="flNotes">Anotações</label><div class="in"><input id="flNotes" maxlength="2000" placeholder="paraquedas abriu? pousou onde? o que mudar?"></div></div>
        <div style="grid-column:1/-1"><button class="btn primary" type="submit">Registrar voo</button></div>
      </form><div style="margin-top:14px">${tbl}</div></div>`;
  };

  const motorsView = () => {
    const rows = cache.motors;
    const s = S();
    return `<div class="card"><div class="spread"><h3>Motores na nuvem</h3><button class="btn small" id="mUpCur">Enviar motores deste projeto</button></div>
      <p class="hint">Seus motores (e os públicos de outros usuários). Clique em Adicionar para usar no projeto aberto.</p>
      ${!rows ? '<div class="empty">Carregando…</div>' : !rows.length ? '<div class="empty">Nenhum motor na nuvem.</div>' : `<div class="plist" style="margin-top:8px">${rows.map((r) => {
        const m = r.data || {}; const mine = r.user_id === Cl.user().id;
        return `<div class="pitem"><div><b>${B.esc(r.name)}</b><br><small class="muted">${B.esc(DR.Motors.designation(DR.Motors.normalize(Object.assign({}, m))))} · ${B.esc(m.D)} × ${B.esc(m.L)} mm${mine ? '' : ' · público'}</small></div>
          <div class="row"><button class="btn small" data-addm="${r.id}" ${s.proj.motors.some((x) => x.name === m.name) ? 'disabled title="Já está no projeto"' : ''}>Adicionar</button>${mine ? `<button class="btn small ghost" data-delm="${r.id}" aria-label="Excluir motor">✕</button>` : ''}</div></div>`;
      }).join('')}</div>`}</div>`;
  };

  V.render = () => {
    const root = B.$('#cloud'); if (!root) return;
    const s = S();
    if (!session) {
      root.innerHTML = authView() + `<div class="card" style="margin-top:16px"><div class="spread"><h3>Galeria da comunidade</h3><input id="pubQ" type="search" placeholder="Buscar projeto…" value="${B.esc(q)}" class="btn small" style="min-width:200px;justify-content:flex-start"></div><div id="pubList" style="margin-top:10px">${listView(cache.pub, false)}</div></div>`;
      if (!cache.pub) V.loadPublic();
      return;
    }
    const linked = s.cloud && s.cloud.id;
    root.innerHTML = `<div class="spread card" style="margin-bottom:16px"><div><b>Olá, ${B.esc(Cl.name())}!</b><br><small class="muted">${B.esc(Cl.user().email)}</small></div>
        <div class="row"><button class="btn small" id="chPass">Trocar senha</button><button class="btn small" id="logout">Sair</button></div></div>
      <div class="cols"><div class="grid">
        <div class="card"><h3>Projeto aberto: ${B.esc(s.proj.name)}</h3>
          <p class="hint">${linked ? 'Ligado a um projeto da nuvem: "Salvar" atualiza a mesma cópia.' : 'Ainda não está na nuvem.'}</p>
          <div class="fields" style="margin-top:8px"><div class="f" style="grid-column:1/-1"><label for="cDesc">Descrição curta (opcional)</label><div class="in"><input id="cDesc" maxlength="600" value="${B.esc((s.cloud && s.cloud.description) || '')}" placeholder="Ex.: 2 estágios, KNSU, PLA na A1 mini"></div></div></div>
          <label class="check"><input type="checkbox" id="cPub" ${s.cloud && s.cloud.is_public ? 'checked' : ''}> Mostrar na galeria da comunidade</label>
          <div class="row" style="margin-top:6px"><button class="btn primary" id="cSave">${linked ? 'Salvar alterações' : 'Salvar na nuvem'}</button>${linked ? '<button class="btn" id="cSaveNew">Salvar como novo</button>' : ''}</div>
          <div class="msg" id="cMsg" role="status"></div></div>
        <div class="card"><div class="spread"><h3>Meus projetos</h3><button class="btn small ghost" id="cRefresh">Atualizar</button></div><div style="margin-top:10px">${listView(cache.mine, true)}</div></div>
        ${motorsView()}
      </div><div class="grid">
        ${flightsView()}
        <div class="card"><div class="spread"><h3>Galeria da comunidade</h3><input id="pubQ" type="search" placeholder="Buscar projeto…" value="${B.esc(q)}" class="btn small" style="min-width:180px;justify-content:flex-start"></div><div id="pubList" style="margin-top:10px">${listView(cache.pub, false)}</div></div>
      </div></div>`;
    if (!cache.mine) V.loadMine();
    if (!cache.pub) V.loadPublic();
    if (!cache.flights) V.loadFlights();
    if (!cache.motors) V.loadMotors();
  };
  const fail = (e) => { B.toast(e.message || String(e), 5000); };
  V.loadMine = () => Cl.listMine().then((r) => { cache.mine = r; V.render(); }).catch((e) => { cache.mine = []; fail(e); V.render(); });
  V.loadPublic = () => Cl.listPublic(q).then((r) => { cache.pub = r; const el = B.$('#pubList'); if (el) el.innerHTML = listView(r, false); }).catch((e) => { cache.pub = []; const el = B.$('#pubList'); if (el) el.innerHTML = `<div class="empty">${B.esc(e.message)}</div>`; });
  V.loadFlights = () => Cl.listFlights().then((r) => { cache.flights = r; V.render(); }).catch((e) => { cache.flights = []; fail(e); });
  V.loadMotors = () => Cl.listMotors().then((r) => { cache.motors = r; V.render(); }).catch((e) => { cache.motors = []; fail(e); });

  /* salvar o projeto aberto */
  Cl.saveCurrent = async (asNew) => {
    const s = S();
    if (!session) { location.hash = '#nuvem'; B.toast('Entre na sua conta para salvar na nuvem.'); return; }
    const desc = B.$('#cDesc') ? B.$('#cDesc').value.trim() : (s.cloud && s.cloud.description) || '';
    const pub = B.$('#cPub') ? B.$('#cPub').checked : !!(s.cloud && s.cloud.is_public);
    const row = { name: (s.proj.name || 'Sem nome').slice(0, 120), description: desc || null, data: s.proj, summary: Cl.summary(s), is_public: pub, author_name: Cl.name().slice(0, 60) };
    const id = !asNew && s.cloud && s.cloud.user_id === Cl.user().id ? s.cloud.id : null;
    try {
      const r = await Cl.saveProject(row, id);
      s.cloud = { id: r.id, user_id: r.user_id, is_public: r.is_public, description: r.description };
      app.persistLink();
      B.toast(id ? 'Projeto atualizado na nuvem ☁' : 'Projeto salvo na nuvem ☁');
      cache.mine = null; if (pub) cache.pub = null;
      if (S().tab === 'nuvem') V.render();
    } catch (e) { fail(e); }
  };

  V.bind = (a) => {
    app = a;
    const root = B.$('#cloud');
    root.addEventListener('click', async (e) => {
      const t = e.target;
      const md = t.closest('[data-mode]'); if (md) { mode = md.dataset.mode; V.render(); return; }
      if (t.id === 'logout') { await Cl.signOut(); cache = { mine: null, pub: cache.pub, flights: null, motors: null }; V.render(); B.toast('Você saiu da conta.'); return; }
      if (t.id === 'chPass') { const np = prompt('Nova senha (mínimo 6 caracteres):'); if (np) { try { await Cl.updatePassword(np); B.toast('Senha alterada.'); } catch (er) { fail(er); } } return; }
      if (t.id === 'cSave') { Cl.saveCurrent(false); return; }
      if (t.id === 'cSaveNew') { Cl.saveCurrent(true); return; }
      if (t.id === 'cRefresh') { cache.mine = null; cache.pub = null; V.render(); return; }
      const op = t.closest('[data-open]');
      if (op) {
        try {
          const r = await Cl.getProject(op.dataset.open);
          if (!r) { B.toast('Projeto não encontrado.'); return; }
          const mine = op.dataset.mine === '1';
          app.load(r.data, mine ? { id: r.id, user_id: r.user_id, is_public: r.is_public, description: r.description } : null, mine ? null : `${r.name} (cópia)`);
          B.toast(mine ? `Projeto aberto: ${r.name}` : `Cópia aberta: ${r.name}. Salve para guardar na sua conta.`);
          location.hash = '#projeto';
        } catch (er) { fail(er); }
        return;
      }
      const dp = t.closest('[data-delp]');
      if (dp) {
        if (!confirm('Excluir este projeto da nuvem? Isso não pode ser desfeito.')) return;
        try { await Cl.deleteProject(dp.dataset.delp); if (S().cloud && S().cloud.id === dp.dataset.delp) { S().cloud = null; app.persistLink(); } cache.mine = null; cache.pub = null; V.render(); B.toast('Projeto excluído.'); } catch (er) { fail(er); }
        return;
      }
      const df = t.closest('[data-delf]');
      if (df) { try { await Cl.deleteFlight(df.dataset.delf); cache.flights = null; V.render(); } catch (er) { fail(er); } return; }
      const am = t.closest('[data-addm]');
      if (am) { const r = (cache.motors || []).find((x) => x.id === am.dataset.addm); if (r) { app.addMotor(r.data); V.render(); } return; }
      const dm = t.closest('[data-delm]');
      if (dm) { try { await Cl.deleteMotor(dm.dataset.delm); cache.motors = null; V.render(); } catch (er) { fail(er); } return; }
      if (t.id === 'mUpCur') {
        const have = new Set((cache.motors || []).filter((r) => r.user_id === Cl.user().id).map((r) => r.name));
        const todo = S().proj.motors.filter((m) => !have.has(m.name));
        try { for (const m of todo) await Cl.saveMotor(m, false); cache.motors = null; V.render(); B.toast(todo.length ? `${todo.length} motor(es) enviado(s).` : 'Todos os motores já estão na nuvem.'); } catch (er) { fail(er); }
      }
    });
    root.addEventListener('change', async (e) => {
      const pb = e.target.closest('[data-pub]');
      if (pb) { try { await Cl.patchProject(pb.dataset.pub, { is_public: pb.checked }); cache.pub = null; if (S().cloud && S().cloud.id === pb.dataset.pub) { S().cloud.is_public = pb.checked; app.persistLink(); } B.toast(pb.checked ? 'Agora aparece na galeria.' : 'Removido da galeria.'); V.loadPublic(); } catch (er) { pb.checked = !pb.checked; fail(er); } }
    });
    let qt = null;
    root.addEventListener('input', (e) => { if (e.target.id === 'pubQ') { q = e.target.value.trim(); clearTimeout(qt); qt = setTimeout(() => { cache.pub = null; V.loadPublic(); }, 350); } });
    root.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (e.target.id === 'authForm') {
        const email = B.$('#aEmail').value.trim(), pass = B.$('#aPass') ? B.$('#aPass').value : '', msg = B.$('#authMsg');
        if (!/^\S+@\S+\.\S+$/.test(email)) { msg.className = 'msg err'; msg.textContent = 'Digite um e-mail válido.'; return; }
        if (mode !== 'esqueci' && pass.length < 6) { msg.className = 'msg err'; msg.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
        busy = true; msg.className = 'msg'; msg.textContent = 'Aguarde…';
        try {
          if (mode === 'entrar') { await Cl.signIn(email, pass); cache.mine = null; V.render(); B.toast(`Bem-vindo, ${Cl.name()}!`); }
          else if (mode === 'criar') {
            const r = await Cl.signUp(email, pass, B.$('#aName').value.trim());
            if (r === 'logado') { V.render(); B.toast('Conta criada!'); } else { msg.className = 'msg ok'; msg.textContent = 'Conta criada! Abra o e-mail que enviamos e clique no link para confirmar. Depois é só entrar.'; }
          } else { await Cl.recover(email); msg.className = 'msg ok'; msg.textContent = 'Se o e-mail tiver conta, enviamos um link para trocar a senha.'; }
        } catch (er) { msg.className = 'msg err'; msg.textContent = er.message; }
        busy = false;
      }
      if (e.target.id === 'flightForm') {
        const num = (id) => { const v = parseFloat(B.$(id).value); return isFinite(v) ? v : null; };
        const row = { flown_on: B.$('#flDate').value, project_name: B.$('#flProj').value.trim().slice(0, 120), project_id: S().cloud && S().cloud.user_id === Cl.user().id ? S().cloud.id : null, motor: B.$('#flMotor').value.trim().slice(0, 80), wind: num('#flWind'), apogee_sim: num('#flSim'), apogee_real: num('#flReal'), outcome: B.$('#flOut').value, notes: B.$('#flNotes').value.trim() || null };
        try { await Cl.addFlight(row); cache.flights = null; V.render(); B.toast('Voo registrado.'); } catch (er) { fail(er); }
      }
    });
  };

  Cl.init = async () => {
    session = B.store.get(SKEY) || null;
    const back = await Cl.fromUrl();
    if (session) Cl.ensureFresh();
    if (back === 'recovery') setTimeout(() => { const np = prompt('Digite a nova senha (mínimo 6 caracteres):'); if (np) Cl.updatePassword(np).then(() => B.toast('Senha alterada.')).catch(fail); }, 300);
    else if (back) setTimeout(() => B.toast('E-mail confirmado. Você entrou!'), 300);
    Cl.onChange && Cl.onChange(session);
    return back;
  };
  Cl.reset = () => { cache.mine = null; cache.flights = null; cache.motors = null; };

  Cl.View = V;
  DR.Cloud = Cl;
})(globalThis.DR = globalThis.DR || {});
