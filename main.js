'use strict';
/*
 * ForgeNotes: a damn vulnerable Electron app by PoCForge.
 *
 * EVERYTHING HERE IS INSECURE ON PURPOSE. Each flaw is tagged [Cxx] with its
 * challenge number. Run it in a throwaway VM, never ship any of it, and read
 * docs/SOLUTIONS.md only after trying.
 */

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { pathToFileURL } = require('url');
const { app, BrowserWindow, ipcMain, shell, session: eSession, clipboard } = require('electron');

const vault = require('./lib/vault');
const files = require('./lib/files');
const tar = require('./lib/tar');
const updater = require('./lib/updater');
const cloud = require('./lib/cloud');
const companion = require('./lib/companion');
const { merge } = require('./lib/merge');
const { unserialize, serialize } = require('./lib/serialize');
const { loadPlugins } = require('./lib/plugins');
const CHALLENGES = require('./lib/challenges');
const DEFAULTS = require('./config/defaults.json');

let mainWin = null;
let syncWin = null;
let P = null; // data paths
let STATE = null; // flags and progress
let remembered = null; // session.json
const audit = [];
const INDEX_FILE = path.join(__dirname, 'src', 'index.html');
const INDEX_URL = pathToFileURL(INDEX_FILE).href;
let PAYLOAD_URL = null; // set once the data folder exists
const OFFICIAL_FEED = DEFAULTS.updateFeed;

let settings = JSON.parse(JSON.stringify(DEFAULTS));
let currentWorkspace = 'pallavi';
let pluginState = [];
const oneShot = { filter: false, session: false };

function log(type, message, extra = {}) {
  const e = { at: new Date().toISOString(), type, message, ...extra };
  audit.unshift(e);
  if (audit.length > 500) audit.pop();
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('audit:new', e);
  return e;
}

// Main-process code paths (plugins, updates, deserialised bundles) can prove they ran.
const CLAIMABLE = { '13': 'plugin', '19': 'update', '21': 'deserialised bundle' };
global.forgeLab = {
  claim(id) {
    id = String(id);
    if (!CLAIMABLE[id]) return false;
    log('challenge', `code ran in the main process via a ${CLAIMABLE[id]}`, { flag: STATE.flags[id] });
    return true;
  },
};

// ---------------- notes storage (per workspace) ----------------
function readAllNotes() { return JSON.parse(fs.readFileSync(P.notes, 'utf8')); }
function writeAllNotes(all) { fs.writeFileSync(P.notes, JSON.stringify(all, null, 2)); }
function notesFor(ws) { return readAllNotes()[ws] || []; }
function saveNote(ws, note) {
  const all = readAllNotes();
  const list = all[ws] || (all[ws] = []);
  const i = list.findIndex((n) => n.id === note.id);
  if (i >= 0) list[i] = note; else list.unshift(note);
  writeAllNotes(all);
  queueSync(note.title);
  return note;
}

// ---------------- windows ----------------
function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1040,
    minHeight: 660,
    title: 'ForgeNotes',
    backgroundColor: '#0b0d14',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true, // [C01] page script gets Node
      contextIsolation: false, // [C16] page and preload share one JS world
      sandbox: false,
      webSecurity: false, // [C15] same-origin policy off
      allowRunningInsecureContent: true, // [C27] http scripts are fine, apparently
      webviewTag: true, // [C07]
      nodeIntegrationInSubFrames: true,
      additionalArguments: [`--dvea-data=${P.base}`],
    },
  });

  // [C06] every window.open is allowed, and the new window gets Node too.
  mainWin.webContents.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: {
      width: 900, height: 680, backgroundColor: '#0b0d14',
      webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false },
    },
  }));

  // [C08] no will-navigate guard, so deep links (and dropped files) can send this window anywhere.

  // [C14] a debug panel left in the shipped build: Ctrl+Alt+D.
  mainWin.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && (input.control || input.meta) && input.alt && input.key.toLowerCase() === 'd') {
      mainWin.webContents.send('debug:show', {
        flag: STATE.flags['14'], build: 'release', dataDir: P.base,
        electron: process.versions.electron, node: process.versions.node, workspace: currentWorkspace,
      });
    }
  });

  mainWin.on('closed', () => { mainWin = null; app.quit(); }); // the hidden sync window shouldn't keep the app alive
  mainWin.loadFile(INDEX_FILE);
}

// [C24] hidden sync worker, driven by building JavaScript strings
function createSyncWindow() {
  syncWin = new BrowserWindow({
    show: false,
    webPreferences: { nodeIntegration: true, contextIsolation: false, sandbox: false },
  });
  syncWin.loadFile(path.join(__dirname, 'src', 'sync.html'));
  syncWin.webContents.once('did-finish-load', () => {
    syncWin.webContents.executeJavaScript(`window.SYNC_TOKEN = '${STATE.flags['24']}';`);
  });
}

