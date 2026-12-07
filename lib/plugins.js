'use strict';
const fs = require('fs');
const path = require('path');

/*
 * Challenge 13: every .js file in a user-writable folder is require()d into the
 * main process. Anyone who can write to that folder gets code execution in the app,
 * and it persists across restarts.
 */
function loadPlugins(dir, api) {
  const loaded = [];
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const full = path.join(dir, f);
    try {
      delete require.cache[require.resolve(full)];
      const plugin = require(full);
      if (typeof plugin === 'function') plugin(api);
      loaded.push({ file: f, ok: true });
    } catch (err) {
      loaded.push({ file: f, ok: false, error: err.message });
    }
  }
  return loaded;
}

module.exports = { loadPlugins };
