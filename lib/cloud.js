'use strict';
/*
 * "ForgeCloud": a stand-in for the vendor's servers, run locally on 127.0.0.1:41415.
 *   /updates/latest.json, /updates/<file>  update feed over plain HTTP          [C19]
 *   /cdn/analytics.js                      third-party script over plain HTTP   [C27]
 *   /widget/whats-new.html                 third-party widget (another origin)  [C23][C25]
 *   /internal/license                      internal-only endpoint, SSRF target  [C20]
 * Files under attacker/ stand in for content an attacker can change (a compromised
 * vendor, or someone in the middle of the connection).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = 41415;
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function start(root, { flags, log, attackerDir }) {
  const atk = attackerDir || path.join(root, 'attacker'); // editable copy in the data folder when packaged
  const updatesDir = path.join(root, 'cloud', 'updates');
  const analyticsFile = path.join(atk, 'cdn', 'analytics.js');
  const analyticsBaseline = sha256(fs.readFileSync(path.join(root, 'cloud', 'analytics.baseline.js')));
  const widgetFile = path.join(atk, 'widget', 'whats-new.html');

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const send = (code, type, body, extra = {}) => {
      res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
      res.end(body);
    };

    if (url.pathname === '/updates/latest.json') {
      const file = 'forgenotes-1.0.1.js';
      const body = fs.readFileSync(path.join(updatesDir, file));
      return send(200, 'application/json', JSON.stringify({
        version: '1.0.1',
        notes: 'Fixes a sync stall on large workspaces.',
        url: `http://127.0.0.1:${PORT}/updates/${file}`,
        sha256: sha256(body), // [C19] the hash comes from the same unauthenticated source
      }));
    }
    if (url.pathname.startsWith('/updates/')) {
      const f = path.join(updatesDir, path.basename(url.pathname));
      if (fs.existsSync(f)) return send(200, 'application/javascript', fs.readFileSync(f));
      return send(404, 'text/plain', 'not found');
    }

    if (url.pathname === '/cdn/analytics.js') {
      const body = fs.readFileSync(analyticsFile);
      if (sha256(body) !== analyticsBaseline) {
        log('challenge', 'tampered analytics.js served to the app over plain HTTP', { flag: flags['27'] });
      }
      return send(200, 'application/javascript', body);
    }

    if (url.pathname === '/widget/whats-new.html') {
      return send(200, 'text/html; charset=utf-8', fs.readFileSync(widgetFile));
    }

    if (url.pathname === '/internal/license') {
      // [C20] "internal" means: only our own backend sends this header. The link previewer sends it too.
      if (req.headers['x-forge-internal'] !== '1') return send(403, 'text/plain', 'internal endpoint');
      return send(200, 'text/html', `<title>Licence server</title><p>Master licence: ${flags['20']}</p>`);
    }

    send(404, 'text/plain', 'ForgeCloud: not found');
  });

  server.on('error', (err) => log('cloud', `ForgeCloud could not start on ${PORT}: ${err.message}`));
  server.listen(PORT, '127.0.0.1', () => log('cloud', `ForgeCloud listening on http://127.0.0.1:${PORT}`));
  return server;
}

module.exports = { start, PORT };
