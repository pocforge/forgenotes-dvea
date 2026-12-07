'use strict';
// Challenge 11: a deep merge with no key filtering. Merging JSON that contains
// "__proto__" writes onto Object.prototype for the whole main process.
function merge(target, source) {
  for (const key in source) {
    const val = source[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      if (!target[key] || typeof target[key] !== 'object') target[key] = {};
      merge(target[key], val);
    } else {
      target[key] = val;
    }
  }
  return target;
}

module.exports = { merge };