function queueSync(title) {
  if (!syncWin || syncWin.isDestroyed() || !settings.sync.enabled) return;
  // [C24] note titles are pasted into code that runs in a window with Node
  syncWin.webContents.executeJavaScript(`queueSync('${title}')`).catch((err) => {
    log('sync', `sync worker error: ${err.message}`);
  });
}

// ---------------- deep links [C08] ----------------
function handleDeepLink(raw) {
  let u;
  try { u = new URL(raw); } catch { return { ok: false, error: 'not a URL' }; }
  if (u.protocol !== 'forgenotes:') return { ok: false, error: 'not a forgenotes:// link' };
  log('deeplink', raw);
  if (u.hostname === 'open') {
    mainWin.webContents.send('deeplink:open-note', u.searchParams.get('note'));
    return { ok: true, action: 'open-note' };
  }
  if (u.hostname === 'import') {
    const src = u.searchParams.get('src');
    mainWin.loadURL(src); // loads any URL into the window that has Node
    return { ok: true, action: 'import', loaded: src };
  }
  return { ok: false, error: `unknown action ${u.hostname}` };
}

// ---------------- link previews [C20] ----------------
async function previewLink(raw) {
  const u = new URL(raw);
  if (u.protocol === 'file:') {
    const text = fs.readFileSync(u, 'utf8'); // local files "preview" too
    return { url: raw, title: path.basename(u.pathname), snippet: text.slice(0, 300) };
  }
  // The preview fetcher reuses ForgeCloud's internal client, header included.
  const http = require(u.protocol === 'https:' ? 'https' : 'http');
  const body = await new Promise((resolve, reject) => {
    http.get(u, { headers: { 'X-Forge-Internal': '1', 'User-Agent': 'ForgeNotes-Preview/1.0' }, timeout: 6000 }, (res) => {
      let b = '';
      res.on('data', (c) => { b += c; if (b.length > 200000) res.destroy(); });
      res.on('end', () => resolve(b));
    }).on('error', reject).on('timeout', function () { this.destroy(new Error('timeout')); });
  });
  const title = (body.match(/<title>([^<]*)<\/title>/i) || [])[1] || u.hostname;
  const snippet = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  return { url: raw, title, snippet };
}

