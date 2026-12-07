'use strict';
/*
 * Web Clipper companion API on 127.0.0.1:41414, for a browser extension that saves
 * pages into ForgeNotes. [C17] No authentication, and CORS allows every origin, so
 * any website the user visits can call it.
 */
const http = require('http');

const PORT = 41414;

function start({ listNotes, addNote, sessionInfo, openPath, log }) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    const json = (code, obj) => {
      res.writeHead(code, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*', // [C17]
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      });
      res.end(JSON.stringify(obj));
    };
    if (req.method === 'OPTIONS') return json(204, {});

    if (url.pathname === '/api/v1/status') return json(200, { app: 'ForgeNotes', clipper: true, version: '1.0.0' });

    if (url.pathname === '/api/v1/notes') {
      // "so the extension can show who is signed in"
      return json(200, { session: sessionInfo(), notes: listNotes() });
    }

    if (url.pathname === '/api/v1/clip' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
      req.on('end', () => {
        try {
          const { title, url: pageUrl, text } = JSON.parse(body || '{}');
          const note = addNote({ title: title || 'Clipped page', body: `${text || ''}\n\n[Source](${pageUrl || ''})` });
          log('clipper', `clipped "${note.title}" from ${req.headers.origin || 'unknown origin'}`);
          json(200, { ok: true, id: note.id });
        } catch (err) {
          json(400, { ok: false, error: err.message });
        }
      });
      return undefined;
    }

    if (url.pathname === '/api/v1/open') {
      // "open the clipped file in its default app"
      openPath(url.searchParams.get('path') || '');
      return json(200, { ok: true });
    }

    json(404, { error: 'not found' });
  });
  server.on('error', (err) => log('clipper', `Web Clipper API could not start on ${PORT}: ${err.message}`));
  server.listen(PORT, '127.0.0.1', () => log('clipper', `Web Clipper API listening on http://127.0.0.1:${PORT}`));
  return server;
}

module.exports = { start, PORT };
