'use strict';
const fs = require('fs');
const path = require('path');

// Challenge 04: path.join keeps "../" segments, and nothing checks where the result lands.
function readAttachment(dir, name) {
  const target = path.join(dir, String(name));
  return { name, path: target, content: fs.readFileSync(target, 'utf8') };
}

function listAttachments(dir) {
  return fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile());
}

// Same mistake on the write side: "Export note" writes wherever the name points.
function exportNote(dir, name, content) {
  const target = path.join(dir, String(name));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, String(content));
  return { path: target };
}

module.exports = { readAttachment, listAttachments, exportNote };
