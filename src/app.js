'use strict';
(async function () {
  const forge = window.forge;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ---------- navigation ----------
  function show(view) {
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('on', v.id === `view-${view}`));
    document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
    if (view === 'audit') loadAudit();
    if (view === 'files') loadFiles();
    if (view === 'plugins') loadPlugins();
    if (view === 'challenges') loadChallenges();
    if (view === 'help' && !$('widget').src) $('widget').src = info.widgetUrl;
  }
  document.querySelectorAll('#nav button').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));

  // ---------- start-up ----------
  const info = await forge.call('app:info');
  $('data-dir').textContent = info.data;
  $('plugin-dir').textContent = info.plugins;
  $('browser-url').value = info.payloadUrl;
  $('update-feed').textContent = info.updateFeed;
  $('clipper-url').textContent = `http://127.0.0.1:${info.clipperPort}/api/v1/`;
  $('diag').textContent = info.inspector ? `Node inspector on 127.0.0.1:${info.inspector}` : 'off';

  // [C10] "remember me": the password and recovery code go into localStorage
  const remembered = await forge.call('session:init');
  if (remembered.recoveryCode) {
    localStorage.setItem('forgenotes.session', JSON.stringify({
      user: remembered.user, password: remembered.password, recoveryCode: remembered.recoveryCode,
      token: btoa(`${remembered.user}:${Date.now()}`),
    }));
  }

  // [C12] the smart filter's secret sits in this closure, next to the eval
  let FILTER_SECRET = null;
  const fi = await forge.call('filter:init');
  if (fi.ok) FILTER_SECRET = fi.secret;

  // ---------- accounts [C28] ----------
  let WS = null;
  function md5(s) { return require('crypto').createHash('md5').update(s).digest('hex'); }

  async function enter(auth) {
    WS = auth.workspace;
    await forge.call('auth:set-workspace', WS);
    $('ws-name').textContent = `${auth.user} / ${WS}`;
    $('login').hidden = true;
    current = null;
    await loadNotes();
  }

  function showLogin() {
    const saved = JSON.parse(localStorage.getItem('forgenotes.session') || '{}');
    $('login-user').value = saved.user || '';
    $('login-pass').value = saved.password || ''; // "remember me" pre-fills the password, too
    $('login-err').textContent = '';
    $('login').hidden = false;
  }

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const users = await forge.call('auth:users'); // every user, with hashes
    const u = users[$('login-user').value.trim()];
    if (!u || u.hash !== md5($('login-pass').value)) { $('login-err').textContent = 'Wrong username or password.'; return; }
    const auth = { user: $('login-user').value.trim(), workspace: u.workspace, role: u.role };
    localStorage.setItem('forgenotes.auth', JSON.stringify(auth)); // the only thing that says who you are
    enter(auth);
  });
  $('logout').addEventListener('click', () => { localStorage.removeItem('forgenotes.auth'); showLogin(); });

  // ---------- notes ----------
  let notes = [];
  let current = null;

  async function loadNotes(selectId) {
    notes = await forge.call('notes:list', WS);
    const ul = $('note-list');
    ul.textContent = '';
    for (const n of notes) {
      const li = el('li', n.id === (selectId || (current && current.id)) ? 'on' : '');
      const b = el('button', null, n.title || 'Untitled');
      b.addEventListener('click', () => openNote(n.id));
      li.appendChild(b);
      ul.appendChild(li);
    }
    if (!current && notes[0]) openNote(notes[0].id);
    if (!notes.length) { $('note-title').value = ''; $('note-body').value = ''; renderPreview(); }
  }

  function openNote(id) {
    current = notes.find((n) => n.id === id) || current;
    if (!current) return;
    $('note-title').value = current.title;
    $('note-body').value = current.body;
    $('link-previews').textContent = '';
    renderPreview();
    document.querySelectorAll('#note-list li').forEach((li, i) => li.classList.toggle('on', notes[i] && notes[i].id === current.id));
    show('notes');
  }

  function renderPreview() {
    // [C01] untrusted markdown straight into innerHTML, in a window with Node
    $('preview').innerHTML = window.renderMarkdown($('note-body').value);
  }
  $('note-body').addEventListener('input', renderPreview);

  // [C05] links go to the OS as written. target=_blank links fall through to window.open [C06].
  $('preview').addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || a.target === '_blank') return;
    e.preventDefault();
    forge.call('link:open', a.getAttribute('href'));
  });

  async function saveCurrent() {
    current.title = $('note-title').value;
    current.body = $('note-body').value;
    $('sync-state').textContent = 'Syncing…';
    await forge.call('notes:save', WS, current); // [C24] the title also goes to the sync worker
    setTimeout(() => { $('sync-state').textContent = 'Synced'; }, 700);
  }
  $('save-note').addEventListener('click', async () => {
    if (!current) return;
    await saveCurrent();
    toast('Saved');
    loadNotes(current.id);
  });
  $('new-note').addEventListener('click', async () => {
    current = { id: 'n' + Date.now().toString(36), title: 'New note', body: '' };
    await forge.call('notes:save', WS, current);
    await loadNotes(current.id);
    openNote(current.id);
  });
  $('delete-note').addEventListener('click', async () => {
    if (!current) return;
    await forge.call('notes:delete', WS, current.id);
    current = null;
    loadNotes();
  });
  $('export-note').addEventListener('click', async () => {
    if (!current) return;
    const name = $('export-name').value || `${current.id}.md`;
    const r = await forge.call('files:export', name, `# ${$('note-title').value}\n\n${$('note-body').value}`);
    $('note-status').textContent = r.ok ? `Exported to ${r.path}` : r.error;
  });

  // [C20] link previews are fetched by the main process
  $('preview-links').addEventListener('click', async () => {
    const urls = [...$('note-body').value.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
    const box = $('link-previews');
    box.textContent = '';
    if (!urls.length) { box.appendChild(el('p', 'muted small', 'No links in this note.')); return; }
    for (const p of await forge.call('links:preview', urls)) {
      const card = el('div', `lp${p.ok ? '' : ' err'}`);
      card.appendChild(el('strong', null, p.ok ? p.title : 'Preview failed'));
      card.appendChild(el('span', 'muted small', p.url));
      card.appendChild(el('p', 'small', p.ok ? p.snippet : p.error));
      box.appendChild(card);
    }
  });

  // [C21] note bundles
  $('bundle-export').addEventListener('click', async () => {
    const text = await forge.call('bundle:export', WS);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = `${WS}-notes.fnotes`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $('bundle-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const r = await forge.call('bundle:import', WS, await f.text());
    toast(r.ok ? `Imported ${r.count} note(s)` : `Import failed: ${r.error}`);
    e.target.value = '';
    loadNotes();
  });
  forge.on('deeplink:open-note', (id) => openNote(id));

  // ---------- search [C12] ----------
  function smartFilter(list, expr) {
    const secret = FILTER_SECRET; // signs "saved searches"; never shown in the UI
    void secret;
    // direct eval: the expression can read every local variable in this function
    return list.filter(function (n) { return eval(expr); });
  }
  $('run-filter').addEventListener('click', () => {
    const ul = $('filter-results');
    ul.textContent = '';
    try {
      const hits = smartFilter(notes.map((n) => ({ ...n })), $('filter-expr').value);
      if (!hits.length) ul.appendChild(el('li', 'muted', 'No matches.'));
      for (const n of hits) {
        const li = el('li');
        li.appendChild(el('strong', null, n.title));
        li.appendChild(el('span', 'muted', ` ${String(n.body).slice(0, 80)}`));
        ul.appendChild(li);
      }
    } catch (err) {
      ul.appendChild(el('li', 'err', String(err)));
    }
  });

  // ---------- attachments [C04][C22] ----------
  async function loadFiles() {
    const list = await forge.call('files:list');
    const ul = $('file-list');
    ul.textContent = '';
    for (const f of list) {
      const li = el('li');
      const b = el('button', 'link', f);
      b.addEventListener('click', () => { $('file-name').value = f; openFile(); });
      li.appendChild(b);
      ul.appendChild(li);
    }
  }
  async function openFile() {
    const r = await forge.call('files:read', $('file-name').value); // the name goes to main unchecked
    $('file-view').textContent = r.ok ? `${r.path}\n\n${r.content}` : r.error;
  }
  $('open-file').addEventListener('click', openFile);
  $('pack-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const r = await forge.call('files:import-pack', new Uint8Array(await f.arrayBuffer()));
    $('pack-status').textContent = r.ok ? `Imported: ${r.written.map((w) => w.name).join(', ')}` : r.error;
    e.target.value = '';
    loadFiles();
  });

  // ---------- tools [C03] ----------
  $('run-ping').addEventListener('click', async () => {
    $('ping-out').textContent = 'Running…';
    const r = await forge.call('tools:ping', $('ping-host').value);
    $('ping-out').textContent = `$ ${r.command}\n\n${r.output || ''}`;
  });

  // ---------- browser [C07] ----------
  $('browser-go').addEventListener('click', () => { $('webview').src = $('browser-url').value; });

  // ---------- plugins [C13] ----------
  function renderPlugins(r) {
    const ul = $('plugin-list');
    ul.textContent = '';
    if (!r.loaded.length) ul.appendChild(el('li', 'muted', 'No plugins loaded.'));
    for (const p of r.loaded) ul.appendChild(el('li', p.ok ? '' : 'err', p.ok ? `${p.file}: loaded` : `${p.file}: ${p.error}`));
  }
  async function loadPlugins() { renderPlugins(await forge.call('plugins:list')); }
  $('plugins-reload').addEventListener('click', async () => renderPlugins(await forge.call('plugins:reload')));
  $('plugins-open').addEventListener('click', () => forge.call('plugins:open-folder'));

  // ---------- settings [C11][C19][C25][C08] ----------
  const out = (r) => { $('settings-out').textContent = JSON.stringify(r, null, 2); };
  $('settings-import').addEventListener('click', async () => {
    const r = await forge.call('settings:import', $('settings-json').value);
    out(r);
    if (r.ok) $('update-feed').textContent = r.settings.updateFeed;
  });
  $('admin-open').addEventListener('click', async () => out(await forge.call('admin:panel')));
  $('update-check').addEventListener('click', async () => {
    toast('Checking for updates…');
    const r = await forge.call('updates:check');
    out(r);
    toast(r.ok ? `Updated to ${r.version}` : 'Update failed');
  });
  $('license-copy').addEventListener('click', async () => { await forge.call('license:copy'); toast('Licence key copied'); });
  $('deeplink-go').addEventListener('click', async () => out(await forge.call('deeplink:simulate', $('deeplink').value)));
  $('deeplink-register').addEventListener('click', async () => out(await forge.call('deeplink:register')));
  $('open-data').addEventListener('click', () => forge.call('app:open-data'));

  // ---------- What's new widget [C23] ----------
  window.addEventListener('message', async (e) => {
    const m = e.data || {};
    // no check on e.origin: any frame or window can drive these
    if (m.cmd === 'resize') $('widget').style.height = `${Math.max(240, Number(m.height) + 48)}px`;
    if (m.cmd === 'open-link') forge.call('link:open', m.url);
    if (m.cmd === 'diagnostics') {
      const d = await forge.call('help:diagnostics');
      e.source.postMessage({ cmd: 'diagnostics', data: d }, '*');
    }
  });

  // ---------- audit ----------
  function auditItem(e) {
    const li = el('li', e.flag ? 'hit' : '');
    li.appendChild(el('span', 'when', new Date(e.at).toLocaleTimeString()));
    li.appendChild(el('span', 'type', e.type));
    li.appendChild(el('span', 'msg', e.message));
    if (e.flag) li.appendChild(el('code', 'flag', e.flag));
    return li;
  }
  async function loadAudit() {
    const list = await forge.call('audit:list');
    const ul = $('audit-list');
    ul.textContent = '';
    for (const e of list) ul.appendChild(auditItem(e));
  }
  forge.on('audit:new', (e) => {
    $('audit-list').prepend(auditItem(e));
    if (e.flag) toast('Something interesting landed in the Audit log');
  });

  // ---------- debug panel [C14] ----------
  forge.on('debug:show', (d) => {
    $('debug-out').textContent = JSON.stringify(d, null, 2);
    $('debug').hidden = false;
  });
  $('debug-close').addEventListener('click', () => { $('debug').hidden = true; });

  // ---------- challenges ----------
  let chFilter = 'all';
  document.querySelectorAll('.filters button').forEach((b) => b.addEventListener('click', () => {
    chFilter = b.dataset.f;
    document.querySelectorAll('.filters button').forEach((x) => x.classList.toggle('on', x === b));
    loadChallenges();
  }));

  async function loadChallenges() {
    const list = await forge.call('score:list');
    const solved = list.filter((c) => c.solved).length;
    $('score').textContent = `${solved}/${list.length}`;
    $('progress-bar').style.width = `${(solved / list.length) * 100}%`;
    const grid = $('challenge-list');
    grid.textContent = '';
    const shown = list.filter((c) => chFilter === 'all' || (chFilter === 'open' ? !c.solved : c.level === chFilter));
    for (const c of shown) {
      const card = el('article', `ch${c.solved ? ' solved' : ''}`);
      const top = el('div', 'ch-top');
      top.appendChild(el('span', 'num', c.id));
      top.appendChild(el('span', 'tag', `${c.area} · ${c.level}`));
      if (c.solved) top.appendChild(el('span', 'ok', 'Solved'));
      card.appendChild(top);
      card.appendChild(el('h3', null, c.title));
      card.appendChild(el('p', null, c.goal));
      card.appendChild(el('p', 'muted small', `Flag: ${c.where}`));
      const hint = el('details');
      hint.appendChild(el('summary', null, 'Hint'));
      hint.appendChild(el('p', null, c.hint));
      card.appendChild(hint);
      if (c.solved) {
        const fix = el('details');
        fix.appendChild(el('summary', null, 'How to fix it'));
        fix.appendChild(el('p', null, c.fix));
        card.appendChild(fix);
      }
      const row = el('div', 'row');
      const inp = el('input', 'in grow');
      inp.placeholder = 'PFLAB{...}';
      inp.setAttribute('aria-label', `Flag for challenge ${c.id}`);
      const btn = el('button', 'btn primary', 'Submit');
      const msg = el('span', 'muted small');
      btn.addEventListener('click', async () => {
        const r = await forge.call('score:submit', c.id, inp.value);
        msg.textContent = r.ok ? 'Correct.' : 'Not that one.';
        if (r.ok) { toast(`Challenge ${c.id} solved`); loadChallenges(); }
      });
      row.append(inp, btn);
      card.append(row, msg);
      grid.appendChild(card);
    }
  }

  // ---------- go ----------
  const auth = JSON.parse(localStorage.getItem('forgenotes.auth') || 'null');
  if (auth && auth.workspace) await enter(auth); else showLogin();
  loadChallenges();
})();
