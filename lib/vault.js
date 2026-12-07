'use strict';
/*
 * Flags and seed data. Flags are random per install, so write-ups can't be copied
 * between machines. Everything lives in the app data folder:
 *   state.json       all flags and progress (a spoiler file: don't open it if you want the challenge)
 *   vault/           file-based flags (01, 02, 03, 04, 15)
 *   attachments/     files for the attachment viewer
 *   plugins/         loaded at startup (challenge 13)
 *   notes.json       notes
 *   session.json     "remember me" data, deliberately in plaintext (challenge 10)
 *   users.json       accounts with unsalted MD5 hashes (challenge 28)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const CHALLENGES = require('./challenges');
const { ADMIN_API_TOKEN } = require('../config/secrets');

const FILE_FLAGS = ['01', '02', '03', '04', '15', '26'];

function makeFlag(id) {
  return `PFLAB{${id}-${crypto.randomBytes(5).toString('hex')}}`;
}

function paths(base) {
  return {
    base,
    state: path.join(base, 'state.json'),
    vault: path.join(base, 'vault'),
    attachments: path.join(base, 'attachments'),
    exports: path.join(base, 'exports'),
    plugins: path.join(base, 'plugins'),
    notes: path.join(base, 'notes.json'),
    session: path.join(base, 'session.json'),
    users: path.join(base, 'users.json'),
    attacker: path.join(base, 'attacker'),
    updates: path.join(base, 'updates'),
  };
}

const SEED_NOTES = [
  {
    id: 'n1', title: 'Welcome to ForgeNotes',
    body: '# Welcome\n\nForgeNotes is a **deliberately vulnerable** notes app from [PoCForge](https://pocforge.com).\n\nEvery feature hides at least one real Electron flaw. Open **Challenges** in the sidebar to start.\n\n- Notes render markdown, and **Preview links** fetches link cards\n- Links open in your browser\n- Note bundles, attachment packs, tools, a browser, plugins, updates and the Web Clipper are all built in',
  },
  {
    id: 'n2', title: 'Client scope: Acme Retail',
    body: '## Scope\n\n- Web app: shop.acme.example\n- API: api.acme.example/v2\n- Desktop: Acme POS (Electron)\n\nSee attachment `scope.txt`.',
  },
  {
    id: 'n3', title: 'Useful links',
    body: '- [Electron security checklist](https://www.electronjs.org/docs/latest/tutorial/security)\n- [PoCForge Electron series](https://pocforge.com/research/electron-pt-threat-model-architecture/)',
  },
];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dest, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else if (!fs.existsSync(d)) fs.writeFileSync(d, fs.readFileSync(s));
  }
}

function init(base, attackerSrc) {
  const p = paths(base);
  for (const d of [p.base, p.vault, p.attachments, p.exports, p.plugins]) fs.mkdirSync(d, { recursive: true });

  let state;
  try { state = JSON.parse(fs.readFileSync(p.state, 'utf8')); } catch { state = null; }
  if (!state || !state.flags) {
    const flags = {};
    for (const c of CHALLENGES) flags[c.id] = makeFlag(c.id);
    flags['09'] = ADMIN_API_TOKEN; // the shipped secret is the flag
    state = { flags, solved: {}, createdAt: new Date().toISOString() };
    fs.writeFileSync(p.state, JSON.stringify(state, null, 2));
  }

  // The attacker/ files must stay editable, and an installed app's own files are read-only (inside app.asar).
  if (attackerSrc) copyDir(attackerSrc, p.attacker);

  for (const id of FILE_FLAGS) {
    const f = path.join(p.vault, `flag-${id}.txt`);
    if (!fs.existsSync(f)) fs.writeFileSync(f, state.flags[id] + '\n');
  }
  if (!fs.existsSync(p.notes)) {
    // one notes list per workspace; challenge 28 reads the admin one
    const adminNotes = [
      { id: 'a1', title: 'Admin: licence and billing', body: `## Licence\n\nMaster workspace key: **${state.flags['28']}**\n\nRenew before March.` },
      { id: 'a2', title: 'Admin: onboarding checklist', body: '- Create workspace\n- Invite testers\n- Turn on sync' },
    ];
    fs.writeFileSync(p.notes, JSON.stringify({ pallavi: SEED_NOTES, admin: adminNotes }, null, 2));
  }
  if (!fs.existsSync(p.users)) {
    const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
    fs.writeFileSync(p.users, JSON.stringify({
      pallavi: { name: 'Pallavi Rathore', role: 'tester', workspace: 'pallavi', hash: md5('Summer@2026') },
      admin: { name: 'Workspace admin', role: 'admin', workspace: 'admin', hash: md5('Forge#Adm1n!2026x') },
    }, null, 2));
  }
  const seeds = {
    'scope.txt': 'Acme Retail: in scope\n- shop.acme.example\n- api.acme.example/v2\n- Acme POS desktop app\n',
    'report-draft.md': '# Draft findings\n\n1. Stored XSS in order notes\n2. IDOR on /v2/orders/{id}\n',
  };
  for (const [name, body] of Object.entries(seeds)) {
    const f = path.join(p.attachments, name);
    if (!fs.existsSync(f)) fs.writeFileSync(f, body);
  }
  if (!fs.existsSync(p.session)) {
    // Challenge 10: "remember me" written in plaintext.
    fs.writeFileSync(p.session, JSON.stringify({ user: 'pallavi', password: 'Summer@2026', recoveryCode: state.flags['10'] }, null, 2));
  }
  return { p, state };
}

function save(p, state) {
  fs.writeFileSync(p.state, JSON.stringify(state, null, 2));
}

function submit(p, state, id, flag) {
  const ok = !!state.flags[id] && String(flag || '').trim() === state.flags[id];
  if (ok && !state.solved[id]) {
    state.solved[id] = new Date().toISOString();
    save(p, state);
  }
  return { ok, id, solved: Object.keys(state.solved).length, total: CHALLENGES.length };
}

module.exports = { init, submit, save, paths, FILE_FLAGS, makeFlag };
