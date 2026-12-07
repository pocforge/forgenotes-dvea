'use strict';
/*
 * Challenge 22: a minimal ustar reader for attachment packs. Entry names are
 * joined onto the destination as-is, so "../" entries write outside it (tar-slip).
 */
const fs = require('fs');
const path = require('path');

function readString(buf, start, len) {
  const s = buf.subarray(start, start + len);
  const end = s.indexOf(0);
  return s.subarray(0, end === -1 ? s.length : end).toString('utf8');
}

function entries(buf) {
  const out = [];
  let off = 0;
  while (off + 512 <= buf.length) {
    const header = buf.subarray(off, off + 512);
    if (header.every((b) => b === 0)) break;
    const name = readString(header, 0, 100);
    const prefix = readString(header, 345, 155);
    const size = parseInt(readString(header, 124, 12).trim() || '0', 8);
    const type = String.fromCharCode(header[156] || 48);
    const full = prefix ? `${prefix}/${name}` : name;
    const data = buf.subarray(off + 512, off + 512 + size);
    out.push({ name: full, type, size, data });
    off += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

function extract(buf, dest, onEscape) {
  const written = [];
  for (const e of entries(buf)) {
    if (e.type !== '0' && e.type !== '\0') continue; // regular files only
    const target = path.join(dest, e.name); // [C22] no check on where this lands
    const inside = path.resolve(target).startsWith(path.resolve(dest) + path.sep);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, e.data);
    written.push({ name: e.name, path: target, inside });
    if (!inside && onEscape) onEscape(e.name, target);
  }
  return written;
}

module.exports = { entries, extract };
