'use strict';
/*
 * Challenge 21: a home-grown serialiser for .fnotes bundles, modelled on the
 * node-serialize flaw (CVE-2017-5941). Functions are stored as strings with a
 * marker and revived with eval. An immediately-invoked function runs on import.
 */
const FUNC = '_$$ND_FUNC$$_';

function serialize(obj) {
  return JSON.stringify(obj, (_k, v) => (typeof v === 'function' ? FUNC + v.toString() : v));
}

function unserialize(text) {
  return JSON.parse(text, (_k, v) => {
    if (typeof v === 'string' && v.startsWith(FUNC)) {
      // eslint-disable-next-line no-eval
      return eval('(' + v.slice(FUNC.length) + ')');
    }
    return v;
  });
}

module.exports = { serialize, unserialize, FUNC };
