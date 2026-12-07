'use strict';
// These tests prove the planted flaws are really there, and that the flag plumbing works.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const vault = require('../lib/vault');
const files = require('../lib/files');
const { merge } = require('../lib/merge');
const { loadPlugins } = require('../lib/plugins');
const CHALLENGES = require('../lib/challenges');

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'forgenotes-test-'));
const { p, state } = vault.init(base);

test('28 challenges with unique ids and a flag each', () => {
  assert.equal(CHALLENGES.length, 28);
  assert.equal(new Set(CHALLENGES.map((c) => c.id)).size, 28);
  for (const c of CHALLENGES) assert.match(state.flags[c.id], /^PFLAB\{\d\d-[^}]+\}$/);
});

test('file flags are written to the vault', () => {
  for (const id of vault.FILE_FLAGS) {
    assert.equal(fs.readFileSync(path.join(p.vault, `flag-${id}.txt`), 'utf8').trim(), state.flags[id]);
  }
});

test('flags persist across launches', () => {
  const again = vault.init(base);
  assert.deepEqual(again.state.flags, state.flags);
});

test('C04: path traversal reaches the vault from attachments', () => {
  const r = files.readAttachment(p.attachments, '../vault/flag-04.txt');
  assert.equal(r.content.trim(), state.flags['04']);
});

test('C11: settings merge pollutes Object.prototype', () => {
  const settings = { theme: 'dark' };
  merge(settings, JSON.parse('{"__proto__": {"isAdmin": true}}'));
  assert.equal({}.isAdmin, true);
  delete Object.prototype.isAdmin;
});

test('C13: plugins in the user folder run with the given api', () => {
  let claimed = false;
  fs.writeFileSync(path.join(p.plugins, 'claim.js'), 'module.exports = (api) => api.claim();');
  const loaded = loadPlugins(p.plugins, { claim: () => { claimed = true; }, log() {} });
  assert.ok(loaded.some((x) => x.file === 'claim.js' && x.ok));
  assert.equal(claimed, true);
});

test('C10: session.json holds the recovery code in plaintext', () => {
  const s = JSON.parse(fs.readFileSync(p.session, 'utf8'));
  assert.equal(s.recoveryCode, state.flags['10']);
});

test('scoreboard accepts the right flag only', () => {
  assert.equal(vault.submit(p, state, '04', 'PFLAB{04-wrong}').ok, false);
  const r = vault.submit(p, state, '04', state.flags['04']);
  assert.equal(r.ok, true);
  assert.equal(r.solved, 1);
});
