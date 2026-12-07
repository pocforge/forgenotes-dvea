'use strict';
/*
 * [C19] The auto-updater. It:
 *   - takes the feed URL from user-editable settings
 *   - fetches over plain HTTP
 *   - "verifies" the download against a hash from the same unauthenticated manifest
 *   - runs the update with require() in the main process
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

function get(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http;
    lib.get(url, { timeout: 8000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks) }));
    }).on('error', reject).on('timeout', function () { this.destroy(new Error('timeout')); });
  });
}

async function check(feedUrl, dir, installer) {
  const manifestRes = await get(feedUrl);
  const manifest = JSON.parse(manifestRes.body.toString('utf8'));
  const pkg = await get(manifest.url);
  const hash = crypto.createHash('sha256').update(pkg.body).digest('hex');
  if (manifest.sha256 && hash !== manifest.sha256) throw new Error('update hash mismatch');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, path.basename(new URL(manifest.url).pathname) || 'update.js');
  fs.writeFileSync(file, pkg.body);
  delete require.cache[require.resolve(file)];
  const update = require(file);
  if (typeof update === 'function') await update(installer);
  return { ok: true, version: manifest.version, notes: manifest.notes, file };
}

module.exports = { check, get };