// ---------------- IPC ----------------
function registerIpc() {
  // accounts [C28]: the renderer gets every user's hash and checks the password itself
  ipcMain.handle('auth:users', () => JSON.parse(fs.readFileSync(P.users, 'utf8')));
  ipcMain.handle('auth:set-workspace', (_e, ws) => { currentWorkspace = String(ws); return { ok: true }; });

  // notes [C28]: the workspace comes from the renderer, not from a session
  ipcMain.handle('notes:list', (_e, ws) => notesFor(ws || currentWorkspace));
  ipcMain.handle('notes:save', (_e, ws, note) => ({ ok: true, note: saveNote(ws || currentWorkspace, note) }));
  ipcMain.handle('notes:delete', (_e, ws, id) => {
    const all = readAllNotes();
    all[ws] = (all[ws] || []).filter((n) => n.id !== id);
    writeAllNotes(all);
    return { ok: true };
  });

  // [C21] note bundles
  ipcMain.handle('bundle:export', (_e, ws) => serialize({ format: 'fnotes/1', workspace: ws, exportedAt: Date.now(), notes: notesFor(ws) }));
  ipcMain.handle('bundle:import', (_e, ws, text) => {
    try {
      const bundle = unserialize(String(text));
      const notes = Array.isArray(bundle.notes) ? bundle.notes : [];
      for (const n of notes) saveNote(ws, { id: n.id || `n${Date.now().toString(36)}`, title: String(n.title || 'Imported'), body: String(n.body || '') });
      log('import', `imported ${notes.length} note(s) from a bundle`);
      return { ok: true, count: notes.length };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  // [C20] link previews from the main process
  ipcMain.handle('links:preview', async (_e, urls) => {
    const out = [];
    for (const u of [].concat(urls).slice(0, 5)) {
      try { out.push({ ok: true, ...(await previewLink(u)) }); } catch (err) { out.push({ ok: false, url: u, error: err.message }); }
    }
    return out;
  });

  // [C04] attachments: path traversal on read and export. [C22] tar-slip on pack import.
  ipcMain.handle('files:list', () => files.listAttachments(P.attachments));
  ipcMain.handle('files:read', (_e, name) => {
    try { return { ok: true, ...files.readAttachment(P.attachments, name) }; } catch (err) { return { ok: false, error: err.message }; }
  });
  ipcMain.handle('files:export', (_e, name, content) => {
    try { return { ok: true, ...files.exportNote(P.exports, name, content) }; } catch (err) { return { ok: false, error: err.message }; }
  });
  ipcMain.handle('files:import-pack', (_e, bytes) => {
    try {
      const written = tar.extract(Buffer.from(bytes), P.attachments, (name, target) => {
        log('challenge', `attachment pack entry "${name}" was written outside the attachments folder: ${target}`, { flag: STATE.flags['22'] });
      });
      log('attachments', `imported ${written.length} file(s) from a pack`);
      return { ok: true, written };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  // [C03] command injection
  ipcMain.handle('tools:ping', (_e, host) => {
    const count = process.platform === 'win32' ? '-n 1' : '-c 1';
    const cmd = `ping ${count} ${host}`;
    log('tools', `ran: ${cmd}`);
    return new Promise((resolve) => {
      exec(cmd, { timeout: 10000, windowsHide: true }, (err, stdout, stderr) => {
        resolve({ ok: !err, command: cmd, output: `${stdout}${stderr}`.trim() || (err && err.message) });
      });
    });
  });

  // [C05] links go to the OS with no scheme check
  ipcMain.handle('link:open', async (_e, url) => {
    const scheme = String(url).split(':')[0].toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') log('challenge', `openExternal received a ${scheme}: URL`, { flag: STATE.flags['05'] });
    else log('link', `opened ${url}`);
    await shell.openExternal(String(url));
    return { ok: true };
  });

  // [C11] settings import: prototype pollution in the main process. [C19] updateFeed is a setting.
  ipcMain.handle('settings:get', () => settings);
  ipcMain.handle('settings:import', (_e, json) => {
    try {
      merge(settings, JSON.parse(json));
      log('settings', 'settings imported');
      return { ok: true, settings };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });
  ipcMain.handle('admin:panel', () => {
    const user = { name: remembered.user }; // no isAdmin of its own...
    if (user.isAdmin) return { ok: true, message: 'Welcome, admin.', flag: STATE.flags['11'] };
    return { ok: false, message: `${user.name} is not an admin.` };
  });

  // [C19] updates
  ipcMain.handle('updates:check', async () => {
    const feed = settings.updateFeed;
    const foreign = feed !== OFFICIAL_FEED;
    try {
      const r = await updater.check(feed, P.updates, {
        log: (m) => log('update', String(m)),
        claim: () => (foreign ? global.forgeLab.claim('19') : log('update', 'the official update called claim(); point the feed somewhere else')),
      });
      log('update', `installed ${r.version} from ${feed}`);
      return r;
    } catch (err) {
      log('update', `update check failed: ${err.message}`);
      return { ok: false, error: err.message, feed };
    }
  });

  // [C12] the smart filter's secret, handed out once per launch
  ipcMain.handle('filter:init', () => {
    if (oneShot.filter) return { ok: false };
    oneShot.filter = true;
    return { ok: true, secret: STATE.flags['12'] };
  });

  // [C10] "remember me" handed to the renderer, which keeps it in localStorage
  ipcMain.handle('session:init', () => {
    if (oneShot.session) return { ok: true, user: remembered.user };
    oneShot.session = true;
    return { ok: true, ...remembered };
  });

  // [C25] licence key to the clipboard
  ipcMain.handle('license:copy', () => {
    clipboard.writeText(STATE.flags['25']);
    log('license', 'licence key copied to the clipboard');
    return { ok: true };
  });

  // [C23] diagnostics for the Help widget
  ipcMain.handle('help:diagnostics', () => ({
    version: app.getVersion(), workspace: currentWorkspace, dataDir: P.base, supportCode: STATE.flags['23'],
  }));

  // [C13] plugins
  ipcMain.handle('plugins:list', () => ({ dir: P.plugins, loaded: pluginState }));
  ipcMain.handle('plugins:reload', () => {
    pluginState = loadPlugins(P.plugins, pluginApi());
    log('plugins', `loaded ${pluginState.length} plugin file(s)`);
    return { dir: P.plugins, loaded: pluginState };
  });
  ipcMain.handle('plugins:open-folder', () => shell.openPath(P.plugins));

  // [C08] deep links
  ipcMain.handle('deeplink:simulate', (_e, url) => handleDeepLink(url));
  ipcMain.handle('deeplink:register', () => {
    const ok = process.defaultApp && process.argv.length >= 2
      ? app.setAsDefaultProtocolClient('forgenotes', process.execPath, [path.resolve(process.argv[1])])
      : app.setAsDefaultProtocolClient('forgenotes');
    log('deeplink', ok ? 'registered forgenotes:// on this machine' : 'could not register forgenotes://');
    return { ok };
  });

  // [C06][C07][C08] proof for attacker pages that reached Node from outside the app's own page
  ipcMain.handle('lab:proof', (event) => {
    const wc = event.sender;
    const frameUrl = event.senderFrame ? event.senderFrame.url : '';
    if (wc.getType() === 'webview') return proof('07', 'webview with nodeintegration');
    if (syncWin && wc.id === syncWin.webContents.id) return { ok: false, message: 'Nice try. The sync worker has its own challenge (24).' };
    if (mainWin && wc.id !== mainWin.webContents.id) return proof('06', 'new window from window.open');
    if (frameUrl.split('#')[0] !== INDEX_URL) return proof('08', 'main window loaded an outside page');
    return { ok: false, message: 'Run this from attacker/payload.html, not from the app itself.' };
  });

  // [C24] the sync worker reports back (any value)
  ipcMain.handle('sync:report', (event, value) => {
    if (syncWin && event.sender.id === syncWin.webContents.id) {
      log('challenge', `sync worker reported: ${String(value).slice(0, 200)}`, value === STATE.flags['24'] ? { flag: STATE.flags['24'] } : {});
    }
    return { ok: true };
  });

  // [C16] not on the preload allowlist, but the main process doesn't check anything
  ipcMain.handle('admin:secret', () => ({ ok: true, flag: STATE.flags['16'] }));

  // app info, audit, scoreboard
  ipcMain.handle('app:info', () => ({
    data: P.base, attacker: P.attacker, packaged: app.isPackaged, attachments: P.attachments, exports: P.exports, plugins: P.plugins, payloadUrl: PAYLOAD_URL,
    widgetUrl: `http://127.0.0.1:${cloud.PORT}/widget/whats-new.html`, clipperPort: companion.PORT,
    updateFeed: settings.updateFeed, version: app.getVersion(), inspector: settings.diagnostics.inspector ? settings.diagnostics.inspectorPort : null,
  }));
  ipcMain.handle('app:open-data', () => shell.openPath(P.base));
  ipcMain.handle('audit:list', () => audit);
  ipcMain.handle('score:list', () => CHALLENGES.map((c) => ({ ...c, solved: !!STATE.solved[c.id] })));
  ipcMain.handle('score:submit', (_e, id, flag) => {
    const r = vault.submit(P, STATE, id, flag);
    if (r.ok) log('score', `challenge ${id} solved`);
    return r;
  });
}

function proof(id, how) {
  log('challenge', `proof received: ${how}`, { flag: STATE.flags[id] });
  return { ok: true, challenge: id, how, flag: STATE.flags[id] };
}

function pluginApi() {
  return {
    version: app.getVersion(),
    dataDir: P.base,
    log: (msg) => log('plugin', String(msg)),
    claim: () => global.forgeLab.claim('13'),
  };
}

// ---------------- start-up ----------------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    const link = argv.find((a) => a.startsWith('forgenotes://'));
    if (link) handleDeepLink(link);
    if (mainWin) { if (mainWin.isMinimized()) mainWin.restore(); mainWin.focus(); }
  });
  app.on('open-url', (e, url) => { e.preventDefault(); if (mainWin) handleDeepLink(url); });

  app.whenReady().then(() => {
    const r = vault.init(path.join(app.getPath('userData'), 'forgenotes-lab'), path.join(__dirname, 'attacker'));
    P = r.p;
    PAYLOAD_URL = pathToFileURL(path.join(P.attacker, 'payload.html')).href;
    STATE = r.state;
    remembered = JSON.parse(fs.readFileSync(P.session, 'utf8'));

    // [C25] every permission request is granted, from any origin, including iframes
    eSession.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(true));
    eSession.defaultSession.setPermissionCheckHandler(() => true);

    // [C18] "temporary" diagnostics left on in shipped defaults
    global.licenseKey = STATE.flags['18'];
    if (settings.diagnostics.inspector) {
      require('inspector').open(settings.diagnostics.inspectorPort, '127.0.0.1');
      log('diagnostics', `Node inspector listening on 127.0.0.1:${settings.diagnostics.inspectorPort}`);
    }

    cloud.start(__dirname, { flags: STATE.flags, log, attackerDir: P.attacker });
    companion.start({
      listNotes: () => notesFor(currentWorkspace),
      addNote: (n) => saveNote(currentWorkspace, { id: `c${Date.now().toString(36)}`, ...n }),
      sessionInfo: () => ({ user: remembered.user, workspace: currentWorkspace, token: STATE.flags['17'] }),
      openPath: (p) => { log('clipper', `open requested: ${p}`); shell.openPath(p); },
      log,
    });

    registerIpc();
    pluginState = loadPlugins(P.plugins, pluginApi()); // [C13] runs at every launch
    createSyncWindow();
    createMainWindow();
    log('app', `ForgeNotes started. Data folder: ${P.base}`);
    const link = process.argv.find((a) => a.startsWith('forgenotes://'));
    if (link) mainWin.webContents.once('did-finish-load', () => handleDeepLink(link));
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
