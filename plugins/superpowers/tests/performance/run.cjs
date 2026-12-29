const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { benchmark } = require('../../../../scripts/benchmark-ui.cjs');
const { assertBudgets } = require('./budgets.cjs');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(root, '../../test-results/performance');
const repetitions = 9;
const phase = process.argv[2] || 'all';

function measurement(name, script, stylesheet) {
 const destination = path.join(output, name + '.json');
 const env = {...process.env, TIMELINE_SCRIPT: script, UI_STYLESHEET: stylesheet,
  OBSERVER_CHECKS: '1', DOCK_CHECKS: name === 'candidate' ? '1' : '0'};
 return benchmark({root, output: destination, env, repetitions, phase});
}

async function run() {
 // Immutable reference. Alternate which browser runs first to distribute host load
 // across both samples. No retries, discarded measured samples or budget changes.
 const reference = measurement('reference', path.join(__dirname, 'reference-timeline.js'), path.join(__dirname, 'reference.css'));
 const candidate = measurement('candidate', process.env.PERFORMANCE_CANDIDATE_SCRIPT || path.join(root, 'public/js/ticket-timeline.js'), path.join(root, 'public/css/superpowers.css'));
 const pair = [reference, candidate];
 // Only overlap unmeasured work. Both setups (including their settle period)
 // must finish before either browser starts collecting a sample.
 const advanceBoth = () => Promise.all(pair.map(browser => browser.next()));
 try {
  if (phase === 'functional') {
   for (const step of await advanceBoth()) assert.equal(step.done, true, 'functional checks');
   console.log('PASS: timeline interactions in reference and candidate');
   return;
  }
  for (const scenario of ['noise', 'active']) {
   for (const step of await advanceBoth()) assert.equal(step.done, false, scenario + ' warm-up');
   for (let i = 0; i < repetitions; i++) {
    for (const step of await advanceBoth()) assert.equal(step.value, 'ready', scenario + ' setup');
    for (const browser of pair) assert.equal((await browser.next()).done, false, scenario + ' sample');
    pair.reverse();
   }
  }
  for (const step of await advanceBoth()) assert.equal(step.done, true, 'benchmark completion');
 } finally {
  await Promise.all(pair.map(browser => browser.return()));
 }
 const results = ['reference', 'candidate'].map(name => {
  const result = JSON.parse(fs.readFileSync(path.join(output, name + '.json'), 'utf8'));
  for (const key of ['samples', 'activeSamples']) {
   assert.equal(result[key].length, repetitions);
   console.log(name, key, 'script ms:', result[key].map(s => s.scriptMs.toFixed(3)).join(', '));
  }
  return result;
 });
 assertBudgets(...results);
 console.log('PASS: UI performance budgets (9 samples per scenario), results: ' + output);
}
run().catch(error => { console.error(error); process.exitCode = 1; });
