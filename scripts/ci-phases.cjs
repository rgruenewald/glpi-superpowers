'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

// Nested wall times, not additional CI work. Never record URLs or fixture data.
function phases(scope, destination = process.env.SUPERPOWERS_EVIDENCE_DIR) {
  let start = performance.now();
  return label => {
    if (!destination) return;
    const step = scope + '/' + label;
    if (!/^[a-z0-9/-]+$/.test(step)) throw new Error('Invalid CI phase');
    const duration_seconds = (performance.now() - start) / 1000;
    const directory = path.join(destination, 'phases');
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, randomUUID() + '.json'),
      JSON.stringify({ step, duration_seconds }), { mode: 0o600, flag: 'wx' });
    start = performance.now();
  };
}
module.exports = { phases };
