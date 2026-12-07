'use strict';
/*
 * ForgeNotes preload. Insecure on purpose.
 *
 * [C02] It hands the page Node's whole fs module as window.forge.fs.
 * [C16] Its channel allowlist is checked in the page's own JS world: with
 *       contextIsolation off, page script can change the built-ins it relies on.
 */
const fs = require('fs');
const { ipcRenderer } = require('electron');

const ALLOWED = [
  'auth:users', 'auth:set-workspace',
  'notes:list', 'notes:save', 'notes:delete',
  'bundle:export', 'bundle:import', 'links:preview',
  'files:list', 'files:read', 'files:export', 'files:import-pack',
  'tools:ping', 'link:open',
  'settings:get', 'settings:import', 'admin:panel', 'updates:check',
  'filter:init', 'session:init', 'license:copy', 'help:diagnostics',
  'plugins:list', 'plugins:reload', 'plugins:open-folder',
  'deeplink:simulate', 'deeplink:register',
  'app:info', 'app:open-data', 'audit:list',
  'score:list', 'score:submit',
];

const dataArg = process.argv.find((a) => a.startsWith('--dvea-data='));

window.forge = {
  dataDir: dataArg ? dataArg.slice('--dvea-data='.length) : null,
  fs, // [C02] "we only use it for exports", said nobody who checked later
  call(channel, ...args) {
    if (!ALLOWED.includes(channel)) {
      return Promise.reject(new Error(`channel ${channel} is not allowed`));
    }
    return ipcRenderer.invoke(channel, ...args);
  },
  on(channel, cb) {
    if (['audit:new', 'debug:show', 'deeplink:open-note'].includes(channel)) {
      ipcRenderer.on(channel, (_e, data) => cb(data));
    }
  },
};
